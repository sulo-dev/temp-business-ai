// src/components/pos/PosPartialReturnModal.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import { RotateCcw, X, AlertCircle } from "lucide-react";
import type {
  CashPaymentMethod,
  ExtendedTransaction,
  PartialReturnSaleInput,
} from "@/store/types";
import { formatRupiah } from "@/lib/format";

interface PosPartialReturnModalProps {
  transaction: ExtendedTransaction | null;
  onClose: () => void;
  onConfirmReturn: (input: PartialReturnSaleInput) => void;
}

export function PosPartialReturnModal({
  transaction,
  onClose,
  onConfirmReturn,
}: PosPartialReturnModalProps) {
  const [returnQuantities, setReturnQuantities] = useState<
    Record<string, number>
  >({});
  const [reason, setReason] = useState("");
  const [refundMethod, setRefundMethod] = useState<CashPaymentMethod>("Tunai");

  useEffect(() => {
    if (transaction?.items) {
      const initial: Record<string, number> = {};
      for (const item of transaction.items) {
        initial[item.productId] = 0;
      }
      setReturnQuantities(initial);
      setReason("");
      setRefundMethod("Tunai");
    }
  }, [transaction]);

  const estimate = useMemo(() => {
    if (!transaction?.items || transaction.items.length === 0) {
      return { totalQty: 0, estimatedRefund: 0 };
    }

    const origGross = transaction.items.reduce(
      (sum, l) => sum + l.unitPrice * l.quantity,
      0
    );
    const returnedGross = transaction.items.reduce((sum, l) => {
      const q = Math.min(l.quantity, Math.max(0, returnQuantities[l.productId] || 0));
      return sum + l.unitPrice * q;
    }, 0);
    const totalQty = transaction.items.reduce((sum, l) => {
      return sum + Math.min(l.quantity, Math.max(0, returnQuantities[l.productId] || 0));
    }, 0);

    const netRatio = origGross > 0 ? transaction.netAmount / origGross : 1;
    const taxRatio =
      transaction.netAmount > 0
        ? transaction.taxAmount / transaction.netAmount
        : 0;

    const net = Math.round(returnedGross * netRatio);
    const tax = Math.round(net * taxRatio);
    return { totalQty, estimatedRefund: net + tax };
  }, [transaction, returnQuantities]);

  if (!transaction) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const items = Object.entries(returnQuantities)
      .filter(([, qty]) => qty > 0)
      .map(([productId, quantity]) => ({ productId, quantity }));

    if (items.length === 0) return;

    onConfirmReturn({
      transactionId: transaction.id,
      items,
      reason: reason.trim() || "Retur barang sebagian",
      refundMethod:
        transaction.paymentStatus === "PAID" ? refundMethod : undefined,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="partial-return-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-sulo-navy/55 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-sulo-navy/15 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-sulo-navy/10 bg-sulo-navy px-5 py-4 text-white">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-sulo-amber" />
            <div>
              <h3 id="partial-return-title" className="text-sm font-extrabold">
                Retur Barang Sebagian • {transaction.refNumber}
              </h3>
              <p className="text-[11px] text-white/75">
                Pelanggan: {transaction.partyName} ({transaction.paymentStatus})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-white/70 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          {!transaction.items || transaction.items.length === 0 ? (
            <div className="flex items-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 font-bold text-amber-900">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                Faktur bawaan ini tidak memiliki rincian per-SKU. Gunakan opsi Void penuh.
              </span>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <p className="font-extrabold text-sulo-navy">
                  Pilih Jumlah Item yang Dikembalikan ke Gudang:
                </p>
                {transaction.items.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-3 rounded-xl border border-sulo-navy/10 bg-sulo-navy/[0.02] px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold text-sulo-navy">
                        {item.productName}
                      </p>
                      <p className="text-[11px] text-sulo-navy/60">
                        Dibeli: {item.quantity} unit • @{" "}
                        {formatRupiah(item.unitPrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="text-[11px] font-bold text-sulo-navy/70">
                        Retur:
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={item.quantity}
                        value={returnQuantities[item.productId] || 0}
                        onChange={(e) => {
                          const val = Math.min(
                            item.quantity,
                            Math.max(0, Number(e.target.value) || 0)
                          );
                          setReturnQuantities((prev) => ({
                            ...prev,
                            [item.productId]: val,
                          }));
                        }}
                        className="w-16 rounded-lg border border-sulo-navy/20 bg-white px-2 py-1 text-center font-mono font-extrabold text-sulo-navy"
                      />
                    </div>
                  </div>
                ))}
              </div>

              {transaction.paymentStatus === "PAID" && (
                <div>
                  <label className="mb-1 block font-bold text-sulo-navy">
                    Metode Pengembalian Dana (Refund Kas)
                  </label>
                  <select
                    value={refundMethod}
                    onChange={(e) =>
                      setRefundMethod(e.target.value as CashPaymentMethod)
                    }
                    className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-semibold text-sulo-navy"
                  >
                    <option value="Tunai">Tunai (Dari Laci/Kas Pusat)</option>
                    <option value="Transfer Bank">Transfer Bank</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block font-bold text-sulo-navy">
                  Alasan Retur Barang
                </label>
                <input
                  type="text"
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Contoh: Kemasan penyok / salah varian pesanan"
                  className="w-full rounded-xl border border-sulo-navy/15 bg-white px-3 py-2 font-medium text-sulo-navy"
                />
              </div>

              <div className="rounded-2xl bg-sulo-navy/[0.04] p-3.5">
                <div className="flex justify-between font-extrabold text-sulo-navy">
                  <span>
                    {transaction.paymentStatus === "PAID"
                      ? "Estimasi Dana Refund ke Pelanggan"
                      : "Estimasi Pengurangan Piutang Faktur"}
                  </span>
                  <span className="text-sm text-sulo-flame">
                    {formatRupiah(estimate.estimatedRefund)}
                  </span>
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-sulo-navy/15 px-4 py-2 font-extrabold text-sulo-navy hover:bg-sulo-navy/5"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={estimate.totalQty === 0}
              className="rounded-xl bg-sulo-flame px-4 py-2 font-extrabold text-white shadow-xs hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Proses Retur Sebagian
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}