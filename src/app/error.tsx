// src/app/error.tsx
"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  RefreshCw,
  ArrowLeft,
  LayoutGrid,
  Flame,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { ROLE_METADATA } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalErrorBoundary({ error, reset }: GlobalErrorProps) {
  const { activeRole, settings } = useBusinessStore();
  const roleMeta = ROLE_METADATA[activeRole];

  useEffect(() => {
    console.error("[SULO Error Boundary]:", error);
  }, [error]);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-orange-50/35 to-slate-100 px-4 py-12 text-sulo-navy">
      {/* Ambient Light Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-sulo-flame/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-sulo-navy/10 blur-3xl"
      />

      <GlassCard
        variant="card"
        aiHighlight
        className="relative z-10 w-full max-w-xl p-6 text-center sm:p-8"
      >
        {/* Brand Header */}
        <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-sulo-navy/10 bg-white/85 px-3.5 py-1.5 text-xs font-bold text-sulo-navy">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-sulo-flame to-sulo-amber text-white">
            <Flame className="h-3 w-3" />
          </span>
          <span>{settings.businessName}</span>
          <span className="text-sulo-navy/30">•</span>
          <span className="font-mono text-[10px] font-extrabold text-sulo-flame">
            RECOVERY MODE
          </span>
        </div>

        {/* Error Icon */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-sulo-flame/15 text-sulo-flame">
          <AlertOctagon className="h-8 w-8" />
        </div>

        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-sulo-navy sm:text-3xl">
          Terjadi Kendala Saat Memuat Halaman
        </h1>

        <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-sulo-navy/70 sm:text-sm">
          Komponen mengalami gangguan eksekusi sementara. Data sesi dan transaksi Anda di memori tetap aman. Silakan muat ulang tampilan atau kembali ke dashboard utama.
        </p>

        {/* Kotak Diagnostik Ringkas */}
        <div className="mt-5 rounded-2xl border border-sulo-flame/20 bg-white/85 p-3.5 text-left text-xs">
          <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/55">
            <span>Detail Diagnostik</span>
            {error.digest && (
              <span className="font-mono text-sulo-flame">ID: {error.digest}</span>
            )}
          </div>
          <p className="mt-1 break-words font-mono text-[11px] font-semibold text-sulo-navy/85">
            {error.message || "Kesalahan tak terduga pada komponen antarmuka."}
          </p>
        </div>

        {/* Tombol Aksi Pemulihan */}
        <div className="mt-7 flex flex-col justify-center gap-2.5 sm:flex-row">
          <FlameButton
            type="button"
            variant="primary"
            size="md"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={() => reset()}
            className="w-full sm:w-auto"
          >
            Coba Muat Ulang
          </FlameButton>

          <Link href={roleMeta.basePath} className="w-full sm:w-auto">
            <FlameButton
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              className="w-full"
            >
              Dashboard {roleMeta.shortTitle}
            </FlameButton>
          </Link>
        </div>

        <div className="mt-4">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sulo-navy/65 transition hover:text-sulo-flame"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Kembali ke Portal Pemilihan Peran (/)</span>
          </Link>
        </div>
      </GlassCard>
    </div>
  );
}