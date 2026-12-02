// src/app/manager/finance/page.tsx
"use client";

import React, { useEffect, useState } from "react";
import {
  Eye,
  TrendingUp,
  Coins,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  MessageCircle,
  Clock,
  Lock,
} from "lucide-react";
import { GlassCard, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";
import { buildReceivableReminderUrl } from "@/lib/whatsapp-reminder";

type ManagerLedgerFilter = "ALL" | "SALE" | "PURCHASE" | "TEMPO";

export default function ManagerFinanceReadOnlyPage() {
  const { settings, kpiSummary, transactions, customers, suppliers } =
    useBusinessStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<ManagerLedgerFilter>("ALL");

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

  const grossProfit = kpiSummary.totalRevenue - kpiSummary.totalCogs;

  const totalReceivables = customers.reduce(
    (sum, c) => sum + c.activeReceivableBalance,
    0
  );
  const totalPayables = suppliers.reduce(
    (sum, s) => sum + s.activePayableBalance,
    0
  );

  // Sesuai RBAC Manager: beban OPEX, suntikan modal, & kas pusat dibatasi
  const operationalTransactions = transactions.filter(
    (tx) => tx.type === "SALE" || tx.type === "PURCHASE"
  );

  const unpaidSalesCount = operationalTransactions.filter(
    (tx) =>
      tx.type === "SALE" &&
      (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
  ).length;

  const unpaidPurchasesCount = operationalTransactions.filter(
    (tx) =>
      tx.type === "PURCHASE" &&
      (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
  ).length;

  const visibleTransactions = operationalTransactions.filter((tx) => {
    const matchesFilter =
      typeFilter === "ALL"
        ? true
        : typeFilter === "TEMPO"
        ? tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL"
        : tx.type === typeFilter;

    const q = searchQuery.toLowerCase();
    const matchesSearch =
      tx.refNumber.toLowerCase().includes(q) ||
      tx.title.toLowerCase().includes(q) ||
      tx.partyName.toLowerCase().includes(q);

    return matchesFilter && matchesSearch;
  });

  const filterTabs: { key: ManagerLedgerFilter; label: string }[] = [
    { key: "ALL", label: "Semua Operasional" },
    { key: "SALE", label: "Penjualan POS" },
    { key: "PURCHASE", label: "Pembelian PO" },
    { key: "TEMPO", label: "Belum Lunas (Tempo)" },
  ];

  return (
    <div className="space-y-6">
      {/* Header dengan Lencana Mode Baca Saja & Pembatasan RBAC */}
      <GlassCard
        variant="card"
        className="flex flex-wrap items-center justify-between gap-4 p-5"
      >
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-sulo-amber/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-navy">
              Manager Financial Monitoring
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-sulo-navy/10 px-2 py-0.5 text-[10px] font-bold text-sulo-navy/70">
              <Lock className="h-2.5 w-2.5" /> Kas Pusat, OPEX & Laba Bersih Dibatasi
            </span>
          </div>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Pemantauan Arus Transaksi & Piutang Operasional
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Tinjauan real-time omzet penjualan, margin laba kotor (HPP WAC), serta pemantauan tagihan pelanggan dan pemasok.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-sulo-navy/15 bg-white/85 px-3.5 py-2 text-xs font-bold text-sulo-navy">
          <Eye className="h-4 w-4 text-sulo-flame" />
          <span>Mode Baca Saja (View-Only)</span>
        </div>
      </GlassCard>

      {/* 4 Kartu Ringkasan Operasional (Tanpa Saldo Kas Pusat & Laba Bersih Owner) */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Pendapatan Penjualan"
          value={formatRupiah(kpiSummary.totalRevenue)}
          trendLabel="Omzet Bersih"
          subtitle="sebelum pajak PPN"
          trendPositive
          accentTone="navy"
          icon3D={<TrendingUp className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Laba Kotor (Gross Profit)"
          value={formatRupiah(grossProfit)}
          trendLabel="Margin SKU (WAC)"
          subtitle="pendapatan - HPP modal"
          trendPositive={grossProfit >= 0}
          accentTone="amber"
          icon3D={<Coins className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Piutang Pelanggan (AR)"
          value={formatRupiah(totalReceivables)}
          trendLabel={`${unpaidSalesCount} Faktur Tempo`}
          subtitle="dapat ditagih via WhatsApp"
          trendPositive={unpaidSalesCount === 0}
          accentTone="flame"
          icon3D={<ArrowUpRight className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Utang Pemasok (AP)"
          value={formatRupiah(totalPayables)}
          trendLabel={`${unpaidPurchasesCount} Tagihan PO`}
          subtitle="pelunasan oleh Owner / Admin"
          trendPositive={unpaidPurchasesCount === 0}
          accentTone="navy"
          icon3D={<ArrowDownRight className="h-5 w-5" />}
        />
      </section>

      {/* Tabel Riwayat Transaksi Operasional + Aksi Follow-Up Tagih WA */}
      <GlassCard variant="operational" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-sulo-navy">
              Riwayat Transaksi Penjualan & Pembelian Stok
            </h2>
            <p className="text-xs text-sulo-navy/60">
              Pencatatan jurnal kas & pelunasan dilakukan oleh Owner/Admin; Manager dapat mengirim pengingat tagihan via WhatsApp.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-sulo-navy/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari referensi / pihak..."
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 py-1.5 pl-8 pr-3 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1 rounded-xl border border-sulo-navy/10 bg-white/80 p-1 text-xs font-bold">
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTypeFilter(tab.key)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    typeFilter === tab.key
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
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2.5 font-semibold">No. Referensi</th>
                <th className="py-2.5 font-semibold">Tanggal</th>
                <th className="py-2.5 font-semibold">Kategori & Keterangan</th>
                <th className="py-2.5 font-semibold">Status Pembayaran</th>
                <th className="py-2.5 text-right font-semibold">Nominal</th>
                <th className="py-2.5 text-right font-semibold">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {visibleTransactions.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sulo-navy/55"
                  >
                    Tidak ada transaksi operasional yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                visibleTransactions.map((tx) => {
                  const isInflow = tx.type === "SALE";
                  const isVoid = tx.paymentStatus === "VOID";
                  const isUnpaid =
                    tx.paymentStatus === "UNPAID" ||
                    tx.paymentStatus === "PARTIAL";
                  const overdue = isUnpaid && isOverdue(tx.dueDate);

                  return (
                    <tr
                      key={tx.id}
                      className={
                        isVoid
                          ? "bg-sulo-navy/[0.02] opacity-60"
                          : overdue
                          ? "bg-sulo-flame/[0.03]"
                          : ""
                      }
                    >
                      <td className="py-3 font-mono font-bold text-sulo-navy">
                        {tx.refNumber}
                      </td>
                      <td className="py-3 text-sulo-navy/70">
                        {formatShortDate(tx.date)}
                      </td>
                      <td className="py-3">
                        <span className="mr-2 rounded bg-sulo-navy/8 px-1.5 py-0.5 text-[10px] font-bold text-sulo-navy">
                          {tx.category}
                        </span>
                        <span className="font-medium text-sulo-navy">
                          {tx.title}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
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
                              ? "VOID (Dibatalkan)"
                              : tx.paymentStatus === "PAID"
                              ? `Lunas (${tx.paymentMethod})`
                              : `Tempo (${
                                  tx.dueDate ? formatShortDate(tx.dueDate) : "-"
                                })`}
                          </span>
                          {overdue && (
                            <span className="inline-flex items-center gap-1 rounded bg-sulo-flame/15 px-1.5 py-0.5 text-[10px] font-bold text-sulo-flame">
                              <Clock className="h-2.5 w-2.5" /> Lewat Tempo
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        className={`tabular-currency py-3 text-right font-bold ${
                          isVoid
                            ? "text-sulo-navy/45 line-through"
                            : isInflow
                            ? "text-emerald-700"
                            : "text-sulo-flame"
                        }`}
                      >
                        {isVoid ? "" : isInflow ? "+" : "-"}
                        {formatRupiah(tx.grandTotal)}
                      </td>
                      <td className="py-3 text-right">
                        {isInflow && isUnpaid ? (
                          <a
                            href={buildReceivableReminderUrl({
                              transaction: tx,
                              customers,
                              settings,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Kirim pengingat tagihan ${tx.refNumber} ke WhatsApp ${tx.partyName}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>Tagih WA</span>
                          </a>
                        ) : (
                          <span className="text-sulo-navy/35">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>
    </div>
  );
}