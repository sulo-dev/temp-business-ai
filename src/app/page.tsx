// src/app/page.tsx
"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Flame,
  Crown,
  Landmark,
  PackageCheck,
  Store,
  ArrowRight,
  CheckCircle2,
  Lock,
  ShieldCheck,
  Sparkles,
  Layers,
} from "lucide-react";
import {
  USER_ROLES,
  ROLE_METADATA,
  type UserRole,
} from "@/lib/rbac";
import { MOCK_USERS_BY_ROLE } from "@/data/initial-mock-data";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { GlassCard, FlameButton } from "@/components/ui";

const ROLE_VISUAL_CONFIG: Record<
  UserRole,
  {
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
    iconBgClass: string;
    highlight: boolean;
  }
> = {
  OWNER: {
    icon: Crown,
    badgeClass: "bg-sulo-navy text-sulo-amber border-sulo-navy",
    iconBgClass: "bg-gradient-to-br from-sulo-navy to-[#032d85] text-sulo-amber",
    highlight: true,
  },
  ADMIN: {
    icon: Landmark,
    badgeClass: "bg-sulo-flame/15 text-sulo-flame border-sulo-flame/30",
    iconBgClass: "bg-gradient-to-br from-sulo-flame to-sulo-tangerine text-white",
    highlight: false,
  },
  MANAGER: {
    icon: PackageCheck,
    badgeClass: "bg-sulo-tangerine/15 text-sulo-tangerine border-sulo-tangerine/30",
    iconBgClass: "bg-gradient-to-br from-sulo-tangerine to-sulo-amber text-sulo-navy",
    highlight: false,
  },
  STAF: {
    icon: Store,
    badgeClass: "bg-sulo-navy/10 text-sulo-navy border-sulo-navy/20",
    iconBgClass: "bg-sulo-navy/10 text-sulo-navy",
    highlight: false,
  },
};

