import type { DFAResult } from "@/components/arena/hooks/useDFA";

const forbiddenStarts = ["and", "but", "or", ",", ";"];

export function checkForbidden(tokens: string[]): DFAResult & { suggestions?: Array<{ spanStart?: number; spanEnd?: number; suggestionText?: string; reason?: string; confidence?: number }> } {
  if (!tokens.length) return { ok: true } as any;
  if (forbiddenStarts.includes(tokens[0])) {
    return {
      ok: false,
      nearMiss: true,
      hint: "Avoid starting a sentence with a conjunction or punctuation.",
      suggestions: [
        { spanStart: 0, spanEnd: 1, suggestionText: "", reason: "Forbidden start", confidence: 0.6 },
      ],
    } as any;
  }
  return { ok: true } as any;
}
