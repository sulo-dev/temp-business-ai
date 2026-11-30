// src/data/initial-mock-data.ts
import type { UserRole } from "@/lib/rbac";

export interface MockUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  avatarInitials: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface BusinessSettings {
  businessName: string;
  address: string;
  phone: string;
  npwp: string;
  taxName: string;
  taxRate: number;
  taxDefaultEnabled: boolean;
  centralCashBalance: number;
}

export interface MockProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  sellingPrice: number;
  activeWacHpp: number;
  currentStock: number;
  minStock: number;
  status: "ACTIVE" | "ARCHIVED";
}

export interface MockCustomer {
  id: string;
  code: string;
  name: string;
  phone: string;
  address: string;
  totalTransactionAmount: number;
  activeReceivableBalance: number;
}

export interface MockSupplier {
  id: string;
  code: string;
  name: string;
  picName: string;
  phone: string;
  address: string;
  activePayableBalance: number;
}

export interface MockTransaction {
  id: string;
  refNumber: string;
  type: "SALE" | "EXPENSE" | "INCOME" | "PURCHASE";
  category: string;
  title: string;
  partyName: string;
  netAmount: number; // Nilai bersih sebelum pajak (untuk kalkulasi Laba Akrual)
  taxAmount: number;
  grandTotal: number; // Total uang dibayar/ditagih
  totalCogs: number; // HPP historis yang dikunci (khusus SALE)
  paymentTerm: "LUNAS" | "TEMPO";
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID" | "VOID";
  paymentMethod: "Tunai" | "Transfer Bank" | "QRIS" | "Tempo";
  dueDate?: string;
  date: string;
  createdByUserId: string;
}

export interface ChartPoint {
  label: string;
  sales: number;
  netProfit: number;
}

export const MOCK_USERS_BY_ROLE: Record<UserRole, MockUser> = {
  OWNER: {
    id: "usr-01",
    fullName: "Muhammad Reza",
    email: "reza@sulobusiness.id",
    role: "OWNER",
    avatarInitials: "MR",
    status: "ACTIVE",
  },
  ADMIN: {
    id: "usr-02",
    fullName: "Nadia Putri",
    email: "nadia@sulobusiness.id",
    role: "ADMIN",
    avatarInitials: "NP",
    status: "ACTIVE",
  },
  MANAGER: {
    id: "usr-03",
    fullName: "Fajar Pratama",
    email: "fajar@sulobusiness.id",
    role: "MANAGER",
    avatarInitials: "FP",
    status: "ACTIVE",
  },
  STAF: {
    id: "usr-04",
    fullName: "Rina Oktaviani",
    email: "rina@sulobusiness.id",
    role: "STAF",
    avatarInitials: "RO",
    status: "ACTIVE",
  },
};

export const INITIAL_USERS: MockUser[] = Object.values(MOCK_USERS_BY_ROLE);

export const INITIAL_SETTINGS: BusinessSettings = {
  businessName: "Sulo Kopi & Roastery",
  address: "Jl. Poros Rappang - Makassar No. 42, Sidrap",
  phone: "0812-4455-8899",
  npwp: "09.452.118.4-805.000",
  taxName: "PPN",
  taxRate: 11,
  taxDefaultEnabled: false,
  centralCashBalance: 62110000,
};

export const INITIAL_PRODUCTS: MockProduct[] = [
  {
    id: "prd-01",
    sku: "SKU-KOP-001",
    name: "Kopi Arabika Toraja 250g",
    category: "Biji Kopi",
    unit: "pcs",
    sellingPrice: 85000,
    activeWacHpp: 52000,
    currentStock: 8,
    minStock: 10, // Menyentuh batas minimum -> memicu peringatan otomatis
    status: "ACTIVE",
  },
  {
    id: "prd-02",
    sku: "SKU-KOP-002",
    name: "Kopi Susu Gula Aren 250ml",
    category: "Minuman Siap Saji",
    unit: "botol",
    sellingPrice: 18000,
    activeWacHpp: 8500,
    currentStock: 42,
    minStock: 15,
    status: "ACTIVE",
  },
  {
    id: "prd-03",
    sku: "SKU-KOP-003",
    name: "Kopi Susu Gula Aren 1L",
    category: "Minuman Siap Saji",
    unit: "botol",
    sellingPrice: 62000,
    activeWacHpp: 29000,
    currentStock: 5,
    minStock: 8, // Menyentuh batas minimum -> memicu peringatan otomatis
    status: "ACTIVE",
  },
  {
    id: "prd-04",
    sku: "SKU-BKU-001",
    name: "Gula Aren Organik Cair 1kg",
    category: "Bahan Baku",
    unit: "pouch",
    sellingPrice: 38000,
    activeWacHpp: 24000,
    currentStock: 26,
    minStock: 10,
    status: "ACTIVE",
  },
];

