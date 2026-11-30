// src/components/ai/AiAssistantModuleView.tsx
"use client";

import React, { useMemo, useState } from "react";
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
import { ROLE_METADATA, type UserRole } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";
import { formatRupiah } from "@/lib/format";
import { AiReactiveOrb } from "./AiReactiveOrb";
import type { AiOrbState } from "./AiOrbFallback";
import {
  AiConfirmationCard,
  type AiProposedAction,
} from "./AiConfirmationCard";

interface ChatMessage {
  id: string;
  sender: "USER" | "AI";
  content: string;
  timestamp: string;
  sourceEngine?: "LLM" | "LOCAL";
  proposedAction?: AiProposedAction;
}

type EnginePreference = "AUTO" | "LOCAL_ONLY";

interface RolePromptConfig {
  greeting: string;
  allowedScopeLabels: string[];
  blockedScopeLabels: string[];
  quickPrompts: string[];
}

const ROLE_AI_CONFIG: Record<UserRole, RolePromptConfig> = {
  OWNER: {
    greeting:
      "Halo Owner! Saya terhubung penuh dengan kas terpusat, laba rugi bersih, pajak PPN, piutang/utang, dan valuasi HPP WAC. Setiap aksi yang Anda setujui akan langsung memperbarui data sistem.",
    allowedScopeLabels: [
      "Laba Bersih & Margin",
      "Saldo Kas & OPEX",
      "Piutang & Utang Tempo",
      "Valuasi Stok (HPP WAC)",
    ],
    blockedScopeLabels: [],
    quickPrompts: [
      "Ringkas posisi kas, laba bersih, dan piutang bulan ini",
      "Buat draf PO restock 25 unit untuk produk stok menipis",
      "Catat biaya operasional listrik & internet Rp 850.000",
    ],
  },
  ADMIN: {
    greeting:
      "Halo Admin! Saya siap membantu rekonsiliasi saldo kas pusat, pelunasan tagihan tempo (AR/AP), rekap pajak PPN, serta pencatatan jurnal operasional secara real-time.",
    allowedScopeLabels: [
      "Saldo Kas Terpusat",
      "Piutang (AR) & Utang (AP)",
      "Rekap Pajak PPN",
      "Jurnal Kas & Pelunasan",
    ],
    blockedScopeLabels: ["Ubah Tarif Pajak PPN", "Kelola Akun Owner"],
    quickPrompts: [
      "Cek total piutang pelanggan dan utang pemasok yang belum lunas",
      "Siapkan pelunasan piutang pelanggan jatuh tempo",
      "Catat pengeluaran administrasi kantor Rp 450.000",
    ],
  },
  MANAGER: {
    greeting:
      "Halo Manager! Konteks saya difokuskan pada performa omzet kotor toko, perputaran stok gudang, prioritas restock PO (HPP WAC), dan jadwal stock opname.",
    allowedScopeLabels: [
      "Omzet Penjualan Kotor",
      "Valuasi Stok & HPP WAC",
      "Prioritas Restock PO",
      "Piutang Pelanggan",
    ],
    blockedScopeLabels: ["Laba Bersih & OPEX", "Saldo Kas Terpusat"],
    quickPrompts: [
      "Produk mana saja yang menyentuh stok minimum dan perlu PO?",
      "Buat draf PO restock 25 unit untuk stok kritis",
      "Siapkan penyesuaian stock opname gudang hari ini",
    ],
  },
  STAF: {
    greeting:
      "Halo! Saya siap membantu pengecekan sisa stok rak untuk kasir POS, pencatatan penerimaan barang masuk gudang, dan pendaftaran kontak pelanggan baru.",
    allowedScopeLabels: [
      "Sisa Stok Rak & Harga Jual",
      "Penerimaan Barang Masuk",
      "Direktori Pelanggan POS",
    ],
    blockedScopeLabels: [
      "HPP Modal & Margin",
      "Laba Rugi & Kas Pusat",
      "Purchase Order Pemasok",
    ],
    quickPrompts: [
      "Cek daftar produk yang stoknya menipis di rak",
      "Catat penerimaan barang masuk gudang 20 unit",
      "Daftarkan pelanggan baru atas nama CV Mitra Sejahtera",
    ],
  },
};

