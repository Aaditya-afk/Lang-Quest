"use client";

import React from "react";
import { motion } from "framer-motion";

export default function GlowCard({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.2 }}
      className={`soft-panel neon-border rounded-2xl p-4 ${className}`}
    >
      {children}
    </motion.div>
  );
}
