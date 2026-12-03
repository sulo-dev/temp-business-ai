// src/lib/ai-context.ts
import {
  ROLE_METADATA,
  getAiPermissions,
  type AiRolePermissions,
  type UserRole,
} from "@/lib/rbac";
import type {
  AiActionType,
  ExtendedTransaction,
  KpiSummary,
  StockMovementLog,
} from "@/store/types";
import type {
  BusinessSettings,
  MockCustomer,
  MockProduct,
  MockSupplier,
  MockUser,
} from "@/data/initial-mock-data";

export interface AiSnapshotProductItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  sellingPrice: number;
  currentStock: number;
  minStock: number;
  isLowStock: boolean;
  /** Diisi hanya jika aiPermissions.canSeeCogsAndMargin === true */
  wacHpp?: number;
  grossMarginPerUnit?: number;
  grossMarginPercent?: number;
  stockAssetValue?: number;
}

export interface AiSnapshotInvoiceItem {
  id: string;
  refNumber: string;
  date: string;
  dueDate?: string;
  isOverdue: boolean;
  partyId?: string;
  partyName: string;
  partyPhone?: string;
  title: string;
  grandTotal: number;
  paymentStatus: ExtendedTransaction["paymentStatus"];
}

export interface AiSnapshotFinancialBlock {
  centralCashBalance?: number;
  totalRevenue?: number;
  totalCogs?: number;
  grossProfit?: number;
  operatingExpenses?: number;
  netProfit?: number;
  topExpenseCategories?: { category: string; total: number }[];
}

export interface AiBusinessSnapshot {
  generatedAtIso: string;
  referenceDateIso: string;
  businessProfile: {
    businessName: string;
    taxName: string;
    taxRate: number;
    taxDefaultEnabled: boolean;
  };
  actorContext: {
    userId: string;
    fullName: string;
    role: UserRole;
    roleLabel: string;
    scopeLabel: string;
    allowedActionTypes: readonly AiActionType[];
    restrictedTopicsNote: string;
  };
  inventorySummary: {
    totalActiveSku: number;
    criticalStockCount: number;
    outOfStockCount: number;
    totalInventoryValuation?: number;
    criticalProducts: AiSnapshotProductItem[];
    allActiveProducts: AiSnapshotProductItem[];
  };
  financialSummary: AiSnapshotFinancialBlock;
  receivablesSummary?: {
    totalActiveReceivables: number;
    unpaidInvoiceCount: number;
    overdueInvoiceCount: number;
    unpaidInvoices: AiSnapshotInvoiceItem[];
  };
  payablesSummary?: {
    totalActivePayables: number;
    unpaidPoCount: number;
    overduePoCount: number;
    unpaidPos: AiSnapshotInvoiceItem[];
    suppliers: {
      id: string;
      code: string;
      name: string;
      picName: string;
      phone: string;
      activePayableBalance: number;
    }[];
  };
  recentOperationalActivity: {
    recentStockMovements: {
      date: string;
      sku: string;
      productName: string;
      movementType: StockMovementLog["movementType"];
      quantityDelta: number;
      balanceAfter: number;
      reference: string;
    }[];
    recentSalesCount: number;
  };
}

export interface BuildAiSnapshotInput {
  routeRole: UserRole;
  activeUser: MockUser;
  settings: BusinessSettings;
  kpiSummary: KpiSummary;
  products: MockProduct[];
  customers: MockCustomer[];
  suppliers: MockSupplier[];
  transactions: ExtendedTransaction[];
  stockLogs: StockMovementLog[];
  /** Opsional: tanggal YYYY-MM-DD dari state klien agar aman dari prerender */
  referenceDateIso?: string;
}

export interface AiSmartPromptChip {
  id: string;
  label: string;
  prompt: string;
  badge?: string;
}

function resolveProductWacHpp(product: MockProduct): number {
  const candidate = product as MockProduct & {
    activeWacHpp?: number;
    wacHpp?: number;
    costPrice?: number;
    purchasePrice?: number;
  };
  if (typeof candidate.activeWacHpp === "number") return candidate.activeWacHpp;
  if (typeof candidate.wacHpp === "number") return candidate.wacHpp;
  if (typeof candidate.costPrice === "number") return candidate.costPrice;
  if (typeof candidate.purchasePrice === "number") return candidate.purchasePrice;
  return 0;
}

/**
 * Menyusun snapshot data bisnis real-time yang sudah disaring ketat sesuai RBAC.
 * Data sensitif (HPP, Kas Pusat, OPEX, Laba Bersih, AR/AP) tidak dimasukkan ke objek
 * apabila peran pengguna tidak memiliki izin aksesnya.
 */
