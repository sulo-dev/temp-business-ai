// src/store/persistence.ts
import type { UserRole } from "@/lib/rbac";
import type {
  BusinessSettings,
  MockCustomer,
  MockProduct,
  MockSupplier,
  MockUser,
} from "@/data/initial-mock-data";
import type { ExtendedTransaction, StockMovementLog } from "./types";

export const SULO_STORAGE_KEY = "sulo_business_os_state_v1";

export interface SuloPersistedSnapshot {
  version: 1;
  updatedAt: string;
  activeRole: UserRole;
  settings: BusinessSettings;
  users: MockUser[];
  products: MockProduct[];
  stockLogs: StockMovementLog[];
  customers: MockCustomer[];
  suppliers: MockSupplier[];
  transactions: ExtendedTransaction[];
}

export function loadPersistedStore(): SuloPersistedSnapshot | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = window.localStorage.getItem(SULO_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<SuloPersistedSnapshot>;
    if (
      parsed.version !== 1 ||
      !parsed.settings ||
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.customers) ||
      !Array.isArray(parsed.transactions)
    ) {
      return null;
    }

    return parsed as SuloPersistedSnapshot;
  } catch (error) {
    console.warn("[SULO Store] Gagal membaca localStorage:", error);
    return null;
  }
}

export function savePersistedStore(
  snapshot: Omit<SuloPersistedSnapshot, "version" | "updatedAt">
): void {
  if (typeof window === "undefined") return;

  try {
    const payload: SuloPersistedSnapshot = {
      version: 1,
      updatedAt: new Date().toISOString(),
      ...snapshot,
    };
    window.localStorage.setItem(SULO_STORAGE_KEY, JSON.stringify(payload));
  } catch (error) {
    console.warn("[SULO Store] Gagal menyimpan ke localStorage:", error);
  }
}

export function clearPersistedStore(): void {
  if (typeof window === "undefined") return;

  try {
    window.localStorage.removeItem(SULO_STORAGE_KEY);
  } catch (error) {
    console.warn("[SULO Store] Gagal menghapus localStorage:", error);
  }
}