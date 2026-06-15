export type CNF = {
  S: string[];
  rules: Record<string, string[][]>; // A -> [[B,C], ...] or [["token"], ...]
};

export type CYKResult = { accepted: boolean; table: boolean[][][] };

export function cykParse(tokens: string[], cnf: CNF): CYKResult {
  const n = tokens.length;
  const nts = Object.keys(cnf.rules);
  const ntIndex = new Map(nts.map((A, i) => [A, i] as const));
  const table: boolean[][][] = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => Array(nts.length).fill(false))
  );

  // Precompute lexical rules A -> a
  const lex: Array<[number, string]> = [];
  for (const [A, prods] of Object.entries(cnf.rules)) {
    const Ai = ntIndex.get(A)!;
    for (const p of prods) {
      if (p.length === 1 && !nts.includes(p[0])) {
        lex.push([Ai, p[0]]);
      }
    }
  }

  // Fill length-1 spans
  for (let i = 0; i < n; i++) {
    for (const [Ai, a] of lex) {
      if (a === tokens[i]) table[i][i][Ai] = true;
    }
  }

  // Binary rules cache
  const bin: Array<[number, number, number]> = [];
  for (const [A, prods] of Object.entries(cnf.rules)) {
    const Ai = ntIndex.get(A)!;
    for (const p of prods) {
      if (p.length === 2 && ntIndex.has(p[0]) && ntIndex.has(p[1])) {
        bin.push([Ai, ntIndex.get(p[0])!, ntIndex.get(p[1])!]);
      }
    }
  }

  // DP
  for (let span = 2; span <= n; span++) {
    for (let i = 0; i <= n - span; i++) {
      const j = i + span - 1;
      for (let k = i; k < j; k++) {
        for (const [Ai, Bi, Ci] of bin) {
          if (table[i][k][Bi] && table[k + 1][j][Ci]) {
            table[i][j][Ai] = true;
          }
        }
      }
    }
  }

  const startOk = cnf.S.some((S) => table[0]?.[n - 1]?.[ntIndex.get(S) ?? -1]);
  return { accepted: Boolean(n && startOk), table };
}
