"use client";

import Link from "next/link";
import { useSocket } from "@/providers/SocketProvider";

export default function HUD() {
  const { status, connect, disconnect, lastMessageAt, name } = useSocket();
  const color = status === "connected" ? "bg-green-500" : status === "connecting" ? "bg-yellow-500" : "bg-gray-400";
  const age = lastMessageAt ? Math.max(0, Math.floor((Date.now() - lastMessageAt) / 1000)) : null;
  return (
    <header className="w-full sticky top-0 z-40 border-b backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="mx-auto max-w-6xl px-4 h-14 flex items-center justify-between">
        <Link href="/" className="font-semibold tracking-tight">LangQuest</Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/lobby" className="opacity-80 hover:opacity-100">Lobby</Link>
          <Link href="/arena" className="opacity-80 hover:opacity-100">Arena</Link>
          <Link href="/shadow" className="opacity-80 hover:opacity-100">Shadow</Link>
          <Link href="/tools/corrector" className="opacity-80 hover:opacity-100">Corrector</Link>
          <div className="flex items-center gap-2 pl-3 ml-3 border-l">
            <span className={`inline-block w-2.5 h-2.5 rounded-full ${color}`} />
            <span className="opacity-70 capitalize">{status}</span>
            {status === "connected" && age !== null ? (
              <span className="opacity-60 text-xs">last msg: {age}s</span>
            ) : null}
            {typeof name === "string" && name.length > 0 ? (
              <span className="opacity-70 text-xs">you: <span className="font-medium">{name}</span></span>
            ) : null}
            {status !== "connected" ? (
              <button onClick={() => connect()} className="px-2 py-1 rounded border">Connect</button>
            ) : (
              <button onClick={() => disconnect()} className="px-2 py-1 rounded border">Disconnect</button>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
