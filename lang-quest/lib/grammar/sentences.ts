export function splitSentences(text: string): string[] {
  const tidy = text.replace(/\s+/g, " ").trim();
  if (!tidy) return [];
  const parts = tidy.split(/(?<=[.!?])\s+/g).filter(Boolean);
  return parts.length ? parts : [tidy];
}
