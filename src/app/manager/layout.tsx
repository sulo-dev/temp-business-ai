// src/app/manager/layout.tsx
"use client";

import React from "react";
import { RolePortalShell, type RoleNavItem } from "@/components/layout/RolePortalShell";

const MANAGER_NAV_ITEMS: RoleNavItem[] = [
  { label: "Dashboard Manager", href: "/manager", icon: "dashboard" },
  { label: "AI Business Assistant", href: "/manager/ai-assistant", icon: "ai", badge: "AI" },
  { label: "Pemantauan Kas (Baca)", href: "/manager/finance", icon: "finance" },
  { label: "Kasir POS", href: "/manager/pos", icon: "sales", badge: "POS" },
  { label: "Sales Management", href: "/manager/sales", icon: "sales" },
  { label: "Inventory & Opname", href: "/manager/inventory", icon: "inventory" },
  { label: "Customer Management", href: "/manager/customers", icon: "customers" },
  { label: "Supplier & Restock", href: "/manager/suppliers", icon: "suppliers" },
  { label: "Reports & Analytics", href: "/manager/reports", icon: "reports" },
  { label: "Log Aktivitas Staf", href: "/manager/users", icon: "users" },
];

export default function ManagerLayout({ children }: { children: React.ReactNode }) {
  return (
    <RolePortalShell
      role="MANAGER"
      roleTitle="Manager • Pengawas"
      basePath="/manager"
      navItems={MANAGER_NAV_ITEMS}
    >
      {children}
    </RolePortalShell>
  );
}