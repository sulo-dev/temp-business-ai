// src/components/finance/CashflowLedgerTable.tsx
"use client";

import React, { useState } from "react";
import { GlassCard } from "@/components/ui";
import { canViewNetProfitAndCash, type UserRole } from "@/lib/rbac";
import { formatRupiah, formatShortDate } from "@/lib/format";
import type { ExtendedTransaction } from "@/store/BusinessStoreProvider";

type LedgerFilter = "ALL" | "SALE" | "PURCHASE" | "CASH_NON_SALE" | "TEMPO";

interface CashflowLedgerTableProps {
  transactions: ExtendedTransaction[];
  routeRole?: UserRole;
  title?: string;
}

export function CashflowLedgerTable({
  transactions,
  routeRole = "OWNER",
  title = "Buku Besar Mutasi Keuangan & Arus Kas",
}: CashflowLedgerTableProps) {
  const canViewOpexAndCash = canViewNetProfitAndCash(routeRole);
  const [filter, setFilter] = useState<LedgerFilter>("ALL");

  // Manager hanya melihat mutasi operasional Penjualan (SALE) & Pembelian Stok (PURCHASE)
  const roleScopedTransactions = canViewOpexAndCash
    ? transactions
    : transactions.filter((tx) => tx.type === "SALE" || tx.type === "PURCHASE");

  const filteredTransactions = roleScopedTransactions.filter((tx) => {
    if (filter === "ALL") return true;
    if (filter === "SALE") return tx.type === "SALE";
    if (filter === "PURCHASE") return tx.type === "PURCHASE";
    if (filter === "CASH_NON_SALE") {
      return tx.type === "INCOME" || tx.type === "EXPENSE";
    }
    if (filter === "TEMPO") {
      return tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL";
    }
    return true;
  });

  const filterTabs: { key: LedgerFilter; label: string; restricted?: boolean }[] = [
    { key: "ALL", label: "Semua" },
    { key: "SALE", label: "Penjualan" },
    { key: "PURCHASE", label: "Pembelian PO" },
    { key: "CASH_NON_SALE", label: "Kas & Beban", restricted: !canViewOpexAndCash },
    { key: "TEMPO", label: "Belum Lunas (Tempo)" },
  ];

  return (
    <GlassCard variant="operational" className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-sulo-navy">{title}</h2>
          {!canViewOpexAndCash && (
            <p className="mt-0.5 text-[11px] text-sulo-navy/60">
              Mode audit operasional: jurnal beban OPEX & modal pusat disembunyikan untuk peran Manager.
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterTabs
            .filter((tab) => !tab.restricted)
            .map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition ${
                  filter === tab.key
                    ? "bg-sulo-navy text-white"
                    : "border border-sulo-navy/15 bg-white/80 text-sulo-navy hover:bg-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead>
            <tr className="border-b border-sulo-navy/10 text-sulo-navy/60">
              <th className="py-2.5 font-semibold">Referensi</th>
              <th className="py-2.5 font-semibold">Tanggal</th>
              <th className="py-2.5 font-semibold">Kategori & Keterangan</th>
              <th className="py-2.5 font-semibold">Status Kas</th>
              <th className="py-2.5 text-right font-semibold">Nominal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sulo-navy/10">
            {filteredTransactions.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-sulo-navy/55">
                  Tidak ada catatan mutasi transaksi pada filter ini.
                </td>
              </tr>
            ) : (
              filteredTransactions.map((tx) => {
                const isInflow = tx.type === "SALE" || tx.type === "INCOME";
                const isVoid = tx.paymentStatus === "VOID";

                return (
                  <tr
                    key={tx.id}
                    className={isVoid ? "bg-sulo-navy/[0.02] opacity-60" : ""}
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
                          ? `Mutasi Kas (${tx.paymentMethod})`
                          : "Belum Mutasi Kas (Tempo)"}
                      </span>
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
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
}