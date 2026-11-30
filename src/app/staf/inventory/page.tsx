// src/app/staf/inventory/page.tsx
"use client";

import React, { useState } from "react";
import {
  Boxes,
  AlertTriangle,
  PackagePlus,
  CheckCircle2,
  AlertCircle,
  Search,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah } from "@/lib/format";

export default function StafInventoryPage() {
  const { activeUser, products, recordWarehouseReceiving } = useBusinessStore();

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const [searchQuery, setSearchQuery] = useState("");
  const [receiveProductId, setReceiveProductId] = useState<string>(activeProducts[0]?.id || "");
  const [receiveQty, setReceiveQty] = useState<number>(0);
  const [receiveNote, setReceiveNote] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const lowStockProducts = activeProducts.filter((p) => p.currentStock <= p.minStock);
  const filteredProducts = activeProducts.filter(
    (p) =>
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleReceiveStock = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      recordWarehouseReceiving(receiveProductId, receiveQty, receiveNote);
      setReceiveQty(0);
      setReceiveNote("");
      setFeedback({
        type: "success",
        text: "Jumlah barang masuk berhasil ditambahkan ke stok rak.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mencatat barang masuk.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="rounded-md bg-sulo-navy/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-navy">
            Staf Gudang & Rak • {activeUser.fullName}
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Cek Stok & Penerimaan Barang
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Pantau jumlah stok tersedia untuk penjualan kasir dan catat kuantitas barang yang tiba di gudang.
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

      {/* KPI Operasional Staf (Tanpa Valuasi Modal / HPP) */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <TiltKpiCard
          title="Total Produk Tersedia"
          value={`${activeProducts.length} SKU`}
          trendLabel="Katalog Aktif"
          subtitle="siap dijual di kasir"
          trendPositive
          accentTone="navy"
          icon3D={<Boxes className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Perlu Restock Segera"
          value={`${lowStockProducts.length} Produk`}
          trendLabel="Stok Menipis"
          subtitle="informasikan ke Manager / Admin"
          trendPositive={false}
          accentTone="flame"
          icon3D={<AlertTriangle className="h-5 w-5" />}
        />
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Tabel Stok Produk Aktif (Tanpa Kolom HPP & Arsip) */}
        <GlassCard variant="operational" className="p-5 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-sulo-navy">Ketersediaan Stok Rak</h2>
            <div className="relative w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-sulo-navy/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari SKU atau nama produk..."
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 py-2 pl-9 pr-3 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                  <th className="py-2.5 font-semibold">SKU</th>
                  <th className="py-2.5 font-semibold">Nama Produk</th>
                  <th className="py-2.5 text-right font-semibold">Harga Jual</th>
                  <th className="py-2.5 text-right font-semibold">Sisa Stok</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sulo-navy/10">
                {filteredProducts.map((prod) => {
                  const isLow = prod.currentStock <= prod.minStock;
                  return (
                    <tr key={prod.id}>
                      <td className="py-3 font-mono font-bold text-sulo-navy">{prod.sku}</td>
                      <td className="py-3">
                        <p className="font-bold text-sulo-navy">{prod.name}</p>
                        <p className="text-[11px] text-sulo-navy/60">{prod.category}</p>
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
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>

        {/* Form Terima Barang Masuk (Kuantitas Fisik Saja) */}
        <GlassCard variant="card" className="p-5 lg:col-span-4">
          <div className="mb-4 flex items-center gap-2 border-b border-sulo-navy/10 pb-3">
            <PackagePlus className="h-5 w-5 text-sulo-flame" />
            <div>
              <h2 className="text-base font-bold text-sulo-navy">Terima Barang Masuk</h2>
              <p className="text-[11px] text-sulo-navy/60">
                Catat kuantitas barang yang tiba dari pengiriman
              </p>
            </div>
          </div>

          <form onSubmit={handleReceiveStock} className="space-y-4">
            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Pilih Produk
              </label>
              <select
                value={receiveProductId}
                onChange={(e) => setReceiveProductId(e.target.value)}
                className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-semibold text-sulo-navy"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.sku} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Jumlah Masuk *
              </label>
              <input
                type="number"
                required
                min={1}
                value={receiveQty || ""}
                onChange={(e) => setReceiveQty(Number(e.target.value) || 0)}
                placeholder="10"
                className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Catatan Surat Jalan
              </label>
              <input
                type="text"
                value={receiveNote}
                onChange={(e) => setReceiveNote(e.target.value)}
                placeholder="Contoh: Diterima kondisi baik dari kurir"
                className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
              />
            </div>

            <FlameButton type="submit" variant="primary" size="md" className="w-full">
              Simpan Barang Masuk
            </FlameButton>
          </form>
        </GlassCard>
      </div>
    </div>
  );
}