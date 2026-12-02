// src/app/staf/page.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  PackageCheck,
  Users,
  AlertTriangle,
  ArrowUpRight,
  Sparkles,
  Box,
  CheckCircle2,
  ClipboardList,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

const BASELINE_ACTIVITY_BARS = [
  { day: "Sen", salesCount: 14, inboundUnits: 20 },
  { day: "Sel", salesCount: 18, inboundUnits: 12 },
  { day: "Rab", salesCount: 15, inboundUnits: 0 },
  { day: "Kam", salesCount: 22, inboundUnits: 30 },
  { day: "Jum", salesCount: 25, inboundUnits: 15 },
  { day: "Sab", salesCount: 29, inboundUnits: 10 },
  { day: "Min", salesCount: 19, inboundUnits: 5 },
];

interface TodayDateMeta {
  localTodayStr: string;
  utcTodayStr: string;
  todayIndex: number;
}

export default function StafDashboardPage() {
  const {
    activeUser,
    products,
    customers,
    transactions,
    stockLogs,
  } = useBusinessStore();

  // Evaluasi tanggal & indeks hari berjalan setelah mount agar aman saat prerender Next.js
  const [todayMeta, setTodayMeta] = useState<TodayDateMeta | null>(null);

  useEffect(() => {
    const now = new Date();
    const localTodayStr = now.toLocaleDateString("en-CA"); // YYYY-MM-DD zona lokal
    const utcTodayStr = now.toISOString().slice(0, 10);
    const jsDay = now.getDay(); // 0 = Min ... 6 = Sab
    const todayIndex = jsDay === 0 ? 6 : jsDay - 1; // 0 = Sen ... 6 = Min

    setTodayMeta({ localTodayStr, utcTodayStr, todayIndex });
  }, []);

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const lowStockProducts = activeProducts.filter(
    (p) => p.currentStock <= p.minStock
  );
  const posSales = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.type === "SALE" && tx.paymentStatus !== "VOID"
      ),
    [transactions]
  );

  // Gabungkan transaksi POS & penerimaan barang hari ini secara real-time ke grafik
  const activityBars = useMemo(() => {
    if (!todayMeta) {
      return BASELINE_ACTIVITY_BARS;
    }

    const { localTodayStr, utcTodayStr, todayIndex } = todayMeta;
    const isToday = (dateStr: string) =>
      dateStr.startsWith(localTodayStr) || dateStr.startsWith(utcTodayStr);

    const todaySalesCount = posSales.filter((tx) => isToday(tx.date)).length;
    const todayInboundUnits = stockLogs
      .filter((log) => isToday(log.date) && log.quantityDelta > 0)
      .reduce((sum, log) => sum + log.quantityDelta, 0);

    return BASELINE_ACTIVITY_BARS.map((bar, idx) =>
      idx === todayIndex
        ? {
            ...bar,
            salesCount: bar.salesCount + todaySalesCount,
            inboundUnits: bar.inboundUnits + todayInboundUnits,
          }
        : bar
    );
  }, [todayMeta, posSales, stockLogs]);

  const maxBar = Math.max(
    1,
    ...activityBars.map((d) => Math.max(d.salesCount, d.inboundUnits))
  );

  return (
    <div className="space-y-6">
      {/* Banner Frontline Kasir & Gudang */}
      <GlassCard variant="card" aiHighlight className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-md bg-sulo-navy px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-amber">
              Frontline POS & Receiving Station
            </span>
            <h1 className="mt-1.5 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
              Selamat Bertugas, {activeUser.fullName}
            </h1>
            <p className="mt-0.5 text-xs text-sulo-navy/65">
              Akses cepat untuk transaksi penjualan kasir POS, penerimaan barang masuk gudang, dan pendaftaran pelanggan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/staf/pos">
              <FlameButton
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<ShoppingCart className="h-4 w-4" />}
              >
                Transaksi Kasir Baru
              </FlameButton>
            </Link>
            <Link href="/staf/inventory">
              <FlameButton
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<PackageCheck className="h-4 w-4" />}
              >
                Terima Barang Gudang
              </FlameButton>
            </Link>
          </div>
        </div>

        {/* Pintasan Tugas Harian Staf */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-sulo-navy/10 pt-4 sm:grid-cols-4">
          <Link
            href="/staf/pos"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-sulo-flame" />
              Kasir POS
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/staf/inventory"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Box className="h-4 w-4 text-sulo-tangerine" />
              Cek Stok & Barang Masuk
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/staf/customers"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Users className="h-4 w-4 text-sulo-navy" />
              Daftar Pelanggan
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>

          <Link
            href="/staf/ai-assistant"
            className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/80 px-3.5 py-2.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sulo-flame" />
              Panduan SOP AI
            </span>
            <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
          </Link>
        </div>
      </GlassCard>

      {/* 4 Kartu KPI Operasional Staf (Bebas dari data HPP/Profit/Kas) */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Faktur POS Tercatat"
          value={`${posSales.length} Struk`}
          trendLabel="Kasir Aktif"
          subtitle="transaksi penjualan tercatat"
          trendPositive
          accentTone="navy"
          icon3D={<ShoppingCart className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Produk Siap Jual"
          value={`${activeProducts.length} SKU`}
          trendLabel="Katalog Aktif"
          subtitle="tersedia di layar kasir POS"
          trendPositive
          accentTone="amber"
          icon3D={<CheckCircle2 className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Info Stok Menipis"
          value={`${lowStockProducts.length} Item`}
          trendLabel={lowStockProducts.length > 0 ? "Infokan ke Manager" : "Stok Aman"}
          subtitle="perhatikan sisa stok saat transaksi"
          trendPositive={lowStockProducts.length === 0}
          accentTone="flame"
          icon3D={<AlertTriangle className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Pelanggan Terdaftar"
          value={`${customers.length} Mitra`}
          trendLabel="Direktori POS"
          subtitle="siap dipilih saat transaksi"
          trendPositive
          accentTone="navy"
          icon3D={<Users className="h-5 w-5" />}
        />
      </section>

      {/* Grafik Aktivitas Operasional Harian & Daftar Sisa Stok Kritis */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard variant="card" className="flex flex-col justify-between p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sulo-navy/10 pb-3.5">
            <div>
              <h2 className="text-base font-bold text-sulo-navy">
                Grafik Aktivitas Kasir & Penerimaan Barang (7 Hari)
              </h2>
              <p className="text-xs text-sulo-navy/60">
                Volume jumlah struk kasir dan unit barang masuk yang dicatat tim operasional
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-sulo-navy">
                <span className="h-2.5 w-2.5 rounded-xs bg-sulo-navy" /> Struk POS
              </span>
              <span className="flex items-center gap-1.5 font-semibold text-sulo-flame">
                <span className="h-2.5 w-2.5 rounded-xs bg-sulo-flame" /> Unit Masuk
              </span>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-7 items-end gap-2 pt-4 sm:gap-4">
            {activityBars.map((item) => {
              const salesPct = Math.max(10, Math.round((item.salesCount / maxBar) * 100));
              const inboundPct = Math.max(6, Math.round((item.inboundUnits / maxBar) * 100));

              return (
                <div key={item.day} className="flex flex-col items-center">
                  <div className="flex h-40 w-full items-end justify-center gap-1 sm:gap-1.5">
                    <div
                      title={`${item.salesCount} Struk POS`}
                      style={{ height: `${salesPct}%` }}
                      className="w-full max-w-[18px] rounded-t-lg bg-sulo-navy transition-all duration-300"
                    />
                    <div
                      title={`${item.inboundUnits} Unit Masuk`}
                      style={{ height: `${inboundPct}%` }}
                      className="w-full max-w-[18px] rounded-t-lg bg-gradient-to-t from-sulo-flame to-sulo-amber transition-all duration-300"
                    />
                  </div>
                  <span className="mt-2.5 text-[11px] font-bold text-sulo-navy/75">
                    {item.day}
                  </span>
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Papan Ketersediaan Stok Rak (Tanpa Harga Modal HPP) */}
        <GlassCard variant="operational" className="flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-sulo-flame" />
                <h2 className="text-base font-bold text-sulo-navy">Ketersediaan Stok Rak</h2>
              </div>
              <span className="rounded-full bg-sulo-navy/10 px-2.5 py-0.5 text-[10px] font-bold text-sulo-navy">
                {activeProducts.length} SKU
              </span>
            </div>

            <div className="mt-3 max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
              {activeProducts.map((prod) => {
                const isLow = prod.currentStock <= prod.minStock;
                return (
                  <div
                    key={prod.id}
                    className={`flex items-center justify-between rounded-xl border p-3 text-xs ${
                      isLow
                        ? "border-sulo-flame/30 bg-sulo-flame/[0.04]"
                        : "border-sulo-navy/10 bg-white/90"
                    }`}
                  >
                    <div>
                      <p className="font-bold text-sulo-navy">{prod.name}</p>
                      <p className="text-[11px] text-sulo-navy/60">
                        Harga Jual: {formatRupiah(prod.sellingPrice)} / {prod.unit}
                      </p>
                    </div>
                    <span
                      className={`tabular-currency rounded-lg px-2.5 py-1 text-[11px] font-extrabold ${
                        isLow
                          ? "bg-sulo-flame text-white"
                          : "bg-emerald-500/15 text-emerald-800"
                      }`}
                    >
                      {prod.currentStock} {prod.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <Link href="/staf/inventory" className="mt-4 block">
            <FlameButton type="button" variant="secondary" size="sm" className="w-full">
              Catat Penerimaan Barang Masuk
            </FlameButton>
          </Link>
        </GlassCard>
      </div>

      {/* Riwayat Aktivitas Kasir & Penerimaan Terakhir */}
      <GlassCard variant="operational" className="p-5">
        <h2 className="mb-3 text-base font-bold text-sulo-navy">
          Log Penerimaan Barang & Aktivitas Gudang Terbaru
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2 font-semibold">Waktu</th>
                <th className="py-2 font-semibold">Produk</th>
                <th className="py-2 font-semibold">Keterangan</th>
                <th className="py-2 text-right font-semibold">Jumlah</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {stockLogs.slice(0, 5).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 text-sulo-navy/70">{formatShortDate(log.date)}</td>
                  <td className="py-2.5 font-bold text-sulo-navy">{log.productName}</td>
                  <td className="py-2.5 text-sulo-navy/65">{log.note}</td>
                  <td
                    className={`tabular-currency py-2.5 text-right font-extrabold ${
                      log.quantityDelta >= 0 ? "text-emerald-700" : "text-sulo-flame"
                    }`}
                  >
                    {log.quantityDelta >= 0 ? `+${log.quantityDelta}` : log.quantityDelta}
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