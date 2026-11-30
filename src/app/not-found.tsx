// src/app/not-found.tsx
"use client";

import React from "react";
import Link from "next/link";
import {
  Flame,
  Compass,
  ArrowLeft,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { ROLE_METADATA } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

export default function GlobalNotFoundPage() {
  const { activeRole, settings } = useBusinessStore();
  const roleMeta = ROLE_METADATA[activeRole];

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-slate-50 via-orange-50/35 to-slate-100 px-4 py-12 text-sulo-navy">
      {/* Ambient Glassmorphism Light Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-sulo-navy/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 right-0 h-96 w-96 rounded-full bg-sulo-flame/10 blur-3xl"
      />

      <GlassCard
        variant="card"
        aiHighlight
        className="relative z-10 w-full max-w-xl p-6 text-center sm:p-8"
      >
        {/* Brand Badge */}
        <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-sulo-navy/10 bg-white/85 px-3.5 py-1.5 text-xs font-bold text-sulo-navy shadow-2xs">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-sulo-flame to-sulo-amber text-white">
            <Flame className="h-3 w-3" />
          </span>
          <span>{settings.businessName}</span>
          <span className="text-sulo-navy/30">•</span>
          <span className="font-mono text-[10px] font-extrabold text-sulo-flame">
            SULO OS
          </span>
        </div>

        {/* 404 Visual Indicator */}
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-sulo-navy to-[#032d85] text-sulo-amber shadow-lg shadow-sulo-navy/20">
          <Compass className="h-8 w-8" />
        </div>

        <p className="mt-5 font-mono text-xs font-extrabold uppercase tracking-widest text-sulo-flame">
          Error 404 — Rute Tidak Ditemukan
        </p>

        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-sulo-navy sm:text-3xl">
          Halaman Tidak Tersedia di Workspace
        </h1>

        <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-sulo-navy/70 sm:text-sm">
          Alamat URL yang Anda buka tidak terdaftar atau telah dipindahkan. Gunakan tombol di bawah untuk kembali ke ruang kerja aktif Anda.
        </p>

        {/* Info Sesi Peran Aktif */}
        <div className="mx-auto mt-5 inline-flex items-center gap-2 rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2 text-xs">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span className="text-sulo-navy/70">Sesi Aktif:</span>
          <strong className="font-extrabold text-sulo-navy">
            {roleMeta.label}
          </strong>
          <span className="rounded bg-sulo-navy/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sulo-navy">
            {roleMeta.basePath}
          </span>
        </div>

        {/* Tombol Navigasi Pemulihan */}
        <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href={roleMeta.basePath} className="w-full sm:w-auto">
            <FlameButton
              type="button"
              variant="primary"
              size="md"
              leftIcon={<ArrowLeft className="h-4 w-4" />}
              className="w-full"
            >
              Dashboard {roleMeta.shortTitle}
            </FlameButton>
          </Link>

          <Link href="/" className="w-full sm:w-auto">
            <FlameButton
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<LayoutGrid className="h-4 w-4" />}
              className="w-full"
            >
              Portal Pemilihan Peran
            </FlameButton>
          </Link>
        </div>
      </GlassCard>
    </div>
  );
}