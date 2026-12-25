// Joins the notes typed in one tab with what was saved elsewhere since that tab last synced.
// `base` is the text both started from. Lines added elsewhere go to the end; no added text is dropped.
export function mergeNotes(base: string, mine: string, saved: string): string {
  if (saved === base || saved === mine) return mine;
  if (mine === base) return saved;
  const known = new Map<string, number>();
  const count = (text: string) => {
    const own = new Map<string, number>();
    for (const line of text.split("\n")) own.set(line, (own.get(line) ?? 0) + 1);
    for (const [line, n] of own) known.set(line, Math.max(known.get(line) ?? 0, n));
  };
  count(base);
  count(mine);
  const added = saved.split("\n").filter((line) => {
    const left = known.get(line) ?? 0;
    if (left > 0) known.set(line, left - 1);
    return left <= 0 && line.trim() !== "";
  });
  if (added.length === 0) return mine;
  return mine.trim() ? `${mine.trimEnd()}\n${added.join("\n")}` : added.join("\n");
}

export function appendNote(saved: string, note: string): string {
  return saved.trim() ? `${saved.trimEnd()}\n- ${note}` : `- ${note}`;
}
