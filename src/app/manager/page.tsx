// src/app/manager/page.tsx
"use client";

import React from "react";
import Link from "next/link";
import {
  TrendingUp,
  Package,
  AlertTriangle,
  Truck,
  ArrowUpRight,
  ShoppingCart,
  ClipboardCheck,
  BarChart3,
  Sparkles,
  History,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { WeeklyCashflowChart } from "@/components/dashboard/WeeklyCashflowChart";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { MOCK_WEEKLY_CHART } from "@/data/initial-mock-data";
import { formatRupiah, formatShortDate } from "@/lib/format";

export default function ManagerDashboardPage() {
  const {
    activeUser,
    kpiSummary,
    products,
    suppliers,
    stockLogs,
  } = useBusinessStore();

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const inventoryValuationWac = activeProducts.reduce(
    (sum, p) => sum + p.currentStock * p.activeWacHpp,
    0
  );
  const lowStockProducts = activeProducts.filter(
    (p) => p.currentStock <= p.minStock
  );

  return (
    <div className="space-y-6">
      {/* Banner Operasional Manager */}
      <GlassCard variant="card" aiHighlight className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-md bg-sulo-navy px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-amber">
              Store & Warehouse Supervisor
            </span>
            <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
              Dashboard Operasional, {activeUser.fullName}
            </h1>
            <p className="mt-0.5 text-xs text-sulo-navy/65">
              Kontrol perputaran stok gudang, kalkulasi ulang HPP WAC saat restock PO, dan performa penjualan produk.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/manager/suppliers">
              <FlameButton
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Truck className="h-4 w-4" />}
              >
                Input Restock PO
              </FlameButton>
            </Link>
            <Link href="/manager/inventory">
              <FlameButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<ClipboardCheck className="h-4 w-4" />}
              >
                Stock Opname
              </FlameButton>
            </Link>
          </div>
        </div>

        {/* Pintasan Cepat Manager */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-sulo-navy/10 pt-4 sm:grid-cols-4">
          <Link
            href="/manager/pos"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-sulo-flame" />
              Supervisi Kasir POS
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/manager/inventory"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Package className="h-4 w-4 text-sulo-tangerine" />
              Katalog & Kartu Stok
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/manager/reports"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-sulo-navy" />
              Performa SKU & Stok
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/manager/ai-assistant"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sulo-flame" />
              Asisten Gudang AI
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>
        </div>
      </GlassCard>

      {/* 4 Kartu KPI Operasional & Gudang (Tanpa Laba Bersih / Kas Pusat) */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Omzet Penjualan Kotor"
          value={formatRupiah(kpiSummary.totalRevenue)}
          trendLabel="Performa Toko"
          subtitle="akumulasi penjualan bulan ini"
          trendPositive
          accentTone="navy"
          icon3D={<TrendingUp className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Valuasi Aset Stok (WAC)"
          value={formatRupiah(inventoryValuationWac)}
          trendLabel={`${activeProducts.length} SKU Aktif`}
          subtitle="total nilai modal barang gudang"
          trendPositive
          accentTone="amber"
          icon3D={<Package className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="SKU Perlu Restock"
          value={`${lowStockProducts.length} Produk`}
          trendLabel={lowStockProducts.length > 0 ? "Perlu PO Segera" : "Stok Aman"}
          subtitle="menyentuh batas stok minimum"
          trendPositive={lowStockProducts.length === 0}
          accentTone="flame"
          icon3D={<AlertTriangle className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Mitra Pemasok Aktif"
          value={`${suppliers.length} Pemasok`}
          trendLabel="Supply Chain"
          subtitle="terhubung kalkulator HPP WAC"
          trendPositive
          accentTone="navy"
          icon3D={<Truck className="h-5 w-5" />}
        />
      </section>

      {/* Grafik Penjualan Kotor (Tanpa Seri Net Profit) & Prioritas Restock */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <WeeklyCashflowChart
            title="Tren Omzet Penjualan Kotor (7 Hari Terakhir)"
            subtitle="Monitoring volume penjualan harian toko (rincian OPEX & laba bersih dibatasi)"
            data={MOCK_WEEKLY_CHART}
            showNetProfit={false}
          />
        </div>

        <GlassCard variant="operational" className="flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <h2 className="text-base font-bold text-sulo-navy">Prioritas Restock Gudang</h2>
              <span className="rounded-full bg-sulo-flame/15 px-2.5 py-0.5 text-[10px] font-extrabold text-sulo-flame">
                {lowStockProducts.length} Item
              </span>
            </div>

            <div className="mt-3 space-y-2.5">
              {lowStockProducts.length === 0 ? (
                <p className="py-8 text-center text-xs text-sulo-navy/60">
                  Tidak ada barang yang menyentuh batas minimum hari ini.
                </p>
              ) : (
                lowStockProducts.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl border border-sulo-flame/25 bg-white/90 p-3 text-xs"
                  >
                    <div>
                      <span className="font-mono text-[10px] font-bold text-sulo-navy/60">
                        {item.sku}
                      </span>
                      <p className="font-bold text-sulo-navy">{item.name}</p>
                      <p className="text-[11px] text-sulo-navy/60">
                        HPP WAC: {formatRupiah(item.activeWacHpp)} / {item.unit}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded-lg bg-sulo-flame/15 px-2 py-1 font-extrabold text-sulo-flame">
                        {item.currentStock} / {item.minStock} {item.unit}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <Link href="/manager/suppliers" className="mt-4 block">
            <FlameButton type="button" variant="primary" size="sm" className="w-full">
              Proses Restock PO Sekarang
            </FlameButton>
          </Link>
        </GlassCard>
      </div>

      {/* Log Mutasi Kartu Stok Terbaru */}
      <GlassCard variant="operational" className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-sulo-navy" />
            <h2 className="text-base font-bold text-sulo-navy">Mutasi Kartu Stok Terbaru</h2>
          </div>
          <Link
            href="/manager/inventory"
            className="text-xs font-bold text-sulo-flame hover:underline"
          >
            Buka Kartu Stok Lengkap →
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2 font-semibold">Waktu</th>
                <th className="py-2 font-semibold">SKU & Produk</th>
                <th className="py-2 font-semibold">Jenis Mutasi</th>
                <th className="py-2 text-right font-semibold">Perubahan</th>
                <th className="py-2 text-right font-semibold">Saldo Akhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {stockLogs.slice(0, 5).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 text-sulo-navy/70">{formatShortDate(log.date)}</td>
                  <td className="py-2.5">
                    <p className="font-bold text-sulo-navy">{log.productName}</p>
                    <p className="font-mono text-[10px] text-sulo-navy/55">{log.reference}</p>
                  </td>
                  <td className="py-2.5">
                    <span className="rounded bg-sulo-navy/10 px-2 py-0.5 font-mono text-[10px] font-bold text-sulo-navy">
                      {log.movementType}
                    </span>
                  </td>
                  <td
                    className={`tabular-currency py-2.5 text-right font-extrabold ${
                      log.quantityDelta >= 0 ? "text-emerald-700" : "text-sulo-flame"
                    }`}
                  >
                    {log.quantityDelta >= 0 ? `+${log.quantityDelta}` : log.quantityDelta}
                  </td>
                  <td className="tabular-currency py-2.5 text-right font-bold text-sulo-navy">
                    {log.balanceAfter}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}