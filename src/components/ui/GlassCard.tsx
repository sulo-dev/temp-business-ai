// src/components/ui/GlassCard.tsx
"use client";

import React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";

export type GlassVariant = "sidebar" | "card" | "elevated" | "operational";

interface GlassCardProps extends HTMLMotionProps<"div"> {
  variant?: GlassVariant;
  aiHighlight?: boolean;
  disableEntrance?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<GlassVariant, string> = {
  sidebar: "glass-tier-1",
  card: "glass-tier-2 rounded-3xl",
  elevated: "glass-tier-3 rounded-3xl",
  operational: "glass-operational rounded-2xl",
};

export function GlassCard({
  variant = "card",
  aiHighlight = false,
  disableEntrance = false,
  className = "",
  children,
  ...props
}: GlassCardProps) {
  const prefersReducedMotion = useReducedMotion();
  const skipAnimation = prefersReducedMotion || disableEntrance;

  const transitionConfig =
    variant === "operational"
      ? { duration: 0.14, ease: "easeOut" as const }
      : { type: "spring" as const, stiffness: 380, damping: 30 };

  return (
    <motion.div
      initial={skipAnimation ? false : { opacity: 0, y: 10 }}
      animate={skipAnimation ? undefined : { opacity: 1, y: 0 }}
      transition={skipAnimation ? undefined : transitionConfig}
      className={`relative overflow-hidden ${VARIANT_CLASSES[variant]} ${
        aiHighlight ? "ring-1 ring-sulo-tangerine/40" : ""
      } ${className}`}
      {...props}
    >
      {aiHighlight && (
        <div
          aria-hidden="true"
          className="bg-flame-gradient pointer-events-none absolute inset-x-0 top-0 h-[2.5px]"
        />
      )}
      {children}
    </motion.div>
  );
}