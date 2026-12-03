// src/components/ai/AiAssistantModuleView.tsx
"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Send,
  ShieldCheck,
  Lock,
  Sparkles,
  Bot,
  User,
  RotateCcw,
  Cpu,
  Wifi,
  WifiOff,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import {
  getAiPermissions,
  ROLE_METADATA,
  type UserRole,
} from "@/lib/rbac";
import {
  buildAiBusinessSnapshot,
  buildDynamicAiPromptSuggestions,
  type AiBusinessSnapshot,
} from "@/lib/ai-context";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import type {
  AiAnalyticsCard,
  AiExecutionResult,
  AiProposedAction,
} from "@/store/types";
import { formatRupiah } from "@/lib/format";
import { AiReactiveOrb } from "./AiReactiveOrb";
import type { AiOrbState } from "./AiOrbFallback";
import { AiConfirmationCard } from "./AiConfirmationCard";

interface ChatMessage {
  id: string;
  sender: "USER" | "AI";
  content: string;
  timestamp: string;
  roleContext: UserRole;
  sourceEngine?: "LLM" | "LOCAL";
  providerName?: string;
  analyticsCards?: AiAnalyticsCard[];
  proposedAction?: AiProposedAction;
}

type EnginePreference = "AUTO" | "LOCAL_ONLY";

const CHAT_STORAGE_PREFIX = "sulo_ai_chat_history_v1_";
const MAX_STORED_MESSAGES = 40;

const ROLE_GREETING: Record<UserRole, string> = {
  OWNER:
    "Halo Owner! Saya terhubung penuh dengan kas terpusat, laba rugi bersih, pajak PPN, piutang/utang, dan valuasi HPP WAC. Setiap aksi yang Anda setujui akan langsung memperbarui data sistem.",
  ADMIN:
    "Halo Admin! Saya siap membantu rekonsiliasi saldo kas pusat, pelunasan tagihan tempo (AR/AP), rekap pajak PPN, serta pencatatan jurnal operasional secara real-time.",
  MANAGER:
    "Halo Manager! Konteks saya difokuskan pada performa omzet kotor toko, perputaran stok gudang, prioritas restock PO (HPP WAC), audit margin, dan jadwal stock opname.",
  STAF:
    "Halo! Saya siap membantu pengecekan sisa stok rak untuk kasir POS, pencatatan penerimaan barang masuk gudang, dan pendaftaran kontak pelanggan baru.",
};

