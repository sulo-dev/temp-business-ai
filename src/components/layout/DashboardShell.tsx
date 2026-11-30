// src/components/layout/DashboardShell.tsx
"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";
import { canAccessModule, type AppModule, type UserRole } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

interface NavItem {
  label: string;
  href: string;
  module: AppModule;
  icon: React.ComponentType<{ className?: string }>;
  isAi?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/", module: "DASHBOARD", icon: LayoutDashboard },
  {
    label: "AI Business Assistant",
    href: "/ai-assistant",
    module: "AI_ASSISTANT",
    icon: Sparkles,
    isAi: true,
  },
  { label: "Financial Management", href: "/finance", module: "FINANCE", icon: Wallet },
  { label: "Sales Management", href: "/sales", module: "SALES", icon: ShoppingBag },
  { label: "Inventory Management", href: "/inventory", module: "INVENTORY", icon: Boxes },
  { label: "Customer Management", href: "/customers", module: "CUSTOMERS", icon: Users },
  { label: "Supplier Management", href: "/suppliers", module: "SUPPLIERS", icon: Truck },
  { label: "Reports & Analytics", href: "/reports", module: "REPORTS", icon: BarChart3 },
  { label: "User Management", href: "/users", module: "USERS", icon: ShieldCheck },
  { label: "Settings", href: "/settings", module: "SETTINGS", icon: Settings },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { activeRole, activeUser, setActiveRole, settings, notifications } =
    useBusinessStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter((item) =>
    canAccessModule(activeRole, item.module)
  );
  const highPriorityAlerts = notifications.filter(
    (n) => n.priority === "HIGH"
  ).length;

  return (
    <div className="flex min-h-screen w-full">
      {/* Sidebar Desktop (Glass Tier 1) */}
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
              <p className="truncate text-xs text-sulo-navy/60">
                {settings.businessName}
              </p>
            </div>
          </div>

          <nav className="space-y-1">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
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
                      layoutId="sulo-active-nav"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                      className="bg-flame-gradient shadow-flame-cta absolute inset-0 rounded-2xl"
                    />
                  )}
                  <Icon
                    className={`relative z-10 h-4 w-4 shrink-0 ${
                      isActive
                        ? "text-white"
                        : item.isAi
                        ? "text-sulo-flame"
                        : "text-sulo-navy/70"
                    }`}
                  />
                  <span className="relative z-10 truncate">{item.label}</span>
                  {item.isAi && !isActive && (
                    <span className="relative z-10 ml-auto rounded-full bg-sulo-amber/25 px-2 py-0.5 text-[10px] font-bold text-sulo-navy">
                      AI
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="rounded-2xl border border-sulo-navy/10 bg-white/75 p-3">
          <div className="flex items-center gap-3">
            <div className="bg-navy-glass flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white">
              {activeUser.avatarInitials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-sulo-navy">
                {activeUser.fullName}
              </p>
              <span className="inline-block rounded-md bg-sulo-flame/15 px-1.5 py-0.5 text-[10px] font-bold text-sulo-flame">
                Role: {activeUser.role}
              </span>
            </div>
          </div>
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
              aria-label="Buka navigasi"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <div className="hidden sm:block">
              <span className="text-xs font-medium text-sulo-navy/55">
                Entitas Tunggal •{" "}
              </span>
              <span className="text-xs font-bold text-sulo-navy">
                {settings.businessName}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-2xl border border-sulo-navy/15 bg-white/85 px-3 py-1.5 text-xs">
              <span className="hidden font-medium text-sulo-navy/60 md:inline">
                Simulasi Role:
              </span>
              <select
                value={activeRole}
                onChange={(e) => setActiveRole(e.target.value as UserRole)}
                className="bg-transparent font-bold text-sulo-navy focus:outline-none"
                aria-label="Pilih simulasi role pengguna"
              >
                <option value="OWNER">OWNER (Penuh)</option>
                <option value="ADMIN">ADMIN (Operasional)</option>
                <option value="MANAGER">MANAGER (Pengawas)</option>
                <option value="STAF">STAF (Kasir/Gudang)</option>
              </select>
            </div>

            <Link
              href="/inventory"
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-2xl border border-sulo-navy/10 bg-white/80 text-sulo-navy transition hover:border-sulo-tangerine/50"
              title="Notifikasi Bisnis"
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
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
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