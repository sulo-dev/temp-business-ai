// src/lib/rbac.ts
import type { AiActionType } from "@/store/types";

export type UserRole = "OWNER" | "ADMIN" | "MANAGER" | "STAF";

export const USER_ROLES: readonly UserRole[] = [
  "OWNER",
  "ADMIN",
  "MANAGER",
  "STAF",
] as const;

export const APP_MODULE_KEYS = [
  "dashboard",
  "ai-assistant",
  "pos",
  "sales",
  "inventory",
  "finance",
  "suppliers",
  "customers",
  "reports",
  "users",
  "settings",
] as const;

export type AppModuleKey = (typeof APP_MODULE_KEYS)[number];

export type LegacyModuleAlias = "overview";

export type UppercaseAppModule =
  | "DASHBOARD"
  | "AI_ASSISTANT"
  | "FINANCE"
  | "SALES"
  | "POS"
  | "INVENTORY"
  | "CUSTOMERS"
  | "SUPPLIERS"
  | "REPORTS"
  | "USERS"
  | "SETTINGS";

/** Mendukung penulisan module huruf kapital, alias lama ("overview"), maupun AppModuleKey */
export type AppModule = UppercaseAppModule | AppModuleKey | LegacyModuleAlias;

export type NavSection = "UTAMA" | "OPERASIONAL" | "MANAJEMEN" | "SISTEM";

/** Strategi arsitektur komponen halaman per modul */
export type ModuleComponentStrategy = "SHARED_VIEW" | "ROLE_SPECIFIC_PAGE";

export const MODULE_COMPONENT_STRATEGY: Record<
  AppModuleKey,
  ModuleComponentStrategy
> = {
  dashboard: "ROLE_SPECIFIC_PAGE", // owner/page.tsx, admin/page.tsx, manager/page.tsx, staf/page.tsx
  finance: "ROLE_SPECIFIC_PAGE", // owner/finance, admin/finance, manager/finance, staf/finance
  "ai-assistant": "SHARED_VIEW", // AiAssistantModuleView
  pos: "SHARED_VIEW", // PosModuleView
  sales: "SHARED_VIEW", // SalesModuleView
  inventory: "SHARED_VIEW", // InventoryModuleView
  suppliers: "SHARED_VIEW", // SuppliersModuleView
  customers: "SHARED_VIEW", // CustomersModuleView
  reports: "SHARED_VIEW", // ReportsModuleView
  users: "SHARED_VIEW", // UsersModuleView
  settings: "SHARED_VIEW", // SettingsModuleView
};

export interface NavMenuItem {
  key: AppModuleKey;
  label: string;
  href: string;
  icon:
    | "LayoutDashboard"
    | "ShoppingCart"
    | "ShoppingBag"
    | "Package"
    | "Wallet"
    | "Truck"
    | "Users"
    | "BarChart3"
    | "UserCog"
    | "Settings"
    | "Sparkles";
  section: NavSection;
  badge?: string;
}

export interface RoleMetadata {
  role: UserRole;
  label: string;
  shortTitle: string;
  authoritySummary: string;
  basePath: string;
  allowedModules: readonly AppModuleKey[];
  capabilities: readonly string[];
  restrictions: readonly string[];
}

export interface PosPermissionSet {
  /** Memproses transaksi penjualan Lunas maupun Tempo */
  canCheckout: boolean;
  /** Memberikan potongan harga/diskon manual (Rp) di kasir */
  canApplyManualDiscount: boolean;
  /** Mengubah status aktif/nonaktif PPN per transaksi */
  canOverrideTaxToggle: boolean;
  /** Melihat nilai HPP modal (WAC) pada riwayat transaksi POS & Sales */
  canSeeHppMargin: boolean;
  /** Membatalkan faktur (Void) dan mengembalikan stok ke gudang */
  canVoidInvoice: boolean;
  /** Memproses retur sebagian pada faktur penjualan */
  canPartialReturn: boolean;
}

export type PosAction = keyof PosPermissionSet;

