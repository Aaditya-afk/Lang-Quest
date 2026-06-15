"use client";

import React from "react";
import { motion } from "framer-motion";

export type NeonButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  intent?: "primary" | "amber" | "danger" | "success";
};

export default function NeonButton({ intent = "primary", className = "", children, ...rest }: NeonButtonProps) {
  const intentClass =
    intent === "amber" ? "text-[color:var(--color-amber)]" :
    intent === "danger" ? "text-[color:var(--color-danger)]" :
    intent === "success" ? "text-[color:var(--color-success)]" :
    "text-[color:var(--color-neon)]";

  return (
    <motion.button
      whileHover={{ scale: 1.03 }}
      whileTap={{ scale: 0.98 }}
      className={`soft-panel neon-border rounded-2xl px-3 py-2 text-sm ${intentClass} ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
