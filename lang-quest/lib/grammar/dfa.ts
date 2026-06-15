export function subjectVerbAgreement(tokens: string[]): { ok: boolean; hint?: string } {
  // very small rule: she/he/it -> wants; I/you/they/we -> want
  const lower = tokens.map(t => t.toLowerCase());
  for (let i = 0; i < lower.length - 1; i++) {
    const a = lower[i];
    const b = lower[i + 1];
    if (["she", "he", "it"].includes(a) && b === "want") {
      return { ok: false, hint: "Use 'wants' with third-person singular (she/he/it)." };
    }
    if (["i", "you", "they", "we"].includes(a) && b === "wants") {
      return { ok: false, hint: "Use 'want' with I/you/they/we." };
    }
  }
  return { ok: true };
}
