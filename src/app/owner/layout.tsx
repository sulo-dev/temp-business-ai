// src/app/owner/layout.tsx
"use client";

import React from "react";
import { RolePortalShell, type RoleNavItem } from "@/components/layout/RolePortalShell";

const OWNER_NAV_ITEMS: RoleNavItem[] = [
  { label: "Dashboard Eksekutif", href: "/owner", icon: "dashboard" },
  { label: "AI Business Assistant", href: "/owner/ai-assistant", icon: "ai", badge: "AI" },
  { label: "Kasir POS", href: "/owner/pos", icon: "sales", badge: "POS" },
  { label: "Financial Management", href: "/owner/finance", icon: "finance" },
  { label: "Sales Management", href: "/owner/sales", icon: "sales" },
  { label: "Inventory Management", href: "/owner/inventory", icon: "inventory" },
  { label: "Customer Management", href: "/owner/customers", icon: "customers" },
  { label: "Supplier Management", href: "/owner/suppliers", icon: "suppliers" },
  { label: "Reports & Analytics", href: "/owner/reports", icon: "reports" },
  { label: "User Management", href: "/owner/users", icon: "users" },
  { label: "Settings & Pajak", href: "/owner/settings", icon: "settings" },
];

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <RolePortalShell
      role="OWNER"
      roleTitle="Owner • Full Control"
      basePath="/owner"
      navItems={OWNER_NAV_ITEMS}
    >
      {children}
    </RolePortalShell>
  );
}