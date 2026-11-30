// src/components/modules/SettingsModuleView.tsx
"use client";

import React, { useState } from "react";
import {
  Settings,
  Building,
  Percent,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Lock,
  Receipt,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import type { UserRole } from "@/lib/rbac";
import { formatRupiah } from "@/lib/format";

export function SettingsModuleView({ routeRole }: { routeRole: UserRole }) {
  const { settings, updateSettings } = useBusinessStore();

  const isOwner = routeRole === "OWNER";

  const [businessName, setBusinessName] = useState<string>(settings.businessName);
  const [phone, setPhone] = useState<string>(settings.phone);
  const [address, setAddress] = useState<string>(settings.address);
  const [npwp, setNpwp] = useState<string>(settings.npwp);
  const [taxName, setTaxName] = useState<string>(settings.taxName);
  const [taxRate, setTaxRate] = useState<number>(settings.taxRate);
  const [taxDefaultEnabled, setTaxDefaultEnabled] = useState<boolean>(
    settings.taxDefaultEnabled
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSaveSettings = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      updateSettings({
        businessName,
        address,
        phone,
        npwp,
        taxName: isOwner ? taxName : settings.taxName,
        taxRate: isOwner ? taxRate : settings.taxRate,
        taxDefaultEnabled,
      });
      setFeedback({
        type: "success",
        text: "Konfigurasi profil bisnis dan parameter pajak berhasil disimpan.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded-md bg-sulo-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              System Configuration
            </span>
            <span className="rounded-md bg-sulo-tangerine/20 px-2 py-0.5 text-[10px] font-bold text-sulo-flame">
              Akses: {routeRole}
            </span>
          </div>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Pengaturan Entitas Bisnis & Parameter Pajak
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            {isOwner
              ? "Otoritas penuh atas identitas badan usaha, tarif pajak global, dan verifikasi kas pusat."
              : "Kelola identitas kop struk toko dan perilaku pajak kasir POS (tarif pajak & kas pusat dikunci untuk Owner)."}
          </p>
        </div>
      </GlassCard>

      {/* Notifikasi Feedback */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === "success"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900"
              : "border-sulo-flame/30 bg-sulo-flame/10 text-sulo-flame"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSaveSettings} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Kolom Kiri: Identitas Bisnis & Pratinjau Kop Struk */}
        <div className="space-y-6 lg:col-span-7">
          <GlassCard variant="card" aiHighlight className="space-y-4 p-5">
            <div className="flex items-center gap-2 border-b border-sulo-navy/10 pb-3">
              <Building className="h-5 w-5 text-sulo-flame" />
              <h2 className="text-base font-bold text-sulo-navy">
                Identitas Perusahaan & Kop Faktur
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Nama Entitas Bisnis *
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-semibold text-sulo-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Nomor Telepon Kantor / Outlet
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs text-sulo-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  NPWP Badan Usaha
                </label>
                <input
                  type="text"
                  value={npwp}
                  onChange={(e) => setNpwp(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-mono text-xs text-sulo-navy"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Alamat Lengkap Operasional
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs text-sulo-navy"
              />
            </div>
          </GlassCard>

          {/* Pratinjau Kop Faktur POS */}
          <GlassCard variant="operational" className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <Receipt className="h-4 w-4 text-sulo-navy" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-sulo-navy">
                Pratinjau Kop Faktur & Struk POS
              </h3>
            </div>
            <div className="rounded-2xl border border-dashed border-sulo-navy/25 bg-white/90 p-4 text-center text-xs">
              <p className="text-sm font-extrabold text-sulo-navy">
                {businessName.trim() || "Nama Bisnis Anda"}
              </p>
              <p className="mt-0.5 text-[11px] text-sulo-navy/70">
                {address.trim() || "Alamat operasional outlet"}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-sulo-navy/60">
                Telp: {phone.trim() || "-"} • NPWP: {npwp.trim() || "-"}
              </p>
            </div>
          </GlassCard>
        </div>

        {/* Kolom Kanan: Parameter Fiskal, Pajak & Kas Pusat */}
        <GlassCard variant="operational" className="space-y-4 p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
            <div className="flex items-center gap-2">
              <Percent className="h-5 w-5 text-sulo-navy" />
              <h2 className="text-base font-bold text-sulo-navy">Parameter Fiskal & Pajak</h2>
            </div>
            {!isOwner && (
              <span className="inline-flex items-center gap-1 rounded bg-sulo-navy/10 px-2 py-0.5 text-[10px] font-bold text-sulo-navy/70">
                <Lock className="h-3 w-3" /> Tarif Dikunci
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Label Pajak
              </label>
              <input
                type="text"
                maxLength={10}
                disabled={!isOwner}
                value={taxName}
                onChange={(e) => setTaxName(e.target.value)}
                placeholder="PPN"
                className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-mono text-xs font-bold uppercase text-sulo-navy disabled:cursor-not-allowed disabled:bg-sulo-navy/5 disabled:text-sulo-navy/50"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Tarif {taxName || "Pajak"} (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                disabled={!isOwner}
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value) || 0)}
                className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold text-sulo-navy disabled:cursor-not-allowed disabled:bg-sulo-navy/5 disabled:text-sulo-navy/50"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3 py-2.5 text-xs">
            <span className="font-semibold text-sulo-navy">
              Aktifkan {taxName || "PPN"} Otomatis di Kasir POS
            </span>
            <input
              type="checkbox"
              checked={taxDefaultEnabled}
              onChange={(e) => setTaxDefaultEnabled(e.target.checked)}
              className="h-4 w-4 accent-sulo-flame"
            />
          </label>

          {/* Status Saldo Kas Pusat */}
          <div className="rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sulo-navy">Saldo Kas Terpusat Saat Ini</span>
              {isOwner ? (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <ShieldCheck className="h-3 w-3" /> Terverifikasi Owner
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded bg-sulo-navy/10 px-2 py-0.5 text-[10px] font-bold text-sulo-navy/65">
                  <Lock className="h-3 w-3" /> Read-Only Admin
                </span>
              )}
            </div>
            <p className="tabular-currency mt-1.5 text-lg font-extrabold text-sulo-navy">
              {formatRupiah(settings.centralCashBalance)}
            </p>
            <p className="mt-1 text-[11px] text-sulo-navy/60">
              Mutasi saldo kas hanya dapat terjadi melalui transaksi POS, Pelunasan Piutang/Utang, dan Jurnal Kas untuk menjaga jejak audit.
            </p>
          </div>

          <FlameButton
            type="submit"
            variant="primary"
            size="md"
            leftIcon={<Settings className="h-4 w-4" />}
            className="w-full"
          >
            Simpan Perubahan Pengaturan
          </FlameButton>
        </GlassCard>
      </form>
    </div>
  );
}