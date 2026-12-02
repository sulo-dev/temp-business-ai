// src/app/admin/finance/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import {
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  MessageCircle,
  Clock,
} from "lucide-react";
import { GlassCard, FlameButton, TiltKpiCard } from "@/components/ui";
import { ReportExportBar } from "@/components/reports/ReportExportBar";
import { CashflowLedgerTable } from "@/components/finance/CashFlowLedgerTable";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";
import { buildReceivableReminderUrl } from "@/lib/whatsapp-reminder";

const EXPENSE_CATEGORIES = [
  "Listrik & Air",
  "Perlengkapan",
  "Pemasaran",
  "Transportasi & Kurir",
  "Lain-lain",
];

const INCOME_CATEGORIES = ["Pendapatan Lain-lain", "Retur Pemasok"];

type PaymentChannel = "Tunai" | "Transfer Bank" | "QRIS";

export default function AdminFinancePage() {
  const {
    settings,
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
  const [paymentMethod, setPaymentMethod] = useState<PaymentChannel>("Tunai");
  const [settlementMethod, setSettlementMethod] =
    useState<PaymentChannel>("Transfer Bank");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Evaluasi tanggal hari ini di sisi klien setelah mount agar aman saat prerender Next.js
  const [todayIso, setTodayIso] = useState<string>("");

  useEffect(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    setTodayIso(`${year}-${month}-${day}`);
  }, []);

  const isOverdue = (dueDate?: string) =>
    Boolean(todayIso && dueDate && dueDate.slice(0, 10) < todayIso);

  const totalReceivables = customers.reduce(
    (sum, c) => sum + c.activeReceivableBalance,
    0
  );
  const totalPayables = suppliers.reduce(
    (sum, s) => sum + s.activePayableBalance,
    0
  );

  const unpaidSales = transactions.filter(
    (tx) =>
      tx.type === "SALE" &&
      (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
  );
  const unpaidPurchases = transactions.filter(
    (tx) =>
      tx.type === "PURCHASE" &&
      (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
  );

  const handleTypeChange = (nextType: "EXPENSE" | "INCOME") => {
    setEntryType(nextType);
    setCategory(
      nextType === "EXPENSE" ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]
    );
  };

  const handleSubmitCash = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = recordCashTransaction({
        type: entryType,
        category,
        title: title.trim() || `${category} - Operasional`,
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

  const handleSettleAr = (txId: string, refNumber: string) => {
    try {
      settleReceivable(txId, settlementMethod);
      setFeedback({
        type: "success",
        text: `Piutang ${refNumber} lunas via ${settlementMethod}. Saldo Kas Terpusat bertambah.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal melunasi piutang.",
      });
    }
  };

  const handleSettleAp = (txId: string, refNumber: string) => {
    try {
      settlePayable(txId, settlementMethod);
      setFeedback({
        type: "success",
        text: `Utang ${refNumber} dibayarkan via ${settlementMethod}. Saldo Kas Terpusat berkurang.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Gagal melunasi utang pemasok.",
      });
    }
  };

  return (
    <div className="space-y-6">
      <GlassCard
        variant="card"
        className="flex flex-wrap items-center justify-between gap-4 p-5"
      >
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

      {/* Toolbar Ekspor Arus Kas & Aging Piutang/Utang (Tanpa Laba Rugi Owner) */}
      <ReportExportBar
        defaultReportType="CASHFLOW_LEDGER"
        allowedReportTypes={["CASHFLOW_LEDGER", "AR_AP_AGING"]}
        compact
      />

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
          trendPositive={unpaidSales.length === 0}
          accentTone="amber"
          icon3D={<ArrowUpRight className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Utang Pemasok Aktif"
          value={formatRupiah(totalPayables)}
          trendLabel={`${unpaidPurchases.length} Tagihan`}
          subtitle="kewajiban pembayaran keluar"
          trendPositive={unpaidPurchases.length === 0}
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
                  entryType === "EXPENSE"
                    ? "bg-sulo-flame text-white"
                    : "text-sulo-navy/70"
                }`}
              >
                Kas Keluar
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("INCOME")}
                className={`rounded-xl py-2 ${
                  entryType === "INCOME"
                    ? "bg-sulo-navy text-white"
                    : "text-sulo-navy/70"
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
                {(entryType === "EXPENSE"
                  ? EXPENSE_CATEGORIES
                  : INCOME_CATEGORIES
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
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
                    setPaymentMethod(e.target.value as PaymentChannel)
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
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-sulo-navy">
                Antrean Pelunasan Piutang & Utang
              </h2>
              <p className="text-xs text-sulo-navy/60">
                Kirim pengingat tagihan via WhatsApp atau lunasi saat dana diterima/dibayarkan.
              </p>
            </div>
            <select
              value={settlementMethod}
              onChange={(e) =>
                setSettlementMethod(e.target.value as PaymentChannel)
              }
              aria-label="Kanal pelunasan piutang dan utang"
              className="rounded-xl border border-sulo-navy/15 bg-white px-2.5 py-1.5 text-xs font-bold text-sulo-navy"
            >
              <option value="Transfer Bank">Pelunasan: Transfer</option>
              <option value="Tunai">Pelunasan: Tunai</option>
              <option value="QRIS">Pelunasan: QRIS</option>
            </select>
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
              unpaidSales.map((tx) => {
                const overdue = isOverdue(tx.dueDate);
                return (
                  <div
                    key={tx.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs ${
                      overdue
                        ? "border-sulo-flame/35 bg-sulo-flame/[0.04]"
                        : "border-sulo-navy/10 bg-white/85"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-sulo-navy">
                          {tx.refNumber}
                        </span>
                        <span className="text-sulo-navy/35">•</span>
                        <span className="font-bold text-sulo-navy">
                          {tx.partyName}
                        </span>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 rounded bg-sulo-flame/15 px-1.5 py-0.5 text-[10px] font-bold text-sulo-flame">
                            <Clock className="h-2.5 w-2.5" /> Lewat Tempo
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-sulo-navy/60">
                        Tempo: {tx.dueDate ? formatShortDate(tx.dueDate) : "-"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-currency mr-0.5 font-extrabold text-sulo-flame">
                        {formatRupiah(tx.grandTotal)}
                      </span>
                      <a
                        href={buildReceivableReminderUrl({
                          transaction: tx,
                          customers,
                          settings,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Kirim pengingat tagihan ${tx.refNumber} ke WhatsApp ${tx.partyName}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Tagih WA</span>
                      </a>
                      <FlameButton
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => handleSettleAr(tx.id, tx.refNumber)}
                      >
                        Terima Pelunasan
                      </FlameButton>
                    </div>
                  </div>
                );
              })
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
              unpaidPurchases.map((tx) => {
                const overdue = isOverdue(tx.dueDate);
                return (
                  <div
                    key={tx.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs ${
                      overdue
                        ? "border-sulo-flame/35 bg-sulo-flame/[0.04]"
                        : "border-sulo-navy/10 bg-white/85"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono font-bold text-sulo-navy">
                          {tx.refNumber}
                        </span>
                        <span className="text-sulo-navy/35">•</span>
                        <span className="font-bold text-sulo-navy">
                          {tx.partyName}
                        </span>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 rounded bg-sulo-flame/15 px-1.5 py-0.5 text-[10px] font-bold text-sulo-flame">
                            <Clock className="h-2.5 w-2.5" /> Lewat Tempo
                          </span>
                        )}
                      </div>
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
                        onClick={() => handleSettleAp(tx.id, tx.refNumber)}
                      >
                        Bayar Sekarang
                      </FlameButton>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </GlassCard>
      </div>

      {/* Buku Kas Operasional (Menggunakan Komponen Bersama) */}
      <CashflowLedgerTable
        transactions={transactions}
        routeRole="ADMIN"
        title="Buku Kas Operasional"
      />
    </div>
  );
}