export const POS_ROLE_PERMISSIONS: Record<UserRole, PosPermissionSet> = {
  OWNER: {
    canCheckout: true,
    canApplyManualDiscount: true,
    canOverrideTaxToggle: true,
    canSeeHppMargin: true,
    canVoidInvoice: true,
    canPartialReturn: true,
  },
  ADMIN: {
    canCheckout: true,
    canApplyManualDiscount: true,
    canOverrideTaxToggle: true,
    canSeeHppMargin: true,
    canVoidInvoice: true,
    canPartialReturn: true,
  },
  MANAGER: {
    canCheckout: true,
    canApplyManualDiscount: true,
    canOverrideTaxToggle: true,
    canSeeHppMargin: true,
    canVoidInvoice: true,
    canPartialReturn: true,
  },
  STAF: {
    canCheckout: true,
    canApplyManualDiscount: false,
    canOverrideTaxToggle: false,
    canSeeHppMargin: false,
    canVoidInvoice: false,
    canPartialReturn: true,
  },
};

export interface AiRolePermissions {
  canUseAssistant: boolean;
  /** Melihat Saldo Kas Terpusat & arus kas operasional */
  canSeeCentralCashBalance: boolean;
  /** Melihat Laba Bersih Akrual (khusus Owner) */
  canSeeNetProfit: boolean;
  /** Melihat Beban Operasional (OPEX) */
  canSeeOperatingExpenses: boolean;
  /** Melihat Harga Modal (HPP WAC) & Laba Kotor per SKU */
  canSeeCogsAndMargin: boolean;
  /** Melihat Piutang Pelanggan (AR) & membuat pengingat WA */
  canSeeCustomerReceivables: boolean;
  /** Melihat Utang Pemasok (AP) */
  canSeeSupplierPayables: boolean;
  /** Daftar aksi terstruktur yang diizinkan untuk dieksekusi oleh peran ini */
  allowedActionTypes: readonly AiActionType[];
  roleScopeLabel: string;
  restrictedTopicsNote: string;
}

export const AI_ROLE_PERMISSIONS: Record<UserRole, AiRolePermissions> = {
  OWNER: {
    canUseAssistant: true,
    canSeeCentralCashBalance: true,
    canSeeNetProfit: true,
    canSeeOperatingExpenses: true,
    canSeeCogsAndMargin: true,
    canSeeCustomerReceivables: true,
    canSeeSupplierPayables: true,
    allowedActionTypes: [
      "CREATE_DRAFT_PO",
      "CREATE_MULTI_PO",
      "RECORD_CASH_EXPENSE",
      "SETTLE_SPECIFIC_AR",
      "SETTLE_PAYABLE",
      "SEND_WA_REMINDER",
      "ADJUST_SELLING_PRICE",
      "STOCK_ADJUSTMENT",
    ],
    roleScopeLabel: "Executive Full-Access Co-Pilot",
    restrictedTopicsNote: "Tidak ada pembatasan data untuk peran Owner.",
  },
  ADMIN: {
    canUseAssistant: true,
    canSeeCentralCashBalance: true,
    canSeeNetProfit: false,
    canSeeOperatingExpenses: true,
    canSeeCogsAndMargin: true,
    canSeeCustomerReceivables: true,
    canSeeSupplierPayables: true,
    allowedActionTypes: [
      "CREATE_DRAFT_PO",
      "CREATE_MULTI_PO",
      "RECORD_CASH_EXPENSE",
      "SETTLE_SPECIFIC_AR",
      "SETTLE_PAYABLE",
      "SEND_WA_REMINDER",
      "STOCK_ADJUSTMENT",
    ],
    roleScopeLabel: "Cashflow, Settlement & Purchasing Co-Pilot",
    restrictedTopicsNote:
      "Laporan Laba Bersih Owner dan perubahan harga jual strategis dibatasi untuk peran Admin.",
  },
  MANAGER: {
    canUseAssistant: true,
    canSeeCentralCashBalance: false,
    canSeeNetProfit: false,
    canSeeOperatingExpenses: false,
    canSeeCogsAndMargin: true,
    canSeeCustomerReceivables: true,
    canSeeSupplierPayables: true,
    allowedActionTypes: [
      "CREATE_DRAFT_PO",
      "CREATE_MULTI_PO",
      "SEND_WA_REMINDER",
      "ADJUST_SELLING_PRICE",
      "STOCK_ADJUSTMENT",
    ],
    roleScopeLabel: "Operations, Margin & Inventory Co-Pilot",
    restrictedTopicsNote:
      "Saldo Kas Terpusat, Beban Operasional (OPEX), pelunasan kas AR/AP, dan Laba Bersih Owner dibatasi untuk peran Manager.",
  },
  STAF: {
    canUseAssistant: true,
    canSeeCentralCashBalance: false,
    canSeeNetProfit: false,
    canSeeOperatingExpenses: false,
    canSeeCogsAndMargin: false,
    canSeeCustomerReceivables: false,
    canSeeSupplierPayables: false,
    allowedActionTypes: ["STOCK_ADJUSTMENT"],
    roleScopeLabel: "Frontline POS & Warehouse SOP Assistant",
    restrictedTopicsNote:
      "Seluruh data keuangan (Saldo Kas, Laba Rugi, HPP Modal, Piutang/Utang, dan Beban) dikunci untuk peran Staf.",
  },
};

