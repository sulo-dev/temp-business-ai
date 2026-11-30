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
  proposedAction?: AiProposedAction;
}

interface RolePromptConfig {
  greeting: string;
  allowedScopeLabels: string[];
  blockedScopeLabels: string[];
  quickPrompts: string[];
}

const ROLE_AI_CONFIG: Record<UserRole, RolePromptConfig> = {
  OWNER: {
    greeting:
      "Halo Owner! Saya terhubung penuh dengan kas terpusat, laba rugi bersih, pajak PPN, piutang/utang, dan valuasi HPP WAC. Apa yang ingin Anda analisis atau eksekusi hari ini?",
    allowedScopeLabels: [
      "Laba Bersih & Margin",
      "Saldo Kas & OPEX",
      "Piutang & Utang Tempo",
      "Valuasi Stok (HPP WAC)",
    ],
    blockedScopeLabels: [],
    quickPrompts: [
      "Ringkas posisi kas, laba bersih, dan piutang bulan ini",
      "Buat draf PO restock untuk produk stok menipis",
      "Catat biaya operasional listrik & internet Rp 850.000",
    ],
  },
  ADMIN: {
    greeting:
      "Halo Admin! Saya siap membantu rekonsiliasi saldo kas pusat, pelunasan tagihan tempo (AR/AP), rekap pajak PPN, serta pencatatan jurnal operasional.",
    allowedScopeLabels: [
      "Saldo Kas Terpusat",
      "Piutang (AR) & Utang (AP)",
      "Rekap Pajak PPN",
      "Jurnal Kas & Pelunasan",
    ],
    blockedScopeLabels: [
      "Ubah Tarif Pajak PPN",
      "Kelola Akun Owner",
    ],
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
    blockedScopeLabels: [
      "Laba Bersih & OPEX",
      "Saldo Kas Terpusat",
    ],
    quickPrompts: [
      "Produk mana saja yang menyentuh stok minimum dan perlu PO?",
      "Buat draf PO restock otomatis untuk stok kritis",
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
  const store = useBusinessStore();
  const { activeUser, settings, kpiSummary, products, customers, suppliers } = store;

  const roleMeta = ROLE_METADATA[routeRole];
  const aiConfig = ROLE_AI_CONFIG[routeRole];

  const [orbState, setOrbState] = useState<AiOrbState>("IDLE");
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome-msg",
      sender: "AI",
      content: aiConfig.greeting,
      timestamp: "Baru saja",
    },
  ]);

  // Metrik terisolasi sesuai matriks RBAC
  const contextSnapshot = useMemo(() => {
    const lowStock = products.filter(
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
    const inventoryWacValue = products.reduce(
      (sum, p) => sum + p.currentStock * p.activeWacHpp,
      0
    );

    return {
      lowStock,
      totalReceivables,
      totalPayables,
      inventoryWacValue,
      // Sensitif: hanya dibaca bila role diizinkan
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

  const generateAssistantReply = (promptText: string): ChatMessage => {
    const q = promptText.toLowerCase();
    const nowTime = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    // 1. Penjaga Kebijakan RBAC untuk pertanyaan finansial sensitif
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
        content: `Akses ditolak oleh kebijakan RBAC: peran **${roleMeta.label}** tidak memiliki izin melihat rincian Laba Bersih, OPEX, maupun Saldo Kas Terpusat. Silakan hubungi Owner atau Admin Keuangan untuk laporan tersebut.`,
      };
    }

    if (asksHppOrPo && routeRole === "STAF") {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content: `Akses dibatasi: peran **${roleMeta.shortTitle}** tidak dapat mengakses nilai HPP modal maupun pembuatan Purchase Order pemasok. Anda tetap dapat memeriksa ketersediaan jumlah fisik stok rak atau mencatat penerimaan barang masuk.`,
      };
    }

    // 2. Usulan Aksi: Catat Biaya Operasional (OWNER / ADMIN)
    if (
      (q.includes("biaya") || q.includes("listrik") || q.includes("pengeluaran") || q.includes("opex")) &&
      (routeRole === "OWNER" || routeRole === "ADMIN")
    ) {
      const amountMatch = promptText.replace(/\./g, "").match(/\d{4,}/);
      const nominal = amountMatch ? Number(amountMatch[0]) : 850000;

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content:
          "Saya telah menyiapkan draf pencatatan biaya operasional (OPEX) pada Buku Kas Pusat. Silakan tinjau rincian dampaknya sebelum dieksekusi:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "RECORD_OPEX",
          title: "Catat Jurnal Pengeluaran Operasional (OPEX)",
          targetModuleLabel: "Keuangan & Kas Pusat",
          summary: `Mengurangi saldo kas terpusat sebesar ${formatRupiah(nominal)} dan mencatatnya ke pos beban operasional bulan berjalan.`,
          impactFields: [
            { label: "Kategori Jurnal", value: "Beban Operasional (OPEX)" },
            { label: "Nominal Keluar", value: formatRupiah(nominal) },
            { label: "Metode Kas", value: "Transfer / Kas Operasional" },
            { label: "Otorisator", value: `${activeUser.fullName} (${routeRole})` },
          ],
          allowedRoles: ["OWNER", "ADMIN"],
          status: "PENDING",
          payload: { nominal },
        },
      };
    }

    // 3. Usulan Aksi: Pelunasan Piutang Pelanggan (OWNER / ADMIN)
    if (
      (q.includes("lunasi") || q.includes("pelunasan")) &&
      (routeRole === "OWNER" || routeRole === "ADMIN")
    ) {
      const debtor =
        customers.find((c) => c.activeReceivableBalance > 0) ?? customers[0];
      const settleAmount = debtor?.activeReceivableBalance || 1500000;

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content: `Ditemukan saldo piutang aktif atas nama **${debtor?.name ?? "Pelanggan Tempo"}**. Konfirmasi kartu di bawah untuk mencatat pelunasan penuh:`,
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "SETTLE_RECEIVABLE",
          title: "Pelunasan Piutang Pelanggan (AR)",
          targetModuleLabel: "Pelanggan & Keuangan",
          summary: `Menutup tagihan tempo ${debtor?.name ?? "Pelanggan"} dan menambah likuiditas kas masuk sebesar ${formatRupiah(settleAmount)}.`,
          impactFields: [
            { label: "Nama Pelanggan", value: debtor?.name ?? "Pelanggan Mitra" },
            { label: "Nominal Pelunasan", value: formatRupiah(settleAmount) },
            { label: "Status Tagihan Baru", value: "LUNAS (PAID)" },
            { label: "Dampak Kas Pusat", value: `+${formatRupiah(settleAmount)}` },
          ],
          allowedRoles: ["OWNER", "ADMIN"],
          status: "PENDING",
          payload: { amount: settleAmount },
        },
      };
    }

    // 4. Usulan Aksi: Buat Draf PO Restock (OWNER / ADMIN / MANAGER)
    if (q.includes("po") || q.includes("restock")) {
      const targetSku = contextSnapshot.lowStock[0] ?? products[0];
      const restockQty = 25;
      const estCost = (targetSku?.activeWacHpp || 50000) * restockQty;

      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content: `Berdasarkan pemantauan batas minimum gudang, SKU **${targetSku?.name ?? "Produk Utama"}** direkomendasikan untuk segera di-restock sebanyak **${restockQty} ${targetSku?.unit ?? "unit"}**.`,
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "DRAFT_RESTOCK_PO",
          title: "Buat Draf Purchase Order (Restock WAC)",
          targetModuleLabel: "Pemasok & Inventori",
          summary: `Menambah pesanan pembelian ke pemasok utama dan menjadwalkan kalkulasi ulang HPP Weighted Average Cost saat barang diterima.`,
          impactFields: [
            { label: "SKU Produk", value: `${targetSku?.sku ?? "SKU-01"} — ${targetSku?.name ?? "Produk"}` },
            { label: "Kuantitas PO", value: `${restockQty} ${targetSku?.unit ?? "unit"}` },
            { label: "Estimasi Nilai PO", value: formatRupiah(estCost) },
            { label: "Sisa Stok Saat Ini", value: `${targetSku?.currentStock ?? 0} ${targetSku?.unit ?? "unit"}` },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER"],
          status: "PENDING",
          payload: { qty: restockQty },
        },
      };
    }

    // 5. Usulan Aksi: Stock Opname (OWNER / ADMIN / MANAGER)
    if (q.includes("opname") && routeRole !== "STAF") {
      const sampleSku = products[0];
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content:
          "Saya telah menyiapkan lembar penyesuaian Stock Opname untuk verifikasi fisik gudang hari ini:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "STOCK_OPNAME_ADJUST",
          title: "Verifikasi & Penyesuaian Stock Opname",
          targetModuleLabel: "Inventori & Kartu Stok",
          summary: `Mencatat berita acara audit stok fisik untuk ${sampleSku?.name ?? "produk gudang"} ke dalam Kartu Stok.`,
          impactFields: [
            { label: "Produk Audit", value: sampleSku?.name ?? "Produk Gudang" },
            { label: "Stok Sistem", value: `${sampleSku?.currentStock ?? 0} ${sampleSku?.unit ?? "unit"}` },
            { label: "Selisih Audit", value: "0 (Sesuai Fisik)" },
            { label: "Auditor", value: `${activeUser.fullName} (${routeRole})` },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER"],
          status: "PENDING",
        },
      };
    }

    // 6. Usulan Aksi: Penerimaan Barang Masuk (STAF & semua role)
    if (q.includes("penerimaan") || q.includes("barang masuk") || q.includes("terima barang")) {
      const targetSku = products[0];
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content:
          "Form pencatatan fisik barang masuk siap dikonfirmasi. Nilai HPP modal tetap disembunyikan sesuai standar operasional gudang:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "INBOUND_RECEIVING",
          title: "Catat Penerimaan Fisik Barang Masuk",
          targetModuleLabel: "Inventori & Kartu Stok",
          summary: `Menambahkan +20 ${targetSku?.unit ?? "unit"} stok fisik untuk ${targetSku?.name ?? "produk"} ke rak penyimpanan.`,
          impactFields: [
            { label: "SKU & Produk", value: `${targetSku?.sku ?? "SKU-01"} — ${targetSku?.name ?? "Produk"}` },
            { label: "Jumlah Diterima", value: `+20 ${targetSku?.unit ?? "unit"}` },
            { label: "Stok Sebelumnya", value: `${targetSku?.currentStock ?? 0} ${targetSku?.unit ?? "unit"}` },
            { label: "Petugas Penerima", value: activeUser.fullName },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER", "STAF"],
          status: "PENDING",
        },
      };
    }

    // 7. Usulan Aksi: Registrasi Pelanggan Baru (Semua Role)
    if (q.includes("pelanggan") || q.includes("daftarkan")) {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content:
          "Draf kontak pelanggan baru siap ditambahkan ke direktori kasir POS:",
        proposedAction: {
          id: `act-${Date.now()}`,
          type: "REGISTER_CUSTOMER",
          title: "Daftarkan Pelanggan Baru ke Direktori POS",
          targetModuleLabel: "Pelanggan & Kasir POS",
          summary:
            "Menambahkan profil mitra baru agar dapat dipilih langsung saat transaksi kasir POS.",
          impactFields: [
            { label: "Nama Pelanggan", value: "CV Mitra Sejahtera" },
            { label: "Kategori", value: "Mitra Grosir / Reguler" },
            { label: "Saldo Piutang Awal", value: "Rp 0" },
            { label: "Didaftarkan Oleh", value: `${activeUser.fullName} (${routeRole})` },
          ],
          allowedRoles: ["OWNER", "ADMIN", "MANAGER", "STAF"],
          status: "PENDING",
        },
      };
    }

    // 8. Jawaban Analisis Data Kontekstual per Role
    if (routeRole === "OWNER" || routeRole === "ADMIN") {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content: `Ringkasan real-time **${settings.businessName}** (${roleMeta.shortTitle} View):\n• **Saldo Kas Terpusat:** ${formatRupiah(contextSnapshot.centralCash ?? 0)}\n• **Omzet Bulan Ini:** ${formatRupiah(kpiSummary.totalRevenue)} | **Laba Bersih:** ${formatRupiah(contextSnapshot.netProfit ?? 0)}\n• **Piutang Pelanggan (AR):** ${formatRupiah(contextSnapshot.totalReceivables)} | **Utang Pemasok (AP):** ${formatRupiah(contextSnapshot.totalPayables)}\n• **Peringatan Stok:** Terdapat **${contextSnapshot.lowStock.length} SKU** berada di batas stok minimum.`,
      };
    }

    if (routeRole === "MANAGER") {
      return {
        id: `ai-${Date.now()}`,
        sender: "AI",
        timestamp: nowTime,
        content: `Ringkasan Operasional & Gudang (${roleMeta.shortTitle} View):\n• **Omzet Penjualan Kotor:** ${formatRupiah(kpiSummary.totalRevenue)}\n• **Valuasi Aset Stok (HPP WAC):** ${formatRupiah(contextSnapshot.inventoryWacValue)}\n• **Prioritas Restock:** Terdapat **${contextSnapshot.lowStock.length} SKU** menyentuh stok minimum (${contextSnapshot.lowStock.map((s) => s.name).join(", ") || "semua aman"}).`,
      };
    }

    // STAF response
    const lowNames =
      contextSnapshot.lowStock.map((s) => `${s.name} (sisa ${s.currentStock} ${s.unit})`).join(", ") ||
      "Semua stok rak dalam kondisi aman.";
    return {
      id: `ai-${Date.now()}`,
      sender: "AI",
      timestamp: nowTime,
      content: `Status Kesiapan Kasir & Rak (${roleMeta.shortTitle} View):\n• **Total Produk Siap Jual:** ${products.filter((p) => p.status === "ACTIVE").length} SKU aktif\n• **Info Stok Menipis:** ${lowNames}\n• **Pelanggan Terdaftar:** ${customers.length} kontak siap dipilih di layar POS.`,
    };
  };

  const handleSendMessage = (customText?: string) => {
    const text = (customText ?? inputValue).trim();
    if (!text) return;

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

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setOrbState("THINKING");

    setTimeout(() => {
      const reply = generateAssistantReply(text);
      setMessages((prev) => [...prev, reply]);
      setOrbState(reply.proposedAction ? "ACTION_READY" : "SPEAKING");

      setTimeout(() => {
        setOrbState((prev) => (prev === "ACTION_READY" ? "ACTION_READY" : "IDLE"));
      }, 2200);
    }, 550);
  };

  const handleConfirmAction = (action: AiProposedAction) => {
    if (!action.allowedRoles.includes(routeRole)) return;

    setMessages((prev) =>
      prev.map((msg) =>
        msg.proposedAction?.id === action.id
          ? {
              ...msg,
              proposedAction: { ...msg.proposedAction, status: "CONFIRMED" },
            }
          : msg
      )
    );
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
            Asisten cerdas dengan pagar keamanan konteks otomatis untuk peran{" "}
            <strong className="text-sulo-navy">{roleMeta.label}</strong>.
          </p>
        </GlassCard>

        {/* Pagar Konteks Data & Eksekusi Aksi */}
        <GlassCard variant="operational" className="p-5 text-xs">
          <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-2.5">
            <span className="font-extrabold text-sulo-navy">
              Cakupan Konteks AI ({routeRole})
            </span>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
              RBAC Active
            </span>
          </div>

          <div className="mt-3 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/50">
              Data & Aksi Diizinkan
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
            <div className="mt-4 border-t border-sulo-navy/10 pt-3 space-y-2">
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
        {/* Header Chat */}
        <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3.5">
          <div>
            <h2 className="text-sm font-extrabold text-sulo-navy sm:text-base">
              Konsol Analisis & Eksekusi Operasional
            </h2>
            <p className="text-[11px] text-sulo-navy/60">
              Setiap perubahan data transaksi wajib melalui persetujuan pada Kartu Konfirmasi.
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

        {/* Daftar Pesan */}
        <div className="my-4 flex-1 space-y-4 overflow-y-auto pr-1 max-h-[420px]">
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
                  {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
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

                  <p
                    className={`mt-1.5 text-[10px] ${
                      isUser ? "text-white/60 text-right" : "text-sulo-navy/45"
                    }`}
                  >
                    {msg.timestamp}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Prompt Cepat & Input Form */}
        <div className="border-t border-sulo-navy/10 pt-3.5">
          <div className="mb-2.5 flex flex-wrap gap-1.5">
            {aiConfig.quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                className="rounded-full border border-sulo-navy/15 bg-white/85 px-3 py-1 text-[11px] font-semibold text-sulo-navy transition hover:border-sulo-flame/50 hover:bg-sulo-flame/[0.06] hover:text-sulo-flame"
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
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={`Tanyakan analisis atau instruksikan aksi sebagai ${roleMeta.shortTitle}...`}
              className="flex-1 rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs font-medium text-sulo-navy placeholder:text-sulo-navy/45 focus:border-sulo-flame focus:outline-none"
            />
            <FlameButton
              type="submit"
              variant="primary"
              size="md"
              disabled={!inputValue.trim()}
            >
              <span>Kirim</span>
              <Send className="ml-1.5 h-3.5 w-3.5" />
            </FlameButton>
          </form>
        </div>
      </GlassCard>
    </div>
  );
}