function getClockTime(): string {
  return new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function loadChatHistory(role: UserRole): ChatMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(`${CHAT_STORAGE_PREFIX}${role}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ChatMessage =>
        Boolean(item) &&
        typeof item.id === "string" &&
        (item.sender === "USER" || item.sender === "AI") &&
        item.roleContext === role
    );
  } catch {
    return [];
  }
}

function saveChatHistory(role: UserRole, messages: ChatMessage[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      `${CHAT_STORAGE_PREFIX}${role}`,
      JSON.stringify(messages.slice(-MAX_STORED_MESSAGES))
    );
  } catch {
    // Abaikan jika kapasitas localStorage penuh
  }
}

export function AiAssistantModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    activeUser,
    settings,
    kpiSummary,
    products,
    customers,
    suppliers,
    transactions,
    stockLogs,
    executeAiAction,
    isStoreHydrated,
  } = useBusinessStore();

  const roleMeta = ROLE_METADATA[routeRole];
  const aiPermissions = useMemo(
    () => getAiPermissions(routeRole),
    [routeRole]
  );

  const [todayIso, setTodayIso] = useState("2026-12-03");
  const [orbState, setOrbState] = useState<AiOrbState>("IDLE");
  const [inputValue, setInputValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [enginePreference, setEnginePreference] =
    useState<EnginePreference>("AUTO");
  const [activeEngineStatus, setActiveEngineStatus] =
    useState<"LLM" | "LOCAL">("LOCAL");
  const [activeProviderName, setActiveProviderName] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTodayIso(new Date().toISOString().slice(0, 10));
  }, []);

  // Muat riwayat percakapan per peran dari localStorage setelah store terhidrasi
  useEffect(() => {
    if (!isStoreHydrated) return;
    const saved = loadChatHistory(routeRole);
    if (saved.length > 0) {
      setMessages(saved);
    } else {
      setMessages([
        {
          id: `welcome-${routeRole}`,
          sender: "AI",
          content: ROLE_GREETING[routeRole],
          timestamp: "Baru saja",
          roleContext: routeRole,
        },
      ]);
    }
  }, [routeRole, isStoreHydrated]);

  // Simpan otomatis riwayat percakapan saat pesan bertambah/berubah
  useEffect(() => {
    if (!isStoreHydrated || messages.length === 0) return;
    saveChatHistory(routeRole, messages);
  }, [routeRole, messages, isStoreHydrated]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessing]);

  // Bangun Live Snapshot terfilter RBAC dari lib/ai-context.ts
  const liveSnapshot = useMemo<AiBusinessSnapshot>(
    () =>
      buildAiBusinessSnapshot({
        routeRole,
        activeUser,
        settings,
        kpiSummary,
        products,
        customers,
        suppliers,
        transactions,
        stockLogs,
        referenceDateIso: todayIso,
      }),
    [
      routeRole,
      activeUser,
      settings,
      kpiSummary,
      products,
      customers,
      suppliers,
      transactions,
      stockLogs,
      todayIso,
    ]
  );

  // Chip saran dinamis berdasarkan stok kritis & piutang jatuh tempo aktual
  const dynamicPromptChips = useMemo(
    () => buildDynamicAiPromptSuggestions(liveSnapshot),
    [liveSnapshot]
  );

  // Daftar cakupan RBAC untuk panel kiri
  // Daftar cakupan RBAC untuk panel kiri
  const scopeLabels = useMemo(() => {
    const allowed: string[] = ["Sisa Stok Rak & Harga Jual"];
    const blocked: string[] = [];

    if (aiPermissions.canSeeCogsAndMargin) {
      allowed.push("Valuasi Stok (HPP WAC) & Margin");
    } else {
      blocked.push("HPP Modal & Margin Kotor");
    }

    if (liveSnapshot.receivablesSummary) {
      allowed.push("Piutang Pelanggan (AR) & Tagih WA");
    } else {
      blocked.push("Data Piutang & Saldo Pelanggan");
    }

    if (liveSnapshot.payablesSummary) {
      allowed.push("Utang Pemasok (AP) & Draft PO");
    } else {
      blocked.push("Purchase Order & Utang Pemasok");
    }

    if (
      aiPermissions.canSeeCentralCashBalance ||
      aiPermissions.canSeeNetProfit
    ) {
      allowed.push("Saldo Kas Pusat, OPEX & Laba Bersih");
    } else {
      blocked.push("Laba Bersih, OPEX & Kas Terpusat");
    }

    return { allowed, blocked };
  }, [
    aiPermissions,
    liveSnapshot.receivablesSummary,
    liveSnapshot.payablesSummary,
  ]);

  // Mesin aturan lokal deterministik berbasis Live Snapshot (Fallback / LOCAL_ONLY)
  const generateLocalFallbackReply = (
    promptText: string,
    nowTime: string
  ): Omit<ChatMessage, "id"> => {
    const q = promptText.toLowerCase();

    const asksProfitOrCash =
      q.includes("laba") ||
      q.includes("profit") ||
      q.includes("opex") ||
      q.includes("saldo kas") ||
      q.includes("kas pusat");

    const asksHppOrPo =
      q.includes("hpp") ||
      q.includes("modal") ||
      q.includes("margin") ||
      q.includes("purchase order") ||
      q.includes("po ");

    if (
      asksProfitOrCash &&
      !aiPermissions.canSeeCentralCashBalance &&
      !aiPermissions.canSeeNetProfit
    ) {
      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: `Akses ditolak oleh kebijakan RBAC: peran **${roleMeta.label}** tidak memiliki izin melihat rincian Laba Bersih, OPEX, maupun Saldo Kas Terpusat. Silakan hubungi Owner atau Admin Keuangan untuk laporan tersebut.`,
      };
    }

    if (asksHppOrPo && !aiPermissions.canSeeCogsAndMargin) {
      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: `Akses dibatasi: peran **${roleMeta.shortTitle}** tidak dapat mengakses nilai HPP modal, margin, maupun pembuatan Purchase Order pemasok. Anda tetap dapat memeriksa ketersediaan fisik stok rak atau mencatat penerimaan barang masuk.`,
      };
    }

    // 1. Pencatatan OPEX
    if (
      (q.includes("biaya") ||
        q.includes("listrik") ||
        q.includes("pengeluaran") ||
        q.includes("opex")) &&
      (routeRole === "OWNER" || routeRole === "ADMIN")
    ) {
      const amountMatch = promptText.replace(/\./g, "").match(/\d{4,}/);
      const nominal = amountMatch ? Number(amountMatch[0]) : 850000;
      const currentCash = liveSnapshot.financialSummary.centralCashBalance ?? 0;

      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content:
          "Saya telah menyiapkan draf pencatatan biaya operasional (OPEX) pada Buku Kas Pusat. Klik **Setujui & Eksekusi** (atau ubah nominal/metode terlebih dahulu):",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "RECORD_OPEX",
          title: "Catat Jurnal Pengeluaran Operasional (OPEX)",
          targetModuleLabel: "Keuangan & Kas Pusat",
          summary: `Mengurangi saldo kas terpusat sebesar ${formatRupiah(nominal)} dan mencatatnya ke pos beban operasional bulan berjalan.`,
          impactFields: [
            { label: "Kategori Jurnal", value: "Operasional & Utilitas" },
            { label: "Nominal Keluar", value: formatRupiah(nominal) },
            {
              label: "Estimasi Kas Setelahnya",
              value: formatRupiah(currentCash - nominal),
            },
            {
              label: "Otorisator",
              value: `${activeUser.fullName} (${routeRole})`,
            },
          ],
          allowedRoles: ["OWNER", "ADMIN"],
          status: "PENDING",
          payload: {
            nominal,
            amount: nominal,
            category: "Operasional & Utilitas",
            paymentMethod: "Transfer Bank",
            note: promptText,
          },
        },
      };
    }

    // 2. Penagihan WhatsApp Piutang (AR)
    if (
      (q.includes("wa") || q.includes("whatsapp") || q.includes("tagih")) &&
      liveSnapshot.receivablesSummary
    ) {
      const ar = liveSnapshot.receivablesSummary;
      const topInv =
        ar.unpaidInvoices.find((i) => i.isOverdue) ?? ar.unpaidInvoices[0];

      if (!topInv) {
        return {
          sender: "AI",
          timestamp: nowTime,
          roleContext: routeRole,
          sourceEngine: "LOCAL",
          content:
            "Seluruh faktur penjualan pelanggan berstatus **LUNAS**. Tidak ada tagihan tempo yang perlu ditagih.",
        };
      }

      const waDraft = `Halo ${topInv.partyName}, kami dari ${settings.businessName} ingin mengingatkan tagihan faktur *${topInv.refNumber}* sebesar *${formatRupiah(topInv.grandTotal)}* dengan jatuh tempo *${topInv.dueDate ?? "-"}*. Terima kasih atas kerja samanya.`;

      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: `Saya menyiapkan pengingat WhatsApp untuk faktur **${topInv.refNumber}** (${topInv.partyName}). Anda dapat menyesuaikan draf pesan sebelum mengirim:`,
        analyticsCards: [
          {
            kind: "OVERDUE_AR_SUMMARY",
            title: "Ringkasan Piutang Pelanggan (AR)",
            subtitle: `${ar.unpaidInvoiceCount} faktur aktif • ${ar.overdueInvoiceCount} lewat jatuh tempo`,
            metrics: [
              {
                label: "Total Piutang",
                value: formatRupiah(ar.totalActiveReceivables),
                tone: "navy",
              },
              {
                label: "Faktur Lewat Tempo",
                value: `${ar.overdueInvoiceCount} Faktur`,
                tone: ar.overdueInvoiceCount > 0 ? "flame" : "emerald",
              },
            ],
            rows: ar.unpaidInvoices.slice(0, 4).map((inv) => ({
              id: inv.id,
              primary: `${inv.refNumber} • ${inv.partyName}`,
              secondary: `Tempo: ${inv.dueDate ?? "-"} • ${formatRupiah(inv.grandTotal)}`,
              badge: inv.isOverdue ? "LEWAT TEMPO" : "AKTIF",
            })),
          },
        ],
        proposedAction: {
          id: `act-wa-${Date.now()}`,
          type: "SEND_WA_REMINDER",
          title: `Kirim Pengingat WhatsApp • ${topInv.refNumber}`,
          targetModuleLabel: "Piutang & WhatsApp",
          summary: `Membuka WhatsApp Web/App dengan pesan tagihan resmi ke ${topInv.partyName}.`,
          impactFields: [
            { label: "Nomor Faktur", value: topInv.refNumber },
            { label: "Pelanggan", value: topInv.partyName },
            { label: "Nominal Tagihan", value: formatRupiah(topInv.grandTotal) },
            { label: "Jatuh Tempo", value: topInv.dueDate ?? "-" },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER"],
          status: "PENDING",
          payload: {
            transactionId: topInv.id,
            refNumber: topInv.refNumber,
            customerId: topInv.partyId,
            customerName: topInv.partyName,
            customerPhone: topInv.partyPhone,
            amount: topInv.grandTotal,
            dueDate: topInv.dueDate,
            waMessageDraft: waDraft,
          },
        },
      };
    }

    // 3. Pelunasan Piutang Spesifik (AR)
    if (
      (q.includes("lunasi") || q.includes("pelunasan")) &&
      (routeRole === "OWNER" || routeRole === "ADMIN")
    ) {
      const topInv = liveSnapshot.receivablesSummary?.unpaidInvoices[0];

      if (!topInv) {
        return {
          sender: "AI",
          timestamp: nowTime,
          roleContext: routeRole,
          sourceEngine: "LOCAL",
          content:
            "Seluruh tagihan piutang pelanggan saat ini sudah berstatus **LUNAS (Rp 0)**.",
        };
      }

      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: `Ditemukan faktur piutang aktif **${topInv.refNumber}** atas nama **${topInv.partyName}**. Konfirmasi kartu di bawah untuk mencatat pelunasan ke kas pusat:`,
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "SETTLE_RECEIVABLE",
          title: `Pelunasan Faktur ${topInv.refNumber}`,
          targetModuleLabel: "Pelanggan & Keuangan",
          summary: `Menutup tagihan tempo ${topInv.partyName} dan menambah likuiditas kas masuk sebesar ${formatRupiah(topInv.grandTotal)}.`,
          impactFields: [
            { label: "Nomor Faktur", value: topInv.refNumber },
            { label: "Nama Pelanggan", value: topInv.partyName },
            {
              label: "Nominal Pelunasan",
              value: formatRupiah(topInv.grandTotal),
            },
            {
              label: "Dampak Kas Pusat",
              value: `+${formatRupiah(topInv.grandTotal)}`,
            },
          ],
          allowedRoles: ["OWNER", "ADMIN"],
          status: "PENDING",
          payload: {
            transactionId: topInv.id,
            refNumber: topInv.refNumber,
            customerId: topInv.partyId,
            customerName: topInv.partyName,
            amount: topInv.grandTotal,
            paymentMethod: "Transfer Bank",
          },
        },
      };
    }

    // 4. Audit Margin & Simulasi Harga Jual
    if (
      (q.includes("margin") || q.includes("harga")) &&
      aiPermissions.canSeeCogsAndMargin
    ) {
      const sortedMargin = [...liveSnapshot.inventorySummary.allActiveProducts]
        .filter((p) => typeof p.grossMarginPercent === "number")
        .sort(
          (a, b) => (a.grossMarginPercent ?? 0) - (b.grossMarginPercent ?? 0)
        );
      const lowest = sortedMargin[0];

      const analyticsCards: AiAnalyticsCard[] = [
        {
          kind: "MARGIN_SIMULATION",
          title: "Audit Margin Kotor SKU (HPP WAC)",
          subtitle: "Diurutkan dari persentase margin kotor terendah",
          metrics: [
            {
              label: "Laba Kotor",
              value: formatRupiah(
                liveSnapshot.financialSummary.grossProfit ?? 0
              ),
              tone: "emerald",
            },
            {
              label: "Valuasi Stok WAC",
              value: formatRupiah(
                liveSnapshot.inventorySummary.totalInventoryValuation ?? 0
              ),
              tone: "navy",
            },
          ],
          rows: sortedMargin.slice(0, 5).map((p) => ({
            id: p.id,
            primary: `${p.name} (${p.sku})`,
            secondary: `Jual ${formatRupiah(p.sellingPrice)} • HPP ${formatRupiah(p.wacHpp ?? 0)}`,
            badge: `Margin ${p.grossMarginPercent ?? 0}%`,
          })),
        },
      ];

      let proposedAction: AiProposedAction | undefined;
      if (
        lowest &&
        (lowest.grossMarginPercent ?? 100) < 35 &&
        (routeRole === "OWNER" || routeRole === "MANAGER")
      ) {
        const hpp = lowest.wacHpp ?? 0;
        const recommendedPrice = Math.ceil(hpp / 0.65 / 500) * 500;
        if (recommendedPrice > lowest.sellingPrice) {
          proposedAction = {
            id: `act-price-${Date.now()}`,
            type: "ADJUST_SELLING_PRICE",
            title: `Optimasi Harga Jual • ${lowest.name}`,
            targetModuleLabel: "Katalog Produk",
            summary: `Menyesuaikan harga jual ${lowest.name} agar margin kotor mencapai target sehat ~35%.`,
            impactFields: [
              { label: "SKU Produk", value: `${lowest.sku} • ${lowest.name}` },
              { label: "Harga Lama", value: formatRupiah(lowest.sellingPrice) },
              {
                label: "Rekomendasi Baru",
                value: formatRupiah(recommendedPrice),
              },
              { label: "HPP WAC Aktif", value: formatRupiah(hpp) },
            ],
            allowedRoles: ["OWNER", "MANAGER"],
            status: "PENDING",
            payload: {
              productId: lowest.id,
              productSku: lowest.sku,
              productName: lowest.name,
              currentSellingPrice: lowest.sellingPrice,
              recommendedSellingPrice: recommendedPrice,
              currentWacCost: hpp,
            },
          };
        }
      }

      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: lowest
          ? `Audit margin selesai. SKU dengan margin terendah saat ini adalah **${lowest.name}** (**${lowest.grossMarginPercent}%**).`
          : "Seluruh SKU aktif memiliki margin laba kotor yang sehat.",
        analyticsCards,
        proposedAction,
      };
    }

    // 5. Draft PO Restock (Single & Multi-SKU Stok Kritis)
    if (
      (q.includes("po") || q.includes("restock")) &&
      (routeRole === "OWNER" || routeRole === "ADMIN" || routeRole === "MANAGER")
    ) {
      const critical = liveSnapshot.inventorySummary.criticalProducts;
      const supplier = liveSnapshot.payablesSummary?.suppliers[0] ?? suppliers[0];
      const poTargets =
        critical.length > 0
          ? critical
          : liveSnapshot.inventorySummary.allActiveProducts.slice(0, 1);

      const poItems = poTargets.map((item) => {
        const qty = Math.max(item.minStock * 2 - item.currentStock, 20);
        const unitCost =
          item.wacHpp && item.wacHpp > 0
            ? item.wacHpp
            : Math.round(item.sellingPrice * 0.65);
        return {
          productId: item.id,
          sku: item.sku,
          productName: item.name,
          unit: item.unit,
          currentStock: item.currentStock,
          minStock: item.minStock,
          quantity: qty,
          unitCost,
        };
      });

      const estCost = poItems.reduce(
        (sum, i) => sum + i.quantity * i.unitCost,
        0
      );

      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: `Draf Purchase Order untuk **${poItems.length} SKU** ke **${supplier?.name ?? "Pemasok Utama"}** siap dieksekusi. Anda dapat mengubah kuantitas atau termin pembayaran sebelum menyetujui:`,
        analyticsCards:
          critical.length > 0
            ? [
                {
                  kind: "CRITICAL_STOCK",
                  title: "Daftar SKU Stok Kritis",
                  subtitle: `${critical.length} produk menyentuh batas stok minimum`,
                  metrics: [
                    {
                      label: "SKU Kritis",
                      value: `${critical.length} Item`,
                      tone: "flame",
                    },
                    {
                      label: "Stok Kosong",
                      value: `${liveSnapshot.inventorySummary.outOfStockCount} Item`,
                      tone: "amber",
                    },
                  ],
                  rows: critical.map((c) => ({
                    id: c.id,
                    primary: `${c.name} (${c.sku})`,
                    secondary: `Sisa ${c.currentStock} ${c.unit} • Min. ${c.minStock} ${c.unit}`,
                    badge: c.currentStock <= 0 ? "HABIS" : "MENIPIS",
                  })),
                },
              ]
            : undefined,
        proposedAction: {
          id: `act-${Date.now()}`,
          type: poItems.length > 1 ? "CREATE_MULTI_PO" : "DRAFT_RESTOCK_PO",
          title: `Eksekusi Purchase Order (${poItems.length} SKU)`,
          targetModuleLabel: "Pemasok & Inventori",
          summary: `Menerbitkan PO ke ${supplier?.name ?? "pemasok"} dan memperbarui stok serta HPP Weighted Average Cost secara otomatis.`,
          impactFields: [
            {
              label: "Pemasok Tujuan",
              value: supplier?.name ?? "Pemasok Utama",
            },
            { label: "Total Item PO", value: `${poItems.length} SKU` },
            { label: "Estimasi Nilai PO", value: formatRupiah(estCost) },
            { label: "Termin Default", value: "TEMPO" },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER"],
          status: "PENDING",
          payload: {
            supplierId: supplier?.id,
            supplierName: supplier?.name,
            paymentTerm: "TEMPO",
            poItems,
          },
        },
      };
    }

    // 6. Stock Opname
    if (q.includes("opname") && routeRole !== "STAF") {
      const sampleSku = products[0];
      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content:
          "Saya telah menyiapkan lembar verifikasi Stock Opname untuk dicatat langsung ke Kartu Stok:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "STOCK_OPNAME_ADJUST",
          title: "Verifikasi & Pencatatan Stock Opname",
          targetModuleLabel: "Inventori & Kartu Stok",
          summary: `Mencatat berita acara audit stok fisik untuk ${sampleSku?.name ?? "produk gudang"} ke dalam Kartu Stok.`,
          impactFields: [
            {
              label: "Produk Audit",
              value: sampleSku?.name ?? "Produk Gudang",
            },
            {
              label: "Stok Terverifikasi",
              value: `${sampleSku?.currentStock ?? 0} ${sampleSku?.unit ?? "unit"}`,
            },
            { label: "Selisih Audit", value: "0 (Sesuai Fisik)" },
            { label: "Auditor", value: `${activeUser.fullName} (${routeRole})` },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER"],
          status: "PENDING",
          payload: {
            productId: sampleSku?.id,
            qty: 0,
            physicalStock: sampleSku?.currentStock ?? 0,
            note: `Audit Stock Opname via AI oleh ${activeUser.fullName}`,
          },
        },
      };
    }

    // 7. Penerimaan Barang Masuk (Semua Peran termasuk Staf)
    if (
      q.includes("penerimaan") ||
      q.includes("barang masuk") ||
      q.includes("terima barang")
    ) {
      const targetSku =
        liveSnapshot.inventorySummary.criticalProducts[0] ?? products[0];
      const qtyMatch = promptText.match(/\b(\d{1,4})\b/);
      const inboundQty = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 20;

      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content:
          "Form pencatatan fisik barang masuk siap dieksekusi ke Kartu Stok gudang:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "INBOUND_RECEIVING",
          title: "Catat Penerimaan Fisik Barang Masuk",
          targetModuleLabel: "Inventori & Kartu Stok",
          summary: `Menambahkan +${inboundQty} ${targetSku?.unit ?? "unit"} stok fisik untuk ${targetSku?.name ?? "produk"} ke rak penyimpanan.`,
          impactFields: [
            {
              label: "SKU & Produk",
              value: `${targetSku?.sku ?? "SKU-01"} — ${targetSku?.name ?? "Produk"}`,
            },
            {
              label: "Jumlah Diterima",
              value: `+${inboundQty} ${targetSku?.unit ?? "unit"}`,
            },
            {
              label: "Proyeksi Stok Rak",
              value: `${(targetSku?.currentStock ?? 0) + inboundQty} ${targetSku?.unit ?? "unit"}`,
            },
            { label: "Petugas Penerima", value: activeUser.fullName },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER", "STAF"],
          status: "PENDING",
          payload: {
            productId: targetSku?.id,
            qty: inboundQty,
            note: `Penerimaan fisik gudang oleh ${activeUser.fullName}`,
          },
        },
      };
    }

    // 8. Registrasi Pelanggan Baru (Semua Peran termasuk Staf)
    if (q.includes("pelanggan") || q.includes("daftarkan")) {
      const nameMatch = promptText.match(/atas nama\s+(.+)$/i);
      const extractedName = nameMatch
        ? nameMatch[1].replace(/[.!?]+$/, "").trim()
        : "CV Mitra Sejahtera";

      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content:
          "Draf kontak pelanggan baru siap ditambahkan ke direktori kasir POS:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "REGISTER_CUSTOMER",
          title: "Daftarkan Pelanggan Baru ke Direktori POS",
          targetModuleLabel: "Pelanggan & Kasir POS",
          summary: `Menambahkan profil "${extractedName}" agar dapat dipilih langsung saat transaksi kasir POS.`,
          impactFields: [
            { label: "Nama Pelanggan", value: extractedName },
            { label: "Kategori", value: "Mitra Reguler" },
            { label: "Saldo Piutang Awal", value: "Rp 0" },
            {
              label: "Didaftarkan Oleh",
              value: `${activeUser.fullName} (${routeRole})`,
            },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER", "STAF"],
          status: "PENDING",
          payload: {
            customerName: extractedName,
            customerPhone: "0812-4400-8899",
            note: "Makassar, Sulawesi Selatan",
          },
        },
      };
    }

    // 9. Ringkasan Kontekstual per Peran
    if (routeRole === "OWNER" || routeRole === "ADMIN") {
      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: `Ringkasan real-time **${settings.businessName}** (${roleMeta.shortTitle} View):\n• **Saldo Kas Terpusat:** ${formatRupiah(liveSnapshot.financialSummary.centralCashBalance ?? 0)}\n• **Omzet Bulan Ini:** ${formatRupiah(liveSnapshot.financialSummary.totalRevenue ?? 0)} | **Laba Bersih:** ${formatRupiah(liveSnapshot.financialSummary.netProfit ?? 0)}\n• **Piutang Pelanggan (AR):** ${formatRupiah(liveSnapshot.receivablesSummary?.totalActiveReceivables ?? 0)} | **Utang Pemasok (AP):** ${formatRupiah(liveSnapshot.payablesSummary?.totalActivePayables ?? 0)}\n• **Peringatan Stok:** Terdapat **${liveSnapshot.inventorySummary.criticalStockCount} SKU** berada di batas stok minimum.`,
      };
    }

    if (routeRole === "MANAGER") {
      return {
        sender: "AI",
        timestamp: nowTime,
        roleContext: routeRole,
        sourceEngine: "LOCAL",
        content: `Ringkasan Operasional & Gudang (${roleMeta.shortTitle} View):\n• **Omzet Penjualan Kotor:** ${formatRupiah(liveSnapshot.financialSummary.totalRevenue ?? 0)}\n• **Valuasi Aset Stok (HPP WAC):** ${formatRupiah(liveSnapshot.inventorySummary.totalInventoryValuation ?? 0)}\n• **Prioritas Restock:** Terdapat **${liveSnapshot.inventorySummary.criticalStockCount} SKU** menyentuh stok minimum (${liveSnapshot.inventorySummary.criticalProducts.map((s) => s.name).join(", ") || "semua aman"}).`,
      };
    }

    const lowNames =
      liveSnapshot.inventorySummary.criticalProducts
        .map((s) => `${s.name} (sisa ${s.currentStock} ${s.unit})`)
        .join(", ") || "Semua stok rak dalam kondisi aman.";
    return {
      sender: "AI",
      timestamp: nowTime,
      roleContext: routeRole,
      sourceEngine: "LOCAL",
      content: `Status Kesiapan Kasir & Rak (${roleMeta.shortTitle} View):\n• **Total Produk Siap Jual:** ${liveSnapshot.inventorySummary.totalActiveSku} SKU aktif\n• **Info Stok Menipis:** ${lowNames}\n• **Pelanggan Terdaftar:** ${customers.length} kontak siap dipilih di layar POS.`,
    };
  };

  const handleSendMessage = async (customText?: string) => {
    const text = (customText ?? inputValue).trim();
    if (!text || isProcessing) return;

    const nowTime = getClockTime();
    const userMsgId = `usr-${Date.now()}`;
    const aiMsgId = `ai-${Date.now() + 1}`;

    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: "USER",
      content: text,
      timestamp: nowTime,
      roleContext: routeRole,
    };

    const historyPayload = messages.slice(-6).map((m) => ({
      sender: m.sender,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setOrbState("THINKING");
    setIsProcessing(true);

    if (enginePreference === "AUTO") {
      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: historyPayload,
            routeRole,
            actorName: activeUser.fullName,
            contextSnapshot: liveSnapshot,
            stream: true,
          }),
        });

        const contentType = res.headers.get("content-type") ?? "";

        // Jalur 1: Streaming SSE dari /api/ai/chat
        if (res.ok && contentType.includes("text/event-stream") && res.body) {
          setActiveEngineStatus("LLM");
          setOrbState("SPEAKING");

          setMessages((prev) => [
            ...prev,
            {
              id: aiMsgId,
              sender: "AI",
              content: "",
              timestamp: nowTime,
              roleContext: routeRole,
              sourceEngine: "LLM",
            },
          ]);

          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";
          let accumulatedText = "";
          let hasAction = false;

          while (true) {
            const { value, done } = await reader.read();
            if (done) break;

            buffer += decoder.decode(value, { stream: true });
            const chunks = buffer.split("\n\n");
            buffer = chunks.pop() ?? "";

            for (const chunk of chunks) {
              const line = chunk.trim();
              if (!line.startsWith("data:")) continue;
              const jsonPayload = line.slice(5).trim();
              if (!jsonPayload) continue;

              try {
                const packet = JSON.parse(jsonPayload) as {
                  type: "text" | "meta" | "done";
                  delta?: string;
                  provider?: string;
                  analyticsCards?: AiAnalyticsCard[];
                  proposedAction?: AiProposedAction | null;
                };

                if (packet.type === "text" && packet.delta) {
                  accumulatedText += packet.delta;
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === aiMsgId ? { ...m, content: accumulatedText } : m
                    )
                  );
                } else if (packet.type === "meta") {
                  if (packet.provider) {
                    setActiveProviderName(packet.provider);
                  }
                  if (packet.proposedAction) {
                    hasAction = true;
                  }
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === aiMsgId
                        ? {
                            ...m,
                            providerName: packet.provider,
                            analyticsCards: packet.analyticsCards ?? undefined,
                            proposedAction: packet.proposedAction ?? undefined,
                          }
                        : m
                    )
                  );
                }
              } catch {
                // Abaikan potongan JSON SSE yang belum utuh
              }
            }
          }

          setIsProcessing(false);
          setOrbState(hasAction ? "ACTION_READY" : "IDLE");
          return;
        }

        // Jalur 2: Respons JSON Non-Stream dari LLM
        if (res.ok) {
          const data = await res.json();
          if (data?.mode === "LLM" && typeof data.reply === "string") {
            setActiveEngineStatus("LLM");
            setActiveProviderName(data.provider ?? "LLM");

            const llmReply: ChatMessage = {
              id: aiMsgId,
              sender: "AI",
              content: data.reply,
              timestamp: nowTime,
              roleContext: routeRole,
              sourceEngine: "LLM",
              providerName: data.provider,
              analyticsCards: data.analyticsCards ?? undefined,
              proposedAction: data.proposedAction ?? undefined,
            };

            setMessages((prev) => [...prev, llmReply]);
            setIsProcessing(false);
            setOrbState(llmReply.proposedAction ? "ACTION_READY" : "SPEAKING");
            setTimeout(() => {
              setOrbState((prev) =>
                prev === "ACTION_READY" ? "ACTION_READY" : "IDLE"
              );
            }, 2200);
            return;
          }
        }
      } catch {
        // Kegagalan jaringan atau API Key belum diisi otomatis dialihkan ke Local Engine
      }
    }

    // Jalur 3: Fallback Rule-Engine Lokal berbasis Live Snapshot RBAC
    setActiveEngineStatus("LOCAL");
    setActiveProviderName(null);
    const localReply = generateLocalFallbackReply(text, nowTime);

    setMessages((prev) => [...prev, { id: aiMsgId, ...localReply }]);
    setIsProcessing(false);
    setOrbState(localReply.proposedAction ? "ACTION_READY" : "SPEAKING");

    setTimeout(() => {
      setOrbState((prev) => (prev === "ACTION_READY" ? "ACTION_READY" : "IDLE"));
    }, 2200);
  };

  const handleConfirmAction = useCallback(
    (editedAction: AiProposedAction): AiExecutionResult => {
      const result = executeAiAction(editedAction);
      const nowTime = getClockTime();

      if (!result.success) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-err-${Date.now()}`,
            sender: "AI",
            timestamp: nowTime,
            roleContext: routeRole,
            content: `Eksekusi dibatalkan: ${result.message}`,
          },
        ]);
        setOrbState("IDLE");
        return result;
      }

      setMessages((prev) => [
        ...prev.map((msg) =>
          msg.proposedAction?.id === editedAction.id
            ? {
                ...msg,
                proposedAction: {
                  ...editedAction,
                  status: "EXECUTED" as const,
                  executedRefNumber: result.refNumber,
                },
              }
            : msg
        ),
        {
          id: `ai-done-${Date.now()}`,
          sender: "AI",
          timestamp: nowTime,
          roleContext: routeRole,
          content: `Eksekusi berhasil: ${result.message}`,
        },
      ]);

      setOrbState("SPEAKING");
      setTimeout(() => setOrbState("IDLE"), 1600);
      return result;
    },
    [executeAiAction, routeRole]
  );

  const handleRejectAction = useCallback((actionId: string) => {
    setMessages((prev) =>
      prev.map((msg) =>
        msg.proposedAction?.id === actionId
          ? {
              ...msg,
              proposedAction: { ...msg.proposedAction, status: "REJECTED" },
            }
          : msg
      )
    );
    setOrbState("IDLE");
  }, []);

  const handleResetSession = () => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(`${CHAT_STORAGE_PREFIX}${routeRole}`);
    }
    setOrbState("IDLE");
    setIsProcessing(false);
    setMessages([
      {
        id: `welcome-${routeRole}-${Date.now()}`,
        sender: "AI",
        content: ROLE_GREETING[routeRole],
        timestamp: "Baru saja",
        roleContext: routeRole,
      },
    ]);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Kolom Kiri: 3D Reactive Orb & Batasan Konteks RBAC */}
      <div className="space-y-5 lg:col-span-4">
        <GlassCard variant="card" aiHighlight className="p-6 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sulo-navy px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-sulo-amber">
            <Sparkles className="h-3 w-3" />
            <span>SULO Neural Core • {roleMeta.shortTitle}</span>
          </div>

          <div className="my-5 flex justify-center">
            <AiReactiveOrb state={orbState} size={156} />
          </div>

          <h1 className="text-base font-extrabold text-sulo-navy">
            AI Business Assistant
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-sulo-navy/65">
            Terhubung langsung dengan{" "}
            <strong className="text-sulo-navy">
              {liveSnapshot.inventorySummary.totalActiveSku} SKU aktif
            </strong>{" "}
            untuk peran <strong className="text-sulo-navy">{roleMeta.label}</strong>.
          </p>

          {/* Indikator & Pengalih Mode LLM vs Lokal */}
          <div className="mt-4 flex flex-col items-center gap-2 border-t border-sulo-navy/10 pt-3.5 text-[11px]">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-sulo-navy/10 bg-white/90 px-3 py-1 font-bold text-sulo-navy">
              {activeEngineStatus === "LLM" ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-600" />
                  <span>
                    Live LLM API ({activeProviderName ?? "Connected"})
                  </span>
                </>
              ) : (
                <>
                  <Cpu className="h-3.5 w-3.5 text-sulo-flame" />
                  <span>Fallback Rule-Engine Lokal</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-sulo-navy/10 bg-sulo-navy/[0.03] p-1">
              <button
                type="button"
                onClick={() => setEnginePreference("AUTO")}
                className={`rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition ${
                  enginePreference === "AUTO"
                    ? "bg-sulo-navy text-white"
                    : "text-sulo-navy/65 hover:text-sulo-navy"
                }`}
              >
                Auto (LLM + Fallback)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEnginePreference("LOCAL_ONLY");
                  setActiveEngineStatus("LOCAL");
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-extrabold transition ${
                  enginePreference === "LOCAL_ONLY"
                    ? "bg-sulo-flame text-white"
                    : "text-sulo-navy/65 hover:text-sulo-navy"
                }`}
              >
                <WifiOff className="h-3 w-3" />
                <span>Paksa Lokal</span>
              </button>
            </div>
          </div>
        </GlassCard>

        {/* Pagar Konteks Data & Eksekusi Aksi */}
        <GlassCard variant="operational" className="p-5 text-xs">
          <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-2.5">
            <span className="font-extrabold text-sulo-navy">
              Cakupan Konteks AI ({routeRole})
            </span>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              RBAC Sanitized
            </span>
          </div>

          <div className="mt-3 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/50">
              Data & Mutasi Diizinkan
            </p>
            {scopeLabels.allowed.map((label) => (
              <div
                key={label}
                className="flex items-center gap-2 text-sulo-navy/85"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{label}</span>
              </div>
            ))}
          </div>

          {scopeLabels.blocked.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-sulo-navy/10 pt-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/50">
                Terisolasi / Diblokir
              </p>
              {scopeLabels.blocked.map((blocked) => (
                <div
                  key={blocked}
                  className="flex items-center gap-2 text-sulo-navy/60"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0 text-sulo-flame" />
                  <span>{blocked}</span>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>

      {/* Kolom Kanan: Ruang Percakapan & Kartu Konfirmasi */}
      <GlassCard
        variant="card"
        className="flex min-h-[580px] flex-col justify-between p-5 lg:col-span-8"
      >
        <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3.5">
          <div>
            <h2 className="text-sm font-extrabold text-sulo-navy sm:text-base">
              Konsol Analisis & Eksekusi Operasional
            </h2>
            <p className="text-[11px] text-sulo-navy/60">
              Sesuaikan parameter atau klik Setujui pada Kartu Konfirmasi untuk langsung memperbarui sistem.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetSession}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sulo-navy/15 bg-white px-3 py-1.5 text-xs font-bold text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Sesi</span>
          </button>
        </div>

        <div className="my-4 max-h-[440px] flex-1 space-y-4 overflow-y-auto pr-1">
          {messages.map((msg) => {
            const isUser = msg.sender === "USER";
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  isUser ? "flex-row-reverse" : ""
                }`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                    isUser
                      ? "bg-sulo-navy text-sulo-amber"
                      : "bg-gradient-to-br from-sulo-flame to-sulo-amber text-white"
                  }`}
                >
                  {isUser ? (
                    <User className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    isUser
                      ? "bg-sulo-navy text-white"
                      : "border border-sulo-navy/10 bg-white/90 text-sulo-navy shadow-2xs"
                  }`}
                >
                  <div className="whitespace-pre-line">
                    {msg.content || "Menganalisis snapshot bisnis..."}
                  </div>

                  {/* Render Kartu Analitik Terstruktur (analyticsCards) */}
                  {!isUser &&
                    Array.isArray(msg.analyticsCards) &&
                    msg.analyticsCards.length > 0 && (
                      <div className="mt-3 space-y-2.5">
                        {msg.analyticsCards.map((card, cIdx) => (
                          <div
                            key={`${msg.id}-card-${cIdx}`}
                            className="rounded-xl border border-sulo-navy/15 bg-sulo-navy/[0.02] p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-extrabold text-sulo-navy">
                                  {card.title}
                                </div>
                                {card.subtitle && (
                                  <div className="text-[10px] text-sulo-navy/60">
                                    {card.subtitle}
                                  </div>
                                )}
                              </div>
                              <span className="rounded bg-sulo-amber/20 px-2 py-0.5 text-[9px] font-extrabold text-sulo-navy">
                                LIVE DATA
                              </span>
                            </div>

                            <div className="mt-2.5 grid grid-cols-2 gap-2">
                              {card.metrics.map((metric, mIdx) => (
                                <div
                                  key={`${metric.label}-${mIdx}`}
                                  className="rounded-lg border border-sulo-navy/10 bg-white px-2.5 py-1.5"
                                >
                                  <div className="text-[9px] font-bold uppercase text-sulo-navy/50">
                                    {metric.label}
                                  </div>
                                  <div
                                    className={`text-xs font-extrabold ${
                                      metric.tone === "flame"
                                        ? "text-sulo-flame"
                                        : metric.tone === "emerald"
                                          ? "text-emerald-700"
                                          : "text-sulo-navy"
                                    }`}
                                  >
                                    {metric.value}
                                  </div>
                                </div>
                              ))}
                            </div>

                            {Array.isArray(card.rows) && card.rows.length > 0 && (
                              <div className="mt-2.5 divide-y divide-sulo-navy/10 rounded-lg border border-sulo-navy/10 bg-white">
                                {card.rows.map((row) => (
                                  <div
                                    key={row.id}
                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]"
                                  >
                                    <div className="min-w-0">
                                      <div className="truncate font-bold text-sulo-navy">
                                        {row.primary}
                                      </div>
                                      <div className="truncate text-[10px] text-sulo-navy/60">
                                        {row.secondary}
                                      </div>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-sulo-flame/10 px-2 py-0.5 text-[9px] font-extrabold text-sulo-flame">
                                      {row.badge}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Render Kartu Konfirmasi Human-in-the-Loop dengan Parameter Editable */}
                  {!isUser && msg.proposedAction && (
                    <AiConfirmationCard
                      action={msg.proposedAction}
                      activeRole={routeRole}
                      onConfirm={handleConfirmAction}
                      onReject={handleRejectAction}
                    />
                  )}

                  <div
                    className={`mt-1.5 flex items-center gap-2 text-[10px] ${
                      isUser
                        ? "justify-end text-white/60"
                        : "justify-between text-sulo-navy/45"
                    }`}
                  >
                    <span>{msg.timestamp}</span>
                    {!isUser && msg.sourceEngine && (
                      <span className="font-mono uppercase">
                        {msg.sourceEngine === "LLM"
                          ? `LLM • ${msg.providerName ?? "API"}`
                          : "Local Engine"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {isProcessing && (
            <div className="flex items-center gap-2.5 text-xs font-semibold text-sulo-navy/60">
              <span className="h-2 w-2 animate-ping rounded-full bg-sulo-flame" />
              <span>SULO Neural Core sedang menganalisis konteks...</span>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="border-t border-sulo-navy/10 pt-3.5">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {dynamicPromptChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                disabled={isProcessing}
                onClick={() => void handleSendMessage(chip.prompt)}
                className="inline-flex items-center gap-1.5 rounded-full border border-sulo-navy/15 bg-white/85 px-3 py-1 text-[11px] font-semibold text-sulo-navy transition hover:border-sulo-flame/50 hover:bg-sulo-flame/[0.06] hover:text-sulo-flame disabled:opacity-50"
              >
                {chip.badge && (
                  <span className="rounded-full bg-sulo-flame/15 px-1.5 py-0.2 text-[9px] font-extrabold text-sulo-flame">
                    {chip.badge}
                  </span>
                )}
                <span>{chip.label}</span>
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendMessage();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputValue}
              disabled={isProcessing}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={`Tanyakan analisis atau instruksikan aksi sebagai ${roleMeta.shortTitle}...`}
              className="flex-1 rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs font-medium text-sulo-navy placeholder:text-sulo-navy/45 focus:border-sulo-flame focus:outline-none disabled:opacity-60"
            />
            <FlameButton
              type="submit"
              variant="primary"
              size="md"
              disabled={!inputValue.trim() || isProcessing}
            >
              <span>{isProcessing ? "Memproses" : "Kirim"}</span>
              <Send className="ml-1.5 h-3.5 w-3.5" />
            </FlameButton>
          </form>
        </div>
      </GlassCard>
    </div>
  );
}