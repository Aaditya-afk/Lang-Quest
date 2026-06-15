"use client";
import React from "react";
import { checkAgreement } from "@/lib/grammar/dfa/agreement";
import { checkDetNoun } from "@/lib/grammar/dfa/det_noun";
import { checkNegation } from "@/lib/grammar/dfa/negation";
import { checkRepeated } from "@/lib/grammar/dfa/repeated";
import { checkForbidden } from "@/lib/grammar/dfa/forbidden";

export type DFASuggestion = { spanStart?: number; spanEnd?: number; suggestionText?: string; reason?: string; confidence?: number };
export type DFAResult = { ok: boolean; nearMiss?: boolean; hint?: string; suggestions?: DFASuggestion[] };

export function useDFA() {
  return React.useMemo(() => ({
    checkAll(tokens: string[]): DFAResult {
      const r1 = checkAgreement(tokens) as DFAResult;
      const r2 = checkDetNoun(tokens) as DFAResult;
      const r3 = checkNegation(tokens) as DFAResult;
      const r4 = checkRepeated(tokens) as DFAResult;
      const r5 = checkForbidden(tokens) as DFAResult;
      const ok = r1.ok && r2.ok && r3.ok && r4.ok && r5.ok;
      const nearMiss = !!(r1.nearMiss || r2.nearMiss || r3.nearMiss || r4.nearMiss || r5.nearMiss);
      const hint = r1.hint || r2.hint || r3.hint || r4.hint || r5.hint;
      const suggestions = [r1, r2, r3, r4, r5].flatMap(r => r.suggestions || []);
      return { ok, nearMiss, hint, suggestions: suggestions.length ? suggestions : undefined };
    }
  }), []);
}
