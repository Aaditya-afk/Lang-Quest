export type Mistake = {
  type: 'Pronunciation' | 'Stress' | 'Grammar' | 'Spelling' | 'Punctuation' | 'Style';
  excerpt: string;
  startTime?: number;
  endTime?: number;
  penalty?: number; // optional override
};

export type ScoreInput = {
  mistakes: Mistake[];
  pronunciationScore: number; // 0-100 from speech model
};

export type ScoreOutput = {
  basePronunciation: number;
  totalPenalty: number;
  comboBonus: number;
  finalScore: number; // 0-100
};

const WEIGHTS: Record<Mistake['type'], number> = {
  Pronunciation: 4,
  Stress: 3,
  Grammar: 5,
  Spelling: 2,
  Punctuation: 1,
  Style: 1,
};

// Simple combo: small bonus when three consecutive light issues (weight <= 2)
function computeComboBonus(mistakes: Mistake[]): number {
  let streak = 0;
  let bonus = 0;
  for (const m of mistakes) {
    const w = m.penalty ?? WEIGHTS[m.type];
    if (w <= 2) {
      streak += 1;
      if (streak % 3 === 0) bonus += 1; // +1 every 3 light issues
    } else {
      streak = 0;
    }
  }
  return bonus;
}

export function score({ mistakes, pronunciationScore }: ScoreInput): ScoreOutput {
  const penalties = mistakes.reduce((acc, m) => acc + (m.penalty ?? WEIGHTS[m.type]), 0);
  const combo = computeComboBonus(mistakes);
  const basePron = Math.max(0, Math.min(100, pronunciationScore));
  const raw = Math.max(0, basePron - penalties + combo);
  return {
    basePronunciation: basePron,
    totalPenalty: penalties,
    comboBonus: combo,
    finalScore: Math.min(100, Math.round(raw)),
  };
}

// Naive align helper: distribute timestamps over total duration (fallback)
export function distributeTimestamps(words: string[], totalDurationSec = 3.0) {
  const n = Math.max(1, words.length);
  const step = totalDurationSec / n;
  return words.map((w, i) => ({ word: w, start: i * step, end: (i + 1) * step - 0.05 }));
}

// Small test runner (node-only)
export function _test() {
  const out = score({
    pronunciationScore: 88,
    mistakes: [
      { type: 'Pronunciation', excerpt: 'market', penalty: 4 },
      { type: 'Stress', excerpt: 'yesterday' },
      { type: 'Spelling', excerpt: 'frends -> friends' },
      { type: 'Punctuation', excerpt: 'missing comma' },
      { type: 'Style', excerpt: 'too wordy' },
    ],
  });
  return out;
}
