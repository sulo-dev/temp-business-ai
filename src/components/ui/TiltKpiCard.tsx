// src/components/ui/TiltKpiCard.tsx
"use client";

import React, { useRef } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";

export type KpiAccentTone = "flame" | "amber" | "navy";

interface TiltKpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  trendLabel?: string;
  trendPositive?: boolean;
  icon3D?: React.ReactNode;
  accentTone?: KpiAccentTone;
  className?: string;
}

const ICON_TONE_CLASSES: Record<KpiAccentTone, string> = {
  flame: "from-sulo-flame/20 to-sulo-amber/20 text-sulo-flame",
  amber: "from-sulo-amber/25 to-sulo-tangerine/15 text-sulo-navy",
  navy: "from-sulo-navy/15 to-sulo-navy/5 text-sulo-navy",
};

export function TiltKpiCard({
  title,
  value,
  subtitle = "dibanding periode lalu",
  trendLabel,
  trendPositive = true,
  icon3D,
  accentTone = "flame",
  className = "",
}: TiltKpiCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const springConfig = { stiffness: 280, damping: 24, mass: 0.5 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [4, -4]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-4, 4]);

  const glareBackground = useMotionTemplate`radial-gradient(260px circle at ${glareX}% ${glareY}%, rgba(255, 255, 255, 0.75), rgba(255, 159, 3, 0.14) 45%, transparent 80%)`;

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    mouseX.set(relX - 0.5);
    mouseY.set(relY - 0.5);
    glareX.set(relX * 100);
    glareY.set(relY * 100);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    glareX.set(50);
    glareY.set(50);
  };

  return (
    <div style={{ perspective: 1000 }} className={`w-full ${className}`}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          prefersReducedMotion
            ? undefined
            : { rotateX, rotateY, transformStyle: "preserve-3d" }
        }
        className="glass-tier-2 group relative rounded-3xl p-5 transition-shadow duration-300 hover:shadow-glass-elevated"
      >
        {!prefersReducedMotion && (
          <motion.div
            aria-hidden="true"
            style={{ background: glareBackground }}
            className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        )}

        <div
          style={prefersReducedMotion ? undefined : { transform: "translateZ(18px)" }}
          className="relative z-10 flex items-start justify-between gap-4"
        >
          <div className="min-w-0 space-y-1.5">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-sulo-navy/60">
              {title}
            </p>
            <h3 className="tabular-currency truncate text-2xl font-bold tracking-tight text-sulo-navy sm:text-[26px]">
              {value}
            </h3>
          </div>

          {icon3D && (
            <div
              className={`bg-linear-to-br flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/85 shadow-sm ${ICON_TONE_CLASSES[accentTone]}`}
            >
              {icon3D}
            </div>
          )}
        </div>

        {trendLabel && (
          <div
            style={prefersReducedMotion ? undefined : { transform: "translateZ(12px)" }}
            className="relative z-10 mt-4 flex items-center gap-2 border-t border-sulo-navy/10 pt-3 text-xs"
          >
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 font-semibold ${
                trendPositive
                  ? "bg-emerald-500/15 text-emerald-800"
                  : "bg-sulo-flame/15 text-sulo-flame"
              }`}
            >
              {trendLabel}
            </span>
            <span className="truncate text-sulo-navy/55">{subtitle}</span>
          </div>
        )}
      </motion.div>
    </div>
  );
}