export const INITIAL_CUSTOMERS: MockCustomer[] = [
  {
    id: "cus-01",
    code: "CUS-0001",
    name: "Kafe Senja Makassar",
    phone: "0811-2233-4455",
    address: "Jl. Boulevard Panakkukang, Makassar",
    totalTransactionAmount: 14850000,
    activeReceivableBalance: 930000,
  },
  {
    id: "cus-02",
    code: "CUS-0002",
    name: "Kedai Ruang Teduh",
    phone: "0852-9988-7766",
    address: "Jl. Andi Makkasau, Parepare",
    totalTransactionAmount: 8420000,
    activeReceivableBalance: 0,
  },
];

export const INITIAL_SUPPLIERS: MockSupplier[] = [
  {
    id: "sup-01",
    code: "SUP-0001",
    name: "Roastery Toraja Maju",
    picName: "Hendra Wijaya",
    phone: "0813-5566-7788",
    address: "Jl. Poros Rantepao No. 42, Toraja Utara",
    activePayableBalance: 1650000,
  },
  {
    id: "sup-02",
    code: "SUP-0002",
    name: "CV Sumber Manis Nusantara",
    picName: "Siti Rahma",
    phone: "0821-3344-5566",
    address: "Jl. Perintis Kemerdekaan Km. 12, Makassar",
    activePayableBalance: 0,
  },
];

export const INITIAL_TRANSACTIONS: MockTransaction[] = [
  {
    id: "tx-01",
    refNumber: "INV-20261129-018",
    type: "SALE",
    category: "Penjualan",
    title: "3x Kopi Arabika Toraja 250g, 5x Kopi Susu 250ml",
    partyName: "Pelanggan Umum",
    netAmount: 345000,
    taxAmount: 0,
    grandTotal: 345000,
    totalCogs: 198500,
    paymentTerm: "LUNAS",
    paymentStatus: "PAID",
    paymentMethod: "QRIS",
    date: "2026-11-29T11:45:00",
    createdByUserId: "usr-04",
  },
  {
    id: "tx-02",
    refNumber: "INV-20261129-017",
    type: "SALE",
    category: "Penjualan",
    title: "15x Kopi Susu Gula Aren 1L",
    partyName: "Kafe Senja Makassar",
    netAmount: 930000,
    taxAmount: 0,
    grandTotal: 930000,
    totalCogs: 435000,
    paymentTerm: "TEMPO",
    paymentStatus: "UNPAID",
    paymentMethod: "Tempo",
    dueDate: "2026-12-06",
    date: "2026-11-29T10:15:00",
    createdByUserId: "usr-04",
  },
  {
    id: "tx-03",
    refNumber: "FIN-20261129-004",
    type: "EXPENSE",
    category: "Listrik & Air",
    title: "Pembayaran Tagihan Listrik & Internet Outlet",
    partyName: "PLN & IndiHome",
    netAmount: 685000,
    taxAmount: 0,
    grandTotal: 685000,
    totalCogs: 0,
    paymentTerm: "LUNAS",
    paymentStatus: "PAID",
    paymentMethod: "Transfer Bank",
    date: "2026-11-29T09:10:00",
    createdByUserId: "usr-02",
  },
  {
    id: "tx-04",
    refNumber: "PO-20261128-009",
    type: "PURCHASE",
    category: "Pembelian Stok",
    title: "Restock 20 pouch Gula Aren Organik Cair 1kg",
    partyName: "CV Sumber Manis Nusantara",
    netAmount: 480000,
    taxAmount: 0,
    grandTotal: 480000,
    totalCogs: 0,
    paymentTerm: "LUNAS",
    paymentStatus: "PAID",
    paymentMethod: "Tunai",
    date: "2026-11-28T16:20:00",
    createdByUserId: "usr-03",
  },
];

export const MOCK_WEEKLY_CHART: ChartPoint[] = [
  { label: "Sen", sales: 5400000, netProfit: 1850000 },
  { label: "Sel", sales: 6200000, netProfit: 2140000 },
  { label: "Rab", sales: 5850000, netProfit: 1990000 },
  { label: "Kam", sales: 7400000, netProfit: 2680000 },
  { label: "Jum", sales: 8100000, netProfit: 2950000 },
  { label: "Sab", sales: 9200000, netProfit: 3410000 },
  { label: "Min", sales: 6100000, netProfit: 1800000 },
];