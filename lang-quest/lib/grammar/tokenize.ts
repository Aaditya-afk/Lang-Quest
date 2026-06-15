export type Token = { raw: string; norm: string };

const PUNCT_RE = /[.,!?;:]+$/;

export function tokenize(input: string): Token[] {
  return input
    .trim()
    .split(/\s+/)
    .map((w) => {
      const raw = w;
      const lower = w.toLowerCase();
      const norm = lower.replace(PUNCT_RE, "");
      return { raw, norm };
    })
    .slice(0, 12);
}
