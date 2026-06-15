export type State = string;
export type Symbol = string;

export interface DFA {
  states: State[];
  alphabet: Symbol[];
  start: State;
  accepts: State[];
  delta: Record<State, Record<Symbol, State>>;
}

export interface DFACheckResult {
  ok: boolean;
  reason?: string;
}

export function runDFA(dfa: DFA, symbols: Symbol[]): DFACheckResult {
  let state = dfa.start;
  for (const sym of symbols) {
    const next = dfa.delta[state]?.[sym];
    if (!next) return { ok: false, reason: `No transition from ${state} on ${sym}` };
    state = next;
  }
  return { ok: dfa.accepts.includes(state), reason: dfa.accepts.includes(state) ? undefined : `Ended in non-accepting state ${state}` };
}

// Utilities for micro-checkers

// 1) Repetition detector: reject if any token repeats 3+ times consecutively
export function repetitionDFA(): DFA {
  const states = ["S", "R1", "R2", "BAD"] as const;
  const accepts = ["S", "R1", "R2"]; // accept unless BAD
  const delta: Record<string, Record<string, string>> = {};
  // We'll construct transitions on-the-fly in run with a wrapper.
  return {
    states: Array.from(states),
    alphabet: [],
    start: "S",
    accepts: Array.from(accepts),
    delta,
  };
}

export function runRepetitionCheck(tokens: string[]): DFACheckResult {
  let state = "S";
  let last = "";
  let count = 0;
  for (const t of tokens) {
    if (t === last) count++; else { last = t; count = 1; }
    if (count >= 3) return { ok: false, reason: `Token '${t}' repeated ${count} times` };
    state = count === 1 ? "R1" : "R2";
  }
  return { ok: true };
}

// 2) Simple pronoun + be-verb agreement (he/she/it => is, I/we/you/they => am/are)
export function beVerbAgreementDFA(tokens: string[]): DFACheckResult {
  const pronoun = tokens[0]?.toLowerCase();
  const verb = tokens[1]?.toLowerCase();
  const singular = new Set(["he", "she", "it"]);
  const plural = new Set(["we", "you", "they"]);
  if (!pronoun || !verb) return { ok: true }; // not applicable
  if (pronoun === "i") return { ok: verb === "am", reason: verb === "am" ? undefined : `Expected 'am' after 'I'` };
  if (singular.has(pronoun)) return { ok: verb === "is", reason: verb === "is" ? undefined : `Expected 'is' after '${pronoun}'` };
  if (plural.has(pronoun)) return { ok: verb === "are", reason: verb === "are" ? undefined : `Expected 'are' after '${pronoun}'` };
  return { ok: true };
}

// 3) Token pattern: optional determiner then noun (very basic lexicon)
export function detNounPatternDFA(tokens: string[]): DFACheckResult {
  const det = new Set(["a", "an", "the"]);
  const noun = new Set(["coffee", "ticket", "apple", "sandwich", "metro", "cafe", "café", "train", "water"]);
  const t0 = tokens[0]?.toLowerCase();
  const t1 = tokens[1]?.toLowerCase();
  if (!t0) return { ok: true };
  if (det.has(t0)) return { ok: !!t1 && noun.has(t1), reason: !!t1 && noun.has(t1) ? undefined : `Expected a noun after determiner` };
  if (noun.has(t0)) return { ok: true };
  return { ok: true };
}
