type Neighbor = { type: { name: string } } | null;
export type DraftSelection = {
  $from: { nodeBefore: Neighbor };
  $to: { nodeAfter: Neighbor; pos: number; depth: number; doc: { content: { size: number } } };
};

export function draftLine(item: string, target: DraftSelection | string) {
  if (typeof target === 'string') {
    return (target && !target.endsWith('\n') ? '\n' : '') + item + '\n';
  }
  const { $from, $to } = target;
  const before = $from.nodeBefore;
  const after = $to.nodeAfter;
  const prefix = before && before.type.name !== 'hardBreak' ? '\n' : '';
  // A paragraph boundary already supplies a newline, except at the end of the document.
  const atEnd = $to.pos + $to.depth === $to.doc.content.size;
  const suffix = after ? after.type.name !== 'hardBreak' : atEnd;
  return prefix + item + (suffix ? '\n' : '');
}
