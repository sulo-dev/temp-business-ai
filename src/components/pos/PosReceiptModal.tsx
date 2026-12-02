// src/components/pos/PosReceiptModal.tsx
"use client";

import React from "react";
import {
  Printer,
  MessageCircle,
  X,
  CheckCircle2,
  Receipt,
} from "lucide-react";
import type { BusinessSettings } from "@/data/initial-mock-data";
import { formatRupiah } from "@/lib/format";

export interface PosReceiptItem {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface PosReceiptData {
  refNumber: string;
  issuedAt: string;
  cashierName: string;
  customerName: string;
  customerPhone?: string;
  paymentTerm: "LUNAS" | "TEMPO";
  paymentMethod: string;
  dueDate?: string;
  items: PosReceiptItem[];
  subtotal: number;
  discountAmount: number;
  taxName: string;
  taxRate: number;
  taxApplied: boolean;
  taxAmount: number;
  grandTotal: number;
  cashTendered?: number;
  changeAmount?: number;
}

interface PosReceiptModalProps {
  receipt: PosReceiptData | null;
  settings: BusinessSettings;
  onClose: () => void;
}

function formatWhatsAppPhone(rawPhone?: string): string {
  if (!rawPhone) return "";
  const digits = rawPhone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("62")) return digits;
  return `62${digits}`;
}

