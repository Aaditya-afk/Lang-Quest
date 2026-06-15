import type { Rule } from "./cfg";

// For this tiny grammar, treat tokens as lowercase terminals and use direct CNF-ish representation
export type CNFRule = { lhs: string; rhs: string[] };

export function toCNF(rules: Rule[]): CNFRule[] {
  // In practice, these rules are already in a usable shape for toy CYK
  return rules.map(r => ({ lhs: r.lhs, rhs: r.rhs }));
}
