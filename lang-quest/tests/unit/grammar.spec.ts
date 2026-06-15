import { describe, it, expect } from "vitest";
import { cykParse } from "@/lib/grammar/cyk";
import cnf from "@/lib/grammar/cfg_cnf.json";
import { checkAgreement } from "@/lib/grammar/dfa/agreement";
import { checkDetNoun } from "@/lib/grammar/dfa/det_noun";
import { checkNegation } from "@/lib/grammar/dfa/negation";

describe("Grammar engine", () => {
  it("CYK accepts simple BE + Adj", () => {
    const r = cykParse(["she", "is", "hungry"], cnf as any);
    expect(r.accepted).toBe(true);
  });

  it("CYK rejects unsupported question form", () => {
    const r = cykParse(["is", "she", "hungry"], cnf as any);
    expect(r.accepted).toBe(false);
  });

  it("DFA flags agreement near-miss (she want water)", () => {
    const r = checkAgreement(["she", "want", "water"]);
    expect(r.ok).toBe(false);
    expect(r.nearMiss).toBeTruthy();
  });

  it("DFA a/an rule and plural after det", () => {
    const r1 = checkDetNoun(["an", "dog"]);
    expect(r1.ok).toBe(false);
    const r2 = checkDetNoun(["a", "apples"]);
    expect(r2.ok).toBe(false);
  });

  it("DFA negation requires base verb after does not", () => {
    const r = checkNegation(["she", "does", "not", "wants"]);
    expect(r.ok).toBe(false);
    expect(r.nearMiss).toBeTruthy();
  });
});
