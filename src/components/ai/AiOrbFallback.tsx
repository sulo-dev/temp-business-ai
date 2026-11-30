// src/components/ai/AiOrbFallback.tsx
"use client";

import React from "react";
import { Sparkles } from "lucide-react";

export type AiOrbState = "IDLE" | "THINKING" | "ACTION_READY" | "SPEAKING";

interface AiOrbFallbackProps {
  state: AiOrbState;
  size?: number;
}

export function AiOrbFallback({ state, size = 148 }: AiOrbFallbackProps) {
  const pulseClass =
    state === "THINKING"
      ? "animate-spin duration-3000"
      : state === "SPEAKING" || state === "ACTION_READY"
      ? "animate-pulse"
      : "";

  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center select-none"
      aria-hidden="true"
    >
      {/* Halo Luar */}
      <div
        className={`absolute inset-1 rounded-full bg-gradient-to-tr from-sulo-navy via-sulo-flame to-sulo-amber opacity-30 blur-xl transition-all duration-500 ${
          state === "THINKING" ? "scale-110 opacity-50" : "scale-100"
        }`}
      />

      {/* Cincin Orbit */}
      <div
        className={`absolute inset-2 rounded-full border-2 border-dashed border-sulo-tangerine/45 ${pulseClass}`}
      />

      {/* Inti Orb Glassmorphism */}
      <div className="relative flex h-[74%] w-[74%] items-center justify-center rounded-full border border-white/40 bg-gradient-to-br from-sulo-navy via-[#0a2f7a] to-sulo-flame shadow-lg shadow-sulo-flame/30">
        <div className="absolute inset-1.5 rounded-full bg-gradient-to-tr from-transparent via-white/10 to-sulo-amber/35" />
        <Sparkles
          className={`relative z-10 h-7 w-7 text-sulo-amber transition-transform duration-300 ${
            state === "THINKING" ? "scale-125" : "scale-100"
          }`}
        />
      </div>
    </div>
  );
}