export function buildAiBusinessSnapshot(
  input: BuildAiSnapshotInput
): AiBusinessSnapshot {
  const {
    routeRole,
    activeUser,
    settings,
    kpiSummary,
    products,
    customers,
    suppliers,
    transactions,
    stockLogs,
    referenceDateIso,
  } = input;

  const permissions: AiRolePermissions = getAiPermissions(routeRole);
  const roleMeta = ROLE_METADATA[routeRole];

  const hasValidRefDate =
    typeof referenceDateIso === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(referenceDateIso);

  const todayIso = hasValidRefDate
    ? referenceDateIso
    : new Date().toISOString().slice(0, 10);

  const generatedAtIso = hasValidRefDate
    ? `${referenceDateIso}T00:00:00.000Z`
    : new Date().toISOString();

  const isDateOverdue = (dueDate?: string): boolean =>
    Boolean(dueDate && dueDate.slice(0, 10) < todayIso);

  // 1. Inventaris Produk (Saring HPP WAC & Valuasi Aset untuk Staf)
  const activeProducts = products.filter((p) => p.status === "ACTIVE");
  const mappedProducts: AiSnapshotProductItem[] = activeProducts.map((p) => {
    const baseItem: AiSnapshotProductItem = {
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      unit: p.unit,
      sellingPrice: p.sellingPrice,
      currentStock: p.currentStock,
      minStock: p.minStock,
      isLowStock: p.currentStock <= p.minStock,
    };

    if (permissions.canSeeCogsAndMargin) {
      const hpp = resolveProductWacHpp(p);
      const marginPerUnit = p.sellingPrice - hpp;
      const marginPct =
        p.sellingPrice > 0
          ? Number(((marginPerUnit / p.sellingPrice) * 100).toFixed(1))
          : 0;

      baseItem.wacHpp = hpp;
      baseItem.grossMarginPerUnit = marginPerUnit;
      baseItem.grossMarginPercent = marginPct;
      baseItem.stockAssetValue = hpp * p.currentStock;
    }

    return baseItem;
  });

  const criticalProducts = mappedProducts.filter((p) => p.isLowStock);
  const outOfStockCount = mappedProducts.filter(
    (p) => p.currentStock <= 0
  ).length;
  const totalInventoryValuation = permissions.canSeeCogsAndMargin
    ? mappedProducts.reduce((sum, p) => sum + (p.stockAssetValue ?? 0), 0)
    : undefined;

  // 2. Ringkasan Keuangan Terfilter per Field RBAC
  const financialSummary: AiSnapshotFinancialBlock = {};

  if (permissions.canSeeCentralCashBalance) {
    financialSummary.centralCashBalance = kpiSummary.centralCashBalance;
  }

  if (permissions.canSeeCogsAndMargin) {
    financialSummary.totalRevenue = kpiSummary.totalRevenue;
    financialSummary.totalCogs = kpiSummary.totalCogs;
    financialSummary.grossProfit =
      kpiSummary.totalRevenue - kpiSummary.totalCogs;
  } else if (permissions.canSeeCentralCashBalance) {
    // Admin dapat melihat omzet penjualan tanpa eksposur total HPP / Laba Bersih Owner
    financialSummary.totalRevenue = kpiSummary.totalRevenue;
  }

  if (permissions.canSeeOperatingExpenses) {
    financialSummary.operatingExpenses = kpiSummary.operatingExpenses;

    const expenseByCat = new Map<string, number>();
    transactions
      .filter((tx) => tx.type === "EXPENSE" && tx.paymentStatus !== "VOID")
      .forEach((tx) => {
        expenseByCat.set(
          tx.category,
          (expenseByCat.get(tx.category) ?? 0) + tx.grandTotal
        );
      });

    financialSummary.topExpenseCategories = Array.from(expenseByCat.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }

  if (permissions.canSeeNetProfit) {
    financialSummary.netProfit = kpiSummary.netProfit;
  }

  // 3. Piutang Pelanggan (AR) — Diblokir untuk Staf
  let receivablesSummary: AiBusinessSnapshot["receivablesSummary"];
  if (permissions.canSeeCustomerReceivables) {
    const unpaidSales = transactions.filter(
      (tx) =>
        tx.type === "SALE" &&
        (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
    );

    const unpaidInvoices: AiSnapshotInvoiceItem[] = unpaidSales.map((tx) => {
      const cust = customers.find(
        (c) => c.id === tx.customerId || c.name === tx.partyName
      );
      return {
        id: tx.id,
        refNumber: tx.refNumber,
        date: tx.date,
        dueDate: tx.dueDate,
        isOverdue: isDateOverdue(tx.dueDate),
        partyId: cust?.id ?? tx.customerId,
        partyName: tx.partyName,
        partyPhone: cust?.phone,
        title: tx.title,
        grandTotal: tx.grandTotal,
        paymentStatus: tx.paymentStatus,
      };
    });

    const totalActiveReceivables = customers.reduce(
      (sum, c) => sum + c.activeReceivableBalance,
      0
    );

    receivablesSummary = {
      totalActiveReceivables,
      unpaidInvoiceCount: unpaidInvoices.length,
      overdueInvoiceCount: unpaidInvoices.filter((i) => i.isOverdue).length,
      unpaidInvoices,
    };
  }

  // 4. Utang Pemasok (AP) & Direktori Supplier — Diblokir untuk Staf
  let payablesSummary: AiBusinessSnapshot["payablesSummary"];
  if (permissions.canSeeSupplierPayables) {
    const unpaidPurchases = transactions.filter(
      (tx) =>
        tx.type === "PURCHASE" &&
        (tx.paymentStatus === "UNPAID" || tx.paymentStatus === "PARTIAL")
    );

    const unpaidPos: AiSnapshotInvoiceItem[] = unpaidPurchases.map((tx) => {
      const sup = suppliers.find(
        (s) => s.id === tx.supplierId || s.name === tx.partyName
      );
      return {
        id: tx.id,
        refNumber: tx.refNumber,
        date: tx.date,
        dueDate: tx.dueDate,
        isOverdue: isDateOverdue(tx.dueDate),
        partyId: sup?.id ?? tx.supplierId,
        partyName: tx.partyName,
        partyPhone: sup?.phone,
        title: tx.title,
        grandTotal: tx.grandTotal,
        paymentStatus: tx.paymentStatus,
      };
    });

    const totalActivePayables = suppliers.reduce(
      (sum, s) => sum + s.activePayableBalance,
      0
    );

    payablesSummary = {
      totalActivePayables,
      unpaidPoCount: unpaidPos.length,
      overduePoCount: unpaidPos.filter((p) => p.isOverdue).length,
      unpaidPos,
      suppliers: suppliers.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        picName: s.picName,
        phone: s.phone,
        activePayableBalance: s.activePayableBalance,
      })),
    };
  }

  // 5. Aktivitas Operasional Terbaru (Aman untuk Semua Peran)
  const validSalesCount = transactions.filter(
    (tx) => tx.type === "SALE" && tx.paymentStatus !== "VOID"
  ).length;

  const recentStockMovements = stockLogs.slice(0, 8).map((log) => ({
    date: log.date,
    sku: log.sku,
    productName: log.productName,
    movementType: log.movementType,
    quantityDelta: log.quantityDelta,
    balanceAfter: log.balanceAfter,
    reference: log.reference,
  }));

  return {
    generatedAtIso,
    referenceDateIso: todayIso,
    businessProfile: {
      businessName: settings.businessName,
      taxName: settings.taxName,
      taxRate: settings.taxRate,
      taxDefaultEnabled: settings.taxDefaultEnabled,
    },
    actorContext: {
      userId: activeUser.id,
      fullName: activeUser.fullName,
      role: routeRole,
      roleLabel: roleMeta.label,
      scopeLabel: permissions.roleScopeLabel,
      allowedActionTypes: permissions.allowedActionTypes,
      restrictedTopicsNote: permissions.restrictedTopicsNote,
    },
    inventorySummary: {
      totalActiveSku: mappedProducts.length,
      criticalStockCount: criticalProducts.length,
      outOfStockCount,
      ...(totalInventoryValuation !== undefined
        ? { totalInventoryValuation }
        : {}),
      criticalProducts,
      allActiveProducts: mappedProducts,
    },
    financialSummary,
    ...(receivablesSummary ? { receivablesSummary } : {}),
    ...(payablesSummary ? { payablesSummary } : {}),
    recentOperationalActivity: {
      recentStockMovements,
      recentSalesCount: validSalesCount,
    },
  };
}

