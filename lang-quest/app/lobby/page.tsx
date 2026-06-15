"use client";

import Link from "next/link";
import { listRooms } from "@/lib/content/rooms";

export default function LobbyPage() {
  const rooms = listRooms();
  return (
    <main className="min-h-dvh w-full flex flex-col items-center justify-start gap-6 p-8">
      <h1 className="text-3xl sm:text-4xl font-semibold">Lobby</h1>
      <p className="text-sm opacity-80 max-w-prose text-center">
        Pick a room to begin a co‑op quest. Real-time sync will be added via WebSockets.
      </p>
      <div className="grid sm:grid-cols-2 gap-4 w-full max-w-4xl">
        {rooms.map((r) => (
          <Link key={r.id} href={`/rooms/${r.id}`} className="border rounded-md p-4 hover:bg-black/[.03] dark:hover:bg-white/[.04]">
            <div className="text-lg font-medium">{r.title}</div>
            <div className="text-sm opacity-70">NPC: {r.scene.npc.name}</div>
            <div className="text-xs opacity-60 mt-1 line-clamp-2">{r.scene.setting}</div>
          </Link>
        ))}
      </div>
      <Link className="underline opacity-75 hover:opacity-100" href="/">Back home</Link>
    </main>
  );
}
