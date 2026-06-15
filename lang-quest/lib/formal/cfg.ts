export type NonTerminal = string;
export type Terminal = string;

export interface CNFGrammar {
  // A -> a
  unary: Record<NonTerminal, Terminal[]>;
  // A -> B C
  binary: Record<NonTerminal, Array<[NonTerminal, NonTerminal]>>;
  // Optional unit rules A -> B (handled via closure)
  unit?: Record<NonTerminal, NonTerminal[]>;
  start: NonTerminal;
}

export interface CYKResult {
  ok: boolean;
  table: Set<NonTerminal>[][];
  tokens: string[];
  reason?: string;
}

// Lowercase tokenizer; simple alpha tokens
export function tokenize(input: string): string[] {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]+/gu, "")
    .split(/\s+/)
    .filter(Boolean);
}

function unitClosure(symbols: Set<NonTerminal>, unit: Record<NonTerminal, NonTerminal[]> | undefined) {
  if (!unit) return symbols;
  const stack = [...symbols];
  while (stack.length) {
    const A = stack.pop()!;
    const nexts = unit[A] || [];
    for (const B of nexts) {
      if (!symbols.has(B)) {
        symbols.add(B);
        stack.push(B);
      }
    }
  }
  return symbols;
}

export function cykParse(grammar: CNFGrammar, tokens: string[]): CYKResult {
  const n = tokens.length;
  if (n === 0) return { ok: false, table: [], tokens, reason: "Empty input" };

  const table: Set<NonTerminal>[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => new Set()));

  // Fill length-1 spans with unary rules
  for (let i = 0; i < n; i++) {
    const w = tokens[i];
    for (const A of Object.keys(grammar.unary)) {
      const terminals = grammar.unary[A];
      if (terminals.includes(w)) table[i][i].add(A);
    }
    unitClosure(table[i][i], grammar.unit);
  }

  // CYK for spans >= 2
  for (let span = 2; span <= n; span++) {
    for (let i = 0; i <= n - span; i++) {
      const j = i + span - 1;
      for (let k = i; k < j; k++) {
        for (const A of Object.keys(grammar.binary)) {
          const pairs = grammar.binary[A];
          for (const [B, C] of pairs) {
            if (table[i][k].has(B) && table[k + 1][j].has(C)) {
              table[i][j].add(A);
            }
          }
        }
      }
      unitClosure(table[i][j], grammar.unit);
    }
  }

  const ok = table[0][n - 1].has(grammar.start);
  return { ok, table, tokens, reason: ok ? undefined : "Sentence not derivable by grammar" };
}

// Example A1 CNF-ish grammar with unit closures for convenience
export const simpleA1Grammar: CNFGrammar = {
  start: "S",
  unary: {
    PRON: ["i", "you", "he", "she", "it", "we", "they"],
    DET: ["a", "an", "the"],
    N: ["coffee", "ticket", "water", "sandwich", "metro", "cafe", "café"],
    BE: ["am", "are", "is"],
    V: ["want"],
    P: ["to"],
  },
  binary: {
    S: [["NP", "VP"]],
    NP: [["DET", "N"]],
    VP: [["BE", "N"], ["V", "NP"]],
  },
  unit: {
    NP: ["PRON"], // NP -> PRON (unit)
  },
};
