// src/app/admin/finance/page.tsx
"use client";

import React, { useState } from "react";
import {
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

const EXPENSE_CATEGORIES = [
  "Listrik & Air",
  "Perlengkapan",
  "Pemasaran",
  "Transportasi & Kurir",
  "Lain-lain",
];

const INCOME_CATEGORIES = ["Pendapatan Lain-lain", "Retur Pemasok"];

export default function AdminFinancePage() {
  const {
    kpiSummary,
    transactions,
    customers,
    suppliers,
    recordCashTransaction,
    settleReceivable,
    settlePayable,
  } = useBusinessStore();

  const [entryType, setEntryType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState<string>("");
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<"Tunai" | "Transfer Bank" | "QRIS">("Tunai");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "SALE" | "EXPENSE" | "INCOME" | "PURCHASE">("ALL");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const totalReceivables = customers.reduce((sum, c) => sum + c.activeReceivableBalance, 0);
  const totalPayables = suppliers.reduce((sum, s) => sum + s.activePayableBalance, 0);

  const unpaidSales = transactions.filter(
    (tx) => tx.type === "SALE" && tx.paymentStatus === "UNPAID"
  );
  const unpaidPurchases = transactions.filter(
    (tx) => tx.type === "PURCHASE" && tx.paymentStatus === "UNPAID"
  );

  const filteredTransactions = transactions.filter((tx) =>
    typeFilter === "ALL" ? true : tx.type === typeFilter
  );

  const handleTypeChange = (nextType: "EXPENSE" | "INCOME") => {
    setEntryType(nextType);
    setCategory(nextType === "EXPENSE" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]);
  };

  const handleSubmitCash = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = recordCashTransaction({
        type: entryType,
        category,
        title,
        amount,
        paymentMethod,
      });
      setTitle("");
      setAmount(0);
      setFeedback({
        type: "success",
        text: `Transaksi kas ${res.refNumber} berhasil dicatat ke Saldo Kas Terpusat.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal mencatat kas.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="rounded-md bg-sulo-flame/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-flame">
            Admin Cash & Settlement Operations
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Manajemen Kas & Pelunasan Tagihan
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Catat kas masuk/keluar operasional dan selesaikan pelunasan piutang pelanggan maupun utang pemasok.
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

      {/* 3 Kartu Likuiditas Kas */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        <TiltKpiCard
          title="Saldo Kas Terpusat"
          value={formatRupiah(kpiSummary.centralCashBalance)}
          trendLabel="Aktif"
          subtitle="saldo kas operasional"
          trendPositive
          accentTone="navy"
          icon3D={<Wallet className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Piutang Pelanggan Aktif"
          value={formatRupiah(totalReceivables)}
          trendLabel={`${unpaidSales.length} Tagihan`}
          subtitle="menunggu pelunasan masuk"
          trendPositive={false}
          accentTone="amber"
          icon3D={<ArrowUpRight className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Utang Pemasok Aktif"
          value={formatRupiah(totalPayables)}
          trendLabel={`${unpaidPurchases.length} Tagihan`}
          subtitle="kewajiban pembayaran keluar"
          trendPositive={false}
          accentTone="flame"
          icon3D={<ArrowDownRight className="h-5 w-5" />}
        />
      </section>

      {/* Form Kas Masuk/Keluar + Antrean Pelunasan */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Input Kas */}
        <GlassCard variant="card" className="p-5 lg:col-span-5">
          <h2 className="mb-4 text-base font-bold text-sulo-navy">
            Input Kas Masuk / Kas Keluar
          </h2>
          <form onSubmit={handleSubmitCash} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sulo-navy/10 bg-white/75 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleTypeChange("EXPENSE")}
                className={`rounded-xl py-2 ${
                  entryType === "EXPENSE" ? "bg-sulo-flame text-white" : "text-sulo-navy/70"
                }`}
              >
                Kas Keluar
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("INCOME")}
                className={`rounded-xl py-2 ${
                  entryType === "INCOME" ? "bg-sulo-navy text-white" : "text-sulo-navy/70"
                }`}
              >
                Kas Masuk
              </button>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs text-sulo-navy"
              >
                {(entryType === "EXPENSE" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map(
                  (cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                Keterangan *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Pembelian kemasan cup & sedotan"
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs text-sulo-navy"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Nominal (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={amount || ""}
                  onChange={(e) => setAmount(Number(e.target.value) || 0)}
                  placeholder="150000"
                  className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs font-bold"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Metode Kas
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as "Tunai" | "Transfer Bank" | "QRIS")
                  }
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs text-sulo-navy"
                >
                  <option value="Tunai">Tunai</option>
                  <option value="Transfer Bank">Transfer Bank</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
            </div>

            <FlameButton
              type="submit"
              variant="primary"
              size="md"
              className="w-full"
              leftIcon={<PlusCircle className="h-4 w-4" />}
            >
              Simpan Mutasi Kas
            </FlameButton>
          </form>
        </GlassCard>

        {/* Antrean Pelunasan AR & AP */}
        <GlassCard variant="operational" className="space-y-5 p-5 lg:col-span-7">
          <div>
            <h2 className="text-base font-bold text-sulo-navy">
              Antrean Pelunasan Piutang & Utang
            </h2>
            <p className="text-xs text-sulo-navy/60">
              Klik tombol lunasi saat dana diterima atau dibayarkan ke pemasok.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-sulo-navy/60">
              Piutang Pelanggan ({unpaidSales.length})
            </p>
            {unpaidSales.length === 0 ? (
              <p className="rounded-xl bg-white/60 p-3 text-xs text-sulo-navy/55">
                Semua piutang pelanggan telah lunas.
              </p>
            ) : (
              unpaidSales.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sulo-navy/10 bg-white/85 p-3 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-sulo-navy">{tx.refNumber}</span>
                    <span className="mx-2 text-sulo-navy/35">•</span>
                    <span className="font-bold text-sulo-navy">{tx.partyName}</span>
                    <p className="text-[11px] text-sulo-navy/60">
                      Tempo: {tx.dueDate ? formatShortDate(tx.dueDate) : "-"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="tabular-currency font-extrabold text-sulo-flame">
                      {formatRupiah(tx.grandTotal)}
                    </span>
                    <FlameButton
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        settleReceivable(tx.id, paymentMethod);
                        setFeedback({
                          type: "success",
                          text: `Piutang ${tx.refNumber} lunas via ${paymentMethod}.`,
                        });
                      }}
                    >
                      Terima Pelunasan
                    </FlameButton>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="space-y-2.5 border-t border-sulo-navy/10 pt-4">
            <p className="text-xs font-bold uppercase tracking-wider text-sulo-navy/60">
              Utang Pemasok ({unpaidPurchases.length})
            </p>
            {unpaidPurchases.length === 0 ? (
              <p className="rounded-xl bg-white/60 p-3 text-xs text-sulo-navy/55">
                Semua utang pemasok telah lunas.
              </p>
            ) : (
              unpaidPurchases.map((tx) => (
                <div
                  key={tx.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sulo-navy/10 bg-white/85 p-3 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-sulo-navy">{tx.refNumber}</span>
                    <span className="mx-2 text-sulo-navy/35">•</span>
                    <span className="font-bold text-sulo-navy">{tx.partyName}</span>
                    <p className="text-[11px] text-sulo-navy/60">
                      Tempo: {tx.dueDate ? formatShortDate(tx.dueDate) : "-"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="tabular-currency font-extrabold text-sulo-navy">
                      {formatRupiah(tx.grandTotal)}
                    </span>
                    <FlameButton
                      type="button"
                      variant="navy"
                      size="sm"
                      onClick={() => {
                        settlePayable(tx.id, paymentMethod);
                        setFeedback({
                          type: "success",
                          text: `Utang ${tx.refNumber} dibayarkan via ${paymentMethod}.`,
                        });
                      }}
                    >
                      Bayar Sekarang
                    </FlameButton>
                  </div>
                </div>
              ))
            )}
          </div>
        </GlassCard>
      </div>

      {/* Tabel Riwayat Kas */}
      <GlassCard variant="operational" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-sulo-navy">Buku Kas Operasional</h2>
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-sulo-navy/10 bg-white/80 p-1 text-xs font-bold">
            {(
              [
                { key: "ALL", label: "Semua" },
                { key: "SALE", label: "Penjualan" },
                { key: "EXPENSE", label: "Kas Keluar" },
                { key: "INCOME", label: "Kas Masuk" },
                { key: "PURCHASE", label: "Pembelian" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTypeFilter(tab.key)}
                className={`rounded-lg px-2.5 py-1 ${
                  typeFilter === tab.key ? "bg-sulo-navy text-white" : "text-sulo-navy/70"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2.5 font-semibold">No. Referensi</th>
                <th className="py-2.5 font-semibold">Tanggal</th>
                <th className="py-2.5 font-semibold">Keterangan</th>
                <th className="py-2.5 font-semibold">Metode</th>
                <th className="py-2.5 text-right font-semibold">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {filteredTransactions.map((tx) => {
                const isInflow = tx.type === "SALE" || tx.type === "INCOME";
                return (
                  <tr key={tx.id}>
                    <td className="py-3 font-mono font-bold text-sulo-navy">{tx.refNumber}</td>
                    <td className="py-3 text-sulo-navy/70">{formatShortDate(tx.date)}</td>
                    <td className="py-3 font-medium text-sulo-navy">{tx.title}</td>
                    <td className="py-3 text-sulo-navy/75">
                      {tx.paymentStatus === "PAID" ? tx.paymentMethod : "Tempo (Belum Lunas)"}
                    </td>
                    <td
                      className={`tabular-currency py-3 text-right font-bold ${
                        isInflow ? "text-emerald-700" : "text-sulo-flame"
                      }`}
                    >
                      {isInflow ? "+" : "-"}
                      {formatRupiah(tx.grandTotal)}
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