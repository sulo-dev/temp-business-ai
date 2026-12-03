// src/components/ai/AiConfirmationCard.tsx
"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Lock,
  MessageSquare,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import type { UserRole } from "@/lib/rbac";
import type {
  AiActionPayload,
  AiActionType,
  AiDraftPoItem,
  AiExecutionResult,
  AiProposedAction,
  CashPaymentMethod,
} from "@/store/types";
import { formatRupiah } from "@/lib/format";

export type { AiActionPayload, AiActionType, AiProposedAction };

interface AiConfirmationCardProps {
  action: AiProposedAction;
  activeRole: UserRole;
  onConfirm: (editedAction: AiProposedAction) => AiExecutionResult;
  onReject: (actionId: string) => void;
}

const CASH_METHODS: CashPaymentMethod[] = ["Tunai", "Transfer Bank", "QRIS"];
const OPEX_CATEGORIES = [
  "Operasional & Utilitas",
  "Listrik & Air",
  "Perlengkapan",
  "Pemasaran",
  "Transportasi & Kurir",
  "Lain-lain",
];

function isActionEditable(type: AiActionType): boolean {
  return [
    "RECORD_OPEX",
    "RECORD_CASH_EXPENSE",
    "SETTLE_RECEIVABLE",
    "SETTLE_SPECIFIC_AR",
    "SETTLE_PAYABLE",
    "DRAFT_RESTOCK_PO",
    "CREATE_DRAFT_PO",
    "CREATE_MULTI_PO",
    "SEND_WA_REMINDER",
    "ADJUST_SELLING_PRICE",
    "STOCK_OPNAME_ADJUST",
    "STOCK_ADJUSTMENT",
    "INBOUND_RECEIVING",
    "REGISTER_CUSTOMER",
  ].includes(type);
}