export const ROLE_METADATA: Record<UserRole, RoleMetadata> = {
  OWNER: {
    role: "OWNER",
    label: "Owner / Pemilik Bisnis",
    shortTitle: "Owner",
    authoritySummary: "Otoritas penuh atas keuangan, laba rugi, pajak, akun & AI",
    basePath: "/owner",
    allowedModules: [
      "dashboard",
      "ai-assistant",
      "pos",
      "sales",
      "inventory",
      "finance",
      "suppliers",
      "customers",
      "reports",
      "users",
      "settings",
    ],
    capabilities: [
      "Lihat Laba Bersih, OPEX & Arus Kas Pusat",
      "Kontrol Penuh POS & Sales (Diskon, Pajak & Void Faktur)",
      "Kelola Semua Akun User & Tarif Pajak PPN",
      "Ekspor Laporan Keuangan & Eksekusi Aksi AI",
    ],
    restrictions: [],
  },
  ADMIN: {
    role: "ADMIN",
    label: "Admin Keuangan & Operasional",
    shortTitle: "Admin",
    authoritySummary: "Pengelolaan kas, piutang/utang, pajak & akun operasional",
    basePath: "/admin",
    allowedModules: [
      "dashboard",
      "ai-assistant",
      "pos",
      "sales",
      "inventory",
      "finance",
      "suppliers",
      "customers",
      "reports",
      "users",
      "settings",
    ],
    capabilities: [
      "Catat Jurnal Kas Masuk/Keluar & Pelunasan Tempo",
      "Kontrol Penuh POS & Sales (Diskon, Pajak & Void Faktur)",
      "Kelola Akun Manager & Staf",
      "Ubah Profil Toko & Kop Struk Faktur",
    ],
    restrictions: ["Akun Owner/Admin & Tarif Pajak PPN terkunci"],
  },
  MANAGER: {
    role: "MANAGER",
    label: "Manager Toko & Gudang",
    shortTitle: "Manager",
    authoritySummary:
      "Supervisi POS & Sales, restock PO (HPP WAC), stock opname & performa SKU",
    basePath: "/manager",
    allowedModules: [
      "dashboard",
      "ai-assistant",
      "pos",
      "sales",
      "inventory",
      "finance",
      "suppliers",
      "customers",
      "reports",
      "users",
    ],
    capabilities: [
      "Supervisi POS & Sales (Diskon, Pajak, HPP & Void Faktur)",
      "Input Restock PO & Hitung Ulang HPP WAC",
      "Eksekusi Stock Opname & Tambah SKU Baru",
      "Pantau Arus Kas Harian (Baca-Saja), Performa SKU & Piutang",
    ],
    restrictions: ["Laba Bersih, OPEX, Kas Pusat & Settings dibatasi"],
  },
  STAF: {
    role: "STAF",
    label: "Staf Kasir & Gudang",
    shortTitle: "Staf",
    authoritySummary:
      "Transaksi kasir POS & penjualan harian, penerimaan barang & kontak pelanggan",
    basePath: "/staf",
    allowedModules: [
      "dashboard",
      "ai-assistant",
      "pos",
      "sales",
      "inventory",
      "customers",
    ],
    capabilities: [
      "Buat Transaksi Penjualan Kasir POS & Faktur (Lunas & Tempo)",
      "Catat Penerimaan Fisik Barang Masuk Gudang",
      "Cari & Daftarkan Kontak Pelanggan Baru",
      "Tanya Panduan Operasional ke AI Assistant",
    ],
    restrictions: [
      "Diskon manual, ubah PPN, Void faktur & HPP modal dibatasi",
    ],
  },
};

