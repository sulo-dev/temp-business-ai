// src/lib/rbac.ts

export type UserRole = "OWNER" | "ADMIN" | "MANAGER" | "STAF";

export const USER_ROLES: readonly UserRole[] = [
  "OWNER",
  "ADMIN",
  "MANAGER",
  "STAF",
] as const;

export type AppModuleKey =
  | "dashboard"
  | "pos"
  | "sales"
  | "inventory"
  | "finance"
  | "suppliers"
  | "customers"
  | "reports"
  | "users"
  | "settings"
  | "ai-assistant";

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

/** Mendukung penulisan module huruf kapital (NAV_ITEMS lama) maupun huruf kecil */
export type AppModule = UppercaseAppModule | AppModuleKey | "overview";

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
      "Void Faktur POS & Pelunasan Piutang/Utang",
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
      "Lihat Laporan Laba Rugi, PPN & Valuasi Stok",
      "Kelola Akun Manager & Staf",
      "Ubah Profil Toko & Kop Struk Faktur",
    ],
    restrictions: [
      "Akun Owner/Admin & Tarif Pajak PPN terkunci",
    ],
  },
  MANAGER: {
    role: "MANAGER",
    label: "Manager Toko & Gudang",
    shortTitle: "Manager",
    authoritySummary: "Supervisi POS, restock PO (HPP WAC), stock opname & performa SKU",
    basePath: "/manager",
    allowedModules: [
      "dashboard",
      "ai-assistant",
      "pos",
      "sales",
      "inventory",
      "suppliers",
      "customers",
      "reports",
      "users",
    ],
    capabilities: [
      "Input Restock PO & Hitung Ulang HPP WAC",
      "Eksekusi Stock Opname & Tambah SKU Baru",
      "Pantau Omzet Kotor, Performa SKU & Piutang",
      "Lihat Daftar Tim Operasional (Baca-Saja)",
    ],
    restrictions: [
      "Laba Bersih, OPEX, Kas Pusat & Settings dibatasi",
    ],
  },
  STAF: {
    role: "STAF",
    label: "Staf Kasir & Gudang",
    shortTitle: "Staf",
    authoritySummary: "Transaksi kasir POS harian, penerimaan barang & kontak pelanggan",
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
      "Buat Transaksi Penjualan Kasir (POS)",
      "Catat Penerimaan Fisik Barang Masuk Gudang",
      "Cari & Daftarkan Kontak Pelanggan Baru",
      "Tanya Panduan Operasional ke AI Assistant",
    ],
    restrictions: [
      "HPP Modal, Laba Rugi, Kas & Pembelian PO disembunyikan",
    ],
  },
};

const ALL_MODULE_DEFINITIONS: readonly Omit<NavMenuItem, "href">[] = [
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

function buildNavItemsForRole(role: UserRole): NavMenuItem[] {
  const meta = ROLE_METADATA[role];
  return ALL_MODULE_DEFINITIONS.filter((item) =>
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

/**
 * Menormalisasi nama modul (baik "AI_ASSISTANT", "SALES", maupun "ai-assistant") ke AppModuleKey.
 */
function normalizeModuleKey(module: AppModule): AppModuleKey {
  const normalized = String(module).toLowerCase().replace(/_/g, "-");
  if (normalized === "overview") return "dashboard";
  if (normalized === "sales") return "pos";
  return normalized as AppModuleKey;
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
  if (normalized === "/manager" || normalized.startsWith("/manager/")) return "MANAGER";
  if (normalized === "/staf" || normalized.startsWith("/staf/")) return "STAF";
  return null;
}

export function extractModuleFromPath(pathname: string): AppModuleKey {
  const segments = pathname.split("/").filter(Boolean);
  const subSegment = segments[1] as AppModuleKey | undefined;
  if (!subSegment) return "dashboard";
  if (subSegment === "sales") return "pos";

  const validKeys = ALL_MODULE_DEFINITIONS.map((m) => m.key);
  return validKeys.includes(subSegment) ? subSegment : "dashboard";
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