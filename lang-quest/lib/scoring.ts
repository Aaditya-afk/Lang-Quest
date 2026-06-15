import type { ArenaSentenceResult, ScoreBreakdown } from "@/types/arena";

export function computeFinalScore(args: {
  sentences: ArenaSentenceResult[];
  roundRemainingSeconds: number;
  roundTotalSeconds: number;
  hintsUsed: number;
  comboMultiplier: number; // capped externally at ×2.0
}): ScoreBreakdown {
  const sumSentenceScores = args.sentences.reduce((a, s) => a + s.scoreDelta, 0);
  const timeBonus = Math.floor(((args.roundRemainingSeconds / Math.max(1, args.roundTotalSeconds)) * 0.25) * sumSentenceScores);
  const hintPenalty = 10 * args.hintsUsed;
  const base = sumSentenceScores + timeBonus - hintPenalty;
  const finalScore = Math.max(0, Math.floor(base * args.comboMultiplier));
  return {
    sentences: args.sentences,
    sumSentenceScores,
    timeBonus,
    hintPenalty,
    comboMultiplier: args.comboMultiplier,
    finalScore,
  };
}
