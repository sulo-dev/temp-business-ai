// src/app/owner/finance/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import {
  Wallet,
  Coins,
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
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";
import { buildReceivableReminderUrl } from "@/lib/whatsapp-reminder";
import { CashflowLedgerTable } from "@/components/finance/CashFlowLedgerTable";

const EXPENSE_CATEGORIES = [
  "Listrik & Air",
  "Gaji Karyawan",
  "Sewa Tempat",
  "Pemasaran",
  "Perlengkapan",
  "Lain-lain",
];

const INCOME_CATEGORIES = [
  "Pendapatan Lain-lain",
  "Suntikan Modal",
  "Retur Pemasok",
];

type PaymentChannel = "Tunai" | "Transfer Bank" | "QRIS";

export default function OwnerFinancePage() {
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

  // State Input Kas Masuk/Keluar
  const [entryType, setEntryType] = useState<"EXPENSE" | "INCOME">("EXPENSE");
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [title, setTitle] = useState<string>("");
  const [amount, setAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentChannel>("Transfer Bank");
  const [arSettlementMethod, setArSettlementMethod] =
    useState<PaymentChannel>("Transfer Bank");
  const [apSettlementMethod, setApSettlementMethod] =
    useState<PaymentChannel>("Transfer Bank");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Evaluasi tanggal hari ini hanya di sisi klien setelah mount agar aman saat prerender Next.js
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

  const handleCreateCashEntry = (e: React.FormEvent) => {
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
        text: `Jurnal kas ${res.refNumber} (${
          entryType === "INCOME" ? "Kas Masuk" : "Kas Keluar"
        }) berhasil disimpan.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Gagal menyimpan jurnal kas.",
      });
    }
  };

  const handleSettleAr = (txId: string, refNumber: string) => {
    try {
      settleReceivable(txId, arSettlementMethod);
      setFeedback({
        type: "success",
        text: `Piutang ${refNumber} lunas via ${arSettlementMethod}. Saldo Kas Terpusat bertambah.`,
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
      settlePayable(txId, apSettlementMethod);
      setFeedback({
        type: "success",
        text: `Utang pemasok ${refNumber} dibayar via ${apSettlementMethod}. Saldo Kas Terpusat berkurang.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Gagal melunasi utang pemasok.",
      });
    }
  };

  const grossProfit = kpiSummary.totalRevenue - kpiSummary.totalCogs;

  return (
    <div className="space-y-6">
      <GlassCard
        variant="card"
        aiHighlight
        className="flex flex-wrap items-center justify-between gap-4 p-5"
      >
        <div>
          <span className="rounded-md bg-sulo-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            Owner Financial & Accrual Ledger
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Financial Management & Arus Kas
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Rekonsiliasi Laba Bersih Akrual, pengelolaan kas masuk/keluar, serta pelunasan piutang dan utang tempo.
          </p>
        </div>
      </GlassCard>

      {/* Toolbar Ekspor Cepat Excel (.CSV) & PDF A4 */}
      <ReportExportBar
        defaultReportType="PROFIT_LOSS"
        allowedReportTypes={["PROFIT_LOSS", "CASHFLOW_LEDGER", "AR_AP_AGING"]}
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

      {/* 4 Kartu KPI Keuangan Utama */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Saldo Kas Terpusat"
          value={formatRupiah(kpiSummary.centralCashBalance)}
          trendLabel="Likuiditas Aktual"
          subtitle="uang tunai & rekening"
          trendPositive
          accentTone="navy"
          icon3D={<Wallet className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Laba Bersih Akrual"
          value={formatRupiah(kpiSummary.netProfit)}
          trendLabel="Profit Bulan Ini"
          subtitle="pendapatan - HPP - beban"
          trendPositive={kpiSummary.netProfit >= 0}
          accentTone="amber"
          icon3D={<Coins className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Total Piutang (AR)"
          value={formatRupiah(totalReceivables)}
          trendLabel={`${unpaidSales.length} Faktur Tempo`}
          subtitle="menunggu pembayaran klien"
          trendPositive={unpaidSales.length === 0}
          accentTone="flame"
          icon3D={<ArrowUpRight className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Total Utang Pemasok (AP)"
          value={formatRupiah(totalPayables)}
          trendLabel={`${unpaidPurchases.length} Tagihan PO`}
          subtitle="kewajiban jatuh tempo"
          trendPositive={unpaidPurchases.length === 0}
          accentTone="navy"
          icon3D={<ArrowDownRight className="h-5 w-5" />}
        />
      </section>

      {/* Baris Tengah: Ringkasan Laba Rugi Akrual (Kiri) + Form Input Kas (Kanan) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <GlassCard variant="card" className="p-5 lg:col-span-6">
          <div className="mb-4 border-b border-sulo-navy/10 pb-3">
            <h2 className="text-base font-bold text-sulo-navy">
              Ringkasan Laba Rugi (Basis Akrual)
            </h2>
            <p className="text-xs text-sulo-navy/60">
              Pembelian stok barang tidak dicatat sebagai beban langsung sampai terjual.
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-white/75 px-3.5 py-2.5">
              <span className="font-semibold text-sulo-navy">
                Pendapatan Penjualan Bersih (Sebelum Pajak)
              </span>
              <span className="tabular-currency font-bold text-sulo-navy">
                {formatRupiah(kpiSummary.totalRevenue)}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-white/75 px-3.5 py-2.5">
              <span className="font-semibold text-sulo-navy/80">
                Harga Pokok Penjualan (HPP WAC Historis)
              </span>
              <span className="tabular-currency font-bold text-sulo-flame">
                -{formatRupiah(kpiSummary.totalCogs)}
              </span>
            </div>

            <div className="flex items-center justify-between border-y border-sulo-navy/10 px-3.5 py-2.5 font-extrabold text-sulo-navy">
              <span>Laba Kotor (Gross Profit)</span>
              <span className="tabular-currency">{formatRupiah(grossProfit)}</span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-white/75 px-3.5 py-2.5">
              <span className="font-semibold text-sulo-navy/80">
                Total Beban Operasional (Listrik, Gaji, Sewa, dll.)
              </span>
              <span className="tabular-currency font-bold text-sulo-flame">
                -{formatRupiah(kpiSummary.operatingExpenses)}
              </span>
            </div>

            <div className="bg-navy-glass flex items-center justify-between rounded-2xl px-4 py-3.5 text-sm font-extrabold text-white">
              <span>Laba Bersih Akrual</span>
              <span className="tabular-currency text-sulo-amber">
                {formatRupiah(kpiSummary.netProfit)}
              </span>
            </div>
          </div>
        </GlassCard>

        {/* Formulir Pencatatan Kas Masuk / Kas Keluar */}
        <GlassCard variant="card" className="p-5 lg:col-span-6">
          <div className="mb-4 border-b border-sulo-navy/10 pb-3">
            <h2 className="text-base font-bold text-sulo-navy">
              Catat Arus Kas Non-Penjualan
            </h2>
            <p className="text-xs text-sulo-navy/60">
              Pencatatan biaya operasional atau pemasukan kas langsung memperbarui Saldo Kas Terpusat.
            </p>
          </div>

          <form onSubmit={handleCreateCashEntry} className="space-y-4">
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-sulo-navy/10 bg-white/75 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => handleTypeChange("EXPENSE")}
                className={`rounded-xl py-2 transition ${
                  entryType === "EXPENSE"
                    ? "bg-sulo-flame text-white"
                    : "text-sulo-navy/70 hover:text-sulo-navy"
                }`}
              >
                Kas Keluar (Beban)
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("INCOME")}
                className={`rounded-xl py-2 transition ${
                  entryType === "INCOME"
                    ? "bg-sulo-navy text-white"
                    : "text-sulo-navy/70 hover:text-sulo-navy"
                }`}
              >
                Kas Masuk (Pemasukan)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Kategori Akun
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs font-medium text-sulo-navy focus:border-sulo-flame focus:outline-none"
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
                  Metode Pembayaran
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentChannel)
                  }
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs font-medium text-sulo-navy focus:border-sulo-flame focus:outline-none"
                >
                  <option value="Transfer Bank">Transfer Bank</option>
                  <option value="Tunai">Tunai</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-sulo-navy">
                  Keterangan Transaksi *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Bayar token listrik outlet"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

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
                  placeholder="250000"
                  className="tabular-currency w-full rounded-xl border border-sulo-navy/15 bg-white/90 px-3 py-2 text-xs font-bold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>
            </div>

            <FlameButton
              type="submit"
              variant="primary"
              size="md"
              className="w-full"
              leftIcon={<PlusCircle className="h-4 w-4" />}
            >
              Simpan Jurnal{" "}
              {entryType === "EXPENSE" ? "Pengeluaran" : "Pemasukan"}
            </FlameButton>
          </form>
        </GlassCard>
      </div>

      {/* Pelunasan Piutang Pelanggan (AR) & Utang Pemasok (AP) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <GlassCard variant="operational" className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-sulo-navy">
                Piutang Pelanggan Tempo (AR)
              </h2>
              <p className="text-xs text-sulo-navy/60">
                Pelunasan menambah Saldo Kas Terpusat atau kirim pengingat WhatsApp
              </p>
            </div>
            <select
              value={arSettlementMethod}
              onChange={(e) =>
                setArSettlementMethod(e.target.value as PaymentChannel)
              }
              className="rounded-xl border border-sulo-navy/15 bg-white px-2.5 py-1.5 text-xs font-bold text-sulo-navy"
              aria-label="Metode pelunasan piutang"
            >
              <option value="Transfer Bank">Via Transfer</option>
              <option value="Tunai">Via Tunai</option>
              <option value="QRIS">Via QRIS</option>
            </select>
          </div>

          {unpaidSales.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-sulo-navy/15 py-6 text-center text-xs text-sulo-navy/55">
              Tidak ada faktur piutang pelanggan yang belum lunas.
            </p>
          ) : (
            <div className="space-y-2.5">
              {unpaidSales.map((tx) => {
                const overdue = isOverdue(tx.dueDate);
                return (
                  <div
                    key={tx.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                      overdue
                        ? "border-sulo-flame/35 bg-sulo-flame/[0.04]"
                        : "border-sulo-navy/10 bg-white/85"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-mono font-bold text-sulo-navy">
                          {tx.refNumber}
                        </p>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 rounded bg-sulo-flame/15 px-1.5 py-0.5 text-[10px] font-bold text-sulo-flame">
                            <Clock className="h-2.5 w-2.5" /> Lewat Tempo
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-sulo-navy">
                        {tx.partyName}
                      </p>
                      <p className="text-[11px] text-sulo-navy/60">
                        Jatuh Tempo:{" "}
                        {tx.dueDate ? formatShortDate(tx.dueDate) : "-"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-currency mr-1 font-extrabold text-sulo-flame">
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
                        Lunasi
                      </FlameButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>

        <GlassCard variant="operational" className="p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-sulo-navy">
                Utang Pembelian Pemasok (AP)
              </h2>
              <p className="text-xs text-sulo-navy/60">
                Pelunasan mengurangi Saldo Kas Terpusat sesuai metode terpilih
              </p>
            </div>
            <select
              value={apSettlementMethod}
              onChange={(e) =>
                setApSettlementMethod(e.target.value as PaymentChannel)
              }
              className="rounded-xl border border-sulo-navy/15 bg-white px-2.5 py-1.5 text-xs font-bold text-sulo-navy"
              aria-label="Metode pembayaran utang pemasok"
            >
              <option value="Transfer Bank">Via Transfer</option>
              <option value="Tunai">Via Tunai</option>
              <option value="QRIS">Via QRIS</option>
            </select>
          </div>

          {unpaidPurchases.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-sulo-navy/15 py-6 text-center text-xs text-sulo-navy/55">
              Tidak ada tagihan utang pemasok yang belum dibayar.
            </p>
          ) : (
            <div className="space-y-2.5">
              {unpaidPurchases.map((tx) => {
                const overdue = isOverdue(tx.dueDate);
                return (
                  <div
                    key={tx.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
                      overdue
                        ? "border-sulo-flame/35 bg-sulo-flame/[0.04]"
                        : "border-sulo-navy/10 bg-white/85"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-mono font-bold text-sulo-navy">
                          {tx.refNumber}
                        </p>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 rounded bg-sulo-flame/15 px-1.5 py-0.5 text-[10px] font-bold text-sulo-flame">
                            <Clock className="h-2.5 w-2.5" /> Lewat Tempo
                          </span>
                        )}
                      </div>
                      <p className="font-semibold text-sulo-navy">
                        {tx.partyName}
                      </p>
                      <p className="text-[11px] text-sulo-navy/60">
                        Jatuh Tempo:{" "}
                        {tx.dueDate ? formatShortDate(tx.dueDate) : "-"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="tabular-currency font-extrabold text-sulo-navy">
                        {formatRupiah(tx.grandTotal)}
                      </span>
                      <FlameButton
                        type="button"
                        variant="navy"
                        size="sm"
                        onClick={() => handleSettleAp(tx.id, tx.refNumber)}
                      >
                        Bayar Utang
                      </FlameButton>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Buku Besar Mutasi Keuangan (Komponen Bersama) */}
      <CashflowLedgerTable transactions={transactions} routeRole="OWNER" />
    </div>
  );
}