export const MODULE_DEFINITIONS: readonly Omit<NavMenuItem, "href">[] = [
  {
    key: "dashboard",
    label: "Ringkasan Bisnis",
    icon: "LayoutDashboard",
    section: "UTAMA",
  },
  {
    key: "ai-assistant",
    label: "AI Business Assistant",
    icon: "Sparkles",
    section: "UTAMA",
    badge: "AI",
  },
  {
    key: "pos",
    label: "Kasir POS",
    icon: "ShoppingCart",
    section: "OPERASIONAL",
    badge: "POS",
  },
  {
    key: "sales",
    label: "Sales Management",
    icon: "ShoppingBag",
    section: "OPERASIONAL",
  },
  {
    key: "inventory",
    label: "Inventori & Kartu Stok",
    icon: "Package",
    section: "OPERASIONAL",
  },
  {
    key: "finance",
    label: "Keuangan & Kas Pusat",
    icon: "Wallet",
    section: "OPERASIONAL",
  },
  {
    key: "suppliers",
    label: "Pemasok & Restock PO",
    icon: "Truck",
    section: "MANAJEMEN",
  },
  {
    key: "customers",
    label: "Pelanggan & Piutang",
    icon: "Users",
    section: "MANAJEMEN",
  },
  {
    key: "reports",
    label: "Laporan & Analitik",
    icon: "BarChart3",
    section: "MANAJEMEN",
  },
  {
    key: "users",
    label: "Manajemen Pengguna",
    icon: "UserCog",
    section: "SISTEM",
  },
  {
    key: "settings",
    label: "Pengaturan Bisnis",
    icon: "Settings",
    section: "SISTEM",
  },
];

const VALID_MODULE_SET = new Set<AppModuleKey>(APP_MODULE_KEYS);

function buildNavItemsForRole(role: UserRole): NavMenuItem[] {
  const meta = ROLE_METADATA[role];
  return MODULE_DEFINITIONS.filter((item) =>
    meta.allowedModules.includes(item.key)
  ).map((item) => {
    const resolvedLabel =
      item.key === "finance" && role === "MANAGER"
        ? "Pemantauan Keuangan"
        : item.label;

    return {
      ...item,
      label: resolvedLabel,
      href:
        item.key === "dashboard" ? meta.basePath : `${meta.basePath}/${item.key}`,
    };
  });
}

export const NAV_MENUS_BY_ROLE: Record<UserRole, NavMenuItem[]> = {
  OWNER: buildNavItemsForRole("OWNER"),
  ADMIN: buildNavItemsForRole("ADMIN"),
  MANAGER: buildNavItemsForRole("MANAGER"),
  STAF: buildNavItemsForRole("STAF"),
};

/** Type guard runtime untuk memvalidasi UserRole kapital eksak */
export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value)
  );
}

/** Menormalisasi input string role (mis. "owner" -> "OWNER") secara aman */
export function normalizeUserRole(value: unknown): UserRole | null {
  if (typeof value !== "string") return null;
  const upper = value.trim().toUpperCase();
  return isUserRole(upper) ? upper : null;
}

/** Mengambil set izin granular kasir POS & Sales berdasarkan peran */
export function getPosPermissions(role: UserRole): PosPermissionSet {
  return POS_ROLE_PERMISSIONS[role];
}

/** Memeriksa apakah peran tertentu diizinkan melakukan aksi spesifik di modul POS & Sales */
export function canPerformPosAction(role: UserRole, action: PosAction): boolean {
  return POS_ROLE_PERMISSIONS[role][action];
}

/** Mengambil matriks izin dan batasan data AI Assistant berdasarkan peran */
export function getAiPermissions(role: UserRole): AiRolePermissions {
  return AI_ROLE_PERMISSIONS[role];
}

/** Memeriksa apakah peran tertentu diizinkan mengeksekusi jenis aksi AI tertentu */
export function canExecuteAiAction(
  role: UserRole,
  actionType: AiActionType
): boolean {
  return AI_ROLE_PERMISSIONS[role].allowedActionTypes.includes(actionType);
}

