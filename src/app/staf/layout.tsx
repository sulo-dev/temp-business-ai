// src/app/staf/layout.tsx
"use client";

import React from "react";
import { RolePortalShell, type RoleNavItem } from "@/components/layout/RolePortalShell";

const STAF_NAV_ITEMS: RoleNavItem[] = [
  { label: "Dashboard Kasir", href: "/staf", icon: "dashboard" },
  { label: "AI Kasir & Stok", href: "/staf/ai-assistant", icon: "ai", badge: "AI" },
  { label: "Kasir POS", href: "/staf/pos", icon: "sales", badge: "POS" },
  { label: "Sales Management", href: "/staf/sales", icon: "sales" },
  { label: "Cek Stok Barang", href: "/staf/inventory", icon: "inventory" },
  { label: "Data Pelanggan", href: "/staf/customers", icon: "customers" },
];

export default function StafLayout({ children }: { children: React.ReactNode }) {
  return (
    <RolePortalShell
      role="STAF"
      roleTitle="Staf • Kasir & Gudang"
      basePath="/staf"
      navItems={STAF_NAV_ITEMS}
    >
      {children}
    </RolePortalShell>
  );
}