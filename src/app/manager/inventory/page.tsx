// src/app/manager/inventory/page.tsx
"use client";

import React, { useState } from "react";
import {
  Boxes,
  Coins,
  AlertTriangle,
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

export default function ManagerInventoryPage() {
  const { products, stockLogs, recordStockOpname } = useBusinessStore();

  const [activeTab, setActiveTab] = useState<"SKU" | "OPNAME" | "LOGS">("SKU");
  const [opnameProductId, setOpnameProductId] = useState<string>(products[0]?.id || "");
  const [physicalStock, setPhysicalStock] = useState<number>(0);
  const [opnameReason, setOpnameReason] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const lowStockCount = activeProducts.filter((p) => p.currentStock <= p.minStock).length;
  const totalValuation = activeProducts.reduce(
    (sum, p) => sum + p.currentStock * p.activeWacHpp,
    0
  );

  const handleRunOpname = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = recordStockOpname({
        productId: opnameProductId,
        physicalStock,
        reason: opnameReason,
      });
      setOpnameReason("");
      setFeedback({
        type: "success",
        text: `Audit Stock Opname tersimpan (selisih: ${res.difference > 0 ? `+${res.difference}` : res.difference}).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mencatat opname.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="rounded-md bg-sulo-amber/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-navy">
            Manager Gudang & Pengawasan Margin
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Inventaris, HPP (WAC) & Stock Opname
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Pantau margin kotor per SKU, valuasi stok gudang, dan jalankan audit Stock Opname rutin.
          </p>
        </div>
      </GlassCard>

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

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <TiltKpiCard
          title="Valuasi Aset Gudang (WAC)"
          value={formatRupiah(totalValuation)}
          trendLabel="Inventaris Aktif"
          subtitle="total stok x HPP WAC"
          trendPositive
          accentTone="navy"
          icon3D={<Coins className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Jumlah SKU Aktif"
          value={`${activeProducts.length} SKU`}
          trendLabel="Terpantau"
          subtitle="produk siap distribusi"
          trendPositive
          accentTone="amber"
          icon3D={<Boxes className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Prioritas Restock"
          value={`${lowStockCount} SKU`}
          trendLabel="Stok Kritis"
          subtitle="segera order ke pemasok"
          trendPositive={false}
          accentTone="flame"
          icon3D={<AlertTriangle className="h-5 w-5" />}
        />
      </section>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "SKU", label: "Analisis Margin & HPP WAC" },
            { key: "OPNAME", label: "Stock Opname Fisik" },
            { key: "LOGS", label: "Kartu Mutasi Stok" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-2xl px-4 py-2 text-xs font-bold ${
              activeTab === tab.key
                ? "bg-sulo-navy text-white"
                : "border border-sulo-navy/15 bg-white/80 text-sulo-navy"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "SKU" && (
        <GlassCard variant="operational" className="p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                  <th className="py-2.5 font-semibold">SKU</th>
                  <th className="py-2.5 font-semibold">Nama Produk</th>
                  <th className="py-2.5 text-right font-semibold">HPP (WAC)</th>
                  <th className="py-2.5 text-right font-semibold">Harga Jual</th>
                  <th className="py-2.5 text-right font-semibold">Margin / Unit</th>
                  <th className="py-2.5 text-right font-semibold">Sisa Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sulo-navy/10">
                {activeProducts.map((prod) => {
                  const unitMargin = prod.sellingPrice - prod.activeWacHpp;
                  const marginPct =
                    prod.sellingPrice > 0
                      ? ((unitMargin / prod.sellingPrice) * 100).toFixed(0)
                      : "0";
                  const isLow = prod.currentStock <= prod.minStock;

                  return (
                    <tr key={prod.id}>
                      <td className="py-3 font-mono font-bold text-sulo-navy">{prod.sku}</td>
                      <td className="py-3 font-semibold text-sulo-navy">{prod.name}</td>
                      <td className="tabular-currency py-3 text-right text-sulo-navy/75">
                        {formatRupiah(prod.activeWacHpp)}
                      </td>
                      <td className="tabular-currency py-3 text-right font-bold text-sulo-navy">
                        {formatRupiah(prod.sellingPrice)}
                      </td>
                      <td className="tabular-currency py-3 text-right font-bold text-emerald-700">
                        {formatRupiah(unitMargin)} ({marginPct}%)
                      </td>
                      <td
                        className={`tabular-currency py-3 text-right font-extrabold ${
                          isLow ? "text-sulo-flame" : "text-sulo-navy"
                        }`}
                      >
                        {prod.currentStock} {prod.unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {activeTab === "OPNAME" && (
        <GlassCard variant="card" className="max-w-xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-sulo-flame" />
            <h2 className="text-base font-bold text-sulo-navy">Audit Stock Opname Gudang</h2>
          </div>
          <form onSubmit={handleRunOpname} className="space-y-4">
            <select
              value={opnameProductId}
              onChange={(e) => setOpnameProductId(e.target.value)}
              className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2.5 text-xs font-semibold"
            >
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} (Tercatat: {p.currentStock} {p.unit})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min={0}
              value={physicalStock}
              onChange={(e) => setPhysicalStock(Number(e.target.value) || 0)}
              placeholder="Jumlah fisik hasil hitung"
              className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
            />
            <input
              type="text"
              required
              value={opnameReason}
              onChange={(e) => setOpnameReason(e.target.value)}
              placeholder="Keterangan selisih stok..."
              className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
            />
            <FlameButton type="submit" variant="primary" size="md">
              Simpan Audit Opname
            </FlameButton>
          </form>
        </GlassCard>
      )}

      {activeTab === "LOGS" && (
        <GlassCard variant="operational" className="p-5">
          <h2 className="mb-3 text-base font-bold text-sulo-navy">Kartu Mutasi Stok</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                  <th className="py-2 font-semibold">Tanggal</th>
                  <th className="py-2 font-semibold">Produk</th>
                  <th className="py-2 font-semibold">Referensi & Keterangan</th>
                  <th className="py-2 text-right font-semibold">Mutasi</th>
                  <th className="py-2 text-right font-semibold">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sulo-navy/10">
                {stockLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 text-sulo-navy/70">{formatShortDate(log.date)}</td>
                    <td className="py-2.5 font-semibold text-sulo-navy">{log.productName}</td>
                    <td className="py-2.5 text-sulo-navy/75">
                      <span className="font-mono font-bold text-sulo-navy">{log.reference}</span> — {log.note}
                    </td>
                    <td
                      className={`tabular-currency py-2.5 text-right font-bold ${
                        log.quantityDelta >= 0 ? "text-emerald-700" : "text-sulo-flame"
                      }`}
                    >
                      {log.quantityDelta > 0 ? `+${log.quantityDelta}` : log.quantityDelta}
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
      )}
    </div>
  );
}