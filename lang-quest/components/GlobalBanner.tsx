"use client";

import React from "react";
import { useSocket } from "@/providers/SocketProvider";

export default function GlobalBanner() {
  const { banner, clearBanner } = useSocket();
  if (!banner) return null;
  const color = banner.level === "error" ? "bg-red-600" : "bg-blue-600";
  return (
    <div className="pointer-events-none fixed inset-x-0 top-2 z-50 flex justify-center">
      <div
        className={`pointer-events-auto ${color} text-white shadow-md rounded px-3 py-2 text-sm`}
        onClick={clearBanner}
        role="status"
        aria-live="polite"
      >
        {banner.text}
      </div>
    </div>
  );
}