export default function RolePortalLandingPage() {
  const router = useRouter();
  const { activeRole, setActiveRole, settings } = useBusinessStore();
  const [navigatingRole, setNavigatingRole] = useState<UserRole | null>(null);

  const handleSelectRole = (role: UserRole) => {
    setNavigatingRole(role);
    setActiveRole(role);
    router.push(ROLE_METADATA[role].basePath);
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-slate-50 via-orange-50/35 to-slate-100 text-sulo-navy">
      {/* Ambient Glassmorphism Light Orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-sulo-navy/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 top-1/4 h-96 w-96 rounded-full bg-sulo-flame/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/3 h-80 w-80 rounded-full bg-sulo-amber/15 blur-3xl"
      />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-sulo-navy/10 bg-white/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sulo-flame via-sulo-tangerine to-sulo-amber text-white shadow-md shadow-sulo-flame/25">
              <Flame className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-extrabold tracking-tight text-sulo-navy sm:text-base">
                  {settings.businessName}
                </span>
                <span className="hidden rounded-md bg-sulo-navy px-2 py-0.5 font-mono text-[10px] font-bold text-sulo-amber sm:inline-block">
                  SULO OS
                </span>
              </div>
              <p className="text-[11px] font-medium text-sulo-navy/60">
                Role-Based Enterprise Resource & POS Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-xl border border-sulo-navy/10 bg-white/80 px-3 py-1.5 text-[11px] font-bold text-sulo-navy md:inline-flex">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Sesi Aktif: {activeRole}
            </span>

            <FlameButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => handleSelectRole(activeRole)}
            >
              <span>Lanjut ke {ROLE_METADATA[activeRole].shortTitle}</span>
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </FlameButton>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero Portal Banner */}
        <GlassCard variant="card" aiHighlight className="mb-8 p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-sulo-flame/25 bg-sulo-flame/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-sulo-flame">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Arsitektur Multi-Role Terisolasi (RBAC)</span>
              </div>

              <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-sulo-navy sm:text-4xl">
                Pilih Peran Akses untuk Masuk ke Workspace Bisnis
              </h1>

              <p className="mt-2.5 text-xs leading-relaxed text-sulo-navy/70 sm:text-sm">
                Setiap akun peran memiliki batas visibilitas data keuangan, HPP modal, dan otoritas transaksi yang terpisah secara ketat. Pilih salah satu profil peran di bawah untuk langsung masuk ke dashboard operasional terkait.
              </p>
            </div>

            {/* Ringkasan Arsitektur Sistem */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:w-auto lg:shrink-0">
              <div className="rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sulo-navy/55">
                  Isolasi Rute
                </p>
                <p className="mt-1 text-lg font-extrabold text-sulo-navy">4 Peran</p>
                <p className="text-[11px] text-sulo-navy/65">Owner hingga Staf</p>
              </div>

              <div className="rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sulo-navy/55">
                  Kalkulasi HPP
                </p>
                <p className="mt-1 text-lg font-extrabold text-sulo-flame">WAC Live</p>
                <p className="text-[11px] text-sulo-navy/65">Otomatis saat PO</p>
              </div>

              <div className="col-span-2 rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 sm:col-span-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sulo-navy/55">
                  Asisten Cerdas
                </p>
                <p className="mt-1 text-lg font-extrabold text-sulo-navy">AI Guarded</p>
                <p className="text-[11px] text-sulo-navy/65">Konteks sesuai role</p>
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Grid 4 Kartu Peran */}
        <section
          aria-label="Pilihan Peran Pengguna"
          className="grid grid-cols-1 gap-6 md:grid-cols-2"
        >
          {USER_ROLES.map((role) => {
            const meta = ROLE_METADATA[role];
            const persona = MOCK_USERS_BY_ROLE[role];
            const visual = ROLE_VISUAL_CONFIG[role];
            const IconComponent = visual.icon;
            const isCurrentSession = activeRole === role;
            const isLoading = navigatingRole === role;

            return (
              <GlassCard
                key={role}
                variant="card"
                aiHighlight={visual.highlight}
                className="flex flex-col justify-between p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-sulo-navy/10"
              >
                <div>
                  {/* Header Kartu Peran */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${visual.iconBgClass}`}
                      >
                        <IconComponent className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider ${visual.badgeClass}`}
                          >
                            {role}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-md bg-sulo-navy/5 px-2 py-0.5 font-mono text-[10px] font-bold text-sulo-navy/70">
                            <Layers className="h-3 w-3" />
                            {meta.allowedModules.length} Modul
                          </span>
                          {isCurrentSession && (
                            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                              Sesi Terakhir
                            </span>
                          )}
                        </div>
                        <h2 className="mt-1 text-lg font-extrabold text-sulo-navy">
                          {meta.label}
                        </h2>
                      </div>
                    </div>
                  </div>

                  {/* Ringkasan Otoritas */}
                  <p className="mt-3 text-xs leading-relaxed text-sulo-navy/70">
                    {meta.authoritySummary}
                  </p>

                  {/* Kartu Profil Simulasi Pengguna */}
                  <div className="mt-4 flex items-center justify-between rounded-2xl border border-sulo-navy/10 bg-white/85 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sulo-navy text-[11px] font-extrabold text-sulo-amber">
                        {persona.avatarInitials}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-sulo-navy">
                          {persona.fullName}
                        </p>
                        <p className="truncate text-[11px] text-sulo-navy/55">
                          {persona.email}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-lg bg-sulo-navy/[0.06] px-2 py-1 font-mono text-[11px] font-bold text-sulo-navy">
                      {meta.basePath}
                    </span>
                  </div>

                  {/* Daftar Kapabilitas Utama */}
                  <div className="mt-4">
                    <p className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/50">
                      Wewenang & Akses Modul
                    </p>
                    <ul className="space-y-1.5">
                      {meta.capabilities.map((cap) => (
                        <li
                          key={cap}
                          className="flex items-start gap-2 text-xs text-sulo-navy/85"
                        >
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Batasan Akses RBAC */}
                  <div className="mt-4 border-t border-sulo-navy/10 pt-3">
                    {meta.restrictions.length > 0 ? (
                      <div className="space-y-1">
                        {meta.restrictions.map((restriction) => (
                          <p
                            key={restriction}
                            className="flex items-start gap-2 text-[11px] font-medium text-sulo-navy/60"
                          >
                            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sulo-flame" />
                            <span>{restriction}</span>
                          </p>
                        ))}
                      </div>
                    ) : (
                      <p className="flex items-center gap-2 text-[11px] font-semibold text-emerald-700">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>Akses penuh tanpa pembatasan data finansial maupun sistem.</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Tombol Masuk ke Workspace Peran */}
                <div className="mt-6 pt-2">
                  <FlameButton
                    type="button"
                    variant={role === "OWNER" || role === "ADMIN" ? "primary" : "secondary"}
                    size="md"
                    className="w-full"
                    onClick={() => handleSelectRole(role)}
                  >
                    <span>
                      {isLoading
                        ? `Membuka Workspace ${meta.shortTitle}...`
                        : `Masuk sebagai ${meta.shortTitle}`}
                    </span>
                    <ArrowRight className="ml-2 h-4 w-4" />
                  </FlameButton>
                </div>
              </GlassCard>
            );
          })}
        </section>
      </main>
    </div>
  );
}``