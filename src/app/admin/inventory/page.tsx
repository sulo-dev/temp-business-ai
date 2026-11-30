// src/app/admin/inventory/page.tsx
"use client";

import React, { useState } from "react";
import {
  Boxes,
  Coins,
  AlertTriangle,
  Plus,
  ClipboardCheck,
  Archive,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

export default function AdminInventoryPage() {
  const {
    products,
    stockLogs,
    addProduct,
    toggleProductArchive,
    recordStockOpname,
  } = useBusinessStore();

  const [activeTab, setActiveTab] = useState<"SKU" | "OPNAME" | "LOGS">("SKU");
  const [showNewSkuForm, setShowNewSkuForm] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Biji Kopi");
  const [unit, setUnit] = useState("pcs");
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [initialWacHpp, setInitialWacHpp] = useState<number>(0);
  const [initialStock, setInitialStock] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(5);

  const [opnameProductId, setOpnameProductId] = useState<string>(products[0]?.id || "");
  const [physicalStock, setPhysicalStock] = useState<number>(0);
  const [opnameReason, setOpnameReason] = useState<string>("");

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const lowStockCount = activeProducts.filter((p) => p.currentStock <= p.minStock).length;
  const totalValuation = activeProducts.reduce(
    (sum, p) => sum + p.currentStock * p.activeWacHpp,
    0
  );

  const handleCreateSku = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      addProduct({
        sku,
        name,
        category,
        unit,
        sellingPrice,
        initialWacHpp,
        initialStock,
        minStock,
      });
      setSku("");
      setName("");
      setSellingPrice(0);
      setInitialWacHpp(0);
      setInitialStock(0);
      setShowNewSkuForm(false);
      setFeedback({ type: "success", text: "Produk SKU baru berhasil disimpan." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan produk.",
      });
    }
  };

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
        text: `Stock Opname selesai. Selisih stok: ${res.difference > 0 ? `+${res.difference}` : res.difference}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan opname.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="rounded-md bg-sulo-flame/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-flame">
            Admin Inventory & Stock Control
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Manajemen Stok & HPP (WAC)
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Kelola katalog SKU datar, penyesuaian Stock Opname, dan pantau nilai persediaan gudang.
          </p>
        </div>

        <FlameButton
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setShowNewSkuForm((prev) => !prev)}
        >
          {showNewSkuForm ? "Tutup Form" : "Tambah SKU Baru"}
        </FlameButton>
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
          title="Total Valuasi Stok (WAC)"
          value={formatRupiah(totalValuation)}
          trendLabel="Nilai Modal"
          subtitle="persediaan aktif di gudang"
          trendPositive
          accentTone="navy"
          icon3D={<Coins className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Produk SKU Aktif"
          value={`${activeProducts.length} Item`}
          trendLabel="Siap Transaksi"
          subtitle="terhubung ke POS Hybrid"
          trendPositive
          accentTone="amber"
          icon3D={<Boxes className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Stok Hampir Habis"
          value={`${lowStockCount} Produk`}
          trendLabel="Peringatan"
          subtitle="segera ajukan restock"
          trendPositive={false}
          accentTone="flame"
          icon3D={<AlertTriangle className="h-5 w-5" />}
        />
      </section>

      {showNewSkuForm && (
        <GlassCard variant="card" className="p-5">
          <h2 className="mb-4 text-base font-bold text-sulo-navy">Tambah SKU Baru</h2>
          <form onSubmit={handleCreateSku} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="Kode SKU (mis. SKU-KP-009)"
              className="rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-mono uppercase"
            />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Produk"
              className="rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Kategori"
                className="w-2/3 rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Satuan"
                className="w-1/3 rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
              />
            </div>
            <input
              type="number"
              required
              min={1}
              value={sellingPrice || ""}
              onChange={(e) => setSellingPrice(Number(e.target.value) || 0)}
              placeholder="Harga Jual (Rp)"
              className="tabular-currency rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              required
              min={0}
              value={initialWacHpp || ""}
              onChange={(e) => setInitialWacHpp(Number(e.target.value) || 0)}
              placeholder="HPP Awal WAC (Rp)"
              className="tabular-currency rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={0}
              value={initialStock || ""}
              onChange={(e) => setInitialStock(Number(e.target.value) || 0)}
              placeholder="Stok Awal"
              className="tabular-currency rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={0}
              value={minStock}
              onChange={(e) => setMinStock(Number(e.target.value) || 0)}
              placeholder="Min. Stok"
              className="tabular-currency rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
            />
            <FlameButton type="submit" variant="primary" size="md">
              Simpan SKU
            </FlameButton>
          </form>
        </GlassCard>
      )}

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "SKU", label: "Daftar SKU & HPP WAC" },
            { key: "OPNAME", label: "Stock Opname" },
            { key: "LOGS", label: "Mutasi Stok" },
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
                  <th className="py-2.5 text-right font-semibold">Stok</th>
                  <th className="py-2.5 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sulo-navy/10">
                {products.map((prod) => (
                  <tr key={prod.id} className={prod.status === "ARCHIVED" ? "opacity-55" : ""}>
                    <td className="py-3 font-mono font-bold text-sulo-navy">{prod.sku}</td>
                    <td className="py-3 font-semibold text-sulo-navy">{prod.name}</td>
                    <td className="tabular-currency py-3 text-right text-sulo-navy/75">
                      {formatRupiah(prod.activeWacHpp)}
                    </td>
                    <td className="tabular-currency py-3 text-right font-bold text-sulo-navy">
                      {formatRupiah(prod.sellingPrice)}
                    </td>
                    <td
                      className={`tabular-currency py-3 text-right font-extrabold ${
                        prod.currentStock <= prod.minStock ? "text-sulo-flame" : "text-emerald-700"
                      }`}
                    >
                      {prod.currentStock} {prod.unit}
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => toggleProductArchive(prod.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-sulo-navy/15 bg-white px-2.5 py-1 text-[11px] font-bold text-sulo-navy"
                      >
                        {prod.status === "ACTIVE" ? (
                          <>
                            <Archive className="h-3 w-3" /> Arsip
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3 w-3" /> Aktifkan
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {activeTab === "OPNAME" && (
        <GlassCard variant="card" className="max-w-xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <ClipboardCheck className="h-5 w-5 text-sulo-flame" />
            <h2 className="text-base font-bold text-sulo-navy">Input Stock Opname Fisik</h2>
          </div>
          <form onSubmit={handleRunOpname} className="space-y-4">
            <select
              value={opnameProductId}
              onChange={(e) => setOpnameProductId(e.target.value)}
              className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2.5 text-xs font-semibold"
            >
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} — {p.name} (Sistem: {p.currentStock} {p.unit})
                </option>
              ))}
            </select>
            <input
              type="number"
              required
              min={0}
              value={physicalStock}
              onChange={(e) => setPhysicalStock(Number(e.target.value) || 0)}
              placeholder="Jumlah fisik aktual"
              className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
            />
            <input
              type="text"
              required
              value={opnameReason}
              onChange={(e) => setOpnameReason(e.target.value)}
              placeholder="Alasan penyesuaian opname..."
              className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
            />
            <FlameButton type="submit" variant="primary" size="md">
              Terapkan Penyesuaian Stok
            </FlameButton>
          </form>
        </GlassCard>
      )}

      {activeTab === "LOGS" && (
        <GlassCard variant="operational" className="p-5">
          <h2 className="mb-3 text-base font-bold text-sulo-navy">Riwayat Mutasi Stok</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                  <th className="py-2 font-semibold">Tanggal</th>
                  <th className="py-2 font-semibold">Produk</th>
                  <th className="py-2 font-semibold">Referensi & Catatan</th>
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