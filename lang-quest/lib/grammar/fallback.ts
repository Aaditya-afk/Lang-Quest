// Lightweight fallback grammar checker stub.
// Replace with LanguageTool or a small T5-based grammar corrector when available.
// Example integration notes:
// - LanguageTool (HTTP): POST to /v2/check with text & language=en-US, parse matches.
// - T5 small (grammar-synthesis): call hosted endpoint with prompt "fix grammar: <text>".

import type { Suggestion } from "@/types/arena";

export async function grammarFallbackCheck(sentence: string): Promise<{ suggestions: Suggestion[]; explain?: string }> {
  // Simple, deterministic stub: if starts with conjunction or triple repeat, suggest removal.
  const s = sentence.trim();
  const lower = s.toLowerCase();
  const tokens = s.split(/\s+/g);

  const suggestions: Suggestion[] = [];
  if (["and", "but", "or", ",", ";"].includes(tokens[0]?.toLowerCase?.())) {
    suggestions.push({ spanStart: 0, spanEnd: 1, suggestionText: "", reason: "Forbidden start", confidence: 0.6 });
  }
  for (let i = 0; i < tokens.length - 2; i++) {
    if (tokens[i] === tokens[i + 1] && tokens[i] === tokens[i + 2]) {
      suggestions.push({ spanStart: i + 1, spanEnd: i + 2, suggestionText: "", reason: "Repeated token", confidence: 0.8 });
      break;
    }
  }

  return { suggestions, explain: suggestions.length ? "Heuristic suggestions." : undefined };
}

// Example: LanguageTool client usage (pseudo-code)
// export async function grammarFallbackCheckLT(sentence: string) {
//   const resp = await fetch("https://api.languagetool.org/v2/check", {
//     method: "POST",
//     headers: { "Content-Type": "application/x-www-form-urlencoded" },
//     body: new URLSearchParams({ text: sentence, language: "en-US" }),
//   });
//   const data = await resp.json();
//   const suggestions: Suggestion[] = (data.matches || []).map((m: any) => ({
//     spanStart: m.offsetTokenStart ?? 0,
//     spanEnd: (m.offsetTokenStart ?? 0) + (m.tokenLength ?? 1),
//     suggestionText: m.replacements?.[0]?.value ?? sentence,
//     reason: m.message ?? "LanguageTool suggestion",
//     confidence: 0.7,
//   }));
//   return { suggestions, explain: "LanguageTool suggestions" };
// }
