// src/app/admin/layout.tsx
"use client";

import React from "react";
import { RolePortalShell, type RoleNavItem } from "@/components/layout/RolePortalShell";

const ADMIN_NAV_ITEMS: RoleNavItem[] = [
  { label: "Dashboard Admin", href: "/admin", icon: "dashboard" },
  { label: "AI Business Assistant", href: "/admin/ai-assistant", icon: "ai", badge: "AI" },
  { label: "Kasir POS", href: "/admin/pos", icon: "sales", badge: "POS" },
  { label: "Financial Management", href: "/admin/finance", icon: "finance" },
  { label: "Sales Management", href: "/admin/sales", icon: "sales" },
  { label: "Inventory Management", href: "/admin/inventory", icon: "inventory" },
  { label: "Customer Management", href: "/admin/customers", icon: "customers" },
  { label: "Supplier Management", href: "/admin/suppliers", icon: "suppliers" },
  { label: "Reports & Analytics", href: "/admin/reports", icon: "reports" },
  { label: "User Management", href: "/admin/users", icon: "users" },
  { label: "Settings & Profil", href: "/admin/settings", icon: "settings" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RolePortalShell
      role="ADMIN"
      roleTitle="Admin • Operasional & Kas"
      basePath="/admin"
      navItems={ADMIN_NAV_ITEMS}
    >
      {children}
    </RolePortalShell>
  );
}