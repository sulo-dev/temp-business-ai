// src/components/pos/PosShiftModal.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  ClipboardCheck,
  Banknote,
  Calculator,
  Printer,
  CheckCircle2,
  AlertTriangle,
  History,
  Wallet,
} from "lucide-react";
import type { BusinessSettings, MockUser } from "@/data/initial-mock-data";
import type {
  ExtendedTransaction,
  NewCashEntryInput,
} from "@/store/types";
import { formatRupiah } from "@/lib/format";

const SHIFT_STORAGE_KEY = "sulo_pos_shift_reconciliations_v1";

const DENOMINATIONS = [
  100000,
  50000,
  20000,
  10000,
  5000,
  2000,
  1000,
  500,
] as const;

export interface ShiftZReportRecord {
  id: string;
  shiftCode: string;
  closedAt: string;
  cashierName: string;
  cashierRole: string;
  openingFloat: number;
  cashSalesTotal: number;
  qrisSalesTotal: number;
  transferSalesTotal: number;
  tempoSalesTotal: number;
  transactionCount: number;
  expectedDrawerCash: number;
  actualPhysicalCash: number;
  varianceAmount: number;
  adjustmentRef?: string;
  notes: string;
}

interface PersistedShiftState {
  openingFloat: number;
  closedTxIds: string[];
  history: ShiftZReportRecord[];
}

interface PosShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeUser: MockUser;
  settings: BusinessSettings;
  transactions: ExtendedTransaction[];
  onRecordCashAdjustment: (input: NewCashEntryInput) => { refNumber: string };
}

function loadShiftState(): PersistedShiftState {
  if (typeof window === "undefined") {
    return { openingFloat: 300000, closedTxIds: [], history: [] };
  }
  try {
    const raw = window.localStorage.getItem(SHIFT_STORAGE_KEY);
    if (!raw) {
      return { openingFloat: 300000, closedTxIds: [], history: [] };
    }
    const parsed = JSON.parse(raw) as Partial<PersistedShiftState>;
    return {
      openingFloat:
        typeof parsed.openingFloat === "number" ? parsed.openingFloat : 300000,
      closedTxIds: Array.isArray(parsed.closedTxIds) ? parsed.closedTxIds : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
    };
  } catch {
    return { openingFloat: 300000, closedTxIds: [], history: [] };
  }
}

