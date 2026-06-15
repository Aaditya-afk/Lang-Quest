"use client";

import React from "react";
import type { S2CEvent, C2SEvent } from "@/types/ws";

export type SocketContextValue = {
  status: "disconnected" | "connecting" | "connected";
  connect: (url?: string) => void;
  disconnect: () => void;
  send: (data: C2SEvent | unknown) => void;
  join: (roomId: string, name?: string) => void;
  leave: () => void;
  addListener: (fn: (msg: S2CEvent) => void) => void;
  removeListener: (fn: (msg: S2CEvent) => void) => void;
  lastMessageAt: number | null;
  sendReliable: (data: C2SEvent & Record<string, any>, opts?: { timeoutMs?: number; maxRetries?: number }) => Promise<void>;
  name: string | null;
  setName: (name: string) => void;
  banner: { text: string; level: "info" | "error" } | null;
  clearBanner: () => void;
};

const SocketContext = React.createContext<SocketContextValue | null>(null);

export function useSocket() {
  const ctx = React.useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used within <SocketProvider>");
  return ctx;
}

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const wsRef = React.useRef<WebSocket | null>(null);
  const [status, setStatus] = React.useState<SocketContextValue["status"]>(
    "disconnected"
  );
  const roomRef = React.useRef<string | null>(null);
  const nameRef = React.useRef<string | null>(null);
  const [name, setNameState] = React.useState<string | null>(null);
  const listenersRef = React.useRef(new Set<(msg: S2CEvent) => void>());
  const [lastMessageAt, setLastMessageAt] = React.useState<number | null>(null);
  const urlRef = React.useRef("");
  const reconnectAttemptsRef = React.useRef(0);
  const reconnectTimerRef = React.useRef<number | null>(null);
  const heartbeatTimerRef = React.useRef<number | null>(null);
  const pendingAcksRef = React.useRef(new Map<string, { resolve: () => void; reject: (e: any) => void; retry: number; timeout: number; base: any; acked?: boolean; resolveTimer?: number }>());
  const tokenRef = React.useRef<string | null>(null);
  const [banner, setBanner] = React.useState<{ text: string; level: "info" | "error" } | null>(null);

  const getApiBase = React.useCallback((): string => {
    const envApi = (process as any)?.env?.NEXT_PUBLIC_API_URL as string | undefined;
    if (envApi && typeof envApi === "string") return envApi.replace(/\/$/, "");
    if (typeof window !== "undefined") {
      // default to same host over http(s); fallback to localhost:8000 in dev
      const loc = window.location;
      const isDevFrontend = (() => { const p = Number(loc.port || ""); return !isNaN(p) && p >= 3000 && p < 4000; })();
      const port = isDevFrontend ? 8000 : (loc.port ? Number(loc.port) : (loc.protocol === "https:" ? 443 : 80));
      const base = `${loc.protocol.startsWith("https") ? "https" : "http"}://${loc.hostname}${port ? `:${port}` : ""}`;
      return base;
    }
    return "http://127.0.0.1:8000";
  }, []);

  // auto-clear banner after 4s
  React.useEffect(() => {
    if (!banner) return;
    const id = window.setTimeout(() => setBanner(null), 4000);
    return () => window.clearTimeout(id);
  }, [banner]);

  const getWsBase = React.useCallback((): string => {
    const envWs = (process as any)?.env?.NEXT_PUBLIC_WS_URL as string | undefined;
    if (envWs && typeof envWs === "string") return envWs.replace(/\/$/, "");
    if (typeof window !== "undefined") {
      const loc = window.location;
      const proto = loc.protocol === "https:" ? "wss" : "ws";
      const isDevFrontend = (() => { const p = Number(loc.port || ""); return !isNaN(p) && p >= 3000 && p < 4000; })();
      const port = isDevFrontend ? 8000 : (loc.port ? Number(loc.port) : (loc.protocol === "https:" ? 443 : 80));
      return `${proto}://${loc.hostname}${port ? `:${port}` : ""}`;
    }
    return "ws://127.0.0.1:8000";
  }, []);

  const resolveToken = React.useCallback(async (username: string | null): Promise<string | null> => {
    // try cache
    try {
      const cached = typeof window !== "undefined" ? window.localStorage.getItem("lq_token") : null;
      if (cached) {
        tokenRef.current = cached;
        return cached;
      }
    } catch {}
    // fetch a fresh token
    try {
      const apiBase = getApiBase();
      const res = await fetch(`${apiBase}/auth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username || "guest" })
      });
      if (!res.ok) throw new Error("token_http_" + res.status);
      const data = await res.json();
      const tok: string | undefined = data?.token;
      if (tok) {
        tokenRef.current = tok;
        try { if (typeof window !== "undefined") window.localStorage.setItem("lq_token", tok); } catch {}
        return tok;
      }
    } catch (e) {
      console.warn("[WS] token fetch failed; proceeding without token", e);
    }
    return null;
  }, [getApiBase]);

  const getTokenExpMs = React.useCallback((tok: string | null): number | null => {
    if (!tok) return null;
    try {
      const parts = tok.split(".");
      if (parts.length !== 3) return null;
      const payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      const exp = typeof payload?.exp === "number" ? payload.exp : null;
      return exp ? exp * 1000 : null;
    } catch {
      return null;
    }
  }, []);

  const connect = React.useCallback((url?: string) => {
    if (wsRef.current && (wsRef.current.readyState === 0 || wsRef.current.readyState === 1)) return;
    const base = url ?? `${getWsBase()}/ws`;
    urlRef.current = base;
    setStatus("connecting");
    const openSocket = (finalUrl: string) => {
      let ws: WebSocket;
      try {
        ws = new WebSocket(finalUrl);
      } catch (e) {
        console.error("[WS] new WebSocket failed", { error: e, url: finalUrl });
        setBanner({ text: "WebSocket error. Reconnecting…", level: "error" });
        setStatus("disconnected");
        return;
      }
      wsRef.current = ws;
      ws.onopen = () => {
        console.info("[WS] open", { url });
        setStatus("connected");
        // auto-join lobby
        const targetRoom = roomRef.current ?? "lobby";
        ws.send(JSON.stringify({ type: "join", room: targetRoom, name: nameRef.current ?? "" }));
        // reset reconnect
        reconnectAttemptsRef.current = 0;
        // start heartbeat watchdog
        if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = window.setInterval(() => {
          const last = lastMessageAt ?? 0;
          const age = Date.now() - last;
          if (age > 30000) {
            console.warn("[WS] heartbeat stale >30s, closing to reconnect");
            ws.close();
          } else if (age > 10000) {
            console.debug("[WS] heartbeat ping", { age });
            ws.send(JSON.stringify({ type: "ping", t: Date.now() }));
          }
        }, 5000) as unknown as number;
      };
      // Helper: describe close event for user-friendly banner
      const closeDescription = (ev: CloseEvent): { text: string; level: "info" | "error" } => {
        const urlStr = urlRef.current || "server";
        switch (ev.code) {
          case 1000: return { text: "Connection closed", level: "info" };
          case 1001: return { text: "Server went away. Reconnecting…", level: "error" };
          case 1006: return { text: `Cannot reach ${urlStr}. Check backend and network.`, level: "error" };
          case 1009: return { text: "Message too large • consider reducing payload", level: "error" };
          case 1011: return { text: "Server encountered an error. Reconnecting…", level: "error" };
          default: {
            const reason = ev.reason ? ` (${ev.reason})` : "";
            return { text: `Disconnected [${ev.code}]${reason}. Reconnecting…`, level: "error" };
          }
        }
      };

      ws.onclose = (ev) => {
        console.warn("[WS] close", { code: ev.code, reason: ev.reason });
        setStatus("disconnected");
        // clear heartbeat
        if (heartbeatTimerRef.current) { window.clearInterval(heartbeatTimerRef.current); heartbeatTimerRef.current = null; }
        // If auth-related close (policy violation / auth), clear token and try immediate reconnect
        if (ev.code === 1008) {
          // surface a brief UI notice via listeners
          try {
            const notice: any = { type: "error", payload: { message: "Auth refreshed. Reconnecting…", code: 1008 } };
            listenersRef.current.forEach((fn) => { try { fn(notice); } catch {} });
          } catch {}
          setBanner({ text: "Auth refreshed. Reconnecting…", level: "info" });
          try { if (typeof window !== "undefined") window.localStorage.removeItem("lq_token"); } catch {}
          tokenRef.current = null;
          reconnectAttemptsRef.current = 0;
          if (!reconnectTimerRef.current) {
            reconnectTimerRef.current = window.setTimeout(() => {
              reconnectTimerRef.current = null;
              connect(urlRef.current);
            }, 0) as unknown as number;
          }
          return;
        }
        // For other close codes, surface a helpful banner
        try {
          const desc = closeDescription(ev);
          setBanner(desc);
        } catch {}
        // schedule reconnect with backoff
        if (!reconnectTimerRef.current) {
          const attempt = reconnectAttemptsRef.current++;
          const baseDelay = Math.min(30000, 1000 * Math.pow(2, attempt));
          const jitter = Math.floor(Math.random() * 250);
          const delay = baseDelay + jitter;
          console.info("[WS] reconnecting", { attempt, delay });
          reconnectTimerRef.current = window.setTimeout(() => {
            reconnectTimerRef.current = null;
            connect(urlRef.current);
          }, delay) as unknown as number;
        }
      };
      ws.onerror = (e) => {
        try {
          const rs = ws.readyState;
          console.error("[WS] error", { event: e, url: (ws as any)?.url, readyState: rs });
          if (rs === WebSocket.CLOSED) {
            setBanner({ text: `Cannot connect to ${urlRef.current || "server"}. Is the backend running?`, level: "error" });
          } else {
            setBanner({ text: "WebSocket error. Reconnecting…", level: "error" });
          }
        } catch {
          setBanner({ text: "WebSocket error. Reconnecting…", level: "error" });
          console.error("[WS] error", e);
        }
        setStatus("disconnected");
      };
      ws.onmessage = (ev) => {
        try {
          const msg: S2CEvent = JSON.parse(ev.data);
          setLastMessageAt(Date.now());
          console.debug("[WS] message", msg);
          if (msg?.type === "ping") {
            ws.send(JSON.stringify({ type: "ping", t: Date.now() }));
          }
          if ((msg as any)?.type === "error") {
            const p: any = (msg as any)?.payload || {};
            let text = p?.message || p?.reason || "An error occurred";
            if (p?.reason === "payload_too_large") {
              const limit = typeof p?.limit === "number" ? p.limit : 4096;
              text = `Message too large • max ${limit} bytes`;
            }
            if (p?.reason === "rate_limited") {
              const scope = p?.scope ? String(p.scope) : "action";
              const retry = typeof p?.retry_after === "number" ? p.retry_after : undefined;
              text = `Rate limited: ${scope}${typeof retry === "number" ? ` • retry in ${retry}s` : ""}`;
            }
            setBanner({ text: String(text), level: "error" });
            // correlate with pending reliable send if id present
            const errId = (p && (p.id ?? (msg as any)?.id)) as string | undefined;
            if (errId && pendingAcksRef.current.has(String(errId))) {
              const pending = pendingAcksRef.current.get(String(errId))!;
              if (pending.resolveTimer) { window.clearTimeout(pending.resolveTimer); }
              window.clearTimeout(pending.timeout);
              pending.reject(new Error(text));
              pendingAcksRef.current.delete(String(errId));
            }
          }
          if (msg?.type === "ack" && (msg as any)?.payload?.id) {
            const id = String((msg as any).payload.id);
            const pending = pendingAcksRef.current.get(id);
            if (pending) {
              console.debug("[WS] ack received", { id });
              // Don't resolve immediately; allow a short window for an error to arrive
              window.clearTimeout(pending.timeout);
              pending.acked = true;
              pending.resolveTimer = window.setTimeout(() => {
                // if still pending after grace window, resolve
                const still = pendingAcksRef.current.get(id);
                if (still) {
                  still.resolve();
                  pendingAcksRef.current.delete(id);
                }
              }, 200) as unknown as number;
            }
          }
          // fan out to listeners
          listenersRef.current.forEach((fn) => {
            try { fn(msg); } catch {}
          });
          // TODO: route events into state/store
        } catch (err) {
          console.error("[WS] parse error", err);
        }
      };
    };
    // resolve token (cached or fetched), then open socket with ?token=...
    (async () => {
      let finalUrl = base;
      try {
        const tok = tokenRef.current ?? (typeof window !== "undefined" ? window.localStorage.getItem("lq_token") : null) ?? await resolveToken(nameRef.current);
        if (tok) {
          finalUrl = base.includes("?") ? `${base}&token=${encodeURIComponent(tok)}` : `${base}?token=${encodeURIComponent(tok)}`;
        }
      } catch {}
      openSocket(finalUrl);
    })();
  }, [lastMessageAt, resolveToken, getWsBase]);

  const disconnect = React.useCallback(() => {
    wsRef.current?.close();
    wsRef.current = null;
    setStatus("disconnected");
    if (heartbeatTimerRef.current) { window.clearInterval(heartbeatTimerRef.current); heartbeatTimerRef.current = null; }
    if (reconnectTimerRef.current) { window.clearTimeout(reconnectTimerRef.current); reconnectTimerRef.current = null; }
  }, []);

  const send = React.useCallback((data: unknown) => {
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  const join = React.useCallback((roomId: string, name?: string) => {
    roomRef.current = roomId;
    if (name !== undefined) nameRef.current = name;
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: "join", room: roomId, name: nameRef.current ?? "" }));
    }
  }, []);

  const leave = React.useCallback(() => {
    roomRef.current = null;
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify({ type: "leave" }));
    }
  }, []);

  // nickname helpers
  React.useEffect(() => {
    try {
      const saved = typeof window !== "undefined" ? window.localStorage.getItem("lq_nickname") : null;
      if (saved) {
        nameRef.current = saved;
        setNameState(saved);
      }
    } catch {}
  }, []);

  const setName = React.useCallback((newName: string) => {
    nameRef.current = newName;
    setNameState(newName);
    try { if (typeof window !== "undefined") window.localStorage.setItem("lq_nickname", newName); } catch {}
    // if connected and in a room, re-send join with the same room to announce
    if (wsRef.current && wsRef.current.readyState === 1 && roomRef.current) {
      wsRef.current.send(JSON.stringify({ type: "join", room: roomRef.current, name: newName }));
    }
    // refresh token for new identity for subsequent connects
    (async () => {
      try {
        const tok = await resolveToken(newName);
        if (tok && typeof window !== "undefined") window.localStorage.setItem("lq_token", tok);
      } catch {}
    })();
  }, []);

  const addListener = React.useCallback((fn: (msg: any) => void) => {
    listenersRef.current.add(fn);
  }, []);

  const removeListener = React.useCallback((fn: (msg: any) => void) => {
    listenersRef.current.delete(fn);
  }, []);

  // Reliable send with ACK/retry
  const sendReliable = React.useCallback(async (base: C2SEvent & Record<string, any>, opts?: { timeoutMs?: number; maxRetries?: number }) => {
    const timeoutMs = opts?.timeoutMs ?? 3000;
    const maxRetries = opts?.maxRetries ?? 2;
    const id = crypto.randomUUID();
    const attemptSend = (retry: number) => {
      console.debug("[WS] sendReliable attempt", { id, retry });
      try {
        wsRef.current?.send(JSON.stringify({ ...base, id }));
      } catch (e) {
        console.error("[WS] sendReliable send failed", { id, retry, error: e });
        return;
      }
      const t = window.setTimeout(() => {
        if (retry >= maxRetries) {
          pendingAcksRef.current.delete(id);
          throw new Error("ACK timeout");
        }
        console.warn("[WS] sendReliable timeout -> retry", { id, retry, maxRetries });
        try {
          wsRef.current?.send(JSON.stringify({ ...base, id }));
        } catch {}
        const backoff = Math.min(1000 * Math.pow(2, retry), 4000);
        window.setTimeout(() => {
          console.debug("[WS] sendReliable retry", { id, nextRetry: retry + 1 });
          attemptSend(retry + 1);
        }, backoff) as unknown as number;
      }, timeoutMs) as unknown as number;
      pendingAcksRef.current.set(id, { resolve: () => {}, reject: () => {}, retry, timeout: t, base, acked: false });
    };
    attemptSend(0);
    return new Promise<void>((resolve, reject) => {
      const pending = pendingAcksRef.current.get(id);
      if (pending) {
        pending.resolve = resolve;
        pending.reject = reject;
      }
    });
  }, []);

  const clearBanner = React.useCallback(() => setBanner(null), []);
  const value: SocketContextValue = { status, connect, disconnect, send, join, leave, addListener, removeListener, lastMessageAt, sendReliable, name, setName, banner, clearBanner };
  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}
