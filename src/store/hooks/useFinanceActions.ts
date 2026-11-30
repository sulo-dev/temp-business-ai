// src/store/hooks/useFinanceActions.ts
"use client";

import { useCallback, useState } from "react";
import { INITIAL_SETTINGS, type BusinessSettings } from "@/data/initial-mock-data";
import type { UpdateSettingsInput } from "../types";

export function useFinanceActions() {
  const [settings, setSettings] = useState<BusinessSettings>(INITIAL_SETTINGS);

  // Memulihkan state pengaturan bisnis & saldo kas dari localStorage atau Reset Data Demo
  const hydrateFinance = useCallback((nextSettings: BusinessSettings) => {
    setSettings(nextSettings);
  }, []);

  const adjustCashBalance = useCallback((delta: number): void => {
    setSettings((prev) => ({
      ...prev,
      centralCashBalance: prev.centralCashBalance + delta,
    }));
  }, []);

  const updateSettings = useCallback((input: UpdateSettingsInput): void => {
    if (!input.businessName.trim()) {
      throw new Error("Nama bisnis wajib diisi.");
    }
    setSettings((prev) => ({
      ...prev,
      businessName: input.businessName.trim(),
      address: input.address.trim() || "-",
      phone: input.phone.trim() || "-",
      npwp: input.npwp.trim() || "-",
      taxName: input.taxName.trim().toUpperCase() || "PPN",
      taxRate: Math.min(100, Math.max(0, input.taxRate)),
      taxDefaultEnabled: input.taxDefaultEnabled,
    }));
  }, []);

  return {
    settings,
    setSettings,
    adjustCashBalance,
    updateSettings,
    hydrateFinance,
  };
}