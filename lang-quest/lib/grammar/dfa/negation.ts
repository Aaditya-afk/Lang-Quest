export function checkNegation(tokens: string[]) {
  // Shapes: do/does + not + V(base); BE + not + NP/Adj
  for (let i = 0; i < tokens.length - 2; i++) {
    const a = tokens[i];
    const b = tokens[i + 1];
    const c = tokens[i + 2];
    if ((a === "do" || a === "does") && (b === "not" || b === "n't")) {
      // Following verb should be base (not -s)
      if (/(s|es)$/.test(c)) {
        return { ok: false, nearMiss: true, hint: `use base form after '${a} not': '${c.replace(/(es|s)$/,'')}'` };
      }
    }
    if (["am","is","are","was","were"].includes(a) && (b === "not" || b === "n't")) {
      // ok form, accept
      return { ok: true };
    }
  }
  return { ok: true };
}
