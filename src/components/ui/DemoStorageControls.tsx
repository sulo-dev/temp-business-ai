// src/components/ui/DemoStorageControls.tsx
"use client";

import React, { useState } from "react";
import { RotateCcw, Database, CheckCircle2 } from "lucide-react";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

export function DemoStorageControls() {
  const { resetDemoData, isStoreHydrated } = useBusinessStore();
  const [confirming, setConfirming] = useState(false);
  const [justReset, setJustReset] = useState(false);

  const handleConfirmReset = () => {
    resetDemoData();
    setConfirming(false);
    setJustReset(true);
    setTimeout(() => setJustReset(false), 3000);
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-sulo-navy/10 bg-white/85 px-2.5 py-1.5 text-[11px] font-bold text-sulo-navy/75">
        <Database className="h-3.5 w-3.5 text-emerald-600" />
        <span>
          {justReset
            ? "Data demo dipulihkan"
            : isStoreHydrated
            ? "Auto-Save Lokal Aktif"
            : "Memuat State..."}
        </span>
      </span>

      {justReset ? (
        <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-[11px] font-extrabold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Reset Berhasil</span>
        </span>
      ) : confirming ? (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleConfirmReset}
            className="rounded-xl bg-sulo-flame px-3 py-1.5 text-[11px] font-extrabold text-white shadow-xs transition hover:opacity-95"
          >
            Ya, Reset Sekarang
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="rounded-xl border border-sulo-navy/15 bg-white px-2.5 py-1.5 text-[11px] font-bold text-sulo-navy hover:bg-sulo-navy/5"
          >
            Batal
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-sulo-navy/15 bg-white px-3 py-1.5 text-[11px] font-bold text-sulo-navy transition hover:border-sulo-flame/50 hover:text-sulo-flame"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset Data Demo</span>
        </button>
      )}
    </div>
  );
}