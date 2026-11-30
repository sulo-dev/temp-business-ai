// src/components/ai/AiConfirmationCard.tsx
"use client";

import React from "react";
import {
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import type { UserRole } from "@/lib/rbac";

export type AiActionType =
  | "RECORD_OPEX"
  | "SETTLE_RECEIVABLE"
  | "DRAFT_RESTOCK_PO"
  | "STOCK_OPNAME_ADJUST"
  | "REGISTER_CUSTOMER"
  | "INBOUND_RECEIVING";

export type AiActionStatus = "PENDING" | "CONFIRMED" | "REJECTED";

export interface AiActionPayload {
  nominal?: number;
  amount?: number;
  qty?: number;
  unitCost?: number;
  productId?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerCategory?: string;
  note?: string;
}

export interface AiProposedAction {
  id: string;
  type: AiActionType;
  title: string;
  targetModuleLabel: string;
  summary: string;
  impactFields: { label: string; value: string }[];
  allowedRoles: readonly UserRole[];
  status: AiActionStatus;
  executionNote?: string;
  payload?: AiActionPayload;
}

interface AiConfirmationCardProps {
  action: AiProposedAction;
  routeRole: UserRole;
  onConfirm: (action: AiProposedAction) => void;
  onReject: (actionId: string) => void;
}

export function AiConfirmationCard({
  action,
  routeRole,
  onConfirm,
  onReject,
}: AiConfirmationCardProps) {
  const isPermitted = action.allowedRoles.includes(routeRole);

  return (
    <GlassCard
      variant="card"
      aiHighlight={action.status === "PENDING" && isPermitted}
      className="mt-3 border-sulo-flame/30 p-4 text-xs"
    >
      {/* Header Kartu Konfirmasi */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sulo-navy/10 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-sulo-flame to-sulo-amber text-white">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
          <div>
            <p className="font-extrabold text-sulo-navy">{action.title}</p>
            <p className="text-[10px] font-semibold text-sulo-navy/60">
              Target Modul: {action.targetModuleLabel}
            </p>
          </div>
        </div>

        <span
          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
            action.status === "CONFIRMED"
              ? "bg-emerald-500/15 text-emerald-800"
              : action.status === "REJECTED"
              ? "bg-slate-200 text-slate-600"
              : isPermitted
              ? "bg-sulo-amber/30 text-sulo-navy"
              : "bg-sulo-flame/15 text-sulo-flame"
          }`}
        >
          {action.status === "CONFIRMED"
            ? "Tereksekusi"
            : action.status === "REJECTED"
            ? "Dibatalkan"
            : isPermitted
            ? "Perlu Persetujuan"
            : "Otoritas Ditolak"}
        </span>
      </div>

      {/* Ringkasan Dampak */}
      <p className="mt-2.5 leading-relaxed text-sulo-navy/80">{action.summary}</p>

      <div className="mt-3 grid grid-cols-1 gap-2 rounded-xl border border-sulo-navy/10 bg-white/80 p-3 sm:grid-cols-2">
        {action.impactFields.map((field) => (
          <div key={field.label}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-sulo-navy/50">
              {field.label}
            </p>
            <p className="tabular-currency mt-0.5 font-extrabold text-sulo-navy">
              {field.value}
            </p>
          </div>
        ))}
      </div>

      {/* Footer Aksi / Status RBAC */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-1">
        {!isPermitted ? (
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-sulo-flame">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              Peran {routeRole} tidak memiliki izin mengeksekusi aksi ini (hanya{" "}
              {action.allowedRoles.join(", ")}).
            </span>
          </div>
        ) : action.status === "PENDING" ? (
          <>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sulo-navy/65">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Otoritas {routeRole} terverifikasi
            </span>

            <div className="flex items-center gap-2">
              <FlameButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onReject(action.id)}
              >
                Batalkan
              </FlameButton>
              <FlameButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onConfirm(action)}
              >
                <span>Setujui & Eksekusi</span>
                <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </FlameButton>
            </div>
          </>
        ) : action.status === "CONFIRMED" ? (
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>
              {action.executionNote ??
                "Aksi berhasil dieksekusi dan data store telah diperbarui."}
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sulo-navy/60">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>Usulan aksi dibatalkan oleh pengguna.</span>
          </div>
        )}
      </div>
    </GlassCard>
  );
}