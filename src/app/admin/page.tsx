// src/app/admin/page.tsx
"use client";

import React from "react";
import Link from "next/link";
import {
  Wallet,
  Receipt,
  Truck,
  Percent,
  ArrowUpRight,
  ShoppingCart,
  FileSpreadsheet,
  UserCog,
  Sparkles,
  Clock,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { WeeklyCashflowChart } from "@/components/dashboard/WeeklyCashflowChart";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { MOCK_WEEKLY_CHART } from "@/data/initial-mock-data";
import { formatRupiah, formatShortDate } from "@/lib/format";

export default function AdminDashboardPage() {
  const {
    activeUser,
    settings,
    kpiSummary,
    customers,
    suppliers,
    transactions,
  } = useBusinessStore();

  const totalReceivables = customers.reduce(
    (sum, c) => sum + c.activeReceivableBalance,
    0
  );
  const totalPayables = suppliers.reduce(
    (sum, s) => sum + s.activePayableBalance,
    0
  );
  const totalTaxCollected = transactions
    .filter((tx) => tx.type === "SALE" && tx.paymentStatus !== "VOID")
    .reduce((sum, tx) => sum + tx.taxAmount, 0);

  const pendingTempoTransactions = transactions.filter(
    (tx) => tx.paymentStatus === "UNPAID"
  );

  return (
    <div className="space-y-6">
      {/* Header Admin Finance & Ops */}
      <GlassCard variant="card" aiHighlight className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-md bg-sulo-navy px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
              Admin Finance & Treasury
            </span>
            <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
              Halo, {activeUser.fullName}
            </h1>
            <p className="mt-0.5 text-xs text-sulo-navy/65">
              Pantau arus kas masuk/keluar, pelunasan tagihan tempo, dan rekap pajak{" "}
              <strong className="text-sulo-navy">{settings.businessName}</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/admin/finance">
              <FlameButton
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Wallet className="h-4 w-4" />}
              >
                Kelola Kas & Pelunasan
              </FlameButton>
            </Link>
            <Link href="/admin/ai-assistant">
              <FlameButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Sparkles className="h-4 w-4" />}
              >
                Asisten Admin AI
              </FlameButton>
            </Link>
          </div>
        </div>

        {/* Pintasan Administrasi */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-sulo-navy/10 pt-4 sm:grid-cols-4">
          <Link
            href="/admin/pos"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-sulo-flame" />
              Kasir & Void Faktur
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/admin/customers"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-sulo-tangerine" />
              Tagihan Piutang
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/admin/reports"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-sulo-navy" />
              Laporan Pajak & P&L
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/admin/users"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-sulo-navy" />
              Akun Manager & Staf
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>
        </div>
      </GlassCard>

      {/* 4 Kartu KPI Treasury & Tagihan */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Saldo Kas Terpusat"
          value={formatRupiah(kpiSummary.centralCashBalance)}
          trendLabel="Siap Operasional"
          subtitle="posisi kas akhir tercatat"
          trendPositive
          accentTone="navy"
          icon3D={<Wallet className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Piutang Pelanggan (AR)"
          value={formatRupiah(totalReceivables)}
          trendLabel="Belum Lunas"
          subtitle="tagihan faktur penjualan tempo"
          trendPositive={totalReceivables === 0}
          accentTone="amber"
          icon3D={<Receipt className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Utang Pemasok (AP)"
          value={formatRupiah(totalPayables)}
          trendLabel="Kewajiban PO"
          subtitle="tagihan restock pemasok tempo"
          trendPositive={totalPayables === 0}
          accentTone="flame"
          icon3D={<Truck className="h-5 w-5" />}
        />
        <TiltKpiCard
          title={`Rekap ${settings.taxName} (${settings.taxRate}%)`}
          value={formatRupiah(totalTaxCollected)}
          trendLabel="Pajak Terkumpul"
          subtitle="dari faktur penjualan kena pajak"
          trendPositive
          accentTone="navy"
          icon3D={<Percent className="h-5 w-5" />}
        />
      </section>

      {/* Grafik Arus Kas & Antrean Tagihan Tempo */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <WeeklyCashflowChart
            title="Performa Arus Kas & Penjualan Mingguan"
            subtitle="Monitoring omzet dan kontribusi laba bersih untuk rekonsiliasi keuangan"
            data={MOCK_WEEKLY_CHART}
            showNetProfit
          />
        </div>

        <GlassCard variant="operational" className="flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-sulo-flame" />
                <h2 className="text-base font-bold text-sulo-navy">Antrean Tagihan Tempo</h2>
              </div>
              <span className="rounded-full bg-sulo-amber/30 px-2.5 py-0.5 text-[10px] font-extrabold text-sulo-navy">
                {pendingTempoTransactions.length} Tagihan
              </span>
            </div>

            {pendingTempoTransactions.length === 0 ? (
              <p className="py-8 text-center text-xs text-sulo-navy/60">
                Tidak ada piutang maupun utang tempo yang tertunggak.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {pendingTempoTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="rounded-xl border border-sulo-navy/10 bg-white/90 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-sulo-navy">{tx.refNumber}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          tx.type === "SALE"
                            ? "bg-emerald-500/15 text-emerald-800"
                            : "bg-sulo-flame/15 text-sulo-flame"
                        }`}
                      >
                        {tx.type === "SALE" ? "Piutang AR" : "Utang AP"}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-sulo-navy">{tx.partyName}</p>
                    <div className="mt-1 flex items-center justify-between text-[11px]">
                      <span className="text-sulo-navy/60">
                        Jatuh Tempo: {tx.dueDate ? formatShortDate(tx.dueDate) : "-"}
                      </span>
                      <span className="tabular-currency font-extrabold text-sulo-navy">
                        {formatRupiah(tx.grandTotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link href="/admin/finance" className="mt-4 block">
            <FlameButton type="button" variant="primary" size="sm" className="w-full">
              Proses Pelunasan di Modul Finance
            </FlameButton>
          </Link>
        </GlassCard>
      </div>
    </div>
  );
}