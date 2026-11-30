// src/app/manager/sales/page.tsx
"use client";

import React, { useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Lock,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

interface CartItem {
  productId: string;
  quantity: number;
}

export default function ManagerSalesPage() {
  const { products, customers, transactions, settings, recordSale } =
    useBusinessStore();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [applyGlobalTax, setApplyGlobalTax] = useState<boolean>(settings.taxDefaultEnabled);
  const [paymentTerm, setPaymentTerm] = useState<"LUNAS" | "TEMPO">("LUNAS");
  const [paymentMethod, setPaymentMethod] = useState<"Tunai" | "Transfer Bank" | "QRIS">("QRIS");
  const [customerId, setCustomerId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const salesHistory = transactions.filter((tx) => tx.type === "SALE");

  const addToCart = (productId: string, maxStock: number) => {
    setFeedback(null);
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId);
      if (existing) {
        if (existing.quantity >= maxStock) return prev;
        return prev.map((item) =>
          item.productId === productId ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      if (maxStock <= 0) return prev;
      return [...prev, { productId, quantity: 1 }];
    });
  };

  const updateCartQty = (productId: string, delta: number, maxStock: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          return { ...item, quantity: Math.min(maxStock, item.quantity + delta) };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const subtotal = cart.reduce((sum, item) => {
    const prod = products.find((p) => p.id === item.productId);
    return sum + (prod ? prod.sellingPrice * item.quantity : 0);
  }, 0);
  const safeDiscount = Math.min(subtotal, Math.max(0, discountAmount));
  const netTotal = subtotal - safeDiscount;
  const taxTotal = applyGlobalTax ? Math.round((netTotal * settings.taxRate) / 100) : 0;
  const grandTotal = netTotal + taxTotal;

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = recordSale({
        items: cart,
        customerId: customerId || undefined,
        paymentTerm,
        paymentMethod: paymentTerm === "LUNAS" ? paymentMethod : "Tempo",
        dueDate: paymentTerm === "TEMPO" ? dueDate : undefined,
        discountAmount: safeDiscount,
        applyGlobalTax,
      });
      setCart([]);
      setDiscountAmount(0);
      setCustomerId("");
      setDueDate("");
      setFeedback({
        type: "success",
        text: `Transaksi ${result.refNumber} berhasil dicatat.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menyimpan penjualan.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="rounded-md bg-sulo-amber/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-navy">
            Manager Pengawasan Penjualan
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Sales Management & Monitoring Tim
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Catat transaksi penjualan dan pantau performa margin seluruh transaksi tim.
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-xl border border-sulo-navy/15 bg-white/80 px-3 py-1.5 text-[11px] font-semibold text-sulo-navy/75">
          <Lock className="h-3.5 w-3.5 text-sulo-flame" />
          <span>Otoritas Void hanya untuk Admin / Owner</span>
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

      {/* Grid POS Hybrid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard variant="operational" className="p-5 lg:col-span-7">
          <h2 className="mb-4 text-base font-bold text-sulo-navy">Produk Siap Jual</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {activeProducts.map((prod) => {
              const inCartQty = cart.find((c) => c.productId === prod.id)?.quantity || 0;
              const remaining = prod.currentStock - inCartQty;
              return (
                <button
                  key={prod.id}
                  type="button"
                  disabled={remaining <= 0}
                  onClick={() => addToCart(prod.id, prod.currentStock)}
                  className="flex flex-col justify-between rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 text-left transition hover:border-sulo-tangerine/60 disabled:opacity-50"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] font-bold text-sulo-navy/60">
                        {prod.sku}
                      </span>
                      <span className="rounded-full bg-sulo-navy/8 px-2 py-0.5 text-[10px] font-bold text-sulo-navy">
                        Stok: {remaining}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-sulo-navy">{prod.name}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-sulo-navy/10 pt-2">
                    <span className="tabular-currency text-sm font-extrabold text-sulo-flame">
                      {formatRupiah(prod.sellingPrice)}
                    </span>
                    <span className="text-[11px] font-bold text-sulo-navy">+ Tambah</span>
                  </div>
                </button>
              );
            })}
          </div>
        </GlassCard>

        <GlassCard variant="card" className="p-5 lg:col-span-5">
          <form onSubmit={handleCheckout} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-sulo-navy/10 pb-3">
              <ShoppingBag className="h-4 w-4 text-sulo-flame" />
              <h2 className="text-base font-bold text-sulo-navy">Transaksi Penjualan</h2>
            </div>

            {cart.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-sulo-navy/15 py-6 text-center text-xs text-sulo-navy/55">
                Pilih produk di sebelah kiri.
              </p>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {cart.map((item) => {
                  const prod = products.find((p) => p.id === item.productId);
                  if (!prod) return null;
                  return (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between rounded-xl border border-sulo-navy/10 bg-white/85 p-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-sulo-navy">{prod.name}</p>
                        <p className="tabular-currency text-[11px] text-sulo-navy/65">
                          {formatRupiah(prod.sellingPrice)} x {item.quantity}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateCartQty(prod.id, -1, prod.currentStock)}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-sulo-navy/15 bg-white"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(prod.id, 1, prod.currentStock)}
                          disabled={item.quantity >= prod.currentStock}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-sulo-navy/15 bg-white disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sulo-navy/10 bg-white/75 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPaymentTerm("LUNAS")}
                className={`rounded-xl py-2 ${
                  paymentTerm === "LUNAS" ? "bg-sulo-navy text-white" : "text-sulo-navy/70"
                }`}
              >
                Lunas
              </button>
              <button
                type="button"
                onClick={() => setPaymentTerm("TEMPO")}
                className={`rounded-xl py-2 ${
                  paymentTerm === "TEMPO" ? "bg-sulo-flame text-white" : "text-sulo-navy/70"
                }`}
              >
                Tempo
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Pelanggan {paymentTerm === "TEMPO" && "*"}
                </label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs text-sulo-navy"
                >
                  <option value="">
                    {paymentTerm === "LUNAS" ? "Pelanggan Umum" : "-- Pilih Pelanggan --"}
                  </option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {paymentTerm === "LUNAS" ? (
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                    Metode Bayar
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as "Tunai" | "Transfer Bank" | "QRIS")
                    }
                    className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs text-sulo-navy"
                  >
                    <option value="QRIS">QRIS</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer Bank">Transfer Bank</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                    Jatuh Tempo *
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs text-sulo-navy"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Diskon (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={discountAmount || ""}
                  onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
                  className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs"
                />
              </div>
              <div className="flex items-end">
                <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-sulo-navy/15 bg-white/85 px-3 py-2 text-xs font-bold text-sulo-navy">
                  <span>
                    {settings.taxName} ({settings.taxRate}%)
                  </span>
                  <input
                    type="checkbox"
                    checked={applyGlobalTax}
                    onChange={(e) => setApplyGlobalTax(e.target.checked)}
                    className="h-4 w-4 accent-sulo-flame"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 text-xs">
              <div className="flex justify-between font-extrabold text-sulo-navy">
                <span>Total Tagihan</span>
                <span className="tabular-currency text-sm text-sulo-flame">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>

            <FlameButton type="submit" variant="primary" size="md" className="w-full" disabled={cart.length === 0}>
              Simpan Transaksi
            </FlameButton>
          </form>
        </GlassCard>
      </div>

      {/* Tabel Monitoring Penjualan Tim (Tanpa Tombol Void) */}
      <GlassCard variant="operational" className="p-5">
        <h2 className="mb-4 text-base font-bold text-sulo-navy">
          Monitoring Seluruh Penjualan Tim & Margin Laba
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2.5 font-semibold">No. Faktur</th>
                <th className="py-2.5 font-semibold">Tanggal</th>
                <th className="py-2.5 font-semibold">Pelanggan & Item</th>
                <th className="py-2.5 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">Total Faktur</th>
                <th className="py-2.5 text-right font-semibold">Laba Kotor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {salesHistory.map((tx) => {
                const isVoid = tx.paymentStatus === "VOID";
                const grossProfit = tx.netAmount - tx.totalCogs;
                return (
                  <tr key={tx.id} className={isVoid ? "opacity-60" : ""}>
                    <td className="py-3 font-mono font-bold text-sulo-navy">{tx.refNumber}</td>
                    <td className="py-3 text-sulo-navy/70">{formatShortDate(tx.date)}</td>
                    <td className="py-3">
                      <p className="font-bold text-sulo-navy">{tx.partyName}</p>
                      <p className="text-[11px] text-sulo-navy/65">{tx.title}</p>
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          isVoid
                            ? "bg-sulo-flame/15 text-sulo-flame"
                            : tx.paymentStatus === "PAID"
                            ? "bg-emerald-500/15 text-emerald-800"
                            : "bg-sulo-amber/30 text-sulo-navy"
                        }`}
                      >
                        {isVoid ? "VOID" : `${tx.paymentTerm} (${tx.paymentMethod})`}
                      </span>
                    </td>
                    <td className="tabular-currency py-3 text-right font-bold text-sulo-navy">
                      {formatRupiah(tx.grandTotal)}
                    </td>
                    <td className="tabular-currency py-3 text-right font-bold text-emerald-700">
                      {isVoid ? "-" : formatRupiah(grossProfit)}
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