/**
 * Memformat snapshot menjadi blok konteks terstruktur untuk System Instruction LLM.
 */
export function formatAiSnapshotForSystemPrompt(
  snapshot: AiBusinessSnapshot
): string {
  return [
    "### LIVE BUSINESS SNAPSHOT (TERFILTER RBAC)",
    `Tanggal Referensi: ${snapshot.referenceDateIso}`,
    `Pengguna Aktif: ${snapshot.actorContext.fullName} (${snapshot.actorContext.role} - ${snapshot.actorContext.scopeLabel})`,
    `Aksi Tool yang Diizinkan: ${snapshot.actorContext.allowedActionTypes.join(", ") || "TIDAK ADA"}`,
    `Batasan Akses Wajib: ${snapshot.actorContext.restrictedTopicsNote}`,
    "",
    "Data JSON Aktual:",
    JSON.stringify(snapshot, null, 2),
  ].join("\n");
}

/**
 * Menghasilkan chip pertanyaan/aksi cerdas berbasis kondisi store & izin peran aktif.
 */
export function buildDynamicAiPromptSuggestions(
  snapshot: AiBusinessSnapshot
): AiSmartPromptChip[] {
  const { actorContext, inventorySummary, receivablesSummary, payablesSummary } =
    snapshot;
  const allowed = new Set(actorContext.allowedActionTypes);
  const chips: AiSmartPromptChip[] = [];

  if (
    inventorySummary.criticalStockCount > 0 &&
    (allowed.has("CREATE_MULTI_PO") || allowed.has("CREATE_DRAFT_PO"))
  ) {
    chips.push({
      id: "restock-critical",
      badge: `${inventorySummary.criticalStockCount} SKU Kritis`,
      label: `Buatkan Draft PO restock untuk ${inventorySummary.criticalStockCount} stok menipis`,
      prompt: `Analisis ${inventorySummary.criticalStockCount} produk dengan stok kritis saat ini dan buatkan usulan Draft PO restock yang optimal.`,
    });
  }

  if (
    receivablesSummary &&
    receivablesSummary.unpaidInvoiceCount > 0 &&
    allowed.has("SEND_WA_REMINDER")
  ) {
    const overdueCount = receivablesSummary.overdueInvoiceCount;
    chips.push({
      id: "wa-receivables",
      badge: overdueCount > 0 ? `${overdueCount} Lewat Tempo` : "Piutang Aktif",
      label:
        overdueCount > 0
          ? `Siapkan penagihan WA untuk ${overdueCount} faktur lewat tempo`
          : "Tinjau piutang pelanggan aktif & siapkan pengingat WA",
      prompt:
        "Periksa daftar faktur piutang pelanggan yang belum lunas (prioritaskan yang lewat jatuh tempo) dan siapkan aksi penagihan WhatsApp.",
    });
  }

  if (
    payablesSummary &&
    payablesSummary.unpaidPoCount > 0 &&
    allowed.has("SETTLE_PAYABLE")
  ) {
    chips.push({
      id: "settle-ap",
      badge: `${payablesSummary.unpaidPoCount} Tagihan PO`,
      label: "Cek utang pemasok jatuh tempo & jadwalkan pelunasan",
      prompt:
        "Tampilkan ringkasan utang pemasok (AP) yang belum lunas beserta prioritas pelunasannya berdasarkan jatuh tempo.",
    });
  }

  if (allowed.has("ADJUST_SELLING_PRICE")) {
    chips.push({
      id: "margin-audit",
      badge: "Margin WAC",
      label: "Audit margin kotor SKU & simulasi penyesuaian harga",
      prompt:
        "Evaluasi margin laba kotor seluruh produk aktif berdasarkan HPP WAC saat ini dan rekomendasikan penyesuaian harga jual jika ada margin yang terlalu tipis.",
    });
  }

  if (allowed.has("RECORD_CASH_EXPENSE")) {
    chips.push({
      id: "cashflow-audit",
      badge: "Arus Kas",
      label: "Ringkas posisi kas operasional & pengeluaran terbesar",
      prompt:
        "Berikan ringkasan posisi likuiditas kas saat ini, kategori beban terbesar, dan saran efisiensi kas operasional.",
    });
  }

  if (actorContext.role === "STAF") {
    chips.push(
      {
        id: "staf-low-stock",
        badge: `${inventorySummary.criticalStockCount} SKU`,
        label: "Cek daftar produk stok menipis di rak kasir",
        prompt:
          "Produk apa saja yang stoknya sedang menipis atau habis saat ini agar saya bisa segera melapor ke Manager?",
      },
      {
        id: "staf-sop-receiving",
        badge: "SOP Gudang",
        label: "Panduan SOP penerimaan barang & selisih stok fisik",
        prompt:
          "Jelaskan langkah SOP saat menerima barang masuk di gudang dan cara melaporkan jika jumlah fisik berbeda dari surat jalan.",
      }
    );
  }

  return chips.slice(0, 4);
}