export function AiAssistantModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    activeUser,
    settings,
    kpiSummary,
    products,
    customers,
    suppliers,
    executeAiAction,
  } = useBusinessStore();

  const roleMeta = ROLE_METADATA[routeRole];
  const aiConfig = ROLE_AI_CONFIG[routeRole];

  const [orbState, setOrbState] = useState<AiOrbState>("IDLE");
  const [inputValue, setInputValue] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [enginePreference, setEnginePreference] =
    useState<EnginePreference>("AUTO");
  const [activeEngineStatus, setActiveEngineStatus] = useState<
    "LLM" | "LOCAL"
  >("LOCAL");
  const [activeProviderName, setActiveProviderName] = useState<string | null>(
    null
  );

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome-msg",
      sender: "AI",
      content: aiConfig.greeting,
      timestamp: "Baru saja",
    },
  ]);

  // Snapshot terisolasi RBAC untuk tampilan lokal maupun payload API LLM
  const contextSnapshot = useMemo(() => {
    const activeProducts = products.filter((p) => p.status === "ACTIVE");
    const lowStock = activeProducts.filter(
      (p) => p.currentStock <= p.minStock
    );
    const totalReceivables = customers.reduce(
      (sum, c) => sum + c.activeReceivableBalance,
      0
    );
    const totalPayables = suppliers.reduce(
      (sum, s) => sum + s.activePayableBalance,
      0
    );
    const inventoryWacValue = products.reduce(
      (sum, p) => sum + p.currentStock * p.activeWacHpp,
      0
    );

    return {
      lowStock,
      totalReceivables,
      totalPayables,
      inventoryWacValue,
      centralCash:
        routeRole === "OWNER" || routeRole === "ADMIN"
          ? kpiSummary.centralCashBalance
          : null,
      netProfit:
        routeRole === "OWNER" || routeRole === "ADMIN"
          ? kpiSummary.netProfit
          : null,
      opex:
        routeRole === "OWNER" || routeRole === "ADMIN"
          ? kpiSummary.operatingExpenses
          : null,
    };
  }, [routeRole, products, customers, suppliers, kpiSummary]);

  // Susun payload konteks yang sudah disanitasi ketat sesuai hak akses routeRole
  const sanitizedApiContext = useMemo(() => {
    const canSeeHpp =
      routeRole === "OWNER" ||
      routeRole === "ADMIN" ||
      routeRole === "MANAGER";
    const canSeeFinance = routeRole === "OWNER" || routeRole === "ADMIN";

    const safeProducts = products
      .filter((p) => p.status === "ACTIVE")
      .map((p) => ({
        productId: p.id,
        sku: p.sku,
        name: p.name,
        unit: p.unit,
        currentStock: p.currentStock,
        minStock: p.minStock,
        sellingPrice: p.sellingPrice,
        ...(canSeeHpp ? { activeWacHpp: p.activeWacHpp } : {}),
      }));

    if (!canSeeHpp) {
      return {
        businessName: settings.businessName,
        products: safeProducts,
        customersCount: customers.length,
        customers: customers.slice(0, 10).map((c) => ({
          customerId: c.id,
          name: c.name,
        })),
      };
    }

    if (!canSeeFinance) {
      return {
        businessName: settings.businessName,
        totalGrossRevenue: kpiSummary.totalRevenue,
        inventoryWacValuation: contextSnapshot.inventoryWacValue,
        totalReceivables: contextSnapshot.totalReceivables,
        products: safeProducts,
      };
    }

    return {
      businessName: settings.businessName,
      taxName: settings.taxName,
      taxRate: settings.taxRate,
      centralCashBalance: kpiSummary.centralCashBalance,
      totalRevenue: kpiSummary.totalRevenue,
      totalCogs: kpiSummary.totalCogs,
      operatingExpenses: kpiSummary.operatingExpenses,
      netProfit: kpiSummary.netProfit,
      totalReceivables: contextSnapshot.totalReceivables,
      totalPayables: contextSnapshot.totalPayables,
      products: safeProducts,
      debtors: customers
        .filter((c) => c.activeReceivableBalance > 0)
        .map((c) => ({
          customerId: c.id,
          name: c.name,
          activeReceivableBalance: c.activeReceivableBalance,
        })),
    };
  }, [
    routeRole,
    products,
    customers,
    settings,
    kpiSummary,
    contextSnapshot,
  ]);

  // Mesin aturan lokal (Fallback deterministik jika API LLM tidak aktif/offline)
  const generateLocalFallbackReply = (
    promptText: string,
    nowTime: string
  ): ChatMessage => {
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
      q.includes("purchase order") ||
      q.includes("po ");

    if (asksProfitOrCash && (routeRole === "MANAGER" || routeRole === "STAF")) {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        sourceEngine: "LOCAL",
        content: `Akses ditolak oleh kebijakan RBAC: peran **${roleMeta.label}** tidak memiliki izin melihat rincian Laba Bersih, OPEX, maupun Saldo Kas Terpusat. Silakan hubungi Owner atau Admin Keuangan untuk laporan tersebut.`,
      };
    }

    if (asksHppOrPo && routeRole === "STAF") {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        sourceEngine: "LOCAL",
        content: `Akses dibatasi: peran **${roleMeta.shortTitle}** tidak dapat mengakses nilai HPP modal maupun pembuatan Purchase Order pemasok. Anda tetap dapat memeriksa ketersediaan jumlah fisik stok rak atau mencatat penerimaan barang masuk.`,
      };
    }

    if (
      (q.includes("biaya") ||
        q.includes("listrik") ||
        q.includes("pengeluaran") ||
        q.includes("opex")) &&
      (routeRole === "OWNER" || routeRole === "ADMIN")
    ) {
      const amountMatch = promptText.replace(/\./g, "").match(/\d{4,}/);
      const nominal = amountMatch ? Number(amountMatch[0]) : 850000;

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        sourceEngine: "LOCAL",
        content:
          "Saya telah menyiapkan draf pencatatan biaya operasional (OPEX) pada Buku Kas Pusat. Klik Setujui & Eksekusi untuk langsung memperbarui saldo kas:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "RECORD_OPEX",
          title: "Catat Jurnal Pengeluaran Operasional (OPEX)",
          targetModuleLabel: "Keuangan & Kas Pusat",
          summary: `Mengurangi saldo kas terpusat sebesar ${formatRupiah(nominal)} dan mencatatnya ke pos beban operasional bulan berjalan.`,
          impactFields: [
            { label: "Kategori Jurnal", value: "Beban Operasional (OPEX)" },
            { label: "Nominal Keluar", value: formatRupiah(nominal) },
            {
              label: "Estimasi Kas Setelahnya",
              value: formatRupiah((contextSnapshot.centralCash ?? 0) - nominal),
            },
            {
              label: "Otorisator",
              value: `${activeUser.fullName} (${routeRole})`,
            },
          ],
          allowedRoles: ["OWNER", "ADMIN"],
          status: "PENDING",
          payload: { nominal, note: promptText },
        },
      };
    }

    if (
      (q.includes("lunasi") || q.includes("pelunasan")) &&
      (routeRole === "OWNER" || routeRole === "ADMIN")
    ) {
      const debtor =
        customers.find((c) => c.activeReceivableBalance > 0) ?? customers[0];
      const settleAmount = debtor?.activeReceivableBalance ?? 0;

      if (!debtor || settleAmount <= 0) {
        return {
          id: `ai-${Date.now()}`,
          sender: "AI",
          timestamp: nowTime,
          sourceEngine: "LOCAL",
          content:
            "Seluruh tagihan piutang pelanggan saat ini sudah berstatus **LUNAS (Rp 0)**.",
        };
      }

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        sourceEngine: "LOCAL",
        content: `Ditemukan saldo piutang aktif atas nama **${debtor.name}**. Konfirmasi kartu di bawah untuk mencatat pelunasan penuh dan menambah kas pusat:`,
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "SETTLE_RECEIVABLE",
          title: "Pelunasan Piutang Pelanggan (AR)",
          targetModuleLabel: "Pelanggan & Keuangan",
          summary: `Menutup tagihan tempo ${debtor.name} dan menambah likuiditas kas masuk sebesar ${formatRupiah(settleAmount)}.`,
          impactFields: [
            { label: "Nama Pelanggan", value: debtor.name },
            { label: "Nominal Pelunasan", value: formatRupiah(settleAmount) },
            { label: "Sisa Piutang Baru", value: "Rp 0 (LUNAS)" },
            {
              label: "Dampak Kas Pusat",
              value: `+${formatRupiah(settleAmount)}`,
            },
          ],
          allowedRoles: ["OWNER", "ADMIN"],
          status: "PENDING",
          payload: { customerId: debtor.id, amount: settleAmount },
        },
      };
    }

    if (q.includes("po") || q.includes("restock")) {
      const targetSku = contextSnapshot.lowStock[0] ?? products[0];
      const qtyMatch = promptText.match(
        /\b(\d{1,4})\s*(unit|pcs|dus|box|pack)?\b/i
      );
      const restockQty = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 25;
      const unitCost = targetSku?.activeWacHpp || 50000;
      const estCost = unitCost * restockQty;

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        sourceEngine: "LOCAL",
        content: `SKU **${targetSku?.name ?? "Produk Utama"}** siap ditambahkan ke Purchase Order sebanyak **${restockQty} ${targetSku?.unit ?? "unit"}**. Eksekusi akan langsung menambah stok dan menghitung ulang HPP WAC:`,
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "DRAFT_RESTOCK_PO",
          title: "Eksekusi Purchase Order (Restock WAC)",
          targetModuleLabel: "Pemasok & Inventori",
          summary: `Menambah stok fisik ${targetSku?.name ?? "produk"} dan memperbarui kalkulasi HPP Weighted Average Cost.`,
          impactFields: [
            {
              label: "SKU Produk",
              value: `${targetSku?.sku ?? "SKU-01"} — ${targetSku?.name ?? "Produk"}`,
            },
            {
              label: "Kuantitas PO",
              value: `+${restockQty} ${targetSku?.unit ?? "unit"}`,
            },
            { label: "Estimasi Nilai PO", value: formatRupiah(estCost) },
            {
              label: "Proyeksi Stok Akhir",
              value: `${(targetSku?.currentStock ?? 0) + restockQty} ${targetSku?.unit ?? "unit"}`,
            },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER"],
          status: "PENDING",
          payload: {
            productId: targetSku?.id,
            qty: restockQty,
            unitCost,
          },
        },
      };
    }

    if (q.includes("opname") && routeRole !== "STAF") {
      const sampleSku = products[0];
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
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
          payload: { productId: sampleSku?.id, qty: 0 },
        },
      };
    }

    if (
      q.includes("penerimaan") ||
      q.includes("barang masuk") ||
      q.includes("terima barang")
    ) {
      const targetSku = contextSnapshot.lowStock[0] ?? products[0];
      const qtyMatch = promptText.match(/\b(\d{1,4})\b/);
      const inboundQty = qtyMatch ? Math.max(1, Number(qtyMatch[1])) : 20;

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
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
          payload: { productId: targetSku?.id, qty: inboundQty },
        },
      };
    }

    if (q.includes("pelanggan") || q.includes("daftarkan")) {
      const nameMatch = promptText.match(/atas nama\s+(.+)$/i);
      const extractedName = nameMatch
        ? nameMatch[1].replace(/[.!?]+$/, "").trim()
        : "CV Mitra Sejahtera";

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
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
            customerCategory: "Mitra Reguler",
          },
        },
      };
    }

    if (routeRole === "OWNER" || routeRole === "ADMIN") {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        sourceEngine: "LOCAL",
        content: `Ringkasan real-time **${settings.businessName}** (${roleMeta.shortTitle} View):\n• **Saldo Kas Terpusat:** ${formatRupiah(contextSnapshot.centralCash ?? 0)}\n• **Omzet Bulan Ini:** ${formatRupiah(kpiSummary.totalRevenue)} | **Laba Bersih:** ${formatRupiah(contextSnapshot.netProfit ?? 0)}\n• **Piutang Pelanggan (AR):** ${formatRupiah(contextSnapshot.totalReceivables)} | **Utang Pemasok (AP):** ${formatRupiah(contextSnapshot.totalPayables)}\n• **Peringatan Stok:** Terdapat **${contextSnapshot.lowStock.length} SKU** berada di batas stok minimum.`,
      };
    }

    if (routeRole === "MANAGER") {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        sourceEngine: "LOCAL",
        content: `Ringkasan Operasional & Gudang (${roleMeta.shortTitle} View):\n• **Omzet Penjualan Kotor:** ${formatRupiah(kpiSummary.totalRevenue)}\n• **Valuasi Aset Stok (HPP WAC):** ${formatRupiah(contextSnapshot.inventoryWacValue)}\n• **Prioritas Restock:** Terdapat **${contextSnapshot.lowStock.length} SKU** menyentuh stok minimum (${contextSnapshot.lowStock.map((s) => s.name).join(", ") || "semua aman"}).`,
      };
    }

    const lowNames =
      contextSnapshot.lowStock
        .map((s) => `${s.name} (sisa ${s.currentStock} ${s.unit})`)
        .join(", ") || "Semua stok rak dalam kondisi aman.";
    return {
      id: `ai-${Date.now()}`,
      sender: "AI",
      timestamp: nowTime,
      sourceEngine: "LOCAL",
      content: `Status Kesiapan Kasir & Rak (${roleMeta.shortTitle} View):\n• **Total Produk Siap Jual:** ${products.filter((p) => p.status === "ACTIVE").length} SKU aktif\n• **Info Stok Menipis:** ${lowNames}\n• **Pelanggan Terdaftar:** ${customers.length} kontak siap dipilih di layar POS.`,
    };
  };

  const handleSendMessage = async (customText?: string) => {
    const text = (customText ?? inputValue).trim();
    if (!text || isProcessing) return;

    const nowTime = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: "USER",
      content: text,
      timestamp: nowTime,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputValue("");
    setOrbState("THINKING");
    setIsProcessing(true);

    let finalReply: ChatMessage | null = null;

    if (enginePreference === "AUTO") {
      try {
        const res = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            history: nextHistory.map((m) => ({
              sender: m.sender,
              content: m.content,
            })),
            routeRole,
            actorName: activeUser.fullName,
            contextSnapshot: sanitizedApiContext,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data?.mode === "LLM" && typeof data.reply === "string") {
            setActiveEngineStatus("LLM");
            setActiveProviderName(data.provider ?? "LLM");
            finalReply = {
              id: `ai-llm-${Date.now()}`,
              sender: "AI",
              content: data.reply,
              timestamp: nowTime,
              sourceEngine: "LLM",
              proposedAction: data.proposedAction ?? undefined,
            };
          }
        }
      } catch {
        // Kegagalan jaringan otomatis ditangani oleh fallback lokal di bawah
      }
    }

    if (!finalReply) {
      setActiveEngineStatus("LOCAL");
      setActiveProviderName(null);
      finalReply = generateLocalFallbackReply(text, nowTime);
    }

    setMessages((prev) => [...prev, finalReply!]);
    setIsProcessing(false);
    setOrbState(finalReply.proposedAction ? "ACTION_READY" : "SPEAKING");

    setTimeout(() => {
      setOrbState((prev) => (prev === "ACTION_READY" ? "ACTION_READY" : "IDLE"));
    }, 2200);
  };

  const handleConfirmAction = (action: AiProposedAction) => {
    const result = executeAiAction(action);
    const nowTime = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    if (!result.success) {
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: "AI",
          timestamp: nowTime,
          content: `Eksekusi dibatalkan: ${result.message}`,
        },
      ]);
      setOrbState("IDLE");
      return;
    }

    setMessages((prev) => [
      ...prev.map((msg) =>
        msg.proposedAction?.id === action.id
          ? {
              ...msg,
              proposedAction: {
                ...msg.proposedAction,
                status: "CONFIRMED" as const,
                executionNote: result.message,
              },
            }
          : msg
      ),
      {
        id: `ai-done-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content: `Eksekusi berhasil: ${result.message}`,
      },
    ]);

    setOrbState("SPEAKING");
    setTimeout(() => setOrbState("IDLE"), 1600);
  };

  const handleRejectAction = (actionId: string) => {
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
  };

  const handleResetSession = () => {
    setOrbState("IDLE");
    setIsProcessing(false);
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: "AI",
        content: aiConfig.greeting,
        timestamp: "Baru saja",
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
            Terhubung langsung dengan state operasional untuk peran{" "}
            <strong className="text-sulo-navy">{roleMeta.label}</strong>.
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
            {aiConfig.allowedScopeLabels.map((label) => (
              <div
                key={label}
                className="flex items-center gap-2 text-sulo-navy/85"
              >
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                <span>{label}</span>
              </div>
            ))}
          </div>

          {aiConfig.blockedScopeLabels.length > 0 && (
            <div className="mt-4 space-y-2 border-t border-sulo-navy/10 pt-3">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/50">
                Terisolasi / Diblokir
              </p>
              {aiConfig.blockedScopeLabels.map((blocked) => (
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
        className="flex min-h-[560px] flex-col justify-between p-5 lg:col-span-8"
      >
        <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3.5">
          <div>
            <h2 className="text-sm font-extrabold text-sulo-navy sm:text-base">
              Konsol Analisis & Eksekusi Operasional
            </h2>
            <p className="text-[11px] text-sulo-navy/60">
              Persetujuan pada Kartu Konfirmasi langsung memperbarui kas, stok, atau pelanggan.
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

        <div className="my-4 max-h-[420px] flex-1 space-y-4 overflow-y-auto pr-1">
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
                  <div className="whitespace-pre-line">{msg.content}</div>

                  {msg.proposedAction && (
                    <AiConfirmationCard
                      action={msg.proposedAction}
                      routeRole={routeRole}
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
                        {msg.sourceEngine === "LLM" ? "LLM API" : "Local Engine"}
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
        </div>

        <div className="border-t border-sulo-navy/10 pt-3.5">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {aiConfig.quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={isProcessing}
                onClick={() => handleSendMessage(prompt)}
                className="rounded-full border border-sulo-navy/15 bg-white/85 px-3 py-1 text-[11px] font-semibold text-sulo-navy transition hover:border-sulo-flame/50 hover:bg-sulo-flame/[0.06] hover:text-sulo-flame disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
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