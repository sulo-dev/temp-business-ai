// src/components/layout/RolePortalShell.tsx
"use client";

import React, { useEffect, useState } from "react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Header } from "@/components/layout/Header";
import type { UserRole } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

export type RoleIconName =
  | "dashboard"
  | "ai"
  | "finance"
  | "sales"
  | "inventory"
  | "customers"
  | "suppliers"
  | "reports"
  | "users"
  | "settings";

export interface RoleNavItem {
  label: string;
  href: string;
  icon: RoleIconName;
  badge?: string;
}

interface RolePortalShellProps {
  role: UserRole;
  /** Dipertahankan sebagai opsional agar kompatibel dengan layout role yang sudah ada */
  roleTitle?: string;
  basePath?: string;
  navItems?: RoleNavItem[];
  children: React.ReactNode;
}

export function RolePortalShell({
  role,
  children,
}: RolePortalShellProps) {
  const { setActiveRole } = useBusinessStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sinkronkan state terpusat saat memasuki folder URL peran (/owner, /admin, /manager, /staf)
  useEffect(() => {
    setActiveRole(role);
  }, [role, setActiveRole]);

  return (
    <div className="flex min-h-screen w-full bg-slate-50/70">
      {/* Sidebar Navigasi Terpusat dari rbac.ts */}
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Area Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}