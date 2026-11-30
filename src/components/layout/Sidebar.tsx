// src/components/layout/Sidebar.tsx
"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Wallet,
  Truck,
  Users,
  BarChart3,
  UserCog,
  Settings,
  Sparkles,
  Flame,
  X,
  ShieldCheck,
  CheckCircle2,
  Lock,
  ArrowUpRight,
} from "lucide-react";
import {
  NAV_MENUS_BY_ROLE,
  ROLE_METADATA,
  resolveRoleFromPath,
  type NavMenuItem,
  type NavSection,
} from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

type SidebarNavItem = Pick<
  NavMenuItem,
  "key" | "label" | "href" | "icon" | "section" | "badge"
>;

const ICON_MAP: Record<
  NavMenuItem["icon"],
  React.ComponentType<{ className?: string }>
> = {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Wallet,
  Truck,
  Users,
  BarChart3,
  UserCog,
  Settings,
  Sparkles,
};

const SECTION_ORDER: readonly NavSection[] = [
  "UTAMA",
  "OPERASIONAL",
  "MANAJEMEN",
  "SISTEM",
] as const;

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const pathname = usePathname();
  const { activeRole, settings, products } = useBusinessStore();

  // Prioritaskan peran dari URL aktif agar link /pos selalu sesuai workspace yang dibuka
  const effectiveRole = resolveRoleFromPath(pathname) ?? activeRole;
  const roleMeta = ROLE_METADATA[effectiveRole];
  const posHref = `${roleMeta.basePath}/pos`;
  const isPosActive = pathname === posHref || pathname.startsWith(`${posHref}/`);

  const activeSkuCount = useMemo(
    () => products.filter((p) => p.status === "ACTIVE").length,
    [products]
  );

  const navItems: SidebarNavItem[] = useMemo(() => {
    const baseItems: SidebarNavItem[] = [
      ...(NAV_MENUS_BY_ROLE[effectiveRole] ?? []),
    ];
    const hasPosMenu = baseItems.some(
      (item) => item.key === "pos" || item.href === posHref
    );

    if (!hasPosMenu) {
      const posMenuItem: SidebarNavItem = {
        key: "pos",
        label: "Kasir & Penjualan (POS)",
        href: posHref,
        icon: "ShoppingCart",
        section: "OPERASIONAL",
        badge: "POS",
      };

      const firstOperationalIdx = baseItems.findIndex(
        (item) => item.section === "OPERASIONAL"
      );

      if (firstOperationalIdx >= 0) {
        baseItems.splice(firstOperationalIdx, 0, posMenuItem);
      } else {
        baseItems.push(posMenuItem);
      }
    }

    return baseItems;
  }, [effectiveRole, posHref]);

  const isRouteActive = (item: SidebarNavItem): boolean => {
    if (item.key === "dashboard") {
      return pathname === item.href;
    }
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between overflow-y-auto border-r border-sulo-navy/10 bg-white/85 px-4 py-5 backdrop-blur-xl">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-1 pb-4">
          <Link
            href={roleMeta.basePath}
            onClick={onCloseMobile}
            className="flex items-center gap-2.5"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sulo-flame via-sulo-tangerine to-sulo-amber text-white shadow-md shadow-sulo-flame/25">
              <Flame className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-sulo-navy">
                {settings.businessName}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-sulo-flame">
                Workspace: {roleMeta.shortTitle}
              </p>
            </div>
          </Link>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="rounded-xl p-1.5 text-sulo-navy/60 hover:bg-sulo-navy/10 hover:text-sulo-navy lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tombol Akses Cepat Kasir POS */}
        <div className="mb-4">
          <Link
            href={posHref}
            onClick={onCloseMobile}
            className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-extrabold transition-all ${
              isPosActive
                ? "bg-sulo-navy text-white shadow-md shadow-sulo-navy/20 ring-2 ring-sulo-flame"
                : "bg-gradient-to-r from-sulo-flame to-sulo-tangerine text-white shadow-sm shadow-sulo-flame/25 hover:opacity-95"
            }`}
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 shrink-0" />
              <span>Buka Kasir POS</span>
            </span>
            <span className="flex items-center gap-1 rounded-lg bg-white/20 px-2 py-0.5 text-[10px] font-bold">
              <span>{activeSkuCount} SKU</span>
              <ArrowUpRight className="h-3 w-3" />
            </span>
          </Link>
        </div>

        {/* Menu Navigasi Sesuai Role */}
        <nav aria-label="Navigasi Utama" className="space-y-4">
          {SECTION_ORDER.map((section) => {
            const sectionItems = navItems.filter(
              (item) => item.section === section
            );
            if (sectionItems.length === 0) return null;

            return (
              <div key={section}>
                <p className="mb-1.5 px-2.5 text-[10px] font-extrabold uppercase tracking-widest text-sulo-navy/45">
                  {section}
                </p>
                <ul className="space-y-1">
                  {sectionItems.map((item) => {
                    const IconComponent = ICON_MAP[item.icon];
                    const active = isRouteActive(item);
                    const isPosItem = item.key === "pos";
                    const badgeText =
                      item.badge ??
                      (isPosItem ? `${activeSkuCount} SKU` : undefined);

                    return (
                      <li key={item.key}>
                        <Link
                          href={item.href}
                          onClick={onCloseMobile}
                          className={`group flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition-all ${
                            active
                              ? "bg-sulo-navy text-white shadow-sm shadow-sulo-navy/20"
                              : "text-sulo-navy/75 hover:bg-sulo-navy/5 hover:text-sulo-navy"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <IconComponent
                              className={`h-4 w-4 shrink-0 transition-colors ${
                                active
                                  ? "text-sulo-amber"
                                  : isPosItem
                                  ? "text-sulo-flame"
                                  : "text-sulo-navy/55 group-hover:text-sulo-flame"
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>

                          {badgeText && (
                            <span
                              className={`ml-2 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                                active
                                  ? "bg-gradient-to-r from-sulo-flame to-sulo-amber text-white"
                                  : "bg-sulo-tangerine/15 text-sulo-flame"
                              }`}
                            >
                              {badgeText}
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
      </div>

      {/* Kartu Transparansi Wewenang & Batasan Peran */}
      <div className="mt-6 rounded-2xl border border-sulo-navy/10 bg-sulo-navy/[0.03] p-3.5 text-xs">
        <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-2">
          <span className="flex items-center gap-1.5 font-extrabold text-sulo-navy">
            <ShieldCheck className="h-4 w-4 shrink-0 text-sulo-flame" />
            <span>Hak Akses {roleMeta.shortTitle}</span>
          </span>
          <span className="rounded bg-sulo-navy px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
            {navItems.length} Modul
          </span>
        </div>

        <ul className="mt-2.5 space-y-1.5">
          {roleMeta.capabilities.map((cap) => (
            <li
              key={cap}
              className="flex items-start gap-1.5 text-[11px] leading-snug text-sulo-navy/80"
            >
              <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
              <span>{cap}</span>
            </li>
          ))}
        </ul>

        {roleMeta.restrictions.length > 0 && (
          <div className="mt-2.5 border-t border-sulo-navy/10 pt-2">
            {roleMeta.restrictions.map((res) => (
              <p
                key={res}
                className="flex items-start gap-1.5 text-[10px] leading-snug text-sulo-navy/55"
              >
                <Lock className="mt-0.5 h-3 w-3 shrink-0 text-sulo-flame" />
                <span>{res}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden w-72 shrink-0 lg:block">
        {renderSidebarContent()}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-sulo-navy/40 backdrop-blur-sm"
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">
            {renderSidebarContent()}
          </aside>
        </div>
      )}
    </>
  );
}