export function AiConfirmationCard({
  action,
  activeRole,
  onConfirm,
  onReject,
}: AiConfirmationCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftPayload, setDraftPayload] = useState<AiActionPayload>(() => ({
    ...(action.payload ?? {}),
    nominal: action.payload?.nominal ?? action.payload?.amount ?? action.amount,
    amount: action.payload?.amount ?? action.payload?.nominal ?? action.amount,
    qty: action.payload?.qty ?? action.quantity ?? action.quantityDelta,
    unitCost: action.payload?.unitCost ?? action.unitCost,
    productId: action.payload?.productId ?? action.productId,
    productName: action.payload?.productName ?? action.productName,
    supplierId: action.payload?.supplierId ?? action.supplierId,
    supplierName: action.payload?.supplierName ?? action.supplierName,
    customerName: action.payload?.customerName ?? action.partyName,
    transactionId: action.payload?.transactionId ?? action.transactionId,
    refNumber: action.payload?.refNumber ?? action.refNumber,
    dueDate: action.payload?.dueDate ?? action.poDueDate ?? action.dueDate,
    paymentTerm: action.payload?.paymentTerm ?? action.poPaymentTerm ?? "TEMPO",
    paymentMethod:
      action.payload?.paymentMethod ??
      action.poPaymentMethod ??
      action.paymentMethod ??
      "Transfer Bank",
    category:
      action.payload?.category ??
      action.expenseCategory ??
      "Operasional & Utilitas",
    note:
      action.payload?.note ??
      action.expenseTitle ??
      action.adjustmentReason ??
      "",
    waMessageDraft:
      action.payload?.waMessageDraft ?? action.waMessageDraft ?? "",
    currentSellingPrice:
      action.payload?.currentSellingPrice ?? action.currentSellingPrice,
    recommendedSellingPrice:
      action.payload?.recommendedSellingPrice ?? action.recommendedSellingPrice,
    currentWacCost: action.payload?.currentWacCost ?? action.currentWacCost,
    physicalStock: action.payload?.physicalStock ?? action.physicalStock,
    poItems: action.payload?.poItems ?? action.poItems,
  }));

  const [executionFeedback, setExecutionFeedback] =
    useState<AiExecutionResult | null>(null);

  const status = action.status ?? "PENDING";
  const isPending = status === "PENDING";
  const isExecuted = status === "EXECUTED";
  const isRejected = status === "REJECTED" || status === "DISMISSED";

  const isRoleAuthorized = useMemo(() => {
    if (!Array.isArray(action.allowedRoles) || action.allowedRoles.length === 0) {
      return true;
    }
    return action.allowedRoles.includes(activeRole);
  }, [action.allowedRoles, activeRole]);

  const updatePayload = <K extends keyof AiActionPayload>(
    key: K,
    value: AiActionPayload[K]
  ) => {
    setDraftPayload((prev) => ({ ...prev, [key]: value }));
  };

  const updatePoItem = (
    index: number,
    patch: Partial<AiDraftPoItem>
  ) => {
    setDraftPayload((prev) => {
      const currentItems = Array.isArray(prev.poItems) ? [...prev.poItems] : [];
      if (!currentItems[index]) return prev;
      currentItems[index] = { ...currentItems[index], ...patch };
      return { ...prev, poItems: currentItems };
    });
  };

  const handleConfirmClick = () => {
    if (!isPending || !isRoleAuthorized) return;

    const mergedAction: AiProposedAction = {
      ...action,
      payload: {
        ...(action.payload ?? {}),
        ...draftPayload,
      },
    };

    const result = onConfirm(mergedAction);
    setExecutionFeedback(result);
    if (result.success) {
      setIsEditing(false);
    }
  };

  // Hitung total PO secara live saat item diedit
  const computedPoTotal = useMemo(() => {
    if (Array.isArray(draftPayload.poItems) && draftPayload.poItems.length > 0) {
      return draftPayload.poItems.reduce(
        (sum, item) =>
          sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.unitCost) || 0),
        0
      );
    }
    return (
      Math.max(0, Number(draftPayload.qty) || 0) *
      Math.max(0, Number(draftPayload.unitCost) || 0)
    );
  }, [draftPayload.poItems, draftPayload.qty, draftPayload.unitCost]);

  // Simulasi margin live untuk ADJUST_SELLING_PRICE
  const simulatedMarginPct = useMemo(() => {
    const newPrice = Number(draftPayload.recommendedSellingPrice ?? 0);
    const wac = Number(draftPayload.currentWacCost ?? 0);
    if (newPrice <= 0 || wac <= 0) return null;
    return (((newPrice - wac) / newPrice) * 100).toFixed(1);
  }, [draftPayload.recommendedSellingPrice, draftPayload.currentWacCost]);

  return (
    <div
      className={`mt-3 overflow-hidden rounded-2xl border backdrop-blur-md transition-all ${
        isExecuted
          ? "border-emerald-300/80 bg-emerald-50/70"
          : isRejected
            ? "border-slate-200 bg-slate-50/80 opacity-80"
            : "border-[#011D58]/20 bg-white/95 shadow-[0_10px_30px_-12px_rgba(1,29,88,0.18)]"
      }`}
    >
      {/* Header Kartu Persetujuan */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-[#011D58]/[0.04] via-[#FA4D09]/[0.03] to-transparent px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#011D58] text-white shadow-sm">
            <ShieldCheck className="h-4 w-4 text-[#FF9F03]" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <h4 className="text-xs font-bold tracking-tight text-[#011D58] sm:text-sm">
                {action.title}
              </h4>
              {action.targetModuleLabel && (
                <span className="rounded-md bg-[#011D58]/10 px-2 py-0.5 text-[10px] font-semibold text-[#011D58]">
                  {action.targetModuleLabel}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Konfirmasi Human-in-the-Loop • Peran Aktif: {activeRole}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isPending && isRoleAuthorized && isActionEditable(action.type) && (
            <button
              type="button"
              onClick={() => setIsEditing((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                isEditing
                  ? "border-[#FA4D09] bg-[#FA4D09]/10 text-[#FA4D09]"
                  : "border-slate-200 bg-white text-slate-600 hover:border-[#011D58]/30 hover:text-[#011D58]"
              }`}
            >
              {isEditing ? (
                <>
                  <RotateCcw className="h-3 w-3" />
                  Tutup Editor
                </>
              ) : (
                <>
                  <Edit3 className="h-3 w-3" />
                  Ubah Parameter
                </>
              )}
            </button>
          )}

          <span
            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
              isExecuted
                ? "bg-emerald-100 text-emerald-700"
                : isRejected
                  ? "bg-slate-200 text-slate-600"
                  : "bg-[#FA4D09]/15 text-[#FA4D09]"
            }`}
          >
            {isExecuted
              ? "Tereksekusi"
              : isRejected
                ? "Dibatalkan"
                : "Menunggu Izin"}
          </span>
        </div>
      </div>

      {/* Ringkasan & Dampak Mutasi */}
      <div className="space-y-3 p-4">
        <p className="text-xs leading-relaxed text-slate-700">{action.summary}</p>

        {Array.isArray(action.impactFields) && action.impactFields.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {action.impactFields.map((field, idx) => (
              <div
                key={`${field.label}-${idx}`}
                className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2"
              >
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                  {field.label}
                </div>
                <div className="mt-0.5 text-xs font-bold text-[#011D58]">
                  {field.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* PANEL EDITOR PARAMETER INTERAKTIF */}
        {isPending && isEditing && (
          <div className="space-y-3 rounded-xl border border-[#FC7A0B]/30 bg-gradient-to-br from-[#FF9F03]/[0.06] to-[#FA4D09]/[0.03] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#011D58]">
              <Sparkles className="h-3.5 w-3.5 text-[#FA4D09]" />
              Sesuaikan Parameter Sebelum Eksekusi
            </div>

            {/* 1. Editor OPEX */}
            {(action.type === "RECORD_OPEX" ||
              action.type === "RECORD_CASH_EXPENSE") && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nominal Pengeluaran (Rp)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={5000}
                    value={draftPayload.nominal ?? 0}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updatePayload("nominal", val);
                      updatePayload("amount", val);
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#011D58] focus:border-[#FA4D09] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Kategori Beban
                  </label>
                  <select
                    value={draftPayload.category ?? "Operasional & Utilitas"}
                    onChange={(e) => updatePayload("category", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#FA4D09] focus:outline-none"
                  >
                    {OPEX_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Metode Pembayaran Kas
                  </label>
                  <select
                    value={draftPayload.paymentMethod ?? "Transfer Bank"}
                    onChange={(e) =>
                      updatePayload(
                        "paymentMethod",
                        e.target.value as CashPaymentMethod
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#FA4D09] focus:outline-none"
                  >
                    {CASH_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Keterangan Jurnal
                  </label>
                  <input
                    type="text"
                    value={draftPayload.note ?? ""}
                    onChange={(e) => updatePayload("note", e.target.value)}
                    placeholder="Contoh: Pembayaran tagihan internet & listrik"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#FA4D09] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* 2. Editor Pelunasan AR / AP */}
            {(action.type === "SETTLE_RECEIVABLE" ||
              action.type === "SETTLE_SPECIFIC_AR" ||
              action.type === "SETTLE_PAYABLE") && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nomor Referensi Faktur / PO
                  </label>
                  <input
                    type="text"
                    value={draftPayload.refNumber ?? ""}
                    onChange={(e) => updatePayload("refNumber", e.target.value)}
                    placeholder="INV-... atau PO-..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#011D58] focus:border-[#FA4D09] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Metode Pembayaran Kas
                  </label>
                  <select
                    value={draftPayload.paymentMethod ?? "Transfer Bank"}
                    onChange={(e) =>
                      updatePayload(
                        "paymentMethod",
                        e.target.value as CashPaymentMethod
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#FA4D09] focus:outline-none"
                  >
                    {CASH_METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* 3. Editor Draft PO (Single & Multi-SKU) */}
            {(action.type === "DRAFT_RESTOCK_PO" ||
              action.type === "CREATE_DRAFT_PO" ||
              action.type === "CREATE_MULTI_PO") && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Termin Pembayaran
                    </label>
                    <select
                      value={draftPayload.paymentTerm ?? "TEMPO"}
                      onChange={(e) =>
                        updatePayload(
                          "paymentTerm",
                          e.target.value as "LUNAS" | "TEMPO"
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#011D58] focus:border-[#FA4D09] focus:outline-none"
                    >
                      <option value="TEMPO">TEMPO (Utang AP)</option>
                      <option value="LUNAS">LUNAS (Potong Kas)</option>
                    </select>
                  </div>

                  {draftPayload.paymentTerm === "LUNAS" ? (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Metode Bayar Tunai/Bank
                      </label>
                      <select
                        value={draftPayload.paymentMethod ?? "Transfer Bank"}
                        onChange={(e) =>
                          updatePayload(
                            "paymentMethod",
                            e.target.value as CashPaymentMethod
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#FA4D09] focus:outline-none"
                      >
                        {CASH_METHODS.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Jatuh Tempo PO
                      </label>
                      <input
                        type="date"
                        value={draftPayload.dueDate ?? ""}
                        onChange={(e) => updatePayload("dueDate", e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#FA4D09] focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="rounded-lg border border-[#011D58]/15 bg-white px-2.5 py-1.5">
                    <div className="text-[10px] text-slate-400">
                      Estimasi Total PO
                    </div>
                    <div className="text-xs font-bold text-[#FA4D09]">
                      {formatRupiah(computedPoTotal)}
                    </div>
                  </div>
                </div>

                {Array.isArray(draftPayload.poItems) &&
                draftPayload.poItems.length > 0 ? (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-slate-600">
                      Rincian Item PO ({draftPayload.poItems.length} SKU):
                    </div>
                    {draftPayload.poItems.map((item, idx) => (
                      <div
                        key={`${item.productId}-${idx}`}
                        className="grid grid-cols-12 items-center gap-2 rounded-lg border border-slate-200/80 bg-white p-2"
                      >
                        <div className="col-span-12 sm:col-span-6">
                          <div className="text-xs font-semibold text-[#011D58]">
                            {item.productName}
                          </div>
                          {item.sku && (
                            <div className="text-[10px] text-slate-400">
                              SKU: {item.sku}
                            </div>
                          )}
                        </div>
                        <div className="col-span-5 sm:col-span-3">
                          <label className="block text-[9px] text-slate-400">
                            Qty ({item.unit ?? "unit"})
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) =>
                              updatePoItem(idx, {
                                quantity: Math.max(1, Number(e.target.value)),
                              })
                            }
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-[#011D58]"
                          />
                        </div>
                        <div className="col-span-7 sm:col-span-3">
                          <label className="block text-[9px] text-slate-400">
                            Harga Beli/Unit
                          </label>
                          <input
                            type="number"
                            min={100}
                            step={500}
                            value={item.unitCost}
                            onChange={(e) =>
                              updatePoItem(idx, {
                                unitCost: Math.max(0, Number(e.target.value)),
                              })
                            }
                            className="w-full rounded border border-slate-200 px-2 py-1 text-xs font-semibold text-[#011D58]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Kuantitas Order
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={draftPayload.qty ?? 10}
                        onChange={(e) =>
                          updatePayload("qty", Math.max(1, Number(e.target.value)))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#011D58]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Harga Beli Satuan (Rp)
                      </label>
                      <input
                        type="number"
                        min={100}
                        step={500}
                        value={draftPayload.unitCost ?? 0}
                        onChange={(e) =>
                          updatePayload(
                            "unitCost",
                            Math.max(0, Number(e.target.value))
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#011D58]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 4. Editor Pengingat WhatsApp */}
            {action.type === "SEND_WA_REMINDER" && (
              <div className="space-y-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nomor WhatsApp Tujuan (Opsional Override)
                  </label>
                  <input
                    type="text"
                    value={draftPayload.customerPhone ?? ""}
                    onChange={(e) =>
                      updatePayload("customerPhone", e.target.value)
                    }
                    placeholder="Otomatis dari profil pelanggan jika dikosongkan"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                    <MessageSquare className="h-3 w-3 text-emerald-600" />
                    Draf Pesan Penagihan WhatsApp
                  </label>
                  <textarea
                    rows={3}
                    value={draftPayload.waMessageDraft ?? ""}
                    onChange={(e) =>
                      updatePayload("waMessageDraft", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-700 focus:border-[#FA4D09] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* 5. Editor Penyesuaian Harga Jual */}
            {action.type === "ADJUST_SELLING_PRICE" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Harga Jual Baru (Rp)
                  </label>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    value={draftPayload.recommendedSellingPrice ?? 0}
                    onChange={(e) =>
                      updatePayload(
                        "recommendedSellingPrice",
                        Math.max(0, Number(e.target.value))
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#011D58]"
                  />
                </div>
                <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <div className="text-[10px] text-slate-400">
                    Proyeksi Margin Kotor Baru
                  </div>
                  <div className="text-xs font-bold text-emerald-600">
                    {simulatedMarginPct !== null
                      ? `${simulatedMarginPct}% (HPP WAC ${formatRupiah(
                          draftPayload.currentWacCost ?? 0
                        )})`
                      : "Sesuai katalog aktif"}
                  </div>
                </div>
              </div>
            )}

            {/* 6. Editor Stock Opname / Penerimaan Gudang */}
            {(action.type === "STOCK_OPNAME_ADJUST" ||
              action.type === "STOCK_ADJUSTMENT" ||
              action.type === "INBOUND_RECEIVING") && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    {action.type === "INBOUND_RECEIVING"
                      ? "Jumlah Barang Diterima"
                      : "Selisih / Koreksi Qty"}
                  </label>
                  <input
                    type="number"
                    value={draftPayload.qty ?? 0}
                    onChange={(e) =>
                      updatePayload("qty", Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-[#011D58]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Catatan Audit / Surat Jalan
                  </label>
                  <input
                    type="text"
                    value={draftPayload.note ?? ""}
                    onChange={(e) => updatePayload("note", e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  />
                </div>
              </div>
            )}

            {/* 7. Editor Registrasi Pelanggan */}
            {action.type === "REGISTER_CUSTOMER" && (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nama Pelanggan / Instansi
                  </label>
                  <input
                    type="text"
                    value={draftPayload.customerName ?? ""}
                    onChange={(e) =>
                      updatePayload("customerName", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#011D58]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                    Nomor Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={draftPayload.customerPhone ?? ""}
                    onChange={(e) =>
                      updatePayload("customerPhone", e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Banner Hasil Eksekusi */}
        {executionFeedback && (
          <div
            className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs ${
              executionFeedback.success
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-800"
            }`}
          >
            {executionFeedback.success ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span className="font-medium leading-relaxed">
              {executionFeedback.message}
            </span>
          </div>
        )}

        {/* Peringatan Jika Peran Berganti ke Peran Tanpa Otoritas */}
        {isPending && !isRoleAuthorized && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              Peran <strong>{activeRole}</strong> tidak memiliki otoritas RBAC
              untuk mengeksekusi aksi ini.
            </span>
          </div>
        )}

        {/* Tombol Aksi Persetujuan */}
        {isPending && (
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => onReject(action.id)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <XCircle className="h-3.5 w-3.5" />
              Tolak
            </button>

            <button
              type="button"
              disabled={!isRoleAuthorized}
              onClick={handleConfirmClick}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#011D58] via-[#011D58] to-[#FA4D09] px-4 py-2 text-xs font-bold text-white shadow-md shadow-[#011D58]/20 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Setujui & Eksekusi
            </button>
          </div>
        )}
      </div>
    </div>
  );
}