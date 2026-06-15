"use client";

import dynamic from "next/dynamic";

const ShadowMode3D = dynamic(() => import("@/components/ShadowMode3D.jsx"), { ssr: false });

export default function ShadowPage() {
  return (
    <main className="min-h-dvh w-full p-4" aria-label="Shadow Mode Screen">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-2xl sm:text-3xl font-semibold mb-3">Shadow Mode</h1>
        <p className="text-sm opacity-80 mb-4">Repeat-after-me practice with pitch/stress visualization and 3D avatar.</p>
        <ShadowMode3D />
      </div>
    </main>
  );
}
