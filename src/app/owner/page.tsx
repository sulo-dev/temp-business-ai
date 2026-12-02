// src/app/owner/page.tsx
"use client";

import React from "react";
import Link from "next/link";
import {
  Wallet,
  TrendingUp,
  BadgeDollarSign,
  AlertTriangle,
  ArrowUpRight,
  ShoppingCart,
  Receipt,
  Truck,
  Sparkles,
  BarChart3,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { WeeklyCashflowChart } from "@/components/dashboard/WeeklyCashflowChart";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { MOCK_WEEKLY_CHART } from "@/data/initial-mock-data";
import { formatRupiah, formatShortDate } from "@/lib/format";

export default function OwnerDashboardPage() {
  const {
    activeUser,
    settings,
    kpiSummary,
    products,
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
  const lowStockProducts = products.filter(
    (p) => p.status === "ACTIVE" && p.currentStock <= p.minStock
  );

  const netMarginPct =
    kpiSummary.totalRevenue > 0
      ? ((kpiSummary.netProfit / kpiSummary.totalRevenue) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner & Pintasan Utama */}
      <GlassCard variant="card" aiHighlight className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-md bg-sulo-navy px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-amber">
              Owner Executive Command
            </span>
            <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
              Selamat Datang, {activeUser.fullName}
            </h1>
            <p className="mt-0.5 text-xs text-sulo-navy/65">
              Ringkasan performa keuangan, likuiditas kas, dan operasional{" "}
              <strong className="text-sulo-navy">{settings.businessName}</strong> secara real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/owner/ai-assistant">
              <FlameButton
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Sparkles className="h-4 w-4" />}
              >
                Tanya AI Bisnis
              </FlameButton>
            </Link>
            <Link href="/owner/pos">
              <FlameButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<ShoppingCart className="h-4 w-4" />}
              >
                Buka Kasir POS
              </FlameButton>
            </Link>
          </div>
        </div>

        {/* Pintasan Cepat 4 Pilar Owner */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-sulo-navy/10 pt-4 sm:grid-cols-4">
          <Link
            href="/owner/finance"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-sulo-flame" />
              Jurnal Kas & Tempo
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/owner/suppliers"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-sulo-tangerine" />
              Restock PO (WAC)
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/owner/reports"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sulo-navy" />
              Laporan Laba Rugi
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/owner/inventory"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-sulo-flame" />
              Stok Kritis ({lowStockProducts.length})
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>
        </div>
      </GlassCard>

      {/* 4 Kartu KPI Finansial & Likuiditas */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Saldo Kas Terpusat"
          value={formatRupiah(kpiSummary.centralCashBalance)}
          trendLabel="Likuiditas Aktif"
          subtitle="tunai, bank & QRIS terverifikasi"
          trendPositive
          accentTone="navy"
          icon3D={<Wallet className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Pendapatan Bulan Ini"
          value={formatRupiah(kpiSummary.totalRevenue)}
          trendLabel="Akrual Bersih"
          subtitle={`HPP WAC: ${formatRupiah(kpiSummary.totalCogs)}`}
          trendPositive
          accentTone="amber"
          icon3D={<TrendingUp className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Laba Bersih (Net Profit)"
          value={formatRupiah(kpiSummary.netProfit)}
          trendLabel={`Net Margin ${netMarginPct}%`}
          subtitle={`OPEX: ${formatRupiah(kpiSummary.operatingExpenses)}`}
          trendPositive={kpiSummary.netProfit >= 0}
          accentTone="flame"
          icon3D={<BadgeDollarSign className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Piutang vs Utang Usaha"
          value={formatRupiah(totalReceivables)}
          trendLabel={`Utang PO: ${formatRupiah(totalPayables)}`}
          subtitle="saldo tagihan tempo berjalan"
          trendPositive={totalReceivables >= totalPayables}
          accentTone="navy"
          icon3D={<Receipt className="h-5 w-5" />}
        />
      </section>

      {/* Grafik Arus Kas & Peringatan Stok Kritis */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <WeeklyCashflowChart
            title="Tren Omzet Penjualan & Laba Bersih (7 Hari Terakhir)"
            subtitle="Perbandingan pendapatan kotor harian dengan laba bersih setelah HPP & biaya operasional"
            data={MOCK_WEEKLY_CHART}
            showNetProfit
          />
        </div>

        <GlassCard variant="operational" className="flex flex-col justify-between p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <h2 className="text-base font-bold text-sulo-navy">Peringatan Stok Minimum</h2>
              <span className="rounded-full bg-sulo-flame/15 px-2.5 py-0.5 text-[10px] font-extrabold text-sulo-flame">
                {lowStockProducts.length} SKU Kritis
              </span>
            </div>

            {lowStockProducts.length === 0 ? (
              <p className="py-8 text-center text-xs text-sulo-navy/60">
                Seluruh stok produk berada di atas batas minimum.
              </p>
            ) : (
              <div className="mt-3 max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
                {lowStockProducts.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl border border-sulo-flame/25 bg-white/90 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-sulo-navy/65">
                        {item.sku}
                      </span>
                      <span className="font-extrabold text-sulo-flame">
                        Sisa {item.currentStock} {item.unit}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-sulo-navy">{item.name}</p>
                    <p className="mt-0.5 text-[11px] text-sulo-navy/60">
                      Batas minimum: {item.minStock} {item.unit} • HPP WAC:{" "}
                      {formatRupiah(item.activeWacHpp)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link href="/owner/suppliers" className="mt-4 block">
            <FlameButton type="button" variant="secondary" size="sm" className="w-full">
              Buat Purchase Order (Restock)
            </FlameButton>
          </Link>
        </GlassCard>
      </div>

      {/* Jurnal Transaksi Terbaru */}
      <GlassCard variant="operational" className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-sulo-navy">Aktivitas Transaksi & Jurnal Terbaru</h2>
          <Link
            href="/owner/finance"
            className="text-xs font-bold text-sulo-flame hover:underline"
          >
            Lihat Semua Jurnal →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2.5 font-semibold">Referensi</th>
                <th className="py-2.5 font-semibold">Tanggal</th>
                <th className="py-2.5 font-semibold">Keterangan & Pihak</th>
                <th className="py-2.5 font-semibold">Metode</th>
                <th className="py-2.5 text-right font-semibold">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {transactions.slice(0, 5).map((tx) => {
                const isVoid = tx.paymentStatus === "VOID";
                const isInflow = tx.type === "SALE" || tx.type === "INCOME";

                return (
                  <tr key={tx.id}>
                    <td className="py-3 font-mono font-bold text-sulo-navy">
                      {tx.refNumber}
                    </td>
                    <td className="py-3 text-sulo-navy/70">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-3">
                      <p className="font-bold text-sulo-navy">{tx.title}</p>
                      <p className="text-[11px] text-sulo-navy/60">{tx.partyName}</p>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          tx.paymentStatus === "PAID"
                            ? "bg-emerald-500/15 text-emerald-800"
                            : isVoid
                            ? "bg-slate-200 text-slate-600"
                            : "bg-sulo-amber/30 text-sulo-navy"
                        }`}
                      >
                        {isVoid
                          ? "VOID"
                          : `${tx.paymentTerm} • ${tx.paymentMethod}`}
                      </span>
                    </td>
                    <td
                      className={`tabular-currency py-3 text-right font-extrabold ${
                        isVoid
                          ? "text-slate-400 line-through"
                          : isInflow
                          ? "text-emerald-700"
                          : "text-sulo-flame"
                      }`}
                    >
                      {isVoid ? "" : isInflow ? "+" : "-"}
                      {formatRupiah(tx.grandTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}