export function chatContext(rows: readonly unknown[], threadId: string, count: number, budget: number) {
  const messages: { role: 'user' | 'assistant'; text: string }[] = [];
  function visit(items: readonly unknown[]) {
    for (const item of items) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (row.kind === 'conversation' && row.threadId === threadId &&
          (row.role === 'user' || row.role === 'assistant') && typeof row.text === 'string' &&
          row.text.trim() && !/sk-|Bearer |PRIVATE KEY|password\s*[:=]|api[_-]?key\s*[:=]/i.test(row.text)) {
        messages.push({ role: row.role, text: row.text });
      }
      if (Array.isArray(row.children)) visit(row.children);
    }
  }
  visit(rows);
  const recent = messages.slice(-count);
  let start = recent.length;
  while (start && budget > 0) {
    const message = recent[--start];
    message.text = message.text.slice(-budget);
    budget -= message.text.length;
  }
  return recent.slice(start);
}
