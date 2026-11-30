// src/components/ai/AiReactiveOrb.tsx
"use client";

import React, { Suspense, lazy, useEffect, useState } from "react";
import { AiOrbFallback, type AiOrbState } from "./AiOrbFallback";

const LazyAiWebGLCanvas = lazy(() => import("./AiWebGLCanvas"));

interface AiReactiveOrbProps {
  state: AiOrbState;
  size?: number;
}

const STATE_LABELS: Record<
  AiOrbState,
  { badge: string; dotClass: string }
> = {
  IDLE: {
    badge: "Siap Menganalisis",
    dotClass: "bg-emerald-500",
  },
  THINKING: {
    badge: "Memproses Konteks RBAC...",
    dotClass: "bg-sulo-flame animate-ping",
  },
  ACTION_READY: {
    badge: "Menunggu Konfirmasi Aksi",
    dotClass: "bg-sulo-amber",
  },
  SPEAKING: {
    badge: "Menyajikan Insight",
    dotClass: "bg-sulo-tangerine",
  },
};

export function AiReactiveOrb({ state, size = 148 }: AiReactiveOrbProps) {
  const [useFallback, setUseFallback] = useState(true);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReducedMotion) {
      setUseFallback(true);
      return;
    }

    try {
      const testCanvas = document.createElement("canvas");
      const gl =
        testCanvas.getContext("webgl") ||
        testCanvas.getContext("experimental-webgl");
      setUseFallback(!gl);
    } catch {
      setUseFallback(true);
    }
  }, []);

  const statusMeta = STATE_LABELS[state];

  return (
    <div className="flex flex-col items-center">
      {useFallback ? (
        <AiOrbFallback state={state} size={size} />
      ) : (
        <Suspense fallback={<AiOrbFallback state={state} size={size} />}>
          <LazyAiWebGLCanvas
            state={state}
            size={size}
            onUnsupported={() => setUseFallback(true)}
          />
        </Suspense>
      )}

      <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-sulo-navy/10 bg-white/85 px-3 py-1 text-[11px] font-bold text-sulo-navy shadow-2xs">
        <span className={`h-2 w-2 rounded-full ${statusMeta.dotClass}`} />
        <span>{statusMeta.badge}</span>
      </div>
    </div>
  );
}