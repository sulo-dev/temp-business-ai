// src/components/pos/PosModuleView.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ShoppingCart,
  Search,
  Plus,
  Minus,
  Trash2,
  Receipt,
  Ban,
  CheckCircle2,
  AlertTriangle,
  Banknote,
  CreditCard,
  QrCode,
  Clock,
  Lock,
} from "lucide-react";
import { GlassCard } from "@/components/ui";
import { ROLE_METADATA, getPosPermissions, type UserRole } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import type { CashPaymentMethod } from "@/store/types";
import { formatRupiah } from "@/lib/format";

interface CartItem {
  productId: string;
  quantity: number;
}

function getDefaultDueDate(daysAhead = 7): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().split("T")[0];
}

export function PosModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    settings,
    products,
    customers,
    transactions,
    recordSale,
    voidSale,
  } = useBusinessStore();

  const roleMeta = ROLE_METADATA[routeRole];
  const posPerm = useMemo(() => getPosPermissions(routeRole), [routeRole]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [applyGlobalTax, setApplyGlobalTax] = useState<boolean>(
    settings.taxDefaultEnabled
  );
  const [paymentTerm, setPaymentTerm] = useState<"LUNAS" | "TEMPO">("LUNAS");
  const [cashMethod, setCashMethod] = useState<CashPaymentMethod>("Tunai");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");

  useEffect(() => {
    setDueDate(getDefaultDueDate(7));
  }, []);

  const [feedback, setFeedback] = useState<{
    type: "SUCCESS" | "ERROR";
    text: string;
  } | null>(null);

  const [voidTargetId, setVoidTargetId] = useState<string | null>(null);
  const [voidReason, setVoidReason] = useState<string>("");

  // Nilai efektif yang dikunci secara programatik sesuai matriks izin peran
  const effectiveTaxEnabled = posPerm.canOverrideTaxToggle
    ? applyGlobalTax
    : settings.taxDefaultEnabled;

  const effectiveDiscountRaw = posPerm.canApplyManualDiscount
    ? discountAmount
    : 0;

  const activeProducts = useMemo(
    () => products.filter((p) => p.status === "ACTIVE"),
    [products]
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(activeProducts.map((p) => p.category)));
    return ["ALL", ...unique];
  }, [activeProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const matchCat =
        selectedCategory === "ALL" || p.category === selectedCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [activeProducts, selectedCategory, searchQuery]);

  const cartDetails = useMemo(() => {
    return cart
      .map((item) => {
        const product = activeProducts.find((p) => p.id === item.productId);
        if (!product) return null;
        return {
          ...item,
          product,
          lineSubtotal: product.sellingPrice * item.quantity,
        };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null);
  }, [cart, activeProducts]);

  const totals = useMemo(() => {
    const subtotal = cartDetails.reduce((sum, i) => sum + i.lineSubtotal, 0);
    const safeDiscount = Math.min(subtotal, Math.max(0, effectiveDiscountRaw || 0));
    const netAmount = subtotal - safeDiscount;
    const taxAmount = effectiveTaxEnabled
      ? Math.round((netAmount * settings.taxRate) / 100)
      : 0;
    const grandTotal = netAmount + taxAmount;

    return { subtotal, safeDiscount, netAmount, taxAmount, grandTotal };
  }, [cartDetails, effectiveDiscountRaw, effectiveTaxEnabled, settings.taxRate]);

  const saleTransactions = useMemo(
    () => transactions.filter((tx) => tx.type === "SALE").slice(0, 12),
    [transactions]
  );

  const handleAddToCart = (productId: string) => {
    if (!posPerm.canCheckout) return;
    const product = activeProducts.find((p) => p.id === productId);
    if (!product || product.currentStock <= 0) return;

    setFeedback(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.productId === productId);
      if (existing) {
        if (existing.quantity >= product.currentStock) return prev;
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { productId, quantity: 1 }];
    });
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    const product = activeProducts.find((p) => p.id === productId);
    if (!product) return;

    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = Math.min(product.currentStock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!posPerm.canCheckout) {
      setFeedback({
        type: "ERROR",
        text: "Akses ditolak: Peran Anda tidak memiliki izin melakukan transaksi kasir.",
      });
      return;
    }

    try {
      const { refNumber } = recordSale({
        items: cartDetails.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
        })),
        discountAmount: totals.safeDiscount,
        applyGlobalTax: effectiveTaxEnabled,
        paymentTerm,
        paymentMethod: paymentTerm === "LUNAS" ? cashMethod : "Tempo",
        customerId: selectedCustomerId || undefined,
        dueDate: paymentTerm === "TEMPO" ? dueDate : undefined,
      });

      setCart([]);
      setDiscountAmount(0);
      setFeedback({
        type: "SUCCESS",
        text: `Transaksi ${refNumber} berhasil dicatat (${
          paymentTerm === "LUNAS"
            ? `Lunas via ${cashMethod}`
            : `Tempo jatuh tempo ${dueDate}`
        }).`,
      });
    } catch (err) {
      setFeedback({
        type: "ERROR",
        text:
          err instanceof Error
            ? err.message
            : "Gagal memproses transaksi penjualan.",
      });
    }
  };

  const handleConfirmVoid = (txId: string) => {
    if (!posPerm.canVoidInvoice) {
      setFeedback({
        type: "ERROR",
        text: "Akses ditolak: Otorisasi Void faktur hanya untuk Manager, Admin, atau Owner.",
      });
      return;
    }
    setFeedback(null);

    try {
      voidSale(txId, voidReason);
      setVoidTargetId(null);
      setVoidReason("");
      setFeedback({
        type: "SUCCESS",
        text: "Faktur berhasil dibatalkan (VOID) dan stok telah dikembalikan ke gudang.",
      });
    } catch (err) {
      setFeedback({
        type: "ERROR",
        text:
          err instanceof Error ? err.message : "Gagal membatalkan faktur.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Modul POS */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sulo-navy/10 bg-white/85 px-3 py-1 text-[11px] font-bold text-sulo-navy">
            <ShoppingCart className="h-3.5 w-3.5 text-sulo-flame" />
            <span>Point of Sale (POS) • {roleMeta.shortTitle}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-sulo-navy">
            Kasir Penjualan & Faktur POS
          </h1>
          <p className="mt-1 text-xs text-sulo-navy/65 sm:text-sm">
            Pilih produk rak, atur termin Lunas atau Tempo pelanggan, dan cetak faktur otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!posPerm.canApplyManualDiscount && (
            <div className="inline-flex items-center gap-1.5 rounded-2xl border border-sulo-flame/25 bg-sulo-flame/10 px-3.5 py-2 text-[11px] font-bold text-sulo-navy">
              <Lock className="h-3.5 w-3.5 text-sulo-flame" />
              <span>Mode Kasir Standar (Diskon, PPN & Void Terkunci)</span>
            </div>
          )}
          <div className="rounded-2xl border border-sulo-navy/10 bg-white/85 px-4 py-2.5 text-xs">
            <span className="font-semibold text-sulo-navy/60">Tarif Pajak Aktif: </span>
            <strong className="font-extrabold text-sulo-navy">
              {settings.taxName} {settings.taxRate}%
            </strong>
          </div>
        </div>
      </div>

      {/* Notifikasi Status Transaksi */}
      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback.type === "SUCCESS"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900"
              : "border-red-500/30 bg-red-500/10 text-red-900"
          }`}
        >
          {feedback.type === "SUCCESS" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Grid Kasir Utama: Katalog Produk (Kiri) + Keranjang & Checkout (Kanan) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Katalog Produk */}
        <GlassCard variant="card" className="p-5 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-sulo-navy/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama produk atau kode SKU..."
                className="w-full rounded-xl border border-sulo-navy/15 bg-white py-2.5 pr-3.5 pl-10 text-xs font-medium text-sulo-navy placeholder:text-sulo-navy/45 focus:border-sulo-flame focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                    selectedCategory === cat
                      ? "bg-sulo-navy text-white"
                      : "border border-sulo-navy/10 bg-white text-sulo-navy/70 hover:text-sulo-navy"
                  }`}
                >
                  {cat === "ALL" ? "Semua" : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredProducts.map((product) => {
              const outOfStock = product.currentStock <= 0;
              const inCart =
                cart.find((c) => c.productId === product.id)?.quantity ?? 0;

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock || !posPerm.canCheckout}
                  onClick={() => handleAddToCart(product.id)}
                  className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                    outOfStock || !posPerm.canCheckout
                      ? "cursor-not-allowed border-sulo-navy/10 bg-sulo-navy/[0.03] opacity-55"
                      : "border-sulo-navy/10 bg-white/95 hover:border-sulo-flame/50 hover:shadow-xs"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-sulo-navy/[0.06] px-2 py-0.5 font-mono text-[10px] font-bold text-sulo-navy">
                        {product.sku}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          product.currentStock <= product.minStock
                            ? "text-sulo-flame"
                            : "text-emerald-700"
                        }`}
                      >
                        Stok: {product.currentStock} {product.unit}
                      </span>
                    </div>
                    <p className="mt-2 text-sm font-extrabold text-sulo-navy">
                      {product.name}
                    </p>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-sulo-navy/10 pt-2.5">
                    <span className="text-sm font-extrabold text-sulo-flame">
                      {formatRupiah(product.sellingPrice)}
                    </span>
                    <span className="rounded-lg bg-sulo-navy px-2.5 py-1 text-[10px] font-extrabold text-white">
                      {inCart > 0 ? `Di Keranjang (${inCart})` : "+ Tambah"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </GlassCard>

        {/* Panel Keranjang & Pembayaran */}
        <GlassCard variant="card" className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
            <h2 className="text-base font-extrabold text-sulo-navy">
              Keranjang Transaksi
            </h2>
            {cartDetails.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-bold text-red-600 hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          <form onSubmit={handleCheckout} className="mt-4 space-y-4">
            {cartDetails.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-sulo-navy/15 py-10 text-center text-xs font-semibold text-sulo-navy/50">
                Belum ada item di keranjang. Klik produk di sebelah kiri untuk menambahkan.
              </div>
            ) : (
              <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
                {cartDetails.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-2 rounded-xl border border-sulo-navy/10 bg-white px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold text-sulo-navy">
                        {item.product.name}
                      </p>
                      <p className="text-[11px] text-sulo-navy/60">
                        {formatRupiah(item.product.sellingPrice)} × {item.quantity}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.productId, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-sulo-navy/15 text-sulo-navy hover:bg-sulo-navy/5"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center font-extrabold text-sulo-navy">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(item.productId, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-sulo-navy/15 text-sulo-navy hover:bg-sulo-navy/5"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateQty(item.productId, -item.quantity)
                        }
                        className="ml-1 flex h-7 w-7 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Pelanggan & Termin Pembayaran */}
            <div className="space-y-3 border-t border-sulo-navy/10 pt-3 text-xs">
              <div>
                <label className="mb-1 block font-bold text-sulo-navy">
                  Pelanggan {paymentTerm === "TEMPO" ? "(Wajib untuk Tempo)" : "(Opsional)"}
                </label>
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-semibold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                >
                  <option value="">Pelanggan Umum (Walk-in)</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentTerm("LUNAS")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-extrabold transition ${
                    paymentTerm === "LUNAS"
                      ? "border-sulo-navy bg-sulo-navy text-white"
                      : "border-sulo-navy/15 bg-white text-sulo-navy"
                  }`}
                >
                  <Banknote className="h-3.5 w-3.5" />
                  <span>LUNAS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentTerm("TEMPO")}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-extrabold transition ${
                    paymentTerm === "TEMPO"
                      ? "border-sulo-flame bg-sulo-flame text-white"
                      : "border-sulo-navy/15 bg-white text-sulo-navy"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>TEMPO (AR)</span>
                </button>
              </div>

              {paymentTerm === "LUNAS" ? (
                <div className="grid grid-cols-3 gap-1.5">
                  {(["Tunai", "Transfer Bank", "QRIS"] as CashPaymentMethod[]).map(
                    (method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setCashMethod(method)}
                        className={`flex items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-bold transition ${
                          cashMethod === method
                            ? "border-sulo-flame bg-sulo-flame/10 text-sulo-flame"
                            : "border-sulo-navy/10 bg-white text-sulo-navy/75"
                        }`}
                      >
                        {method === "QRIS" ? (
                          <QrCode className="h-3 w-3" />
                        ) : (
                          <CreditCard className="h-3 w-3" />
                        )}
                        <span>{method}</span>
                      </button>
                    )
                  )}
                </div>
              ) : (
                <div>
                  <label className="mb-1 block font-bold text-sulo-navy">
                    Tanggal Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-semibold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                  />
                </div>
              )}

              {/* Diskon Manual & Override PPN (Terkunci Otomatis untuk STAF) */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 flex items-center justify-between font-bold text-sulo-navy">
                    <span>Diskon (Rp)</span>
                    {!posPerm.canApplyManualDiscount && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sulo-flame">
                        <Lock className="h-2.5 w-2.5" />
                        <span>Terkunci</span>
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!posPerm.canApplyManualDiscount}
                    value={effectiveDiscountRaw || ""}
                    onChange={(e) => {
                      if (!posPerm.canApplyManualDiscount) return;
                      setDiscountAmount(Math.max(0, Number(e.target.value)));
                    }}
                    placeholder={
                      posPerm.canApplyManualDiscount ? "0" : "Khusus Manager+"
                    }
                    className={`w-full rounded-xl border px-3 py-2 font-semibold focus:outline-none ${
                      posPerm.canApplyManualDiscount
                        ? "border-sulo-navy/15 bg-white text-sulo-navy focus:border-sulo-flame"
                        : "cursor-not-allowed border-sulo-navy/10 bg-sulo-navy/[0.04] text-sulo-navy/45"
                    }`}
                  />
                </div>

                <div className="flex items-end">
                  <label
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 font-bold ${
                      posPerm.canOverrideTaxToggle
                        ? "cursor-pointer border-sulo-navy/15 bg-white text-sulo-navy"
                        : "cursor-not-allowed border-sulo-navy/10 bg-sulo-navy/[0.04] text-sulo-navy/55"
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      {!posPerm.canOverrideTaxToggle && (
                        <Lock className="h-3 w-3 text-sulo-flame" />
                      )}
                      <span>
                        {settings.taxName} ({settings.taxRate}%)
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      disabled={!posPerm.canOverrideTaxToggle}
                      checked={effectiveTaxEnabled}
                      onChange={(e) => {
                        if (!posPerm.canOverrideTaxToggle) return;
                        setApplyGlobalTax(e.target.checked);
                      }}
                      className="h-4 w-4 accent-sulo-flame disabled:cursor-not-allowed"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Rincian Total & Tombol Proses */}
            <div className="space-y-1.5 rounded-2xl bg-sulo-navy/[0.04] p-3.5 text-xs">
              <div className="flex justify-between text-sulo-navy/70">
                <span>Subtotal</span>
                <span className="font-bold">{formatRupiah(totals.subtotal)}</span>
              </div>
              {totals.safeDiscount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon</span>
                  <span className="font-bold">
                    -{formatRupiah(totals.safeDiscount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sulo-navy/70">
                <span>
                  Pajak ({effectiveTaxEnabled ? `${settings.taxRate}%` : "Non-PPN"})
                </span>
                <span className="font-bold">{formatRupiah(totals.taxAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-sulo-navy/10 pt-2 text-sm font-extrabold text-sulo-navy">
                <span>Grand Total</span>
                <span className="text-sulo-flame">
                  {formatRupiah(totals.grandTotal)}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={cartDetails.length === 0 || !posPerm.canCheckout}
              className="w-full rounded-2xl bg-sulo-flame py-3 text-xs font-extrabold text-white shadow-xs transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Proses Pembayaran & Terbitkan Faktur
            </button>
          </form>
        </GlassCard>
      </div>

      {/* Riwayat Faktur Penjualan & Kontrol Void RBAC */}
      <GlassCard variant="card" className="p-5">
        <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-sulo-flame" />
            <h2 className="text-base font-extrabold text-sulo-navy">
              Riwayat Transaksi Penjualan Terbaru
            </h2>
          </div>
          {!posPerm.canVoidInvoice && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sulo-navy/[0.06] px-3 py-1 text-[10px] font-bold text-sulo-navy/65">
              <Lock className="h-3 w-3 text-sulo-flame" />
              <span>Otorisasi Void khusus Manager/Admin/Owner</span>
            </span>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-[11px] font-extrabold uppercase text-sulo-navy/60">
                <th className="py-2.5 pr-3">No. Faktur</th>
                <th className="py-2.5 pr-3">Pelanggan</th>
                <th className="py-2.5 pr-3">Item</th>
                <th className="py-2.5 pr-3">Total</th>
                {posPerm.canSeeHppMargin && (
                  <th className="py-2.5 pr-3">HPP (WAC)</th>
                )}
                <th className="py-2.5 pr-3">Status</th>
                {posPerm.canVoidInvoice && <th className="py-2.5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {saleTransactions.map((tx) => (
                <tr key={tx.id} className="align-top">
                  <td className="py-3 pr-3 font-mono font-bold text-sulo-navy">
                    {tx.refNumber}
                  </td>
                  <td className="py-3 pr-3 font-semibold text-sulo-navy">
                    {tx.partyName}
                  </td>
                  <td className="py-3 pr-3 text-sulo-navy/75">{tx.title}</td>
                  <td className="py-3 pr-3 font-extrabold text-sulo-navy">
                    {formatRupiah(tx.grandTotal)}
                  </td>
                  {posPerm.canSeeHppMargin && (
                    <td className="py-3 pr-3 text-sulo-navy/70">
                      {formatRupiah(tx.totalCogs)}
                    </td>
                  )}
                  <td className="py-3 pr-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        tx.paymentStatus === "PAID"
                          ? "bg-emerald-500/15 text-emerald-800"
                          : tx.paymentStatus === "VOID"
                          ? "bg-red-500/15 text-red-800"
                          : "bg-amber-500/15 text-amber-800"
                      }`}
                    >
                      {tx.paymentStatus}
                    </span>
                  </td>
                  {posPerm.canVoidInvoice && (
                    <td className="py-3 text-right">
                      {tx.paymentStatus !== "VOID" &&
                        (voidTargetId === tx.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <input
                              type="text"
                              value={voidReason}
                              onChange={(e) => setVoidReason(e.target.value)}
                              placeholder="Alasan void..."
                              className="w-36 rounded-lg border border-sulo-navy/20 px-2 py-1 text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={() => handleConfirmVoid(tx.id)}
                              className="rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white"
                            >
                              Konfirmasi
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTargetId(null);
                                setVoidReason("");
                              }}
                              className="rounded-lg border border-sulo-navy/15 px-2 py-1 text-[11px]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setVoidTargetId(tx.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100"
                          >
                            <Ban className="h-3 w-3" />
                            <span>Void</span>
                          </button>
                        ))}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}