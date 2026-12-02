// src/components/suppliers/SuppliersModuleView.tsx
"use client";

import React, { useState } from "react";
import {
  Truck,
  Calculator,
  Plus,
  CheckCircle2,
  AlertCircle,
  Building2,
  MapPin,
  Phone,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { RbacRestrictedView } from "@/components/ui/RbacRestrictedView";
import {
  ROLE_METADATA,
  canManageSuppliers,
  canMutateFinance,
  type UserRole,
} from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

type CashMethod = "Tunai" | "Transfer Bank" | "QRIS";

export function SuppliersModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    suppliers,
    products,
    transactions,
    recordPurchase,
    addSupplier,
  } = useBusinessStore();

  // Penjaga RBAC jika peran tanpa otorisasi mengakses rute ini secara langsung
  if (!canManageSuppliers(routeRole)) {
    return <RbacRestrictedView role={routeRole} blockedModule="suppliers" />;
  }

  const roleMeta = ROLE_METADATA[routeRole];
  const canSettleAp = canMutateFinance(routeRole);

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const purchaseHistory = transactions.filter((tx) => tx.type === "PURCHASE");

  // State Form Restock (PO)
  const [supplierId, setSupplierId] = useState<string>("");
  const [productId, setProductId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(10);
  const [unitPurchasePrice, setUnitPurchasePrice] = useState<number | null>(
    null
  );
  const [paymentTerm, setPaymentTerm] = useState<"LUNAS" | "TEMPO">("LUNAS");
  const [paymentMethod, setPaymentMethod] =
    useState<CashMethod>("Transfer Bank");
  const [dueDate, setDueDate] = useState<string>("");

  // State Form Tambah Pemasok
  const [showNewSup, setShowNewSup] = useState<boolean>(false);
  const [supCode, setSupCode] = useState<string>("");
  const [supName, setSupName] = useState<string>("");
  const [picName, setPicName] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [address, setAddress] = useState<string>("");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const effectiveSupplierId = supplierId || suppliers[0]?.id || "";
  const effectiveProductId = productId || activeProducts[0]?.id || "";

  const selectedProduct = activeProducts.find(
    (p) => p.id === effectiveProductId
  );
  const effectiveUnitPurchasePrice =
    unitPurchasePrice !== null
      ? unitPurchasePrice
      : (selectedProduct?.activeWacHpp ?? 0);

  const totalPayables = suppliers.reduce(
    (sum, s) => sum + s.activePayableBalance,
    0
  );

  // Simulasi HPP Weighted Average Cost (WAC)
  const oldValuation = selectedProduct
    ? selectedProduct.currentStock * selectedProduct.activeWacHpp
    : 0;
  const incomingValuation =
    Math.max(0, quantity) * Math.max(0, effectiveUnitPurchasePrice);
  const projectedTotalStock =
    (selectedProduct?.currentStock ?? 0) + Math.max(0, quantity);
  const projectedWacHpp =
    projectedTotalStock > 0
      ? Number(
          ((oldValuation + incomingValuation) / projectedTotalStock).toFixed(2)
        )
      : effectiveUnitPurchasePrice;

  const handleSubmitRestock = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      const res = recordPurchase({
        supplierId: effectiveSupplierId,
        productId: effectiveProductId,
        quantity,
        unitPurchasePrice: effectiveUnitPurchasePrice,
        paymentTerm,
        paymentMethod: paymentTerm === "LUNAS" ? paymentMethod : "Tempo",
        dueDate: paymentTerm === "TEMPO" ? dueDate : undefined,
      });
      setDueDate("");
      setUnitPurchasePrice(null);
      setFeedback({
        type: "success",
        text: `Restock ${res.refNumber} tersimpan! HPP WAC diperbarui menjadi ${formatRupiah(res.newWacHpp)}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mencatat pembelian restock.",
      });
    }
  };

  const handleCreateSupplier = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      addSupplier({
        code: supCode.trim() || undefined,
        name: supName,
        picName,
        phone,
        address,
      });
      setSupCode("");
      setSupName("");
      setPicName("");
      setPhone("");
      setAddress("");
      setShowNewSup(false);
      setFeedback({
        type: "success",
        text: "Pemasok baru beserta kode dan alamat berhasil ditambahkan.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menambah pemasok.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <GlassCard
        variant="card"
        className="flex flex-wrap items-center justify-between gap-4 p-5"
      >
        <div>
          <span className="rounded-md bg-sulo-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            {roleMeta.shortTitle} Procurement & WAC Engine
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Supplier Management & Restock (HPP WAC)
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Setiap pembelian stok otomatis menghitung ulang HPP Weighted Average Cost dan memperbarui kas/utang.
          </p>
        </div>

        <FlameButton
          type="button"
          variant="secondary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setShowNewSup((prev) => !prev)}
        >
          {showNewSup ? "Tutup Form Pemasok" : "Tambah Pemasok"}
        </FlameButton>
      </GlassCard>

      {/* Notifikasi Umpan Balik */}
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

      {/* Form Tambah Pemasok */}
      {showNewSup && (
        <GlassCard variant="card" aiHighlight className="p-5">
          <h2 className="mb-4 text-base font-bold text-sulo-navy">
            Daftarkan Pemasok Baru
          </h2>
          <form onSubmit={handleCreateSupplier} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Kode Pemasok (Opsional)
                </label>
                <input
                  type="text"
                  value={supCode}
                  onChange={(e) => setSupCode(e.target.value)}
                  placeholder={`Otomatis: SUP-${String(suppliers.length + 1).padStart(3, "0")}`}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-mono text-xs uppercase text-sulo-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Nama PT / CV Pemasok *
                </label>
                <input
                  type="text"
                  required
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  placeholder="Contoh: PT Kopi Celebes Jaya"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs text-sulo-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Nama Kontak PIC *
                </label>
                <input
                  type="text"
                  required
                  value={picName}
                  onChange={(e) => setPicName(e.target.value)}
                  placeholder="Contoh: Andi Pratama"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs text-sulo-navy"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  No. Telepon / WhatsApp
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812-xxxx-xxxx"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs text-sulo-navy"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-9">
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Alamat Gudang / Kantor Pemasok
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Contoh: Jl. Sultan Alauddin No. 88, Makassar"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs text-sulo-navy"
                />
              </div>

              <div className="flex items-end sm:col-span-3">
                <FlameButton
                  type="submit"
                  variant="primary"
                  size="md"
                  className="w-full"
                >
                  Simpan Pemasok
                </FlameButton>
              </div>
            </div>
          </form>
        </GlassCard>
      )}

      {/* KPI Ringkasan Pengadaan */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <TiltKpiCard
          title="Total Pemasok Aktif"
          value={`${suppliers.length} Mitra`}
          trendLabel="Terverifikasi"
          subtitle="pemasok bahan baku & produk"
          trendPositive
          accentTone="navy"
          icon3D={<Building2 className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Total Utang Pemasok (AP)"
          value={formatRupiah(totalPayables)}
          trendLabel="Tagihan Tempo"
          subtitle={
            canSettleAp
              ? "dapat dilunasi di modul Finance"
              : "pelunasan oleh Owner / Admin"
          }
          trendPositive={false}
          accentTone="flame"
          icon3D={<Truck className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Transaksi PO Tercatat"
          value={`${purchaseHistory.length} PO`}
          trendLabel="WAC Otomatis"
          subtitle="terhubung ke kartu stok"
          trendPositive
          accentTone="amber"
          icon3D={<Calculator className="h-5 w-5" />}
        />
      </section>

      {/* Grid: Form Restock + Kalkulator WAC (Kiri) & Direktori Pemasok (Kanan) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard variant="card" aiHighlight className="p-5 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2 border-b border-sulo-navy/10 pb-3">
            <Calculator className="h-5 w-5 text-sulo-flame" />
            <div>
              <h2 className="text-base font-bold text-sulo-navy">
                Input Pembelian Restock & Kalkulasi HPP WAC
              </h2>
              <p className="text-xs text-sulo-navy/60">
                Pratinjau perubahan modal rata-rata tertimbang sebelum menyimpan transaksi
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmitRestock} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Pemasok *
                </label>
                <select
                  value={effectiveSupplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-semibold text-sulo-navy"
                >
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      [{s.code}] {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Produk SKU yang Dibeli *
                </label>
                <select
                  value={effectiveProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setProductId(nextId);
                    const found = activeProducts.find((p) => p.id === nextId);
                    setUnitPurchasePrice(found ? found.activeWacHpp : 0);
                  }}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-semibold text-sulo-navy"
                >
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Jumlah Barang Masuk ({selectedProduct?.unit ?? "unit"}) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={quantity || ""}
                  onChange={(e) => setQuantity(Number(e.target.value) || 0)}
                  className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Harga Beli Satuan Baru (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={effectiveUnitPurchasePrice || ""}
                  onChange={(e) =>
                    setUnitPurchasePrice(Number(e.target.value) || 0)
                  }
                  className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold"
                />
              </div>
            </div>

            {selectedProduct && (
              <div className="rounded-2xl border border-sulo-tangerine/35 bg-white/90 p-4 text-xs">
                <p className="mb-2 font-bold uppercase tracking-wider text-sulo-flame">
                  Simulasi HPP Weighted Average Cost (WAC)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-sulo-navy/60">HPP WAC Lama</p>
                    <p className="tabular-currency mt-0.5 font-bold text-sulo-navy">
                      {formatRupiah(selectedProduct.activeWacHpp)}
                    </p>
                    <p className="text-[10px] text-sulo-navy/55">
                      Stok: {selectedProduct.currentStock}{" "}
                      {selectedProduct.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-sulo-navy/60">Total Nilai PO</p>
                    <p className="tabular-currency mt-0.5 font-bold text-sulo-navy">
                      {formatRupiah(incomingValuation)}
                    </p>
                    <p className="text-[10px] text-sulo-navy/55">
                      +{quantity} {selectedProduct.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-sulo-navy/60">HPP WAC Baru</p>
                    <p className="tabular-currency mt-0.5 text-sm font-extrabold text-emerald-700">
                      {formatRupiah(projectedWacHpp)}
                    </p>
                    <p className="text-[10px] text-sulo-navy/55">
                      Total: {projectedTotalStock} {selectedProduct.unit}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sulo-navy/10 bg-white/75 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPaymentTerm("LUNAS")}
                className={`rounded-xl py-2 ${
                  paymentTerm === "LUNAS"
                    ? "bg-sulo-navy text-white"
                    : "text-sulo-navy/70"
                }`}
              >
                Lunas (Potong Kas)
              </button>
              <button
                type="button"
                onClick={() => setPaymentTerm("TEMPO")}
                className={`rounded-xl py-2 ${
                  paymentTerm === "TEMPO"
                    ? "bg-sulo-flame text-white"
                    : "text-sulo-navy/70"
                }`}
              >
                Tempo (Catat Utang)
              </button>
            </div>

            {paymentTerm === "LUNAS" ? (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Metode Pembayaran Kas
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as CashMethod)
                  }
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
                >
                  <option value="Transfer Bank">Transfer Bank</option>
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Tanggal Jatuh Tempo Pembayaran *
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs"
                />
              </div>
            )}

            <FlameButton
              type="submit"
              variant="primary"
              size="md"
              className="w-full"
            >
              Simpan Pembelian & Perbarui HPP WAC
            </FlameButton>
          </form>
        </GlassCard>

        {/* Direktori Pemasok */}
        <GlassCard variant="operational" className="p-5 lg:col-span-5">
          <h2 className="mb-4 text-base font-bold text-sulo-navy">
            Direktori Mitra Pemasok
          </h2>
          <div className="space-y-3">
            {suppliers.map((sup) => (
              <div
                key={sup.id}
                className="rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-sulo-navy px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                        {sup.code}
                      </span>
                      <p className="font-bold text-sulo-navy">{sup.name}</p>
                    </div>
                    <p className="flex items-center gap-1.5 text-[11px] text-sulo-navy/70">
                      <Phone className="h-3 w-3 shrink-0 text-sulo-flame" />
                      <span>
                        PIC: {sup.picName} ({sup.phone})
                      </span>
                    </p>
                    <p className="flex items-start gap-1.5 text-[11px] text-sulo-navy/60">
                      <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-sulo-navy/50" />
                      <span>{sup.address}</span>
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <span className="text-[10px] font-semibold text-sulo-navy/55">
                      Utang Aktif
                    </span>
                    <p
                      className={`tabular-currency font-extrabold ${
                        sup.activePayableBalance > 0
                          ? "text-sulo-flame"
                          : "text-emerald-700"
                      }`}
                    >
                      {sup.activePayableBalance > 0
                        ? formatRupiah(sup.activePayableBalance)
                        : "Lunas"}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>
      </div>

      {/* Riwayat Pembelian (PO) */}
      <GlassCard variant="operational" className="p-5">
        <h2 className="mb-3 text-base font-bold text-sulo-navy">
          Riwayat Pembelian Stok (PO)
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2.5 font-semibold">No. PO</th>
                <th className="py-2.5 font-semibold">Tanggal</th>
                <th className="py-2.5 font-semibold">Pemasok & Barang</th>
                <th className="py-2.5 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">
                  Total Pembelian
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {purchaseHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-sulo-navy/55"
                  >
                    Belum ada riwayat pembelian stok (PO) yang tercatat.
                  </td>
                </tr>
              ) : (
                purchaseHistory.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-3 font-mono font-bold text-sulo-navy">
                      {tx.refNumber}
                    </td>
                    <td className="py-3 text-sulo-navy/70">
                      {formatShortDate(tx.date)}
                    </td>
                    <td className="py-3">
                      <p className="font-bold text-sulo-navy">{tx.partyName}</p>
                      <p className="text-[11px] text-sulo-navy/65">
                        {tx.title}
                      </p>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          tx.paymentStatus === "PAID"
                            ? "bg-emerald-500/15 text-emerald-800"
                            : "bg-sulo-amber/30 text-sulo-navy"
                        }`}
                      >
                        {tx.paymentStatus === "PAID"
                          ? `Lunas (${tx.paymentMethod})`
                          : `Tempo (Jatuh Tempo ${tx.dueDate ? formatShortDate(tx.dueDate) : "-"})`}
                      </span>
                    </td>
                    <td className="tabular-currency py-3 text-right font-bold text-sulo-navy">
                      {formatRupiah(tx.grandTotal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}