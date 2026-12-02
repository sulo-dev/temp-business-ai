// src/components/sales/SalesModuleView.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  AlertCircle,
  Ban,
  Search,
  RotateCcw,
  Lock,
  MessageCircle,
  TrendingUp,
  Coins,
  Clock,
  Receipt,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import {
  useBusinessStore,
  type ExtendedTransaction,
} from "@/store/BusinessStoreProvider";
import {
  ROLE_METADATA,
  canViewCostAndProfit,
  getPosPermissions,
  type UserRole,
} from "@/lib/rbac";
import { formatRupiah, formatShortDate } from "@/lib/format";
import { buildReceivableReminderUrl } from "@/lib/whatsapp-reminder";
import { PosPartialReturnModal } from "@/components/pos/PosPartialReturnModal";

interface CartItem {
  productId: string;
  quantity: number;
}

type SalesStatusFilter = "ALL" | "PAID" | "TEMPO" | "VOID";

function getDefaultDueDate(daysAhead = 7): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().split("T")[0];
}

export function SalesModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    products,
    customers,
    transactions,
    settings,
    recordSale,
    voidSale,
    partialReturnSale,
  } = useBusinessStore();

  const roleMeta = ROLE_METADATA[routeRole];
  const canViewProfit = canViewCostAndProfit(routeRole);
  const posPerm = useMemo(() => getPosPermissions(routeRole), [routeRole]);

  // State POS Hybrid (Order B2B / Grosir & Quick Sale)
  const [searchSku, setSearchSku] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [applyGlobalTax, setApplyGlobalTax] = useState<boolean>(
    settings.taxDefaultEnabled
  );
  const [paymentTerm, setPaymentTerm] = useState<"LUNAS" | "TEMPO">("LUNAS");
  const [paymentMethod, setPaymentMethod] = useState<
    "Tunai" | "Transfer Bank" | "QRIS"
  >("QRIS");
  const [customerId, setCustomerId] = useState<string>("");
  const [dueDate, setDueDate] = useState<string>("");

  // State Filter Riwayat, Notifikasi & Modal Void / Retur
  const [historyFilter, setHistoryFilter] = useState<SalesStatusFilter>("ALL");
  const [historySearch, setHistorySearch] = useState<string>("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [voidTarget, setVoidTarget] = useState<ExtendedTransaction | null>(
    null
  );
  const [voidReason, setVoidReason] = useState<string>("");
  const [partialReturnTarget, setPartialReturnTarget] =
    useState<ExtendedTransaction | null>(null);

  useEffect(() => {
    setDueDate(getDefaultDueDate(7));
  }, []);

  // Sinkronkan default PPN setelah store selesai hidrasi dari localStorage
  useEffect(() => {
    setApplyGlobalTax(settings.taxDefaultEnabled);
  }, [settings.taxDefaultEnabled]);

  const effectiveTaxEnabled = posPerm.canOverrideTaxToggle
    ? applyGlobalTax
    : settings.taxDefaultEnabled;

  const effectiveDiscountRaw = posPerm.canApplyManualDiscount
    ? discountAmount
    : 0;

  const activeProducts = products.filter(
    (p) =>
      p.status === "ACTIVE" &&
      (p.name.toLowerCase().includes(searchSku.toLowerCase()) ||
        p.sku.toLowerCase().includes(searchSku.toLowerCase()))
  );

  // Ringkasan KPI seluruh faktur penjualan aktif
  const salesMetrics = useMemo(() => {
    const allSales = transactions.filter((tx) => tx.type === "SALE");
    const validSales = allSales.filter((tx) => tx.paymentStatus !== "VOID");
    const netRevenue = validSales.reduce((s, tx) => s + tx.netAmount, 0);
    const totalCogs = validSales.reduce((s, tx) => s + tx.totalCogs, 0);
    const grossProfit = netRevenue - totalCogs;
    const tempoInvoices = validSales.filter(
      (tx) => tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL"
    );

    return {
      totalCount: validSales.length,
      netRevenue,
      grossProfit,
      tempoCount: tempoInvoices.length,
      tempoTotal: tempoInvoices.reduce((s, tx) => s + tx.grandTotal, 0),
    };
  }, [transactions]);

  const salesHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (tx.type !== "SALE") return false;

      const matchStatus =
        historyFilter === "ALL"
          ? true
          : historyFilter === "PAID"
          ? tx.paymentStatus === "PAID"
          : historyFilter === "TEMPO"
          ? tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL"
          : tx.paymentStatus === "VOID";

      const matchQuery =
        !q ||
        tx.refNumber.toLowerCase().includes(q) ||
        tx.partyName.toLowerCase().includes(q) ||
        tx.title.toLowerCase().includes(q);

      return matchStatus && matchQuery;
    });
  }, [transactions, historyFilter, historySearch]);

  const showActionColumn = useMemo(
    () =>
      posPerm.canVoidInvoice ||
      posPerm.canPartialReturn ||
      salesHistory.some(
        (tx) => tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL"
      ),
    [posPerm.canVoidInvoice, posPerm.canPartialReturn, salesHistory]
  );

  const addToCart = (productId: string, maxStock: number) => {
    if (!posPerm.canCheckout) return;
    setFeedback(null);
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === productId);
      if (existing) {
        if (existing.quantity >= maxStock) return prev;
        return prev.map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      if (maxStock <= 0) return prev;
      return [...prev, { productId, quantity: 1 }];
    });
  };

  const updateCartQty = (
    productId: string,
    delta: number,
    maxStock: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = Math.min(maxStock, item.quantity + delta);
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  // Kalkulasi Ringkasan Faktur
  const subtotal = cart.reduce((sum, item) => {
    const prod = products.find((p) => p.id === item.productId);
    return sum + (prod ? prod.sellingPrice * item.quantity : 0);
  }, 0);
  const safeDiscount = Math.min(subtotal, Math.max(0, effectiveDiscountRaw));
  const netTotal = subtotal - safeDiscount;
  const taxTotal = effectiveTaxEnabled
    ? Math.round((netTotal * settings.taxRate) / 100)
    : 0;
  const grandTotal = netTotal + taxTotal;

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!posPerm.canCheckout) return;

    if (paymentTerm === "TEMPO") {
      if (!customerId) {
        setFeedback({
          type: "error",
          text: "Pilih pelanggan terdaftar terlebih dahulu untuk faktur Tempo.",
        });
        return;
      }
      if (!dueDate) {
        setFeedback({
          type: "error",
          text: "Tentukan tanggal jatuh tempo pembayaran.",
        });
        return;
      }
    }

    try {
      const result = recordSale({
        items: cart,
        customerId: customerId || undefined,
        paymentTerm,
        paymentMethod: paymentTerm === "LUNAS" ? paymentMethod : "Tempo",
        dueDate: paymentTerm === "TEMPO" ? dueDate : undefined,
        discountAmount: safeDiscount,
        applyGlobalTax: effectiveTaxEnabled,
      });
      setCart([]);
      setDiscountAmount(0);
      setCustomerId("");
      setDueDate(getDefaultDueDate(7));
      setFeedback({
        type: "success",
        text: `Faktur ${result.refNumber} berhasil disimpan. Stok & kas/piutang telah diperbarui.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Gagal menyimpan penjualan.",
      });
    }
  };

  const handleConfirmVoid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget || !posPerm.canVoidInvoice) return;
    try {
      voidSale(voidTarget.id, voidReason);
      setFeedback({
        type: "success",
        text: `Faktur ${voidTarget.refNumber} telah di-VOID. Stok dikembalikan ke gudang.`,
      });
      setVoidTarget(null);
      setVoidReason("");
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Gagal membatalkan faktur.",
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
            {roleMeta.shortTitle} Sales{" "}
            {canViewProfit ? "& Margin Control" : "& Invoice Management"}
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Sales Management & Audit Faktur
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            {canViewProfit
              ? "Buat faktur penjualan B2B/Tempo, pantau margin laba kotor per faktur, proses retur sebagian, dan kelola pembatalan (Void)."
              : "Buat faktur penjualan Lunas maupun Tempo pelanggan dan pantau status pembayaran faktur."}
          </p>
        </div>
      </GlassCard>

      {/* Kartu Ringkasan KPI Penjualan */}
      <section
        className={`grid grid-cols-1 gap-5 sm:grid-cols-2 ${
          canViewProfit ? "xl:grid-cols-4" : "xl:grid-cols-3"
        }`}
      >
        <TiltKpiCard
          title="Total Faktur Aktif"
          value={`${salesMetrics.totalCount} Faktur`}
          trendLabel="Penjualan Valid"
          subtitle="tidak termasuk faktur VOID"
          trendPositive
          accentTone="navy"
          icon3D={<Receipt className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Omzet Penjualan Bersih"
          value={formatRupiah(salesMetrics.netRevenue)}
          trendLabel="Sebelum Pajak"
          subtitle="setelah dikurangi diskon & retur"
          trendPositive
          accentTone="amber"
          icon3D={<TrendingUp className="h-5 w-5" />}
        />
        {canViewProfit && (
          <TiltKpiCard
            title="Akumulasi Laba Kotor"
            value={formatRupiah(salesMetrics.grossProfit)}
            trendLabel="Margin WAC"
            subtitle="pendapatan bersih - HPP modal"
            trendPositive={salesMetrics.grossProfit >= 0}
            accentTone="navy"
            icon3D={<Coins className="h-5 w-5" />}
          />
        )}
        <TiltKpiCard
          title="Piutang Tempo Berjalan"
          value={formatRupiah(salesMetrics.tempoTotal)}
          trendLabel={`${salesMetrics.tempoCount} Faktur Tempo`}
          subtitle="menunggu pelunasan pelanggan"
          trendPositive={salesMetrics.tempoCount === 0}
          accentTone="flame"
          icon3D={<Clock className="h-5 w-5" />}
        />
      </section>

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

      {/* Grid POS Hybrid: Katalog Produk (Kiri) + Keranjang & Pembayaran (Kanan) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Katalog Produk Aktif */}
        <GlassCard variant="operational" className="p-5 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-sulo-navy">
              Pilih Produk Aktif
            </h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-sulo-navy/45" />
              <input
                type="text"
                value={searchSku}
                onChange={(e) => setSearchSku(e.target.value)}
                placeholder="Cari nama atau SKU..."
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 py-2 pl-9 pr-3 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
              />
            </div>
          </div>

          {activeProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-sulo-navy/15 bg-white/50 py-10 text-center text-xs text-sulo-navy/55">
              Tidak ada produk aktif yang cocok dengan pencarian Anda.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {activeProducts.map((prod) => {
                const inCartQty =
                  cart.find((c) => c.productId === prod.id)?.quantity || 0;
                const remaining = prod.currentStock - inCartQty;
                const outOfStock = remaining <= 0;

                return (
                  <button
                    key={prod.id}
                    type="button"
                    disabled={outOfStock || !posPerm.canCheckout}
                    onClick={() => addToCart(prod.id, prod.currentStock)}
                    className="flex flex-col justify-between rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 text-left transition hover:border-sulo-tangerine/60 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-sulo-navy/60">
                          {prod.sku}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            remaining <= prod.minStock
                              ? "bg-sulo-flame/15 text-sulo-flame"
                              : "bg-emerald-500/15 text-emerald-800"
                          }`}
                        >
                          Sisa: {remaining} {prod.unit}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-bold text-sulo-navy">
                        {prod.name}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-sulo-navy/10 pt-2.5">
                      <span className="tabular-currency text-sm font-extrabold text-sulo-flame">
                        {formatRupiah(prod.sellingPrice)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-sulo-navy/8 px-2 py-1 text-[11px] font-bold text-sulo-navy">
                        <Plus className="h-3 w-3" /> Tambah
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </GlassCard>

        {/* Form Checkout Hybrid */}
        <GlassCard variant="card" className="p-5 lg:col-span-5">
          <form onSubmit={handleCheckout} className="space-y-4">
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-sulo-flame" />
                <h2 className="text-base font-bold text-sulo-navy">
                  Buat Faktur Penjualan
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="inline-flex items-center gap-1 rounded-lg border border-sulo-navy/15 bg-white px-2 py-0.5 text-[11px] font-bold text-sulo-navy/70 hover:text-sulo-flame"
                  >
                    <RotateCcw className="h-3 w-3" /> Reset
                  </button>
                )}
                <span className="rounded-full bg-sulo-navy/10 px-2.5 py-0.5 text-xs font-bold text-sulo-navy">
                  {cart.reduce((s, i) => s + i.quantity, 0)} Item
                </span>
              </div>
            </div>

            {/* Daftar Item Keranjang */}
            {cart.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-sulo-navy/15 bg-white/50 py-8 text-center text-xs text-sulo-navy/55">
                Klik produk di sebelah kiri untuk menyusun faktur penjualan.
              </div>
            ) : (
              <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                {cart.map((item) => {
                  const prod = products.find((p) => p.id === item.productId);
                  if (!prod) return null;
                  return (
                    <div
                      key={item.productId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-sulo-navy/10 bg-white/85 p-2.5 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-sulo-navy">
                          {prod.name}
                        </p>
                        <p className="tabular-currency text-[11px] text-sulo-navy/65">
                          {formatRupiah(prod.sellingPrice)} x {item.quantity}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(prod.id, -1, prod.currentStock)
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-sulo-navy/15 bg-white text-sulo-navy hover:bg-sulo-navy/5"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-6 text-center font-bold text-sulo-navy">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(prod.id, 1, prod.currentStock)
                          }
                          disabled={item.quantity >= prod.currentStock}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-sulo-navy/15 bg-white text-sulo-navy hover:bg-sulo-navy/5 disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Toggle Termin: LUNAS vs TEMPO */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-sulo-navy">
                Skema Pembayaran (Hybrid)
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sulo-navy/10 bg-white/75 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPaymentTerm("LUNAS")}
                  className={`rounded-xl py-2 transition ${
                    paymentTerm === "LUNAS"
                      ? "bg-sulo-navy text-white"
                      : "text-sulo-navy/70 hover:text-sulo-navy"
                  }`}
                >
                  Lunas (Quick Sale)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentTerm("TEMPO")}
                  className={`rounded-xl py-2 transition ${
                    paymentTerm === "TEMPO"
                      ? "bg-sulo-flame text-white"
                      : "text-sulo-navy/70 hover:text-sulo-navy"
                  }`}
                >
                  Tempo (Piutang)
                </button>
              </div>
            </div>

            {/* Pilihan Pelanggan & Metode / Jatuh Tempo */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Pelanggan{" "}
                  {paymentTerm === "TEMPO" && (
                    <span className="text-sulo-flame">*</span>
                  )}
                </label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  required={paymentTerm === "TEMPO"}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs font-medium text-sulo-navy focus:border-sulo-flame focus:outline-none"
                >
                  <option value="">
                    {paymentTerm === "LUNAS"
                      ? "Pelanggan Umum (Walk-in)"
                      : "-- Pilih Pelanggan --"}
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
                      setPaymentMethod(
                        e.target.value as "Tunai" | "Transfer Bank" | "QRIS"
                      )
                    }
                    className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs font-medium text-sulo-navy focus:border-sulo-flame focus:outline-none"
                  >
                    <option value="QRIS">QRIS</option>
                    <option value="Tunai">Tunai</option>
                    <option value="Transfer Bank">Transfer Bank</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                    Jatuh Tempo <span className="text-sulo-flame">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs font-medium text-sulo-navy focus:border-sulo-flame focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Diskon & Sakelar Pajak Tunggal (Terkendali RBAC) */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center justify-between text-[11px] font-bold text-sulo-navy">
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
                    setDiscountAmount(Number(e.target.value) || 0);
                  }}
                  placeholder={
                    posPerm.canApplyManualDiscount ? "0" : "Khusus Manager+"
                  }
                  className={`tabular-currency w-full rounded-xl border px-3 py-2 text-xs font-medium focus:outline-none ${
                    posPerm.canApplyManualDiscount
                      ? "border-sulo-navy/15 bg-white/90 text-sulo-navy focus:border-sulo-flame"
                      : "cursor-not-allowed border-sulo-navy/10 bg-sulo-navy/[0.04] text-sulo-navy/45"
                  }`}
                />
              </div>

              <div className="flex items-end">
                <label
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                    posPerm.canOverrideTaxToggle
                      ? "cursor-pointer border-sulo-navy/15 bg-white/85 text-sulo-navy"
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

            {/* Ringkasan Nominal */}
            <div className="space-y-1.5 rounded-2xl border border-sulo-navy/10 bg-white/85 p-3.5 text-xs">
              <div className="flex justify-between text-sulo-navy/70">
                <span>Subtotal</span>
                <span className="tabular-currency font-semibold">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              {safeDiscount > 0 && (
                <div className="flex justify-between text-sulo-flame">
                  <span>Diskon</span>
                  <span className="tabular-currency font-semibold">
                    -{formatRupiah(safeDiscount)}
                  </span>
                </div>
              )}
              {effectiveTaxEnabled && (
                <div className="flex justify-between text-sulo-navy/70">
                  <span>
                    {settings.taxName} ({settings.taxRate}%)
                  </span>
                  <span className="tabular-currency font-semibold">
                    {formatRupiah(taxTotal)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-sulo-navy/10 pt-2 text-sm font-extrabold text-sulo-navy">
                <span>Total Tagihan</span>
                <span className="tabular-currency text-sulo-flame">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>

            <FlameButton
              type="submit"
              variant="primary"
              size="md"
              className="w-full"
              disabled={cart.length === 0 || !posPerm.canCheckout}
            >
              Simpan Transaksi Penjualan
            </FlameButton>
          </form>
        </GlassCard>
      </div>

      {/* Tabel Riwayat Faktur Penjualan (Margin, Tagih WA, Retur & Void sesuai RBAC) */}
      <GlassCard variant="operational" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-sulo-navy">
              {canViewProfit
                ? "Riwayat Penjualan & Margin Laba Kotor"
                : "Riwayat Faktur Penjualan"}
            </h2>
            <p className="text-xs text-sulo-navy/60">
              {posPerm.canVoidInvoice
                ? "Pantau status pembayaran faktur, kirim pengingat WA, proses retur sebagian, atau batalkan faktur (Void)."
                : "Pantau daftar faktur penjualan Lunas dan Tempo. Hubungi Manager/Admin apabila diperlukan retur atau pembatalan (Void)."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-52">
              <Search className="pointer-events-none absolute left-3 top-2 h-3.5 w-3.5 text-sulo-navy/45" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari no. faktur / klien..."
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 py-1.5 pl-8 pr-3 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5 rounded-xl border border-sulo-navy/10 bg-white/80 p-1 text-xs font-bold">
              {(
                [
                  { key: "ALL", label: "Semua" },
                  { key: "PAID", label: "Lunas" },
                  { key: "TEMPO", label: "Tempo" },
                  { key: "VOID", label: "Void" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setHistoryFilter(tab.key)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    historyFilter === tab.key
                      ? "bg-sulo-navy text-white"
                      : "text-sulo-navy/70 hover:text-sulo-navy"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2.5 font-semibold">No. Faktur</th>
                <th className="py-2.5 font-semibold">Tanggal</th>
                <th className="py-2.5 font-semibold">Pelanggan & Item</th>
                <th className="py-2.5 font-semibold">Status</th>
                <th className="py-2.5 text-right font-semibold">
                  Total Faktur
                </th>
                {canViewProfit && (
                  <th className="py-2.5 text-right font-semibold">
                    Laba Kotor
                  </th>
                )}
                {showActionColumn && (
                  <th className="py-2.5 text-right font-semibold">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {salesHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={
                      5 + (canViewProfit ? 1 : 0) + (showActionColumn ? 1 : 0)
                    }
                    className="py-8 text-center text-sulo-navy/55"
                  >
                    Belum ada faktur penjualan pada filter status ini.
                  </td>
                </tr>
              ) : (
                salesHistory.map((tx) => {
                  const isVoid = tx.paymentStatus === "VOID";
                  const isUnpaid =
                    tx.paymentStatus === "UNPAID" ||
                    tx.paymentStatus === "PARTIAL";
                  const grossProfit = tx.netAmount - tx.totalCogs;

                  return (
                    <tr
                      key={tx.id}
                      className={isVoid ? "bg-sulo-navy/[0.03] opacity-65" : ""}
                    >
                      <td className="py-3 font-mono font-bold text-sulo-navy">
                        {tx.refNumber}
                      </td>
                      <td className="py-3 text-sulo-navy/70">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="py-3">
                        <p className="font-bold text-sulo-navy">
                          {tx.partyName}
                        </p>
                        <p className="text-[11px] text-sulo-navy/65">
                          {tx.title}
                        </p>
                        {tx.voidReason && (
                          <p className="mt-0.5 text-[11px] font-semibold text-sulo-flame">
                            Alasan Void: {tx.voidReason}
                          </p>
                        )}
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
                          {isVoid
                            ? "VOID"
                            : `${tx.paymentTerm} (${tx.paymentMethod})`}
                        </span>
                      </td>
                      <td
                        className={`tabular-currency py-3 text-right font-bold ${
                          isVoid
                            ? "text-sulo-navy/45 line-through"
                            : "text-sulo-navy"
                        }`}
                      >
                        {formatRupiah(tx.grandTotal)}
                      </td>
                      {canViewProfit && (
                        <td className="tabular-currency py-3 text-right font-bold text-emerald-700">
                          {isVoid ? "-" : formatRupiah(grossProfit)}
                        </td>
                      )}
                      {showActionColumn && (
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {isUnpaid && (
                              <a
                                href={buildReceivableReminderUrl({
                                  transaction: tx,
                                  customers,
                                  settings,
                                })}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
                              >
                                <MessageCircle className="h-3 w-3" />
                                <span>Tagih WA</span>
                              </a>
                            )}

                            {posPerm.canPartialReturn &&
                              !isVoid &&
                              tx.items &&
                              tx.items.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setPartialReturnTarget(tx)}
                                  className="inline-flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 transition hover:bg-amber-100"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  <span>Retur</span>
                                </button>
                              )}

                            {posPerm.canVoidInvoice &&
                              (!isVoid ? (
                                <FlameButton
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  leftIcon={<Ban className="h-3 w-3" />}
                                  onClick={() => setVoidTarget(tx)}
                                >
                                  Void
                                </FlameButton>
                              ) : (
                                <span className="text-[11px] font-semibold text-sulo-navy/45">
                                  Dibatalkan
                                </span>
                              ))}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Modal Retur Barang Sebagian (Partial Refund) */}
      <PosPartialReturnModal
        transaction={partialReturnTarget}
        onClose={() => setPartialReturnTarget(null)}
        onConfirmReturn={(input) => {
          try {
            const { refNumber, refundGrandTotal } = partialReturnSale(input);
            setPartialReturnTarget(null);
            setFeedback({
              type: "success",
              text: `Retur sebagian (${refNumber}) berhasil diproses sebesar ${formatRupiah(refundGrandTotal)}. Stok gudang diperbarui.`,
            });
          } catch (err) {
            setFeedback({
              type: "error",
              text:
                err instanceof Error
                  ? err.message
                  : "Gagal memproses retur barang sebagian.",
            });
          }
        }}
      />

      {/* Modal Konfirmasi Void (Khusus Owner, Admin, Manager) */}
      {voidTarget && posPerm.canVoidInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sulo-navy/35 p-4 backdrop-blur-xs">
          <GlassCard variant="elevated" className="w-full max-w-md p-6">
            <h3 className="text-base font-extrabold text-sulo-navy">
              Batalkan Faktur {voidTarget.refNumber}?
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-sulo-navy/70">
              Tindakan Void akan mengembalikan stok barang ke gudang serta membalikkan{" "}
              {voidTarget.paymentTerm === "LUNAS"
                ? "saldo kas terpusat"
                : "saldo piutang pelanggan"}{" "}
              sebesar{" "}
              <span className="font-bold">
                {formatRupiah(voidTarget.grandTotal)}
              </span>
              .
            </p>
            <form onSubmit={handleConfirmVoid} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-bold text-sulo-navy">
                  Alasan Pembatalan (Wajib untuk Audit Log)
                </label>
                <input
                  type="text"
                  required
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  placeholder="Contoh: Salah input jumlah pesanan pelanggan"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <FlameButton
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setVoidTarget(null);
                    setVoidReason("");
                  }}
                >
                  Batal
                </FlameButton>
                <FlameButton type="submit" variant="danger" size="sm">
                  Konfirmasi Void Faktur
                </FlameButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  );
}