export function PosShiftModal({
  isOpen,
  onClose,
  activeUser,
  settings,
  transactions,
  onRecordCashAdjustment,
}: PosShiftModalProps) {
  const [shiftState, setShiftState] = useState<PersistedShiftState>(() =>
    loadShiftState()
  );
  const [activeTab, setActiveTab] = useState<"RECONCILE" | "HISTORY">(
    "RECONCILE"
  );
  const [inputMode, setInputMode] = useState<"DIRECT" | "DENOMINATION">(
    "DIRECT"
  );
  const [directCashInput, setDirectCashInput] = useState<string>("");
  const [denomCounts, setDenomCounts] = useState<Record<number, number>>({});
  const [nextOpeningFloat, setNextOpeningFloat] = useState<string>("300000");
  const [shiftNotes, setShiftNotes] = useState<string>("");
  const [autoPostVariance, setAutoPostVariance] = useState<boolean>(true);
  const [latestReport, setLatestReport] = useState<ShiftZReportRecord | null>(
    null
  );

  useEffect(() => {
    if (isOpen) {
      const fresh = loadShiftState();
      setShiftState(fresh);
      setNextOpeningFloat(String(fresh.openingFloat));
      setLatestReport(null);
    }
  }, [isOpen]);

  const saveShiftState = (next: PersistedShiftState) => {
    setShiftState(next);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(SHIFT_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Abaikan jika kuota storage penuh
      }
    }
  };

  // Rekap transaksi penjualan shift aktif (mengabaikan VOID & transaksi yang sudah ditutup)
  const shiftSummary = useMemo(() => {
    const closedSet = new Set(shiftState.closedTxIds);
    const activeShiftSales = transactions.filter(
      (tx) =>
        tx.type === "SALE" &&
        tx.paymentStatus !== "VOID" &&
        !closedSet.has(tx.id)
    );

    let cashSalesTotal = 0;
    let qrisSalesTotal = 0;
    let transferSalesTotal = 0;
    let tempoSalesTotal = 0;

    for (const tx of activeShiftSales) {
      if (tx.paymentTerm === "TEMPO") {
        tempoSalesTotal += tx.grandTotal;
      } else if (tx.paymentMethod === "Tunai") {
        cashSalesTotal += tx.grandTotal;
      } else if (tx.paymentMethod === "QRIS") {
        qrisSalesTotal += tx.grandTotal;
      } else {
        transferSalesTotal += tx.grandTotal;
      }
    }

    const expectedDrawerCash = shiftState.openingFloat + cashSalesTotal;
    const totalGrossSales =
      cashSalesTotal + qrisSalesTotal + transferSalesTotal + tempoSalesTotal;

    return {
      activeShiftSales,
      transactionCount: activeShiftSales.length,
      cashSalesTotal,
      qrisSalesTotal,
      transferSalesTotal,
      tempoSalesTotal,
      totalGrossSales,
      expectedDrawerCash,
    };
  }, [transactions, shiftState.closedTxIds, shiftState.openingFloat]);

  const denominationTotal = useMemo(() => {
    return DENOMINATIONS.reduce(
      (sum, denom) => sum + denom * Math.max(0, denomCounts[denom] || 0),
      0
    );
  }, [denomCounts]);

  const actualPhysicalCash = useMemo(() => {
    if (inputMode === "DENOMINATION") {
      return denominationTotal;
    }
    return directCashInput.trim() === ""
      ? shiftSummary.expectedDrawerCash
      : Math.max(0, Number(directCashInput) || 0);
  }, [
    inputMode,
    denominationTotal,
    directCashInput,
    shiftSummary.expectedDrawerCash,
  ]);

  const varianceAmount = actualPhysicalCash - shiftSummary.expectedDrawerCash;

  if (!isOpen) return null;

  const handleUpdateOpeningFloat = (newVal: number) => {
    const safeFloat = Math.max(0, newVal);
    saveShiftState({
      ...shiftState,
      openingFloat: safeFloat,
    });
  };

  const handleCloseShift = (e: React.FormEvent) => {
    e.preventDefault();

    const now = new Date();
    const shiftCode = `ZRP-${now.getFullYear()}${String(
      now.getMonth() + 1
    ).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(
      now.getHours()
    ).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;

    let adjustmentRef: string | undefined;

    if (autoPostVariance && varianceAmount !== 0) {
      const { refNumber } = onRecordCashAdjustment({
        type: varianceAmount < 0 ? "EXPENSE" : "INCOME",
        category:
          varianceAmount < 0
            ? "Selisih Kasir (Shortage)"
            : "Selisih Kasir (Overage)",
        title:
          varianceAmount < 0
            ? `Selisih Kurang Tutup Shift ${shiftCode} (${activeUser.fullName})`
            : `Selisih Lebih Tutup Shift ${shiftCode} (${activeUser.fullName})`,
        amount: Math.abs(varianceAmount),
        paymentMethod: "Tunai",
      });
      adjustmentRef = refNumber;
    }

    const report: ShiftZReportRecord = {
      id: `zreport-${Date.now()}`,
      shiftCode,
      closedAt: now.toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      }),
      cashierName: activeUser.fullName,
      cashierRole: activeUser.role,
      openingFloat: shiftState.openingFloat,
      cashSalesTotal: shiftSummary.cashSalesTotal,
      qrisSalesTotal: shiftSummary.qrisSalesTotal,
      transferSalesTotal: shiftSummary.transferSalesTotal,
      tempoSalesTotal: shiftSummary.tempoSalesTotal,
      transactionCount: shiftSummary.transactionCount,
      expectedDrawerCash: shiftSummary.expectedDrawerCash,
      actualPhysicalCash,
      varianceAmount,
      adjustmentRef,
      notes: shiftNotes.trim(),
    };

    const newlyClosedIds = shiftSummary.activeShiftSales.map((tx) => tx.id);
    const mergedClosedIds = Array.from(
      new Set([...shiftState.closedTxIds, ...newlyClosedIds])
    );

    const parsedNextFloat = Math.max(0, Number(nextOpeningFloat) || 0);

    saveShiftState({
      openingFloat: parsedNextFloat,
      closedTxIds: mergedClosedIds,
      history: [report, ...shiftState.history].slice(0, 20),
    });

    setLatestReport(report);
    setDirectCashInput("");
    setDenomCounts({});
    setShiftNotes("");
  };

  const handlePrintZReport = () => {
    window.print();
  };

  return (
    <>
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #pos-zreport-sheet,
          #pos-zreport-sheet * {
            visibility: visible !important;
          }
          #pos-zreport-sheet {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            max-width: 80mm !important;
            padding: 6mm !important;
            margin: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            box-shadow: none !important;
            border: none !important;
          }
        }
      `}</style>

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shift-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-sulo-navy/55 p-4 backdrop-blur-sm"
      >
        <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-sulo-navy/15 bg-white shadow-2xl">
          {/* Header Modal */}
          <div className="flex items-center justify-between border-b border-sulo-navy/10 bg-sulo-navy px-5 py-4 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sulo-flame text-white">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <div>
                <h3 id="shift-modal-title" className="text-sm font-extrabold">
                  Tutup Kasir & Rekonsiliasi Shift (Z-Report)
                </h3>
                <p className="text-[11px] text-white/75">
                  Petugas: {activeUser.fullName} ({activeUser.role})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal rekonsiliasi shift"
              className="rounded-xl p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tab Navigasi */}
          <div className="flex border-b border-sulo-navy/10 bg-sulo-navy/[0.03] px-5 pt-2.5">
            <button
              type="button"
              onClick={() => {
                setActiveTab("RECONCILE");
                setLatestReport(null);
              }}
              className={`border-b-2 px-4 py-2 text-xs font-extrabold transition ${
                activeTab === "RECONCILE"
                  ? "border-sulo-flame text-sulo-navy"
                  : "border-transparent text-sulo-navy/55 hover:text-sulo-navy"
              }`}
            >
              Hitung Laci & Tutup Shift
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("HISTORY")}
              className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-xs font-extrabold transition ${
                activeTab === "HISTORY"
                  ? "border-sulo-flame text-sulo-navy"
                  : "border-transparent text-sulo-navy/55 hover:text-sulo-navy"
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Riwayat Z-Report ({shiftState.history.length})</span>
            </button>
          </div>

          {/* Konten Utama */}
          <div className="flex-1 overflow-y-auto p-5 text-xs">
            {activeTab === "HISTORY" ? (
              shiftState.history.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-sulo-navy/15 py-12 text-center font-semibold text-sulo-navy/55">
                  Belum ada arsip Z-Report tutup shift yang tersimpan.
                </div>
              ) : (
                <div className="space-y-3">
                  {shiftState.history.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-sulo-navy/10 bg-sulo-navy/[0.02] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sulo-navy/10 pb-2.5">
                        <div>
                          <span className="font-mono font-extrabold text-sulo-navy">
                            {item.shiftCode}
                          </span>
                          <span className="ml-2 text-[11px] text-sulo-navy/60">
                            • {item.closedAt}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                            item.varianceAmount === 0
                              ? "bg-emerald-500/15 text-emerald-800"
                              : item.varianceAmount < 0
                              ? "bg-red-500/15 text-red-800"
                              : "bg-amber-500/15 text-amber-800"
                          }`}
                        >
                          {item.varianceAmount === 0
                            ? "KLOP (Rp 0)"
                            : item.varianceAmount < 0
                            ? `KURANG ${formatRupiah(Math.abs(item.varianceAmount))}`
                            : `LEBIH +${formatRupiah(item.varianceAmount)}`}
                        </span>
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                        <div>
                          <p className="text-[10px] text-sulo-navy/55">Kasir</p>
                          <p className="font-bold text-sulo-navy">
                            {item.cashierName}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-sulo-navy/55">
                            Ekspektasi Laci
                          </p>
                          <p className="font-bold text-sulo-navy">
                            {formatRupiah(item.expectedDrawerCash)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-sulo-navy/55">
                            Uang Fisik Aktual
                          </p>
                          <p className="font-bold text-sulo-navy">
                            {formatRupiah(item.actualPhysicalCash)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-sulo-navy/55">
                            Omzet Shift ({item.transactionCount} Trx)
                          </p>
                          <p className="font-extrabold text-sulo-flame">
                            {formatRupiah(
                              item.cashSalesTotal +
                                item.qrisSalesTotal +
                                item.transferSalesTotal +
                                item.tempoSalesTotal
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : latestReport ? (
              /* Tampilan Hasil Z-Report Siap Cetak */
              <div className="space-y-4">
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 font-bold text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    Shift berhasil ditutup ({latestReport.shiftCode}).
                    {latestReport.adjustmentRef
                      ? ` Jurnal koreksi selisih kas (${latestReport.adjustmentRef}) otomatis tercatat.`
                      : ""}
                  </span>
                </div>

                <div
                  id="pos-zreport-sheet"
                  className="mx-auto max-w-sm rounded-2xl border border-dashed border-sulo-navy/25 bg-white p-5 font-mono text-[11px] leading-relaxed text-sulo-navy"
                >
                  <div className="border-b border-dashed border-sulo-navy/25 pb-2.5 text-center">
                    <p className="text-xs font-extrabold uppercase">
                      Z-REPORT TUTUP KASIR
                    </p>
                    <p className="font-bold">{settings.businessName}</p>
                    <p className="text-[10px] text-sulo-navy/65">
                      {latestReport.shiftCode} • {latestReport.closedAt}
                    </p>
                  </div>

                  <div className="space-y-1 border-b border-dashed border-sulo-navy/25 py-2.5 text-[10px]">
                    <div className="flex justify-between">
                      <span>Kasir Shift</span>
                      <span className="font-bold">
                        {latestReport.cashierName}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Total Transaksi</span>
                      <span className="font-bold">
                        {latestReport.transactionCount} Faktur
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Modal Awal Laci</span>
                      <span>{formatRupiah(latestReport.openingFloat)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Penjualan Tunai</span>
                      <span>{formatRupiah(latestReport.cashSalesTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Penjualan QRIS</span>
                      <span>{formatRupiah(latestReport.qrisSalesTotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Transfer Bank</span>
                      <span>
                        {formatRupiah(latestReport.transferSalesTotal)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Penjualan Tempo</span>
                      <span>{formatRupiah(latestReport.tempoSalesTotal)}</span>
                    </div>
                  </div>

                  <div className="space-y-1 pt-2.5 text-[10px]">
                    <div className="flex justify-between font-bold">
                      <span>Ekspektasi Kas Laci</span>
                      <span>
                        {formatRupiah(latestReport.expectedDrawerCash)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold">
                      <span>Fisik Kas Ditemukan</span>
                      <span>
                        {formatRupiah(latestReport.actualPhysicalCash)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-sulo-navy/15 pt-1 text-xs font-extrabold">
                      <span>SELISIH LACI</span>
                      <span>
                        {latestReport.varianceAmount === 0
                          ? "Rp 0 (KLOP)"
                          : latestReport.varianceAmount < 0
                          ? `-${formatRupiah(Math.abs(latestReport.varianceAmount))}`
                          : `+${formatRupiah(latestReport.varianceAmount)}`}
                      </span>
                    </div>
                    {latestReport.notes && (
                      <p className="pt-2 text-[10px] text-sulo-navy/70">
                        Catatan: {latestReport.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={handlePrintZReport}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sulo-navy py-2.5 text-xs font-extrabold text-white hover:opacity-95"
                  >
                    <Printer className="h-4 w-4" />
                    <span>Cetak Z-Report</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 rounded-xl border border-sulo-navy/15 py-2.5 text-xs font-extrabold text-sulo-navy hover:bg-sulo-navy/5"
                  >
                    Selesai
                  </button>
                </div>
              </div>
            ) : (
              /* Form Rekonsiliasi Shift Aktif */
              <form onSubmit={handleCloseShift} className="space-y-4">
                {/* Ringkasan Sistem Shift Aktif */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-2xl border border-sulo-navy/10 bg-sulo-navy/[0.02] p-3">
                    <span className="text-[10px] font-bold text-sulo-navy/60">
                      Modal Awal Laci
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={shiftState.openingFloat}
                      onChange={(e) =>
                        handleUpdateOpeningFloat(Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-sulo-navy/15 bg-white px-2 py-1 font-mono text-xs font-extrabold text-sulo-navy"
                    />
                  </div>

                  <div className="rounded-2xl border border-sulo-navy/10 bg-sulo-navy/[0.02] p-3">
                    <span className="text-[10px] font-bold text-sulo-navy/60">
                      Penjualan Tunai ({shiftSummary.transactionCount} Trx)
                    </span>
                    <p className="mt-1.5 font-mono text-sm font-extrabold text-emerald-700">
                      +{formatRupiah(shiftSummary.cashSalesTotal)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sulo-navy/10 bg-sulo-navy/[0.02] p-3">
                    <span className="text-[10px] font-bold text-sulo-navy/60">
                      QRIS / Transfer / Tempo
                    </span>
                    <p className="mt-1.5 font-mono text-sm font-extrabold text-sulo-navy">
                      {formatRupiah(
                        shiftSummary.qrisSalesTotal +
                          shiftSummary.transferSalesTotal +
                          shiftSummary.tempoSalesTotal
                      )}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-sulo-flame/30 bg-sulo-flame/10 p-3">
                    <span className="text-[10px] font-extrabold text-sulo-flame">
                      Ekspektasi Tunai Laci
                    </span>
                    <p className="mt-1.5 font-mono text-sm font-extrabold text-sulo-navy">
                      {formatRupiah(shiftSummary.expectedDrawerCash)}
                    </p>
                  </div>
                </div>

                {/* Mode Penghitungan Uang Fisik */}
                <div className="rounded-2xl border border-sulo-navy/15 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                    <span className="flex items-center gap-1.5 font-extrabold text-sulo-navy">
                      <Banknote className="h-4 w-4 text-sulo-flame" />
                      <span>Hitung Uang Fisik di Laci Kasir</span>
                    </span>

                    <div className="inline-flex rounded-xl bg-sulo-navy/[0.06] p-1 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setInputMode("DIRECT")}
                        className={`rounded-lg px-2.5 py-1 transition ${
                          inputMode === "DIRECT"
                            ? "bg-white text-sulo-navy shadow-2xs"
                            : "text-sulo-navy/65"
                        }`}
                      >
                        Input Total Langsung
                      </button>
                      <button
                        type="button"
                        onClick={() => setInputMode("DENOMINATION")}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                          inputMode === "DENOMINATION"
                            ? "bg-white text-sulo-navy shadow-2xs"
                            : "text-sulo-navy/65"
                        }`}
                      >
                        <Calculator className="h-3 w-3" />
                        <span>Hitung per Pecahan</span>
                      </button>
                    </div>
                  </div>

                  {inputMode === "DIRECT" ? (
                    <div>
                      <input
                        type="number"
                        min={0}
                        value={directCashInput}
                        onChange={(e) => setDirectCashInput(e.target.value)}
                        placeholder={`Sesuai sistem (${formatRupiah(shiftSummary.expectedDrawerCash)})`}
                        className="w-full rounded-xl border border-sulo-navy/20 bg-sulo-navy/[0.02] px-3.5 py-2.5 font-mono text-sm font-extrabold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {DENOMINATIONS.map((denom) => (
                        <div
                          key={denom}
                          className="rounded-xl border border-sulo-navy/10 bg-sulo-navy/[0.02] p-2"
                        >
                          <label className="block font-mono text-[10px] font-bold text-sulo-navy/75">
                            {formatRupiah(denom)}
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={denomCounts[denom] || ""}
                            onChange={(e) =>
                              setDenomCounts((prev) => ({
                                ...prev,
                                [denom]: Math.max(0, Number(e.target.value)),
                              }))
                            }
                            placeholder="0 lbr"
                            className="mt-1 w-full rounded-lg border border-sulo-navy/15 bg-white px-2 py-1 font-mono text-xs font-extrabold text-sulo-navy"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Status Selisih Laci */}
                  <div
                    className={`mt-3 flex items-center justify-between rounded-xl px-3.5 py-2.5 font-extrabold ${
                      varianceAmount === 0
                        ? "bg-emerald-500/10 text-emerald-900"
                        : varianceAmount < 0
                        ? "bg-red-500/10 text-red-900"
                        : "bg-amber-500/15 text-amber-900"
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      {varianceAmount === 0 ? (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 text-sulo-flame" />
                      )}
                      <span>
                        Fisik: {formatRupiah(actualPhysicalCash)} • Status Laci:
                      </span>
                    </span>
                    <span className="font-mono text-sm">
                      {varianceAmount === 0
                        ? "KLOP (Rp 0)"
                        : varianceAmount < 0
                        ? `KURANG -${formatRupiah(Math.abs(varianceAmount))}`
                        : `LEBIH +${formatRupiah(varianceAmount)}`}
                    </span>
                  </div>
                </div>

                {/* Modal Laci Shift Berikutnya & Catatan */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 flex items-center gap-1 font-bold text-sulo-navy">
                      <Wallet className="h-3.5 w-3.5 text-sulo-flame" />
                      <span>Modal Awal Laci Shift Berikutnya (Rp)</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={nextOpeningFloat}
                      onChange={(e) => setNextOpeningFloat(e.target.value)}
                      className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-mono font-bold text-sulo-navy"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-bold text-sulo-navy">
                      Catatan Serah Terima Shift (Opsional)
                    </label>
                    <input
                      type="text"
                      value={shiftNotes}
                      onChange={(e) => setShiftNotes(e.target.value)}
                      placeholder="Contoh: Uang receh lengkap, shift pagi aman"
                      className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-medium text-sulo-navy"
                    />
                  </div>
                </div>

                {varianceAmount !== 0 && (
                  <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-sulo-navy/15 bg-sulo-navy/[0.02] px-3.5 py-2.5 font-semibold text-sulo-navy">
                    <input
                      type="checkbox"
                      checked={autoPostVariance}
                      onChange={(e) => setAutoPostVariance(e.target.checked)}
                      className="h-4 w-4 accent-sulo-flame"
                    />
                    <span>
                      Catat jurnal penyesuaian otomatis ke Kas Pusat atas selisih{" "}
                      <strong>
                        {varianceAmount < 0 ? "Kurang" : "Lebih"} (
                        {formatRupiah(Math.abs(varianceAmount))})
                      </strong>
                    </span>
                  </label>
                )}

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-xl border border-sulo-navy/15 px-4 py-2.5 font-extrabold text-sulo-navy hover:bg-sulo-navy/5"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-sulo-flame px-5 py-2.5 font-extrabold text-white shadow-xs hover:opacity-95"
                  >
                    Tutup Shift & Simpan Z-Report
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </>
  );
}