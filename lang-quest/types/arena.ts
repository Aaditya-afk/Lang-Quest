export type Suggestion = {
  spanStart: number;
  spanEnd: number;
  suggestionText: string;
  reason: string;
  confidence: number; // 0..1
};

export type Acceptance = "exact" | "near" | "wrong";

export type ArenaSentenceResult = {
  text: string;
  tokens: string[];
  acceptance: Acceptance;
  scoreDelta: number;
  suggestions: Suggestion[];
};

export type ScoreBreakdown = {
  sentences: ArenaSentenceResult[];
  sumSentenceScores: number;
  timeBonus: number;
  hintPenalty: number;
  comboMultiplier: number;
  finalScore: number;
};
