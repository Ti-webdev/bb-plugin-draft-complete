export function arrowPath(card: DOMRect, message: DOMRect, width: number) {
  const y = card.top + card.height / 2;
  const end = message.bottom - Math.min(12, message.height / 2);
  const gap = y - end;
  if (gap <= 0 || card.top - message.bottom > 300) return '';
  const rail = Math.min(width - 3, Math.max(card.right, message.right) + 20);
  const start = Math.min(card.right, rail - 10);
  const tip = Math.min(message.right + 3, rail - 10);
  const r = Math.min(18, rail - start, rail - tip, gap / 2);
  return `M${start} ${y} H${rail-r} Q${rail} ${y} ${rail} ${y-r} V${end+r} Q${rail} ${end} ${rail-r} ${end} H${tip} m6 -4 l-6 4 6 4`;
}