export function PosReceiptModal({
  receipt,
  settings,
  onClose,
}: PosReceiptModalProps) {
  if (!receipt) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleShareWhatsApp = () => {
    const itemLines = receipt.items
      .map(
        (item) =>
          `• ${item.name} (${item.quantity}x @ ${formatRupiah(item.unitPrice)}) = ${formatRupiah(item.subtotal)}`
      )
      .join("\n");

    const paymentLines =
      receipt.paymentTerm === "LUNAS"
        ? receipt.paymentMethod === "Tunai" &&
          typeof receipt.cashTendered === "number"
          ? `Metode: Tunai\nTunai Diterima: ${formatRupiah(receipt.cashTendered)}\nKembalian: ${formatRupiah(receipt.changeAmount ?? 0)}`
          : `Metode: Lunas (${receipt.paymentMethod})`
        : `Metode: TEMPO (Jatuh Tempo: ${receipt.dueDate ?? "-"})`;

    const message = [
      `*STRUK TRANSAKSI - ${settings.businessName.toUpperCase()}*`,
      settings.address,
      `Telp: ${settings.phone}`,
      `--------------------------------`,
      `No. Faktur : ${receipt.refNumber}`,
      `Waktu      : ${receipt.issuedAt}`,
      `Kasir      : ${receipt.cashierName}`,
      `Pelanggan  : ${receipt.customerName}`,
      `--------------------------------`,
      itemLines,
      `--------------------------------`,
      `Subtotal   : ${formatRupiah(receipt.subtotal)}`,
      receipt.discountAmount > 0
        ? `Diskon     : -${formatRupiah(receipt.discountAmount)}`
        : null,
      `${receipt.taxName} (${receipt.taxApplied ? `${receipt.taxRate}%` : "0%"}) : ${formatRupiah(receipt.taxAmount)}`,
      `*GRAND TOTAL: ${formatRupiah(receipt.grandTotal)}*`,
      paymentLines,
      `--------------------------------`,
      `Terima kasih telah berbelanja!`,
    ]
      .filter(Boolean)
      .join("\n");

    const waPhone = formatWhatsAppPhone(receipt.customerPhone);
    const encodedText = encodeURIComponent(message);
    const waUrl = waPhone
      ? `https://wa.me/${waPhone}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;

    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      {/* Aturan CSS Cetak Thermal 58mm / 80mm */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #pos-thermal-receipt,
          #pos-thermal-receipt * {
            visibility: visible !important;
          }
          #pos-thermal-receipt {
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
        aria-labelledby="receipt-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center bg-sulo-navy/50 p-4 backdrop-blur-sm"
      >
        <div className="w-full max-w-md overflow-hidden rounded-3xl border border-sulo-navy/15 bg-white shadow-2xl">
          {/* Header Modal */}
          <div className="flex items-center justify-between border-b border-sulo-navy/10 bg-emerald-500/10 px-5 py-3.5">
            <div className="flex items-center gap-2 text-emerald-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              <h3 id="receipt-modal-title" className="text-sm font-extrabold">
                Struk Transaksi Berhasil Diterbitkan
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau struk"
              className="rounded-xl p-1.5 text-sulo-navy/60 hover:bg-sulo-navy/10 hover:text-sulo-navy"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Area Kertas Struk Thermal */}
          <div className="max-h-[65vh] overflow-y-auto bg-sulo-navy/[0.03] p-5">
            <div
              id="pos-thermal-receipt"
              className="mx-auto w-full max-w-[320px] rounded-2xl border border-dashed border-sulo-navy/25 bg-white p-5 font-mono text-[11px] leading-relaxed text-sulo-navy shadow-xs"
            >
              {/* Kop Toko */}
              <div className="border-b border-dashed border-sulo-navy/25 pb-3 text-center">
                <p className="text-sm font-extrabold uppercase tracking-wide">
                  {settings.businessName}
                </p>
                <p className="mt-0.5 text-[10px] text-sulo-navy/75">
                  {settings.address}
                </p>
                <p className="text-[10px] text-sulo-navy/75">
                  Telp: {settings.phone}
                </p>
                {settings.npwp && (
                  <p className="text-[10px] text-sulo-navy/60">
                    NPWP: {settings.npwp}
                  </p>
                )}
              </div>

              {/* Metadata Faktur */}
              <div className="space-y-0.5 border-b border-dashed border-sulo-navy/25 py-2.5 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-sulo-navy/65">No. Faktur</span>
                  <span className="font-bold">{receipt.refNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sulo-navy/65">Waktu</span>
                  <span>{receipt.issuedAt}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sulo-navy/65">Kasir</span>
                  <span>{receipt.cashierName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sulo-navy/65">Pelanggan</span>
                  <span className="font-semibold">{receipt.customerName}</span>
                </div>
              </div>

              {/* Daftar Item */}
              <div className="space-y-2 border-b border-dashed border-sulo-navy/25 py-3">
                {receipt.items.map((item) => (
                  <div key={item.sku}>
                    <p className="font-bold">{item.name}</p>
                    <div className="flex justify-between text-[10px] text-sulo-navy/80">
                      <span>
                        {item.quantity} × {formatRupiah(item.unitPrice)}
                      </span>
                      <span className="font-bold text-sulo-navy">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Rincian Pembayaran */}
              <div className="space-y-1 border-b border-dashed border-sulo-navy/25 py-2.5 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-sulo-navy/70">Subtotal</span>
                  <span>{formatRupiah(receipt.subtotal)}</span>
                </div>
                {receipt.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Diskon</span>
                    <span>-{formatRupiah(receipt.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-sulo-navy/70">
                    {receipt.taxName} (
                    {receipt.taxApplied ? `${receipt.taxRate}%` : "Non-PPN"})
                  </span>
                  <span>{formatRupiah(receipt.taxAmount)}</span>
                </div>
                <div className="flex justify-between border-t border-sulo-navy/15 pt-1.5 text-xs font-extrabold">
                  <span>GRAND TOTAL</span>
                  <span>{formatRupiah(receipt.grandTotal)}</span>
                </div>
              </div>

              {/* Info Tunai / Kembalian / Tempo */}
              <div className="space-y-0.5 pt-2.5 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-sulo-navy/70">Pembayaran</span>
                  <span className="font-bold">
                    {receipt.paymentTerm === "LUNAS"
                      ? `LUNAS (${receipt.paymentMethod})`
                      : "TEMPO (PIUTANG)"}
                  </span>
                </div>

                {receipt.paymentTerm === "LUNAS" &&
                  receipt.paymentMethod === "Tunai" &&
                  typeof receipt.cashTendered === "number" && (
                    <>
                      <div className="flex justify-between">
                        <span className="text-sulo-navy/70">Tunai Diterima</span>
                        <span>{formatRupiah(receipt.cashTendered)}</span>
                      </div>
                      <div className="flex justify-between font-extrabold text-emerald-700">
                        <span>Kembalian</span>
                        <span>{formatRupiah(receipt.changeAmount ?? 0)}</span>
                      </div>
                    </>
                  )}

                {receipt.paymentTerm === "TEMPO" && (
                  <div className="flex justify-between text-amber-800">
                    <span>Jatuh Tempo</span>
                    <span className="font-bold">{receipt.dueDate ?? "-"}</span>
                  </div>
                )}

                <p className="pt-3 text-center text-[10px] text-sulo-navy/60">
                  *** Terima Kasih Atas Kunjungan Anda ***
                </p>
              </div>
            </div>
          </div>

          {/* Tombol Aksi Struk */}
          <div className="grid grid-cols-2 gap-2.5 border-t border-sulo-navy/10 bg-white p-4">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-sulo-navy py-2.5 text-xs font-extrabold text-white transition hover:opacity-95"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak Struk</span>
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-extrabold text-white transition hover:bg-emerald-700"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Kirim WhatsApp</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl border border-sulo-navy/15 bg-sulo-navy/[0.03] py-2.5 text-xs font-extrabold text-sulo-navy transition hover:bg-sulo-navy/10"
            >
              <Receipt className="h-3.5 w-3.5 text-sulo-flame" />
              <span>Tutup & Transaksi Baru</span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}