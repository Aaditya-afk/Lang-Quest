"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/arena", label: "Arena" },
  { href: "/lobby", label: "Lobby" },
  { href: "/shadow", label: "Shadow" },
  { href: "/tools/corrector", label: "Corrector" },
];

export default function NeonNavbar() {
  const pathname = usePathname() || "/";

  return (
    <header className="nav-glass fixed inset-x-0 top-0 z-40">
      <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 focus-neon">
          <div className="w-8 h-8 grid place-items-center rounded-lg bg-[rgba(34,211,238,.12)] border border-[rgba(255,255,255,.08)]">
            <span className="text-[color:var(--color-neon)]">⚡</span>
          </div>
          <span className="logo-glow font-[var(--font-orbitron)] text-lg tracking-wider">LangQuest</span>
        </Link>
        <nav className="hidden sm:flex items-center gap-6 text-sm">
          {links.map((l) => {
            const active = pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href));
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`neon-link focus-neon ${active ? "text-[color:var(--color-neon)]" : ""}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
