"use client";
import React from "react";

export type ASRState = {
  supported: boolean;
  listening: boolean;
  transcript: string;
  error?: string;
};

export function useASR() {
  const [state, setState] = React.useState<ASRState>({ supported: false, listening: false, transcript: "" });
  const recRef = React.useRef<any>(null);

  React.useEffect(() => {
    const w: any = typeof window !== "undefined" ? window : undefined;
    const SR = w?.webkitSpeechRecognition || w?.SpeechRecognition;
    if (SR) setState((s) => ({ ...s, supported: true }));
  }, []);

  const start = React.useCallback(() => {
    const w: any = typeof window !== "undefined" ? window : undefined;
    const SR = w?.webkitSpeechRecognition || w?.SpeechRecognition;
    if (!SR) { setState((s) => ({ ...s, error: "ASR not supported" })); return; }
    const rec = new SR();
    recRef.current = rec;
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (e: any) => {
      let txt = "";
      for (let i = e.resultIndex; i < e.results.length; i++) txt += e.results[i][0].transcript;
      setState((s) => ({ ...s, transcript: txt.toLowerCase().trim() }));
    };
    rec.onerror = (e: any) => setState((s) => ({ ...s, error: String(e?.error || "asr_error"), listening: false }));
    rec.onend = () => setState((s) => ({ ...s, listening: false }));
    setState((s) => ({ ...s, listening: true, error: undefined, transcript: "" }));
    rec.start();
  }, []);

  const stop = React.useCallback(() => { try { recRef.current?.stop(); } catch {} }, []);

  return { ...state, start, stop };
}
