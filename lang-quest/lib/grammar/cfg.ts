// Minimal CFG for simple present statements like "she wants water"
export type Rule = { lhs: string; rhs: string[] };

export const RULES: Rule[] = [
  { lhs: "S", rhs: ["NP", "VP"] },
  { lhs: "NP", rhs: ["PRON"] },
  { lhs: "VP", rhs: ["V", "NP"] },
  { lhs: "PRON", rhs: ["she"] },
  { lhs: "PRON", rhs: ["he"] },
  { lhs: "PRON", rhs: ["i"] },
  { lhs: "PRON", rhs: ["you"] },
  { lhs: "PRON", rhs: ["they"] },
  { lhs: "PRON", rhs: ["we"] },
  { lhs: "V", rhs: ["wants"] },
  { lhs: "V", rhs: ["want"] },
  { lhs: "NP", rhs: ["N"] },
  { lhs: "N", rhs: ["water"] },
  { lhs: "N", rhs: ["coffee"] },
];
