// src/components/reports/ReportExportBar.tsx
"use client";

import React, { useState } from "react";
import {
  FileSpreadsheet,
  Printer,
  CalendarRange,
  CheckCircle2,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import {
  exportReportToCsv,
  exportReportToPrintablePdf,
  REPORT_TYPE_METADATA,
  type ExportReportType,
} from "@/lib/report-export";

interface ReportExportBarProps {
  defaultReportType?: ExportReportType;
  allowedReportTypes?: ExportReportType[];
  showDateFilter?: boolean;
  compact?: boolean;
}

const ALL_REPORT_TYPES: ExportReportType[] = [
  "PROFIT_LOSS",
  "CASHFLOW_LEDGER",
  "INVENTORY_VALUATION",
  "AR_AP_AGING",
];

export function ReportExportBar({
  defaultReportType = "PROFIT_LOSS",
  allowedReportTypes = ALL_REPORT_TYPES,
  showDateFilter = true,
  compact = false,
}: ReportExportBarProps) {
  const {
    settings,
    activeUser,
    kpiSummary,
    transactions,
    products,
    customers,
    suppliers,
  } = useBusinessStore();

  const [reportType, setReportType] =
    useState<ExportReportType>(defaultReportType);
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [exportedMessage, setExportedMessage] = useState<string | null>(null);

  const buildPayload = () => ({
    reportType,
    settings,
    activeUser,
    kpiSummary,
    transactions,
    products,
    customers,
    suppliers,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const handleExportCsv = () => {
    const { filename } = exportReportToCsv(buildPayload());
    setExportedMessage(`File Excel (${filename}) berhasil diunduh.`);
    setTimeout(() => setExportedMessage(null), 4000);
  };

  const handleExportPdf = () => {
    exportReportToPrintablePdf(buildPayload());
    setExportedMessage(
      `Pratinjau cetak PDF "${REPORT_TYPE_METADATA[reportType].title}" dibuka.`
    );
    setTimeout(() => setExportedMessage(null), 4000);
  };

  return (
    <GlassCard variant="operational" className={compact ? "p-4" : "p-5"}>
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className={showDateFilter ? "sm:col-span-1" : "sm:col-span-3"}>
            <label className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/65">
              Jenis Laporan Ekspor
            </label>
            <select
              value={reportType}
              onChange={(e) =>
                setReportType(e.target.value as ExportReportType)
              }
              className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-bold text-sulo-navy focus:border-sulo-flame focus:outline-none"
            >
              {allowedReportTypes.map((type) => (
                <option key={type} value={type}>
                  {REPORT_TYPE_METADATA[type].title}
                </option>
              ))}
            </select>
          </div>

          {showDateFilter && (
            <>
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/65">
                  <CalendarRange className="h-3 w-3 text-sulo-flame" />
                  <span>Dari Tanggal</span>
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-semibold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/65">
                  <CalendarRange className="h-3 w-3 text-sulo-flame" />
                  <span>Sampai Tanggal</span>
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 text-xs font-semibold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-600/30 bg-emerald-50 px-4 py-2.5 text-xs font-extrabold text-emerald-900 transition hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
            <span>Ekspor Excel (.CSV)</span>
          </button>

          <FlameButton
            type="button"
            variant="navy"
            size="md"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={handleExportPdf}
          >
            Cetak / Simpan PDF
          </FlameButton>
        </div>
      </div>

      {exportedMessage && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{exportedMessage}</span>
        </div>
      )}
    </GlassCard>
  );
}