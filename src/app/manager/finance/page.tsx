// src/app/manager/finance/page.tsx
"use client";

import React, { useState } from "react";
import {
  Eye,
  Wallet,
  Coins,
  ArrowUpRight,
  ArrowDownRight,
  Search,
} from "lucide-react";
import { GlassCard, TiltKpiCard } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah, formatShortDate } from "@/lib/format";

export default function ManagerFinanceReadOnlyPage() {
  const { kpiSummary, transactions, customers, suppliers } = useBusinessStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "SALE" | "EXPENSE" | "INCOME" | "PURCHASE">("ALL");

  const totalReceivables = customers.reduce((sum, c) => sum + c.activeReceivableBalance, 0);
  const totalPayables = suppliers.reduce((sum, s) => sum + s.activePayableBalance, 0);

  const visibleTransactions = transactions.filter((tx) => {
    const matchesType = typeFilter === "ALL" ? true : tx.type === typeFilter;
    const matchesSearch =
      tx.refNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.partyName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesType && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header dengan Lencana Mode Baca Saja */}
      <GlassCard variant="card" className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="rounded-md bg-sulo-amber/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sulo-navy">
            Manager Financial Monitoring
          </span>
          <h1 className="mt-1 text-xl font-extrabold tracking-tight text-sulo-navy sm:text-2xl">
            Pemantauan Keuangan & Arus Kas
          </h1>
          <p className="mt-0.5 text-xs text-sulo-navy/65">
            Tinjauan real-time posisi kas, laba bersih akrual, serta status tagihan pelanggan dan pemasok.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-2xl border border-sulo-navy/15 bg-white/85 px-3.5 py-2 text-xs font-bold text-sulo-navy">
          <Eye className="h-4 w-4 text-sulo-flame" />
          <span>Mode Baca Saja (View-Only)</span>
        </div>
      </GlassCard>

      {/* 4 Kartu Ringkasan Keuangan (Read-Only) */}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <TiltKpiCard
          title="Saldo Kas Terpusat"
          value={formatRupiah(kpiSummary.centralCashBalance)}
          trendLabel="Pantauan Kas"
          subtitle="posisi kas saat ini"
          trendPositive
          accentTone="navy"
          icon3D={<Wallet className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Laba Bersih Akrual"
          value={formatRupiah(kpiSummary.netProfit)}
          trendLabel="Bulan Berjalan"
          subtitle="setelah HPP & beban"
          trendPositive
          accentTone="amber"
          icon3D={<Coins className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Piutang Pelanggan"
          value={formatRupiah(totalReceivables)}
          trendLabel="Belum Lunas"
          subtitle="invoice tempo aktif"
          trendPositive={false}
          accentTone="flame"
          icon3D={<ArrowUpRight className="h-5 w-5" />}
        />
        <TiltKpiCard
          title="Utang Pemasok"
          value={formatRupiah(totalPayables)}
          trendLabel="Kewajiban"
          subtitle="tagihan pembelian stok"
          trendPositive={false}
          accentTone="navy"
          icon3D={<ArrowDownRight className="h-5 w-5" />}
        />
      </section>

      {/* Tabel Buku Besar Keuangan (Tanpa Aksi Mutasi) */}
      <GlassCard variant="operational" className="p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-sulo-navy">
              Riwayat Transaksi Keuangan
            </h2>
            <p className="text-xs text-sulo-navy/60">
              Pencatatan atau pelunasan kas hanya dapat dilakukan oleh peran Admin atau Owner.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-sulo-navy/45" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari referensi / pihak..."
                className="w-full rounded-xl border border-sulo-navy/15 bg-white/90 py-1.5 pl-8 pr-3 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
              />
            </div>

            <div className="flex gap-1 rounded-xl border border-sulo-navy/10 bg-white/80 p-1 text-xs font-bold">
              {(["ALL", "SALE", "EXPENSE", "INCOME", "PURCHASE"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setTypeFilter(tab)}
                  className={`rounded-lg px-2.5 py-1 ${
                    typeFilter === tab ? "bg-sulo-navy text-white" : "text-sulo-navy/70"
                  }`}
                >
                  {tab === "ALL" ? "Semua" : tab}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
                <th className="py-2.5 font-semibold">No. Referensi</th>
                <th className="py-2.5 font-semibold">Tanggal</th>
                <th className="py-2.5 font-semibold">Kategori & Keterangan</th>
                <th className="py-2.5 font-semibold">Status Pembayaran</th>
                <th className="py-2.5 text-right font-semibold">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {visibleTransactions.map((tx) => {
                const isInflow = tx.type === "SALE" || tx.type === "INCOME";
                const isVoid = tx.paymentStatus === "VOID";
                return (
                  <tr key={tx.id} className={isVoid ? "opacity-55" : ""}>
                    <td className="py-3 font-mono font-bold text-sulo-navy">{tx.refNumber}</td>
                    <td className="py-3 text-sulo-navy/70">{formatShortDate(tx.date)}</td>
                    <td className="py-3">
                      <span className="mr-2 rounded bg-sulo-navy/8 px-1.5 py-0.5 text-[10px] font-bold text-sulo-navy">
                        {tx.category}
                      </span>
                      <span className="font-medium text-sulo-navy">{tx.title}</span>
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
                          : tx.paymentStatus === "PAID"
                          ? `Lunas (${tx.paymentMethod})`
                          : `Tempo (Jatuh Tempo ${tx.dueDate ? formatShortDate(tx.dueDate) : "-"})`}
                      </span>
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