import type { DFAResult } from "@/components/arena/hooks/useDFA";

export function checkRepeated(tokens: string[]): DFAResult & { suggestions?: Array<{ spanStart?: number; spanEnd?: number; suggestionText?: string; reason?: string; confidence?: number }>} {
  for (let i = 0; i < tokens.length - 2; i++) {
    if (tokens[i] === tokens[i + 1] && tokens[i] === tokens[i + 2]) {
      return {
        ok: false,
        nearMiss: true,
        hint: "Avoid repeating the same word multiple times.",
        suggestions: [
          {
            spanStart: i + 1,
            spanEnd: i + 2,
            suggestionText: "",
            reason: "Repeated token",
            confidence: 0.8,
          },
        ],
      } as any;
    }
  }
  return { ok: true } as any;
}
