"use client";
import React from "react";

type Msg =
  | { type: "score"; delta: number; score: number; combo: number; ts: number }
  | { type: "miss"; ts: number }
  | { type: "finish"; score: number; combo: number; ts: number }
  | { type: "shadow_reward"; bonus: number; boost: number; ts: number };

type Ctx = { ping?: number; broadcast: (m: Msg) => void };

export function useArenaWS(roomId?: string): Ctx {
  const [ping, setPing] = React.useState<number | undefined>(undefined);
  const wsRef = React.useRef<WebSocket | null>(null);
  const url = typeof window !== "undefined" ? process.env.NEXT_PUBLIC_WS_URL : undefined;

  React.useEffect(() => {
    if (!url || !roomId) return; // offline mode
    const ws = new WebSocket(`${url.replace(/^http/, "ws")}/ws`);
    wsRef.current = ws;
    let latencyTimer: any;
    ws.onopen = () => {
      const sendPing = () => {
        const t = Date.now();
        ws.send(JSON.stringify({ type: "ping", t }));
        latencyTimer = setTimeout(sendPing, 5000);
      };
      sendPing();
    };
    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data?.type === "pong") {
          const t = data?.payload?.t;
          if (typeof t === "number") setPing(Date.now() - t);
        }
      } catch {}
    };
    ws.onclose = () => { if (latencyTimer) clearTimeout(latencyTimer); };
    return () => { if (latencyTimer) clearTimeout(latencyTimer); ws.close(); };
  }, [url, roomId]);

  const broadcast = React.useCallback((m: Msg) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(m));
    }
    // offline: no-op
  }, []);

  return { ping, broadcast };
}
