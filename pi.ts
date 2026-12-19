import { spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { tmpdir } from 'node:os';
import type { Choice } from './provider';

interface Worker {
  child: ChildProcess;
  lines: AsyncIterator<string>;
  stop(): void;
}
function start(choice: Choice, instruction: string): Worker {
  const child = spawn('pi', ['--mode', 'rpc', '--no-session', '--no-tools', '--no-mcp', '--no-extensions',
    '--no-skills', '--no-context-files', '--system-prompt', instruction, '--model', choice.model,
    '--thinking', choice.reasoningLevel || 'off'], { cwd: tmpdir(), stdio: ['pipe', 'pipe', 'ignore'] });
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  const stop = () => { if (!child.killed) child.kill(); };
  child.on('error', stop);
  child.stdin.on('error', stop);
  return { child, lines, stop };
}

export function piRunner() {
  const workers = new Set<Worker>();
  let idle: Worker | undefined;
  let key = '';
  function release(worker: Worker, next: string) {
    idle?.stop();
    idle = worker;
    key = next;
  }
  async function run(choice: Choice, instruction: string, message: string, signal: AbortSignal, update: (raw: string) => void) {
    signal.throwIfAborted();
    const next = JSON.stringify([choice.model, choice.reasoningLevel, instruction]);
    if (idle && (key !== next || idle.child.exitCode !== null || idle.child.killed)) {
      idle.stop(); idle = undefined;
    }
    const worker = idle ?? start(choice, instruction);
    idle = undefined;
    workers.add(worker);
    const { child, lines, stop } = worker;
    signal.addEventListener('abort', stop, { once: true });
    let raw = '';
    try {
      // A fresh session prevents draft history crossing thread boundaries.
      child.stdin!.write('{"type":"new_session"}\n');
      while (true) {
        const line = await lines.next();
        signal.throwIfAborted();
        if (line.done) throw new Error('Pi exited');
        const event = JSON.parse(line.value);
        if (event.type === 'response') {
          if (!event.success || event.data?.cancelled) throw new Error('Pi RPC failed');
          if (event.command === 'new_session') child.stdin!.write(JSON.stringify({ type: 'prompt', message }) + '\n');
        }
        const delta = event.assistantMessageEvent;
        if (delta?.type === 'text_delta') {
          raw += delta.delta;
          if (raw.length > 4096) throw new Error('Oversized completion');
          update(raw);
        }
        if (event.type === 'agent_end') {
          if (!raw) throw new Error('Empty Pi reply');
          release(worker, next);
          return raw;
        }
      }
    } finally {
      signal.removeEventListener('abort', stop);
      workers.delete(worker);
      if (idle !== worker) stop();
    }
  }
  return { run, dispose() { idle?.stop(); for (const worker of workers) worker.stop(); } };
}
