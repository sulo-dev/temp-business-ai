// src/lib/rbac.ts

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
  "inventory",
  "finance",
  "suppliers",
  "customers",
  "reports",
  "users",
  "settings",
] as const;

export type AppModuleKey = (typeof APP_MODULE_KEYS)[number];

export type LegacyModuleAlias = "sales" | "overview";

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

/** Mendukung penulisan module huruf kapital, alias lama ("sales"/"overview"), maupun AppModuleKey */
export type AppModule = UppercaseAppModule | AppModuleKey | LegacyModuleAlias;

export type NavSection = "UTAMA" | "OPERASIONAL" | "MANAJEMEN" | "SISTEM";

export interface NavMenuItem {
  key: AppModuleKey;
  label: string;
  href: string;
  icon:
    | "LayoutDashboard"
    | "ShoppingCart"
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
  /** Melihat nilai HPP modal (WAC) pada riwayat transaksi POS */
  canSeeHppMargin: boolean;
  /** Membatalkan faktur (Void) dan mengembalikan stok ke gudang */
  canVoidInvoice: boolean;
}

export type PosAction = keyof PosPermissionSet;

export const POS_ROLE_PERMISSIONS: Record<UserRole, PosPermissionSet> = {
  OWNER: {
    canCheckout: true,
    canApplyManualDiscount: true,
    canOverrideTaxToggle: true,
    canSeeHppMargin: true,
    canVoidInvoice: true,
  },
  ADMIN: {
    canCheckout: true,
    canApplyManualDiscount: true,
    canOverrideTaxToggle: true,
    canSeeHppMargin: true,
    canVoidInvoice: true,
  },
  MANAGER: {
    canCheckout: true,
    canApplyManualDiscount: true,
    canOverrideTaxToggle: true,
    canSeeHppMargin: true,
    canVoidInvoice: true,
  },
  STAF: {
    canCheckout: true,
    canApplyManualDiscount: false,
    canOverrideTaxToggle: false,
    canSeeHppMargin: false,
    canVoidInvoice: false,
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
      "Kontrol Penuh Kasir POS (Diskon, Pajak & Void Faktur)",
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
      "Kontrol Penuh Kasir POS (Diskon, Pajak & Void Faktur)",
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
      "Supervisi POS, restock PO (HPP WAC), stock opname & performa SKU",
    basePath: "/manager",
    allowedModules: [
      "dashboard",
      "ai-assistant",
      "pos",
      "inventory",
      "suppliers",
      "customers",
      "reports",
      "users",
    ],
    capabilities: [
      "Supervisi Kasir POS (Diskon, Pajak, HPP & Void Faktur)",
      "Input Restock PO & Hitung Ulang HPP WAC",
      "Eksekusi Stock Opname & Tambah SKU Baru",
      "Pantau Omzet Kotor, Performa SKU & Piutang",
    ],
    restrictions: ["Laba Bersih, OPEX, Kas Pusat & Settings dibatasi"],
  },
  STAF: {
    role: "STAF",
    label: "Staf Kasir & Gudang",
    shortTitle: "Staf",
    authoritySummary:
      "Transaksi kasir POS harian, penerimaan barang & kontak pelanggan",
    basePath: "/staf",
    allowedModules: [
      "dashboard",
      "ai-assistant",
      "pos",
      "inventory",
      "customers",
    ],
    capabilities: [
      "Buat Transaksi Penjualan Kasir POS (Lunas & Tempo)",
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
    label: "Kasir & Penjualan (POS)",
    icon: "ShoppingCart",
    section: "OPERASIONAL",
    badge: "POS",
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
  ).map((item) => ({
    ...item,
    href: item.key === "dashboard" ? meta.basePath : `${meta.basePath}/${item.key}`,
  }));
}

export const NAV_MENUS_BY_ROLE: Record<UserRole, NavMenuItem[]> = {
  OWNER: buildNavItemsForRole("OWNER"),
  ADMIN: buildNavItemsForRole("ADMIN"),
  MANAGER: buildNavItemsForRole("MANAGER"),
  STAF: buildNavItemsForRole("STAF"),
};

/** Type guard runtime untuk memvalidasi input role (misalnya dari payload API atau URL) */
export function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    (USER_ROLES as readonly string[]).includes(value.trim().toUpperCase())
  );
}

/** Mengambil set izin granular kasir POS berdasarkan peran */
export function getPosPermissions(role: UserRole): PosPermissionSet {
  return POS_ROLE_PERMISSIONS[role];
}

/** Memeriksa apakah peran tertentu diizinkan melakukan aksi spesifik di modul POS */
export function canPerformPosAction(role: UserRole, action: PosAction): boolean {
  return POS_ROLE_PERMISSIONS[role][action];
}

/** Memeriksa apakah peran berhak melihat harga modal (HPP WAC) & margin laba */
export function canViewCostAndProfit(role: UserRole): boolean {
  return role !== "STAF";
}

/** Mengambil label tampilan modul berdasarkan AppModuleKey */
export function getModuleLabel(module: AppModule): string {
  const key = normalizeModuleKey(module);
  return (
    MODULE_DEFINITIONS.find((m) => m.key === key)?.label ?? "Ringkasan Bisnis"
  );
}

/**
 * Menormalisasi nama modul (baik "AI_ASSISTANT", "SALES", maupun "ai-assistant") ke AppModuleKey.
 */
export function normalizeModuleKey(module: AppModule): AppModuleKey {
  const normalized = String(module).trim().toLowerCase().replace(/_/g, "-");
  if (normalized === "overview") return "dashboard";
  if (normalized === "sales") return "pos";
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
  if (rawSubSegment === "sales") return "pos";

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