/** Memeriksa apakah peran berhak melihat harga modal (HPP WAC) & valuasi aset */
export function canViewCostAndProfit(role: UserRole): boolean {
  return role !== "STAF";
}

/** Memeriksa apakah peran berhak melihat Laba Bersih Akrual, OPEX, & Saldo Kas Pusat */
export function canViewNetProfitAndCash(role: UserRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

/** Memeriksa apakah peran berhak mencatat jurnal kas & melunasi piutang/utang (AR/AP) */
export function canMutateFinance(role: UserRole): boolean {
  return role === "OWNER" || role === "ADMIN";
}

/** Memeriksa apakah peran berhak melihat saldo piutang pelanggan & mengirim Tagih WA */
export function canViewReceivables(role: UserRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "MANAGER";
}

/** Memeriksa apakah peran berhak menambah SKU, mengubah harga, dan mengeksekusi Stock Opname */
export function canManageInventoryMaster(role: UserRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "MANAGER";
}

/** Memeriksa apakah peran berhak mengelola data pemasok & membuat PO */
export function canManageSuppliers(role: UserRole): boolean {
  return role === "OWNER" || role === "ADMIN" || role === "MANAGER";
}

/** Memeriksa apakah peran berhak mengubah tarif pajak PPN & pengaturan kritis sistem */
export function canEditTaxAndCriticalSettings(role: UserRole): boolean {
  return role === "OWNER";
}

/** Mengambil label tampilan modul berdasarkan AppModuleKey */
export function getModuleLabel(module: AppModule): string {
  const key = normalizeModuleKey(module);
  return (
    MODULE_DEFINITIONS.find((m) => m.key === key)?.label ?? "Ringkasan Bisnis"
  );
}

/**
 * Menormalisasi nama modul (baik "AI_ASSISTANT", "SALES", maupun "sales") ke AppModuleKey.
 */
export function normalizeModuleKey(module: AppModule): AppModuleKey {
  const normalized = String(module).trim().toLowerCase().replace(/_/g, "-");
  if (normalized === "overview") return "dashboard";
  return VALID_MODULE_SET.has(normalized as AppModuleKey)
    ? (normalized as AppModuleKey)
    : "dashboard";
}

/**
 * Memeriksa apakah suatu role diizinkan mengakses modul tertentu.
 */
export function canAccessModule(role: UserRole, module: AppModule): boolean {
  const normalizedModule = normalizeModuleKey(module);
  return ROLE_METADATA[role].allowedModules.includes(normalizedModule);
}

export function resolveRoleFromPath(pathname: string): UserRole | null {
  const normalized = pathname.toLowerCase().trim();
  if (normalized === "/owner" || normalized.startsWith("/owner/")) return "OWNER";
  if (normalized === "/admin" || normalized.startsWith("/admin/")) return "ADMIN";
  if (normalized === "/manager" || normalized.startsWith("/manager/")) {
    return "MANAGER";
  }
  if (normalized === "/staf" || normalized.startsWith("/staf/")) return "STAF";
  return null;
}

export function extractModuleFromPath(pathname: string): AppModuleKey {
  const segments = pathname.split("/").filter(Boolean);
  const rawSubSegment = segments[1]?.toLowerCase().trim();

  if (!rawSubSegment || rawSubSegment === "overview") return "dashboard";

  return VALID_MODULE_SET.has(rawSubSegment as AppModuleKey)
    ? (rawSubSegment as AppModuleKey)
    : "dashboard";
}

export function canAccessPath(role: UserRole, pathname: string): boolean {
  const routeRole = resolveRoleFromPath(pathname);
  if (routeRole && routeRole !== role) {
    return false;
  }
  const moduleKey = extractModuleFromPath(pathname);
  return canAccessModule(role, moduleKey);
}

export function resolveSafeRouteOnRoleSwitch(
  currentPathname: string,
  targetRole: UserRole
): string {
  const targetMeta = ROLE_METADATA[targetRole];
  const currentModule = extractModuleFromPath(currentPathname);

  if (
    currentModule !== "dashboard" &&
    canAccessModule(targetRole, currentModule)
  ) {
    return `${targetMeta.basePath}/${currentModule}`;
  }

  return targetMeta.basePath;
}