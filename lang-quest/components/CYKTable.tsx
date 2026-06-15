"use client";

import React from "react";

export interface CYKTableProps {
  table: Array<Array<Set<string>>>;
  tokens: string[];
}

export default function CYKTable({ table, tokens }: CYKTableProps) {
  if (!table || table.length === 0) return null;
  const n = tokens.length;
  return (
    <div className="w-full overflow-auto">
      <div className="text-sm mb-2 opacity-70">CYK upper-triangular table</div>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(100px, 1fr))` }}>
        {Array.from({ length: n }).map((_, row) => (
          <React.Fragment key={row}>
            {Array.from({ length: n }).map((__, col) => {
              const i = row;
              const j = col;
              const isValidCell = j >= i;
              const cellSet = isValidCell ? table[i]?.[j] : undefined;
              const entries = cellSet ? Array.from(cellSet).sort() : [];
              return (
                <div
                  key={`${row}-${col}`}
                  className={`border p-2 min-h-[64px] text-xs ${isValidCell ? "bg-white/30 dark:bg-black/20" : "bg-transparent"}`}
                >
                  {isValidCell ? (
                    <div className="grid gap-1">
                      <div className="opacity-60">[{i},{j}]</div>
                      <div className="font-mono break-words">{entries.join(", ") || "—"}</div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      <div className="mt-2 text-xs opacity-70">Tokens: {tokens.join(" • ")}</div>
    </div>
  );
}
