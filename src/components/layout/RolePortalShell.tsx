// src/components/layout/RolePortalShell.tsx
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Sparkles,
  Wallet,
  ShoppingBag,
  Boxes,
  Users,
  Truck,
  BarChart3,
  ShieldCheck,
  Settings,
  Bell,
  Menu,
  X,
  LogOut,
} from "lucide-react";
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
  roleTitle: string;
  basePath: string;
  navItems: RoleNavItem[];
  children: React.ReactNode;
}

const ICON_MAP: Record<RoleIconName, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  ai: Sparkles,
  finance: Wallet,
  sales: ShoppingBag,
  inventory: Boxes,
  customers: Users,
  suppliers: Truck,
  reports: BarChart3,
  users: ShieldCheck,
  settings: Settings,
};

export function RolePortalShell({
  role,
  roleTitle,
  basePath,
  navItems,
  children,
}: RolePortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeUser, setActiveRole, settings, notifications } = useBusinessStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sinkronkan state terpusat dengan folder URL peran yang sedang diakses
  useEffect(() => {
    setActiveRole(role);
  }, [role, setActiveRole]);

  const highPriorityAlerts = notifications.filter(
    (n) => n.priority === "HIGH"
  ).length;

  const handleSwitchPortal = (targetRole: UserRole) => {
    setActiveRole(targetRole);
    router.push(`/${targetRole.toLowerCase()}`);
  };

  return (
    <div className="flex min-h-screen w-full">
      {/* Sidebar Desktop Khusus Role (Glass Tier 1) */}
      <aside className="glass-tier-1 sticky top-0 hidden h-screen w-72 shrink-0 flex-col justify-between border-r p-4 lg:flex">
        <div className="space-y-6">
          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="bg-flame-gradient shadow-flame-cta flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white">
              S
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-sulo-navy">
                Sulo Business AI
              </p>
              <p className="truncate text-xs font-semibold text-sulo-flame">
                {roleTitle}
              </p>
            </div>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = ICON_MAP[item.icon];
              const isActive =
                item.href === basePath
                  ? pathname === basePath
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-sulo-navy/75 hover:bg-sulo-navy/5 hover:text-sulo-navy"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`active-nav-${role}`}
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="bg-flame-gradient shadow-flame-cta absolute inset-0 rounded-2xl"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 shrink-0 ${
                      isActive
                        ? "text-white"
                        : item.icon === "ai"
                        ? "text-sulo-flame"
                        : "text-sulo-navy/70"
                    }`}
                  />
                  <span className="relative z-10 truncate">{item.label}</span>
                  {item.badge && !isActive && (
                    <span className="relative z-10 ml-auto rounded-full bg-sulo-amber/25 px-2 py-0.5 text-[10px] font-bold text-sulo-navy">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Kartu Akun Aktif & Keluar Portal */}
        <div className="space-y-2">
          <div className="rounded-2xl border border-sulo-navy/10 bg-white/80 p-3">
            <div className="flex items-center gap-3">
              <div className="bg-navy-glass flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white">
                {activeUser.avatarInitials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-sulo-navy">
                  {activeUser.fullName}
                </p>
                <p className="truncate text-[11px] text-sulo-navy/60">
                  {settings.businessName}
                </p>
              </div>
            </div>
          </div>

          <Link
            href="/"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-sulo-navy/15 bg-white/60 py-2 text-xs font-semibold text-sulo-navy/80 transition hover:bg-white hover:text-sulo-flame"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Ganti Portal Role</span>
          </Link>
        </div>
      </aside>

      {/* Area Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-tier-1 sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sulo-navy/15 bg-white/80 text-sulo-navy lg:hidden"
              aria-label="Buka menu"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="flex items-center gap-2">
              <span className="rounded-lg bg-sulo-navy px-2.5 py-1 text-[11px] font-bold tracking-wide text-white">
                FOLDER: {basePath}
              </span>
              <span className="hidden text-xs font-medium text-sulo-navy/65 sm:inline">
                {settings.businessName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-2xl border border-sulo-navy/15 bg-white/85 px-3 py-1.5 text-xs">
              <span className="hidden font-medium text-sulo-navy/60 md:inline">
                Pindah Folder Role:
              </span>
              <select
                value={role}
                onChange={(e) => handleSwitchPortal(e.target.value as UserRole)}
                className="bg-transparent font-bold text-sulo-navy focus:outline-none"
                aria-label="Pindah folder role"
              >
                <option value="OWNER">/owner (Owner)</option>
                <option value="ADMIN">/admin (Admin)</option>
                <option value="MANAGER">/manager (Manager)</option>
                <option value="STAF">/staf (Staf)</option>
              </select>
            </div>

            <Link
              href={`${basePath}/inventory`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-sulo-navy/10 bg-white/80 text-sulo-navy transition hover:border-sulo-tangerine/50"
              title="Peringatan Stok & Bisnis"
            >
              <Bell className="h-4 w-4" />
              {highPriorityAlerts > 0 && (
                <span className="bg-sulo-flame absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-white">
                  {highPriorityAlerts}
                </span>
              )}
            </Link>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="glass-tier-3 border-b p-4 lg:hidden">
            <nav className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {navItems.map((item) => {
                const Icon = ICON_MAP[item.icon];
                const isActive =
                  item.href === basePath
                    ? pathname === basePath
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ${
                      isActive
                        ? "bg-flame-gradient text-white"
                        : "text-sulo-navy hover:bg-sulo-navy/5"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}