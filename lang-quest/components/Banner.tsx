"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";

type BannerLevel = "info" | "danger" | "success";

export default function Banner({ text, level = "info" }: { text: string; level?: BannerLevel }) {
  const styles =
    level === "danger" ? "bg-[color:var(--color-danger)]/90 border-[color:var(--color-danger)]/60" :
    level === "success" ? "bg-[color:var(--color-success)]/90 border-[color:var(--color-success)]/60" :
    "bg-[color:var(--color-neon)]/90 border-[color:var(--color-neon)]/60 text-black";

  return (
    <AnimatePresence>
      {text && (
        <motion.div
          initial={{ y: -24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -24, opacity: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 32 }}
          className="fixed top-3 inset-x-0 z-50 flex justify-center"
          role="status"
          aria-live={level === "danger" ? "assertive" : "polite"}
        >
          <div className={`rounded-md px-3 py-2 text-sm border shadow-lg ${styles}`}>{text}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
