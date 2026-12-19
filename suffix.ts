export function parseSuggestions(raw: string): string[] {
  const data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ''));
  const items = Array.isArray(data) ? data : data?.suggestions;
  if (!Array.isArray(items)) throw new Error('Invalid suggestions');
  const unique = new Set<string>();
  for (const item of items) {
    if (typeof item === 'string' && item.trim() && item.length <= 240) unique.add(item.trim());
    if (unique.size === 3) break;
  }
  return [...unique];
}

export function partial(text: string, raw: string) {
  const match = raw.match(/"suffix"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!match || text.startsWith(match[1])) return '';
  return suffix(text, `"${match[1]}"`);
}

export function suffix(text: string, raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let value = raw.replace(/^```(?:json)?\s*|\s*```$/gi, '').trimEnd();
  if (/^\s*["{\[]/.test(value)) {
    try {
      const parsed = JSON.parse(value);
      const result = typeof parsed === 'string' ? parsed : parsed?.suffix;
      if (typeof result !== 'string') return '';
      value = result;
    } catch { return ''; }
  }
  if (value.startsWith(text)) value = value.slice(text.length);
  if (!value.trim() || value.trim() === 'NONE' || /^[<`]|[\r\n]/.test(value)) return '';
  if (/\s$/.test(text)) value = value.trimStart();
  return value.slice(0, 180);
}
