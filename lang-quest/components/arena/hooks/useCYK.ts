"use client";
import React from "react";
import { cykParse } from "@/lib/grammar/cyk";
import cnf from "@/lib/grammar/cfg_cnf.json";

export function useCYK() {
  return React.useMemo(() => ({
    parse(tokens: string[]) {
      return cykParse(tokens, cnf as any);
    }
  }), []);
}
