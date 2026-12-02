// src/components/reports/ReportsModuleView.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  FileSpreadsheet,
  Printer,
  TrendingUp,
  Wallet,
  Receipt,
  Package,
  ShieldCheck,
  Lock,
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  Percent,
  Layers,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { ROLE_METADATA, type UserRole } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah } from "@/lib/format";
import {
  exportReportToCsv,
  exportReportToPrintablePdf,
  type ExportReportType,
} from "@/lib/report-export";

type ReportTab = "FINANCIAL_PNL" | "SALES_PRODUCTS" | "INVENTORY_AR_AP";
type PeriodFilter = "ALL" | "THIS_MONTH" | "LAST_7_DAYS" | "CUSTOM";

function toIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function ReportsModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    settings,
    activeUser,
    kpiSummary,
    transactions,
    products,
    customers,
    suppliers,
    stockLogs,
  } = useBusinessStore();

  const roleMeta = ROLE_METADATA[routeRole];

  // Matriks Isolasi RBAC pada Modul Laporan
  const isBlockedRole = routeRole === "STAF";
  const canViewFinancialPnl = routeRole === "OWNER" || routeRole === "ADMIN";
  const canViewWacAndOperational =
    routeRole === "OWNER" || routeRole === "ADMIN" || routeRole === "MANAGER";

  const [activeTab, setActiveTab] = useState<ReportTab>(
    canViewFinancialPnl ? "FINANCIAL_PNL" : "SALES_PRODUCTS"
  );
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("ALL");
  const [customStartDate, setCustomStartDate] = useState<string>("");
  const [customEndDate, setCustomEndDate] = useState<string>("");
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Simpan timestamp klien setelah mount agar render awal 100% deterministik
  const [clientNow, setClientNow] = useState<number | null>(null);

  useEffect(() => {
    setClientNow(Date.now());
  }, []);

  // Konversi filter periode aktif menjadi rentang tanggal (startDate, endDate)
  const resolvedDateRange = useMemo<{
    startDate?: string;
    endDate?: string;
  }>(() => {
    if (periodFilter === "CUSTOM") {
      return {
        startDate: customStartDate || undefined,
        endDate: customEndDate || undefined,
      };
    }

    if (periodFilter === "ALL" || clientNow === null) {
      return { startDate: undefined, endDate: undefined };
    }

    const now = new Date(clientNow);
    const todayStr = toIsoDateLocal(now);

    if (periodFilter === "LAST_7_DAYS") {
      const sevenDaysAgo = new Date(clientNow);
      sevenDaysAgo.setDate(now.getDate() - 7);
      return {
        startDate: toIsoDateLocal(sevenDaysAgo),
        endDate: todayStr,
      };
    }

    if (periodFilter === "THIS_MONTH") {
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      return {
        startDate: toIsoDateLocal(firstOfMonth),
        endDate: todayStr,
      };
    }

    return { startDate: undefined, endDate: undefined };
  }, [periodFilter, customStartDate, customEndDate, clientNow]);

  // Filter transaksi berdasarkan periode waktu (aman dari hydration mismatch)
  const filteredTransactions = useMemo(() => {
    const { startDate, endDate } = resolvedDateRange;
    if (!startDate && !endDate) {
      return transactions;
    }

    return transactions.filter((tx) => {
      if (startDate && tx.date < startDate) return false;
      if (endDate && tx.date > endDate) return false;
      return true;
    });
  }, [transactions, resolvedDateRange]);

  // Agregasi Laporan Keuangan, Pajak PPN, Penjualan Produk, & Metode Pembayaran
  const analytics = useMemo(() => {
    const validSales = filteredTransactions.filter(
      (tx) => tx.type === "SALE" && tx.paymentStatus !== "VOID"
    );
    const voidedSalesCount = filteredTransactions.filter(
      (tx) => tx.type === "SALE" && tx.paymentStatus === "VOID"
    ).length;
    const validPurchases = filteredTransactions.filter(
      (tx) => tx.type === "PURCHASE" && tx.paymentStatus !== "VOID"
    );

    const grossSalesTotal = validSales.reduce(
      (sum, tx) => sum + tx.grandTotal,
      0
    );
    const ppnOutput = validSales.reduce((sum, tx) => sum + tx.taxAmount, 0);
    const ppnInput = validPurchases.reduce((sum, tx) => sum + tx.taxAmount, 0);

    const grossProfit = kpiSummary.totalRevenue - kpiSummary.totalCogs;
    const grossMarginPct =
      kpiSummary.totalRevenue > 0
        ? (grossProfit / kpiSummary.totalRevenue) * 100
        : 0;
    const netMarginPct =
      kpiSummary.totalRevenue > 0
        ? (kpiSummary.netProfit / kpiSummary.totalRevenue) * 100
        : 0;

    // Distribusi Metode Pembayaran
    const paymentBreakdownMap = new Map<
      string,
      { method: string; count: number; total: number }
    >();

    for (const sale of validSales) {
      const current = paymentBreakdownMap.get(sale.paymentMethod) ?? {
        method: sale.paymentMethod,
        count: 0,
        total: 0,
      };
      current.count += 1;
      current.total += sale.grandTotal;
      paymentBreakdownMap.set(sale.paymentMethod, current);
    }

    const paymentBreakdown = Array.from(paymentBreakdownMap.values()).sort(
      (a, b) => b.total - a.total
    );

    // Performa Penjualan per Produk
    const productPerfMap = new Map<
      string,
      {
        productId: string;
        sku: string;
        name: string;
        unit: string;
        qtySold: number;
        revenue: number;
        estimatedCogs: number;
      }
    >();

    for (const p of products) {
      productPerfMap.set(p.id, {
        productId: p.id,
        sku: p.sku,
        name: p.name,
        unit: p.unit,
        qtySold: 0,
        revenue: 0,
        estimatedCogs: 0,
      });
    }

    for (const sale of validSales) {
      if (!sale.items) continue;
      for (const line of sale.items) {
        const prod = products.find((p) => p.id === line.productId);
        const existing = productPerfMap.get(line.productId) ?? {
          productId: line.productId,
          sku: prod?.sku ?? "SKU-ITEM",
          name: line.productName,
          unit: prod?.unit ?? "unit",
          qtySold: 0,
          revenue: 0,
          estimatedCogs: 0,
        };
        existing.qtySold += line.quantity;
        existing.revenue += line.quantity * line.unitPrice;
        existing.estimatedCogs +=
          line.quantity * (line.unitCost ?? prod?.activeWacHpp ?? 0);
        productPerfMap.set(line.productId, existing);
      }
    }

    const productPerformance = Array.from(productPerfMap.values()).sort(
      (a, b) => b.revenue - a.revenue || b.qtySold - a.qtySold
    );

    // Valuasi Stok WAC, Piutang AR, & Utang AP
    const totalInventoryWacValuation = products.reduce(
      (sum, p) => sum + p.currentStock * p.activeWacHpp,
      0
    );
    const lowStockProducts = products.filter(
      (p) => p.status === "ACTIVE" && p.currentStock <= p.minStock
    );
    const totalReceivables = customers.reduce(
      (sum, c) => sum + c.activeReceivableBalance,
      0
    );
    const totalPayables = suppliers.reduce(
      (sum, s) => sum + s.activePayableBalance,
      0
    );

    return {
      validSalesCount: validSales.length,
      voidedSalesCount,
      grossSalesTotal,
      ppnOutput,
      ppnInput,
      netPpnPayable: ppnOutput - ppnInput,
      grossProfit,
      grossMarginPct,
      netMarginPct,
      paymentBreakdown,
      productPerformance,
      totalInventoryWacValuation,
      lowStockProducts,
      totalReceivables,
      totalPayables,
    };
  }, [filteredTransactions, kpiSummary, products, customers, suppliers]);

  // Pemetaan tab aktif ke tipe dokumen ekspor formal
  const activeExportReportType = useMemo<ExportReportType>(() => {
    if (activeTab === "FINANCIAL_PNL") {
      return canViewFinancialPnl ? "PROFIT_LOSS" : "CASHFLOW_LEDGER";
    }
    if (activeTab === "INVENTORY_AR_AP") {
      return "INVENTORY_VALUATION";
    }
    return "CASHFLOW_LEDGER";
  }, [activeTab, canViewFinancialPnl]);

  const showExportToast = (message: string) => {
    setExportNotice(message);
    setTimeout(() => {
      setExportNotice((prev) => (prev === message ? null : prev));
    }, 4500);
  };

  // Ekspor Excel (.csv) dengan UTF-8 BOM sesuai tab atau jenis laporan
  const handleExportCsv = (overrideType?: ExportReportType) => {
    const targetType = overrideType ?? activeExportReportType;
    const { filename } = exportReportToCsv({
      reportType: targetType,
      settings,
      activeUser,
      kpiSummary,
      transactions,
      products,
      customers,
      suppliers,
      startDate: resolvedDateRange.startDate,
      endDate: resolvedDateRange.endDate,
    });

    showExportToast(
      `File Excel (${filename}) berhasil diunduh untuk tampilan ${roleMeta.shortTitle}.`
    );
  };

  // Ekspor PDF Siap Cetak A4 dengan Kop Surat Perusahaan
  const handleExportPdf = (overrideType?: ExportReportType) => {
    const targetType = overrideType ?? activeExportReportType;
    exportReportToPrintablePdf({
      reportType: targetType,
      settings,
      activeUser,
      kpiSummary,
      transactions,
      products,
      customers,
      suppliers,
      startDate: resolvedDateRange.startDate,
      endDate: resolvedDateRange.endDate,
    });

    showExportToast(
      `Pratinjau dokumen PDF A4 dibuka. Pilih "Save as PDF" pada dialog cetak browser.`
    );
  };

  // Penjaga RBAC jika peran STAF mengakses rute /staf/reports secara langsung
  if (isBlockedRole) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <GlassCard variant="card" aiHighlight className="p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sulo-flame/15 text-sulo-flame">
            <Lock className="h-7 w-7" />
          </div>
          <p className="mt-4 font-mono text-xs font-extrabold uppercase tracking-wider text-sulo-flame">
            Akses Dibatasi • Kebijakan RBAC
          </p>
          <h1 className="mt-1.5 text-xl font-extrabold text-sulo-navy">
            Modul Laporan Tidak Tersedia untuk {roleMeta.shortTitle}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-sulo-navy/70 sm:text-sm">
            Laporan keuangan, margin laba rugi, dan analitik bisnis hanya dapat diakses oleh peran Owner, Admin, dan Manager. Silakan kembali ke layar kasir POS atau pengecekan stok rak.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link href={roleMeta.basePath}>
              <FlameButton
                type="button"
                variant="primary"
                size="md"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Kembali ke Workspace {roleMeta.shortTitle}
              </FlameButton>
            </Link>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sulo-navy/10 bg-white/85 px-3 py-1 text-[11px] font-bold text-sulo-navy">
            <BarChart3 className="h-3.5 w-3.5 text-sulo-flame" />
            <span>Business Intelligence & Audit • {roleMeta.shortTitle}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-sulo-navy">
            {canViewFinancialPnl
              ? "Laporan Keuangan, Laba Rugi & Pajak"
              : "Laporan Performa Penjualan & Valuasi Stok"}
          </h1>
          <p className="mt-1 text-xs text-sulo-navy/65 sm:text-sm">
            {canViewFinancialPnl
              ? "Rekap real-time pendapatan, HPP COGS, beban operasional (OPEX), laba bersih, pajak PPN, serta ekspor Excel & PDF."
              : "Pantau omzet penjualan kotor, produk terlaris, valuasi aset stok gudang (HPP WAC), serta ekspor Excel & PDF."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
            aria-label="Filter Periode Laporan"
            className="rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs font-bold text-sulo-navy focus:border-sulo-flame focus:outline-none"
          >
            <option value="ALL">Semua Periode Sesi</option>
            <option value="THIS_MONTH">Bulan Berjalan</option>
            <option value="LAST_7_DAYS">7 Hari Terakhir</option>
            <option value="CUSTOM">Rentang Tanggal Kustom</option>
          </select>

          <button
            type="button"
            onClick={() => handleExportCsv()}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-600/30 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>Ekspor Excel (.CSV)</span>
          </button>

          <FlameButton
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={() => handleExportPdf()}
          >
            Cetak / Simpan PDF
          </FlameButton>
        </div>
      </div>

      {/* Input Tanggal Kustom jika PeriodFilter === CUSTOM */}
      {periodFilter === "CUSTOM" && (
        <GlassCard
          variant="operational"
          className="flex flex-wrap items-center gap-3 p-4 text-xs"
        >
          <span className="font-extrabold text-sulo-navy">
            Rentang Periode Ekspor & Analitik:
          </span>
          <input
            type="date"
            value={customStartDate}
            onChange={(e) => setCustomStartDate(e.target.value)}
            aria-label="Tanggal Mulai"
            className="rounded-xl border border-sulo-navy/15 bg-white px-3 py-1.5 font-semibold text-sulo-navy focus:border-sulo-flame focus:outline-none"
          />
          <span className="font-bold text-sulo-navy/50">s.d.</span>
          <input
            type="date"
            value={customEndDate}
            onChange={(e) => setCustomEndDate(e.target.value)}
            aria-label="Tanggal Akhir"
            className="rounded-xl border border-sulo-navy/15 bg-white px-3 py-1.5 font-semibold text-sulo-navy focus:border-sulo-flame focus:outline-none"
          />
          {(customStartDate || customEndDate) && (
            <button
              type="button"
              onClick={() => {
                setCustomStartDate("");
                setCustomEndDate("");
              }}
              className="rounded-xl bg-sulo-flame/10 px-3 py-1.5 font-bold text-sulo-flame hover:bg-sulo-flame/20"
            >
              Reset Tanggal
            </button>
          )}
        </GlassCard>
      )}

      {/* Notifikasi Ekspor CSV / PDF */}
      {exportNotice && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{exportNotice}</span>
        </div>
      )}

      {/* Kartu KPI Utama sesuai Hak Akses Peran */}
      {canViewFinancialPnl ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <GlassCard variant="card" className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sulo-navy/65">
                Pendapatan Bersih (Net)
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-navy/10 text-sulo-navy">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-currency mt-3 text-xl font-extrabold text-sulo-navy">
              {formatRupiah(kpiSummary.totalRevenue)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-emerald-700">
              Margin Kotor: {analytics.grossMarginPct.toFixed(1)}%
            </p>
          </GlassCard>

          <GlassCard variant="card" className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sulo-navy/65">
                HPP (COGS) & OPEX
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-amber/25 text-sulo-navy">
                <Receipt className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-currency mt-3 text-xl font-extrabold text-sulo-navy">
              {formatRupiah(
                kpiSummary.totalCogs + kpiSummary.operatingExpenses
              )}
            </p>
            <p className="tabular-currency mt-1 text-[11px] font-semibold text-sulo-navy/60">
              COGS {formatRupiah(kpiSummary.totalCogs)} • OPEX{" "}
              {formatRupiah(kpiSummary.operatingExpenses)}
            </p>
          </GlassCard>

          <GlassCard variant="card" aiHighlight className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sulo-navy/65">
                Laba Bersih (Net Profit)
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-flame/15 text-sulo-flame">
                <Percent className="h-4 w-4" />
              </span>
            </div>
            <p
              className={`tabular-currency mt-3 text-xl font-extrabold ${
                kpiSummary.netProfit >= 0
                  ? "text-emerald-700"
                  : "text-sulo-flame"
              }`}
            >
              {formatRupiah(kpiSummary.netProfit)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-sulo-navy/65">
              Net Profit Margin: {analytics.netMarginPct.toFixed(1)}%
            </p>
          </GlassCard>

          <GlassCard variant="card" className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sulo-navy/65">
                Saldo Kas Terpusat
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
                <Wallet className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-currency mt-3 text-xl font-extrabold text-sulo-navy">
              {formatRupiah(kpiSummary.centralCashBalance)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-sulo-navy/60">
              Terisolasi khusus Owner & Admin
            </p>
          </GlassCard>
        </div>
      ) : (
        /* Kartu KPI Khusus MANAGER */
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <GlassCard variant="card" aiHighlight className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sulo-navy/65">
                Omzet Penjualan Kotor
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-flame/15 text-sulo-flame">
                <TrendingUp className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-currency mt-3 text-xl font-extrabold text-sulo-navy">
              {formatRupiah(kpiSummary.totalRevenue)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-sulo-navy/60">
              {analytics.validSalesCount} transaksi valid (
              {analytics.voidedSalesCount} void)
            </p>
          </GlassCard>

          <GlassCard variant="card" className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sulo-navy/65">
                Valuasi Aset Stok (HPP WAC)
              </span>
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-navy/10 text-sulo-navy">
                <Package className="h-4 w-4" />
              </span>
            </div>
            <p className="tabular-currency mt-3 text-xl font-extrabold text-sulo-navy">
              {formatRupiah(analytics.totalInventoryWacValuation)}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-sulo-flame">
              {analytics.lowStockProducts.length} SKU menyentuh batas minimum
            </p>
          </GlassCard>

          <GlassCard variant="operational" className="p-5">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-sulo-flame" />
              <div>
                <p className="text-xs font-extrabold text-sulo-navy">
                  Isolasi Laba Rugi & Kas Pusat
                </p>
                <p className="mt-1 text-[11px] leading-relaxed text-sulo-navy/70">
                  Metrik Laba Bersih, OPEX, dan Saldo Kas Pusat disembunyikan pada akun Manager sesuai kebijakan RBAC.
                </p>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* Navigasi Tab Sub-Laporan */}
      <div className="flex flex-wrap items-center gap-2">
        {canViewFinancialPnl && (
          <button
            type="button"
            onClick={() => setActiveTab("FINANCIAL_PNL")}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === "FINANCIAL_PNL"
                ? "bg-sulo-navy text-white shadow-xs"
                : "border border-sulo-navy/15 bg-white/85 text-sulo-navy hover:border-sulo-flame/40"
            }`}
          >
            Laporan Laba Rugi & Pajak PPN
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("SALES_PRODUCTS")}
          className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
            activeTab === "SALES_PRODUCTS"
              ? "bg-sulo-navy text-white shadow-xs"
              : "border border-sulo-navy/15 bg-white/85 text-sulo-navy hover:border-sulo-flame/40"
          }`}
        >
          Performa Produk & Metode Bayar
        </button>

        {canViewWacAndOperational && (
          <button
            type="button"
            onClick={() => setActiveTab("INVENTORY_AR_AP")}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
              activeTab === "INVENTORY_AR_AP"
                ? "bg-sulo-navy text-white shadow-xs"
                : "border border-sulo-navy/15 bg-white/85 text-sulo-navy hover:border-sulo-flame/40"
            }`}
          >
            Valuasi Stok (WAC) & Mutasi Gudang
          </button>
        )}
      </div>

      {/* TAB 1: Laporan Laba Rugi & Pajak PPN (Khusus OWNER & ADMIN) */}
      {activeTab === "FINANCIAL_PNL" && canViewFinancialPnl && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <GlassCard variant="card" className="p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-sulo-navy">
                  Ikhtisar Laba Rugi (Profit & Loss Statement)
                </h2>
                <p className="text-[11px] text-sulo-navy/60">
                  {settings.businessName} • NPWP: {settings.npwp}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                Audit Ready
              </span>
            </div>

            <div className="mt-4 divide-y divide-sulo-navy/10 text-xs">
              <div className="flex items-center justify-between py-3">
                <span className="font-bold text-sulo-navy">
                  1. Pendapatan Usaha Bersih (Net Revenue)
                </span>
                <span className="tabular-currency font-extrabold text-sulo-navy">
                  {formatRupiah(kpiSummary.totalRevenue)}
                </span>
              </div>

              <div className="flex items-center justify-between py-3">
                <span className="font-semibold text-sulo-navy/75">
                  2. Harga Pokok Penjualan (COGS / HPP WAC)
                </span>
                <span className="tabular-currency font-bold text-sulo-flame">
                  ({formatRupiah(kpiSummary.totalCogs)})
                </span>
              </div>

              <div className="flex items-center justify-between bg-sulo-navy/[0.03] px-3 py-3 font-extrabold text-sulo-navy">
                <span>Laba Kotor (Gross Profit)</span>
                <span className="tabular-currency">
                  {formatRupiah(analytics.grossProfit)} (
                  {analytics.grossMarginPct.toFixed(1)}%)
                </span>
              </div>

              <div className="flex items-center justify-between py-3">
                <span className="font-semibold text-sulo-navy/75">
                  3. Beban Operasional (OPEX)
                </span>
                <span className="tabular-currency font-bold text-sulo-flame">
                  ({formatRupiah(kpiSummary.operatingExpenses)})
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-sulo-navy to-[#032d85] px-4 py-3.5 text-white">
                <div>
                  <p className="font-extrabold">Laba Bersih Sebelum PPh</p>
                  <p className="text-[10px] text-white/75">
                    Net Margin: {analytics.netMarginPct.toFixed(1)}%
                  </p>
                </div>
                <span className="tabular-currency text-base font-extrabold text-sulo-amber">
                  {formatRupiah(kpiSummary.netProfit)}
                </span>
              </div>
            </div>
          </GlassCard>

          <div className="space-y-5 lg:col-span-5">
            <GlassCard variant="card" className="p-6">
              <h2 className="border-b border-sulo-navy/10 pb-3 text-sm font-extrabold text-sulo-navy">
                Rekapitulasi Pajak ({settings.taxName} {settings.taxRate}%)
              </h2>

              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sulo-navy/75">
                    PPN Keluaran (Faktur Penjualan)
                  </span>
                  <span className="tabular-currency font-extrabold text-sulo-navy">
                    {formatRupiah(analytics.ppnOutput)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sulo-navy/75">
                    PPN Masukan (Pembelian Pemasok)
                  </span>
                  <span className="tabular-currency font-bold text-emerald-700">
                    ({formatRupiah(analytics.ppnInput)})
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-sulo-navy/10 pt-3 font-extrabold text-sulo-navy">
                  <span>Selisih PPN Kurang / (Lebih) Bayar</span>
                  <span className="tabular-currency text-sulo-flame">
                    {formatRupiah(analytics.netPpnPayable)}
                  </span>
                </div>
              </div>
            </GlassCard>

            <GlassCard variant="operational" className="p-6 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-extrabold text-sulo-navy">
                  Posisi Tagihan Berjalan (AR vs AP)
                </h3>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleExportCsv("AR_AP_AGING")}
                    className="rounded-lg border border-emerald-600/30 bg-emerald-50 px-2 py-1 text-[10px] font-extrabold text-emerald-900 transition hover:bg-emerald-100"
                  >
                    CSV AR/AP
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportPdf("AR_AP_AGING")}
                    className="rounded-lg bg-sulo-navy px-2 py-1 text-[10px] font-extrabold text-white transition hover:opacity-90"
                  >
                    PDF AR/AP
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-sulo-navy/10 bg-white/85 p-3">
                  <p className="text-[10px] font-bold uppercase text-sulo-navy/55">
                    Piutang Pelanggan (AR)
                  </p>
                  <p className="tabular-currency mt-1 text-sm font-extrabold text-emerald-700">
                    {formatRupiah(analytics.totalReceivables)}
                  </p>
                </div>
                <div className="rounded-xl border border-sulo-navy/10 bg-white/85 p-3">
                  <p className="text-[10px] font-bold uppercase text-sulo-navy/55">
                    Utang Pemasok (AP)
                  </p>
                  <p className="tabular-currency mt-1 text-sm font-extrabold text-sulo-flame">
                    {formatRupiah(analytics.totalPayables)}
                  </p>
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      )}

      {/* TAB 2: Performa Produk & Distribusi Metode Pembayaran */}
      {activeTab === "SALES_PRODUCTS" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <GlassCard variant="card" className="p-6 lg:col-span-8">
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-sulo-navy">
                  Peringkat Performa Penjualan Produk
                </h2>
                <p className="text-[11px] text-sulo-navy/60">
                  Berdasarkan transaksi penjualan sah (tidak termasuk transaksi VOID)
                </p>
              </div>
              <span className="rounded-lg bg-sulo-navy/10 px-2.5 py-1 font-mono text-[11px] font-bold text-sulo-navy">
                {analytics.validSalesCount} Faktur Sah
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-sulo-navy/10 text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/55">
                    <th className="px-3 py-2.5">SKU & Produk</th>
                    <th className="px-3 py-2.5 text-center">Unit Terjual</th>
                    <th className="px-3 py-2.5 text-right">Omzet Penjualan</th>
                    {canViewFinancialPnl && (
                      <th className="px-3 py-2.5 text-right">Estimasi Margin</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sulo-navy/10">
                  {analytics.productPerformance.map((item) => {
                    const itemMargin = item.revenue - item.estimatedCogs;
                    return (
                      <tr
                        key={item.productId}
                        className="hover:bg-sulo-navy/[0.02]"
                      >
                        <td className="px-3 py-3">
                          <span className="rounded bg-sulo-navy/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sulo-navy">
                            {item.sku}
                          </span>
                          <p className="mt-1 font-extrabold text-sulo-navy">
                            {item.name}
                          </p>
                        </td>
                        <td className="tabular-currency px-3 py-3 text-center font-bold text-sulo-navy">
                          {item.qtySold} {item.unit}
                        </td>
                        <td className="tabular-currency px-3 py-3 text-right font-extrabold text-sulo-navy">
                          {formatRupiah(item.revenue)}
                        </td>
                        {canViewFinancialPnl && (
                          <td className="tabular-currency px-3 py-3 text-right font-bold text-emerald-700">
                            {formatRupiah(itemMargin)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </GlassCard>

          <GlassCard variant="card" className="p-6 lg:col-span-4">
            <h2 className="border-b border-sulo-navy/10 pb-3 text-sm font-extrabold text-sulo-navy">
              Distribusi Metode Pembayaran
            </h2>

            <div className="mt-4 space-y-4 text-xs">
              {analytics.paymentBreakdown.length === 0 ? (
                <p className="py-6 text-center text-sulo-navy/55">
                  Belum ada data penjualan pada periode ini.
                </p>
              ) : (
                analytics.paymentBreakdown.map((pm) => {
                  const sharePct =
                    analytics.grossSalesTotal > 0
                      ? Math.round((pm.total / analytics.grossSalesTotal) * 100)
                      : 0;

                  return (
                    <div key={pm.method} className="space-y-1.5">
                      <div className="flex items-center justify-between font-bold text-sulo-navy">
                        <span>
                          {pm.method} ({pm.count}x)
                        </span>
                        <span className="tabular-currency">
                          {formatRupiah(pm.total)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-sulo-navy/10">
                        <div
                          style={{ width: `${sharePct}%` }}
                          className="h-full rounded-full bg-gradient-to-r from-sulo-flame to-sulo-amber"
                        />
                      </div>
                      <p className="text-right text-[10px] font-semibold text-sulo-navy/55">
                        Kontribusi {sharePct}%
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </GlassCard>
        </div>
      )}

      {/* TAB 3: Valuasi Stok (HPP WAC) & Audit Mutasi Gudang */}
      {activeTab === "INVENTORY_AR_AP" && canViewWacAndOperational && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <GlassCard variant="card" className="p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div>
                <h2 className="text-sm font-extrabold text-sulo-navy">
                  Valuasi Aset Inventori (HPP Weighted Average Cost)
                </h2>
                <p className="text-[11px] text-sulo-navy/60">
                  Nilai modal tertanam per SKU berdasarkan stok fisik aktif
                </p>
              </div>
              <span className="tabular-currency rounded-lg bg-sulo-navy px-2.5 py-1 text-xs font-extrabold text-sulo-amber">
                {formatRupiah(analytics.totalInventoryWacValuation)}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-sulo-navy/10 text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/55">
                    <th className="px-3 py-2.5">Produk</th>
                    <th className="px-3 py-2.5 text-center">Stok</th>
                    <th className="px-3 py-2.5 text-right">HPP WAC / Unit</th>
                    <th className="px-3 py-2.5 text-right">Total Valuasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sulo-navy/10">
                  {products.map((p) => {
                    const isLow = p.currentStock <= p.minStock;
                    return (
                      <tr key={p.id} className="hover:bg-sulo-navy/[0.02]">
                        <td className="px-3 py-3">
                          <p className="font-extrabold text-sulo-navy">
                            {p.name}
                          </p>
                          <p className="font-mono text-[10px] text-sulo-navy/55">
                            {p.sku}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold ${
                              isLow
                                ? "bg-sulo-flame/15 text-sulo-flame"
                                : "bg-emerald-500/15 text-emerald-800"
                            }`}
                          >
                            {p.currentStock} {p.unit}
                          </span>
                        </td>
                        <td className="tabular-currency px-3 py-3 text-right font-semibold text-sulo-navy/80">
                          {formatRupiah(p.activeWacHpp)}
                        </td>
                        <td className="tabular-currency px-3 py-3 text-right font-extrabold text-sulo-navy">
                          {formatRupiah(p.currentStock * p.activeWacHpp)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </GlassCard>

          <GlassCard variant="operational" className="p-6 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-sulo-flame" />
                <h2 className="text-sm font-extrabold text-sulo-navy">
                  Log Audit Pergerakan Stok Terbaru
                </h2>
              </div>
              <span className="font-mono text-[11px] font-bold text-sulo-navy/60">
                {stockLogs.length} Entri
              </span>
            </div>

            <div className="mt-4 max-h-80 space-y-2.5 overflow-y-auto pr-1 text-xs">
              {stockLogs.length === 0 ? (
                <p className="py-6 text-center text-sulo-navy/55">
                  Belum ada catatan mutasi stok pada sesi ini.
                </p>
              ) : (
                stockLogs.slice(0, 12).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-sulo-navy/10 bg-white/85 p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-extrabold text-sulo-navy">
                        {log.reference}
                      </span>
                      <span
                        className={`font-mono text-xs font-extrabold ${
                          log.quantityDelta >= 0
                            ? "text-emerald-700"
                            : "text-sulo-flame"
                        }`}
                      >
                        {log.quantityDelta >= 0
                          ? `+${log.quantityDelta}`
                          : log.quantityDelta}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-sulo-navy">
                      {log.productName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-sulo-navy/65">
                      {log.note} • Saldo akhir: {log.balanceAfter}
                    </p>
                  </div>
                ))
              )}
            </div>

            {analytics.lowStockProducts.length > 0 && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-sulo-flame/25 bg-sulo-flame/10 p-3 text-[11px] font-bold text-sulo-navy">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sulo-flame" />
                <span>
                  Perhatian: {analytics.lowStockProducts.length} SKU berada di bawah stok minimum dan perlu segera dibuatkan Purchase Order.
                </span>
              </div>
            )}
          </GlassCard>
        </div>
      )}
    </div>
  );
}