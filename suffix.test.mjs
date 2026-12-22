import assert from 'node:assert/strict';
import { draftLine } from './draft.ts';
const text = { type: { name: 'text' } };
const br = { type: { name: 'hardBreak' } };
function line(nodeBefore, nodeAfter, size = 8) {
  return draftLine('X', { $from: { nodeBefore }, $to: { nodeAfter, pos: 3, depth: 1, doc: { content: { size } } } });
}
assert.equal(line(text, text), '\nX\n');
assert.equal(line(br, text), 'X\n');
assert.equal(line(text, br), '\nX');
assert.equal(line(br, br), 'X');
assert.equal(line(null, text), 'X\n');
assert.equal(line(text, null), '\nX');
assert.equal(line(text, null, 4), '\nX\n');
assert.equal(draftLine('X', ''), 'X\n');
assert.equal(draftLine('X', 'A'), '\nX\n');
assert.equal(draftLine('X', 'A\n'), 'X\n');
import { arrowPath } from './arrow.ts';
const card = { right: 480, top: 400, height: 32 };
const message = { right: 455, bottom: 100, height: 40 };
assert.match(arrowPath(card, message, 540), /^M480 416 H482 Q500 416 500 398 V106 Q500 88 482 88 H458 /);
assert.match(arrowPath(card, message, 490), /Q487 416/);
assert.equal(arrowPath(card, { ...message, bottom: 99 }, 540), '');
assert.equal(arrowPath(card, { ...message, bottom: 440 }, 540), '');
import { parseSuggestions, partial, suffix } from './suffix.ts';
assert.equal(partial('проверь nginx и ', '{"suffix":" переза'), 'переза');
assert.equal(partial('проверь nginx', '{"suffix":"проверь'), '');
assert.deepEqual(parseSuggestions('```json\n{"suggestions":[" A ","A",null,"B","C","D"]}\n```'), ['A','B','C']);
assert.throws(() => parseSuggestions('not JSON'));
assert.deepEqual(parseSuggestions('[]'), []);
import { chatContext } from './context.ts';
import { resolveChoice } from './provider.ts';
const manual = { providerId: 'acp-omp', model: 'example/a' };
const chat = { providerId: 'codex', model: 'b' };
assert.deepEqual(resolveChoice(true, manual, chat), chat);
assert.deepEqual(resolveChoice(false, manual, chat), manual);
assert.equal(resolveChoice(true, manual), undefined);
const row = { kind: 'conversation', threadId: 'a', role: 'user', text: 'nginx' };
assert.deepEqual(chatContext([row, { ...row, threadId: 'b' }, { kind: 'tool', children: [
  { ...row, role: 'assistant', text: 'HTTP/3' }, { ...row, text: 'Bearer secret' },
] }], 'a', 2, 9), [{ role: 'user', text: 'inx' }, { role: 'assistant', text: 'HTTP/3' }]);
assert.deepEqual(chatContext([row, { ...row, text: 'last' }], 'a', 1, 100), [{ role: 'user', text: 'last' }]);
assert.equal(suffix('проверь nginx и ', 'проверь nginx и предложи оптимизации'), 'предложи оптимизации');
assert.equal(suffix('проверь конфи', 'гурацию'), 'гурацию');
assert.equal(suffix('проверь nginx', 'NONE'), '');
assert.equal(suffix('проверь nginx', '" и логи"'), ' и логи');
assert.equal(suffix('проверь nginx и ', '{"suffix":" перезапусти сервис"}'), 'перезапусти сервис');
assert.equal(suffix('проверь nginx', '{"suffix":false}'), '');
assert.equal(suffix('проверь nginx', '```json\n{"suffix":" и логи"}\n```'), ' и логи');
