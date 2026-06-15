// node-api/scoreEngine.js
// Scoring engine for LangQuest analyze API
// Exports:
// - WEIGHTS
// - computePenalty(issuesArray)
// - combine(pronunciationScore, penalty, base=100)
// - computeScores (back-compat helper used by server.js)

const WEIGHTS = {
  Grammar: -3,
  Spelling: -2,
  Punctuation: -1,
  Pronunciation: -5,
  Fluency: -1,
};

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

/**
 * Compute total penalty and normalize issues into entries with penalties.
 * @param {Array<{type:string, excerpt?:string, penalty?:number, startTime?:number, endTime?:number}>} issuesArray
 * @returns {{ totalPenalty: number, entries: Array<{type:string, excerpt:string, penalty:number, startTime:number|null, endTime:number|null}> }}
 */
function computePenalty(issuesArray = []) {
  const entries = (issuesArray || []).map((m) => {
    const t = (m && typeof m.type === 'string' && WEIGHTS[m.type] !== undefined) ? m.type : 'Grammar';
    const defaultPenalty = Math.abs(WEIGHTS[t]);
    const penalty = typeof m.penalty === 'number' ? Math.abs(m.penalty) : defaultPenalty;
    return {
      type: t,
      excerpt: m?.excerpt || '',
      penalty,
      startTime: m?.startTime ?? null,
      endTime: m?.endTime ?? null,
    };
  });
  const totalPenalty = entries.reduce((acc, e) => acc + (e.penalty || 0), 0);
  return { totalPenalty, entries };
}

/**
 * Combine pronunciationScore with penalties and base to produce final score and a breakdown.
 * comboChange: "+n" when no penalty and strong pronunciation, otherwise "reset".
 * @param {number} pronunciationScore
 * @param {number} penalty
 * @param {number} base
 * @returns {{ base:number, pronunciationScore:number, penalty:number, finalScore:number, comboChange:string }}
 */
function combine(pronunciationScore = 0, penalty = 0, base = 100) {
  const basePron = clamp(Number(pronunciationScore) || 0, 0, 100);
  const appliedBase = typeof base === 'number' ? base : 100;
  // We anchor to pronunciationScore rather than base; base is informational/for UI scaling
  const raw = basePron - Math.max(0, Number(penalty) || 0);
  const finalScore = clamp(Math.round(raw), 0, 100);
  const comboChange = (penalty <= 0 && finalScore >= 80) ? '+1' : 'reset';
  return { base: appliedBase, pronunciationScore: basePron, penalty: Math.max(0, penalty), finalScore, comboChange };
}

// Back-compat helper used by existing server.js
// issues: array of { type: 'Grammar'|'Spelling'|'Punctuation'|'Pronunciation'|'Fluency', excerpt?: string, penalty?: number }
function computeScores({ transcript = '', correctedText = '', issues = [], pronunciationScore = 0 }) {
  const { totalPenalty, entries } = computePenalty(issues);
  const breakdown = combine(pronunciationScore, totalPenalty, 100);
  return {
    finalScore: breakdown.finalScore,
    basePronunciation: breakdown.pronunciationScore,
    mistakes: entries,
  };
}

module.exports = {
  WEIGHTS,
  computePenalty,
  combine,
  computeScores,
};

// -------------------------------
// Simple unit tests (node assert)
// Run: node scoreEngine.js
if (require.main === module) {
  const assert = require('assert');

  // Test computePenalty
  const penaltyCase = computePenalty([
    { type: 'Grammar' },
    { type: 'Spelling', penalty: 1 },
    { type: 'Punctuation' },
    { type: 'Pronunciation' },
    { type: 'Fluency' },
    { type: 'Unknown', penalty: 4 }, // should coerce to Grammar type with provided penalty
  ]);
  assert.strictEqual(penaltyCase.entries.length, 6, 'entries length');
  const sum = penaltyCase.totalPenalty;
  // Expected: Grammar(3) + Spelling(1) + Punctuation(1) + Pronunciation(5) + Fluency(1) + Unknown->Grammar(4) = 15
  assert.strictEqual(sum, 15, `totalPenalty expected 15, got ${sum}`);

  // Test combine
  const cb1 = combine(90, 5); // 90 - 5 = 85
  assert.strictEqual(cb1.finalScore, 85, 'combine 90-5');
  assert.strictEqual(cb1.comboChange, '+1', 'combo when high score and no penalty? should be +1 if penalty<=0; here penalty>0 so expect reset');
  // Adjust expectation: with penalty>0 we expect reset
  assert.strictEqual(combine(90, 5).comboChange, 'reset');
  assert.strictEqual(combine(90, 0).comboChange, '+1');

  // Back-compat computeScores
  const cs = computeScores({ issues: [{ type: 'Grammar' }, { type: 'Spelling' }], pronunciationScore: 88 });
  // penalties 3 + 2 = 5, final ~ 83
  assert.strictEqual(cs.finalScore, 83, 'computeScores final');

  console.log('scoreEngine.js tests passed');
}
