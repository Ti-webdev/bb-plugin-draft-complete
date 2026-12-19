import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export type Choice = { providerId: string; model: string; reasoningLevel?: string; serviceTier?: string };

export function resolveChoice(current: boolean, manual: Choice, chat?: Choice) {
  return current ? chat : manual;
}

export async function cliCompletion(choice: Choice, prompt: string, signal: AbortSignal, instruction = 'Complete the draft. Output only the requested JSON string.') {
  const { providerId, model, reasoningLevel, serviceTier } = choice;
  let command: string[];
  switch (providerId) {
    case 'codex':
      command = ['codex', 'exec', '--ephemeral', '--ignore-user-config', '--skip-git-repo-check', '--sandbox', 'read-only', '--model', model];
      if (reasoningLevel) command.push('-c', `model_reasoning_effort=${JSON.stringify(reasoningLevel)}`);
      if (serviceTier && serviceTier !== 'default') command.push('-c', `service_tier=${JSON.stringify(serviceTier)}`);
      command.push('-');
      break;
    case 'pi':
      command = ['pi', '--no-session', '--no-tools', '--no-mcp', '--no-extensions', '--no-skills',
        '--no-context-files', '--system-prompt', instruction,
        '--thinking', reasoningLevel || 'off', '--model', model, '--print'];
      break;
    case 'acp-omp':
      command = ['omp', '--no-session', '--no-tools', '--no-rules', '--no-context-files',
        '--system-prompt', instruction,
        '--thinking', reasoningLevel || 'off', '--model', model, '--print'];
      break;
    case 'acp-grok':
      command = ['grok', '--permission-mode', 'dontAsk', '--tools', '', '--model', model, '--single'];
      break;
    case 'acp-antigravity':
      command = ['agy', '--sandbox', '--mode', 'plan', '--disable-slash-commands', '--model', model, '--print'];
      break;
    default: throw new Error('Unsupported provider');
  }
  const cwd = await mkdtemp(join(tmpdir(), 'draft-complete-'));
  try {
    const run = promisify(execFile)(command[0], command.slice(1), { cwd, signal, maxBuffer: 65536 });
    run.child.stdin?.on('error', () => run.child.kill()).end(prompt);
    return (await run).stdout.trim();
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}
