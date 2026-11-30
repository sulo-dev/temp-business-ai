// src/app/owner/inventory/page.tsx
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
  Search,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

export default function OwnerInventoryPage() {
  const {
    products,
    stockLogs,
    addProduct,
    toggleProductArchive,
    recordStockOpname,
  } = useBusinessStore();

  const [activeTab, setActiveTab] = useState<"SKU" | "OPNAME" | "LOGS">("SKU");
  const [searchQuery, setSearchQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // State Form Tambah SKU Flat
  const [showNewSkuForm, setShowNewSkuForm] = useState(false);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Minuman");
  const [unit, setUnit] = useState("pcs");
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [initialWacHpp, setInitialWacHpp] = useState<number>(0);
  const [initialStock, setInitialStock] = useState<number>(0);
  const [minStock, setMinStock] = useState<number>(5);

  // State Stock Opname
  const [opnameProductId, setOpnameProductId] = useState<string>(products[0]?.id || "");
  const [physicalStock, setPhysicalStock] = useState<number>(0);
  const [opnameReason, setOpnameReason] = useState<string>("");

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const archivedProducts = products.filter((p) => p.status === "ARCHIVED");
  const lowStockCount = activeProducts.filter((p) => p.currentStock <= p.minStock).length;
  const totalValuation = activeProducts.reduce(
    (sum, p) => sum + p.currentStock * p.activeWacHpp,
    0
  );

  const displayedProducts = products.filter((p) => {
    const matchesStatus = showArchived ? true : p.status === "ACTIVE";
    const matchesSearch =
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const selectedOpnameProd = products.find((p) => p.id === opnameProductId);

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
      setFeedback({ type: "success", text: "Produk SKU baru berhasil ditambahkan ke katalog." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menambah produk.",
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
        text: `Stock Opname tercatat. Selisih stok disesuaikan (${res.difference > 0 ? `+${res.difference}` : res.difference}).`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan Stock Opname.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="rounded-md bg-sulo-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            Owner Inventory & WAC Valuation
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Inventory Management & Stock Opname
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Struktur Flat SKU dengan HPP Weighted Average Cost (WAC) real-time, Stock Opname, dan arsip produk.
          </p>
        </div>

        <FlameButton
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setShowNewSkuForm((prev) => !prev)}
        >
          {showNewSkuForm ? "Tutup Form SKU" : "Tambah Produk SKU"}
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

      {/* KPI Gudang & Valuasi */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Valuasi Aset Stok (WAC)"
          value={formatRupiah(totalValuation)}
          trendLabel="Modal Tertanam"
          subtitle="total stok x HPP WAC aktif"
          trendPositive
          accentTone="navy"
          icon3D={<Coins className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Total SKU Aktif"
          value={`${activeProducts.length} SKU`}
          trendLabel="Flat Catalog"
          subtitle="siap dijual di POS"
          trendPositive
          accentTone="amber"
          icon3D={<Boxes className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Peringatan Stok Menipis"
          value={`${lowStockCount} SKU`}
          trendLabel="Perlu Restock"
          subtitle="menyentuh batas minimum"
          trendPositive={false}
          accentTone="flame"
          icon3D={<AlertTriangle className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Produk Diarsipkan"
          value={`${archivedProducts.length} SKU`}
          trendLabel="Non-Aktif"
          subtitle="riwayat transaksi tetap aman"
          trendPositive
          accentTone="navy"
          icon3D={<Archive className="h-5 w-5" />}
        />
      </section>

      {/* Form Tambah SKU Baru */}
      {showNewSkuForm && (
        <GlassCard variant="card" aiHighlight className="p-5">
          <h2 className="mb-4 text-base font-bold text-sulo-navy">
            Daftarkan Produk Flat SKU Baru
          </h2>
          <form onSubmit={handleCreateSku} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">Kode SKU *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="SKU-KP-010"
                className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-mono uppercase"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">Nama Produk *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Kopi Robusta Sidrap 500g"
                className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">Kategori & Satuan</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Biji Kopi"
                  className="w-2/3 rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="pack"
                  className="w-1/3 rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">Harga Jual (Rp) *</label>
              <input
                type="number"
                required
                min={1}
                value={sellingPrice || ""}
                onChange={(e) => setSellingPrice(Number(e.target.value) || 0)}
                className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">HPP Awal WAC (Rp) *</label>
              <input
                type="number"
                required
                min={0}
                value={initialWacHpp || ""}
                onChange={(e) => setInitialWacHpp(Number(e.target.value) || 0)}
                className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">Stok Awal</label>
              <input
                type="number"
                min={0}
                value={initialStock || ""}
                onChange={(e) => setInitialStock(Number(e.target.value) || 0)}
                className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">Batas Minimum Stok</label>
              <input
                type="number"
                min={0}
                value={minStock}
                onChange={(e) => setMinStock(Number(e.target.value) || 0)}
                className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="flex items-end">
              <FlameButton type="submit" variant="primary" size="md" className="w-full">
                Simpan Produk
              </FlameButton>
            </div>
          </form>
        </GlassCard>
      )}

      {/* Navigasi Tab Modul Inventory */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "SKU", label: "Katalog SKU & HPP WAC" },
            { key: "OPNAME", label: "Stock Opname (Audit Fisik)" },
            { key: "LOGS", label: "Kartu Mutasi Stok" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-2xl px-4 py-2 text-xs font-bold transition ${
              activeTab === tab.key
                ? "bg-sulo-navy text-white"
                : "border border-sulo-navy/15 bg-white/80 text-sulo-navy hover:bg-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Katalog SKU & HPP WAC */}
      {activeTab === "SKU" && (
        <GlassCard variant="operational" className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-sulo-navy/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode SKU, nama, atau kategori..."
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 py-2 pl-9 pr-3 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-sulo-navy">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="h-4 w-4 accent-sulo-flame"
              />
              <span>Tampilkan Produk Diarsipkan</span>
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-xs">
              <thead>
                <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                  <th className="py-2.5 font-semibold">SKU</th>
                  <th className="py-2.5 font-semibold">Nama Produk</th>
                  <th className="py-2.5 text-right font-semibold">HPP (WAC)</th>
                  <th className="py-2.5 text-right font-semibold">Harga Jual</th>
                  <th className="py-2.5 text-right font-semibold">Stok Fisik</th>
                  <th className="py-2.5 text-right font-semibold">Valuasi Stok</th>
                  <th className="py-2.5 text-right font-semibold">Status / Arsip</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sulo-navy/10">
                {displayedProducts.map((prod) => {
                  const isLow = prod.status === "ACTIVE" && prod.currentStock <= prod.minStock;
                  const valuation = prod.currentStock * prod.activeWacHpp;

                  return (
                    <tr
                      key={prod.id}
                      className={prod.status === "ARCHIVED" ? "bg-sulo-navy/[0.03] opacity-60" : ""}
                    >
                      <td className="py-3 font-mono font-bold text-sulo-navy">{prod.sku}</td>
                      <td className="py-3">
                        <p className="font-bold text-sulo-navy">{prod.name}</p>
                        <p className="text-[11px] text-sulo-navy/60">
                          {prod.category} • Min. Stok: {prod.minStock} {prod.unit}
                        </p>
                      </td>
                      <td className="tabular-currency py-3 text-right font-semibold text-sulo-navy/80">
                        {formatRupiah(prod.activeWacHpp)}
                      </td>
                      <td className="tabular-currency py-3 text-right font-bold text-sulo-navy">
                        {formatRupiah(prod.sellingPrice)}
                      </td>
                      <td
                        className={`tabular-currency py-3 text-right font-extrabold ${
                          isLow ? "text-sulo-flame" : "text-emerald-700"
                        }`}
                      >
                        {prod.currentStock} {prod.unit}
                      </td>
                      <td className="tabular-currency py-3 text-right font-bold text-sulo-navy">
                        {formatRupiah(valuation)}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => toggleProductArchive(prod.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-sulo-navy/15 bg-white px-2.5 py-1 text-[11px] font-bold text-sulo-navy hover:border-sulo-flame hover:text-sulo-flame"
                        >
                          {prod.status === "ACTIVE" ? (
                            <>
                              <Archive className="h-3 w-3" /> Arsipkan
                            </>
                          ) : (
                            <>
                              <RotateCcw className="h-3 w-3" /> Pulihkan
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      )}

      {/* TAB 2: Stock Opname */}
      {activeTab === "OPNAME" && (
        <GlassCard variant="card" className="max-w-2xl p-6">
          <div className="mb-4 flex items-center gap-2.5 border-b border-sulo-navy/10 pb-3">
            <ClipboardCheck className="h-5 w-5 text-sulo-flame" />
            <div>
              <h2 className="text-base font-bold text-sulo-navy">
                Penyesuaian Stock Opname Fisik
              </h2>
              <p className="text-xs text-sulo-navy/60">
                Sesuaikan saldo stok sistem dengan hasil hitung fisik di gudang.
              </p>
            </div>
          </div>

          <form onSubmit={handleRunOpname} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-sulo-navy">
                Pilih Produk SKU
              </label>
              <select
                value={opnameProductId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setOpnameProductId(nextId);
                  const found = products.find((p) => p.id === nextId);
                  if (found) setPhysicalStock(found.currentStock);
                }}
                className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2.5 text-xs font-semibold text-sulo-navy"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name} (Stok Sistem: {p.currentStock} {p.unit})
                  </option>
                ))}
              </select>
            </div>

            {selectedOpnameProd && (
              <div className="grid grid-cols-3 gap-3 rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 text-xs">
                <div>
                  <p className="text-sulo-navy/60">Stok Tercatat Sistem</p>
                  <p className="mt-0.5 text-sm font-extrabold text-sulo-navy">
                    {selectedOpnameProd.currentStock} {selectedOpnameProd.unit}
                  </p>
                </div>
                <div>
                  <p className="text-sulo-navy/60">Selisih Hitung</p>
                  <p
                    className={`mt-0.5 text-sm font-extrabold ${
                      physicalStock - selectedOpnameProd.currentStock < 0
                        ? "text-sulo-flame"
                        : "text-emerald-700"
                    }`}
                  >
                    {physicalStock - selectedOpnameProd.currentStock > 0
                      ? `+${physicalStock - selectedOpnameProd.currentStock}`
                      : physicalStock - selectedOpnameProd.currentStock}{" "}
                    {selectedOpnameProd.unit}
                  </p>
                </div>
                <div>
                  <p className="text-sulo-navy/60">Dampak Valuasi (WAC)</p>
                  <p className="tabular-currency mt-0.5 text-sm font-extrabold text-sulo-navy">
                    {formatRupiah(
                      (physicalStock - selectedOpnameProd.currentStock) *
                        selectedOpnameProd.activeWacHpp
                    )}
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-sulo-navy">
                  Jumlah Stok Fisik Aktual *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={physicalStock}
                  onChange={(e) => setPhysicalStock(Number(e.target.value) || 0)}
                  className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-sulo-navy">
                  Catatan Audit Opname *
                </label>
                <input
                  type="text"
                  required
                  value={opnameReason}
                  onChange={(e) => setOpnameReason(e.target.value)}
                  placeholder="Contoh: Kemasan rusak / audit bulanan"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
                />
              </div>
            </div>

            <FlameButton type="submit" variant="primary" size="md">
              Simpan Hasil Stock Opname
            </FlameButton>
          </form>
        </GlassCard>
      )}

      {/* TAB 3: Kartu Mutasi Stok */}
      {activeTab === "LOGS" && (
        <GlassCard variant="operational" className="p-5">
          <h2 className="mb-4 text-base font-bold text-sulo-navy">
            Kartu Mutasi Keluar-Masuk Stok
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead>
                <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                  <th className="py-2.5 font-semibold">Tanggal</th>
                  <th className="py-2.5 font-semibold">SKU & Produk</th>
                  <th className="py-2.5 font-semibold">Referensi</th>
                  <th className="py-2.5 font-semibold">Keterangan & Petugas</th>
                  <th className="py-2.5 text-right font-semibold">Mutasi</th>
                  <th className="py-2.5 text-right font-semibold">Saldo Akhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sulo-navy/10">
                {stockLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-3 text-sulo-navy/70">{formatShortDate(log.date)}</td>
                    <td className="py-3">
                      <span className="font-mono font-bold text-sulo-navy">{log.sku}</span>
                      <p className="text-[11px] text-sulo-navy/75">{log.productName}</p>
                    </td>
                    <td className="py-3 font-mono font-semibold text-sulo-navy">{log.reference}</td>
                    <td className="py-3">
                      <p className="text-sulo-navy">{log.note}</p>
                      <p className="text-[10px] text-sulo-navy/55">Oleh: {log.actorName}</p>
                    </td>
                    <td
                      className={`tabular-currency py-3 text-right font-extrabold ${
                        log.quantityDelta >= 0 ? "text-emerald-700" : "text-sulo-flame"
                      }`}
                    >
                      {log.quantityDelta > 0 ? `+${log.quantityDelta}` : log.quantityDelta}
                    </td>
                    <td className="tabular-currency py-3 text-right font-bold text-sulo-navy">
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