// src/components/layout/Header.tsx
"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  Bell,
  ChevronDown,
  Shield,
  AlertTriangle,
  Clock,
  Check,
  CheckCircle2,
} from "lucide-react";
import {
  USER_ROLES,
  ROLE_METADATA,
  NAV_MENUS_BY_ROLE,
  canAccessModule,
  extractModuleFromPath,
  normalizeModuleKey,
  resolveRoleFromPath,
  resolveSafeRouteOnRoleSwitch,
  type UserRole,
  type AppModule,
} from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

export function Header({ onOpenMobileMenu }: HeaderProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeRole, activeUser, setActiveRole, notifications } =
    useBusinessStore();

  const [openMenu, setOpenMenu] = useState<"NOTIFICATIONS" | "ROLE" | null>(
    null
  );
  const dropdownContainerRef = useRef<HTMLDivElement>(null);

  // Sinkron dengan Sidebar: prioritaskan role dari URL jika tersedia
  const effectiveRole = resolveRoleFromPath(pathname) ?? activeRole;
  const roleMeta = ROLE_METADATA[effectiveRole];

  const currentModule = extractModuleFromPath(pathname);
  const currentMenuMeta = NAV_MENUS_BY_ROLE[effectiveRole].find(
    (m) => m.key === currentModule
  );
  const pageTitle = currentMenuMeta?.label ?? "Ringkasan Bisnis";

  // Saring notifikasi agar hanya menampilkan modul yang diizinkan untuk role aktif
  const visibleNotifications = useMemo(() => {
    return notifications.filter((notif) => {
      const targetSegment = notif.actionHref.replace(/^\//, "").split("?")[0];
      if (!targetSegment) return true;
      return canAccessModule(effectiveRole, targetSegment as AppModule);
    });
  }, [notifications, effectiveRole]);

  const highPriorityCount = visibleNotifications.filter(
    (n) => n.priority === "HIGH"
  ).length;

  useEffect(() => {
    if (!openMenu) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownContainerRef.current &&
        !dropdownContainerRef.current.contains(event.target as Node)
      ) {
        setOpenMenu(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openMenu]);

  const handleRoleChange = (targetRole: UserRole) => {
    setOpenMenu(null);
    if (targetRole === effectiveRole) return;
    setActiveRole(targetRole);
    const nextHref = resolveSafeRouteOnRoleSwitch(pathname, targetRole);
    router.push(nextHref);
  };

  const handleNotificationClick = (actionHref: string) => {
    setOpenMenu(null);
    const rawSegment = actionHref.replace(/^\//, "").split("?")[0];
    const normalizedModule = normalizeModuleKey(rawSegment as AppModule);

    if (
      normalizedModule !== "dashboard" &&
      canAccessModule(effectiveRole, normalizedModule)
    ) {
      router.push(`${roleMeta.basePath}/${normalizedModule}`);
    } else {
      router.push(roleMeta.basePath);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-sulo-navy/10 bg-white/80 px-4 py-3 backdrop-blur-xl sm:px-6">
      <div className="flex items-center justify-between gap-3">
        {/* Kiri: Hamburger Mobile + Judul Modul + Ringkasan Wewenang Role */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Buka menu navigasi"
            className="rounded-xl border border-sulo-navy/15 bg-white p-2 text-sulo-navy hover:bg-sulo-navy/5 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-sulo-navy/55">
              <span className="rounded bg-sulo-navy/10 px-1.5 py-0.5 font-bold text-sulo-navy">
                {roleMeta.label}
              </span>
              <span>•</span>
              <span className="truncate font-semibold text-sulo-flame">
                {roleMeta.authoritySummary}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-sm font-extrabold text-sulo-navy sm:text-base">
              {pageTitle}
            </h2>
          </div>
        </div>

        {/* Kanan: Notifikasi, Role Switcher dengan Daftar Kapabilitas, & Profil */}
        <div
          ref={dropdownContainerRef}
          className="relative flex shrink-0 items-center gap-2.5"
        >
          {/* Notifikasi */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) =>
                  prev === "NOTIFICATIONS" ? null : "NOTIFICATIONS"
                )
              }
              aria-label="Notifikasi Operasional"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-sulo-navy/15 bg-white text-sulo-navy transition hover:border-sulo-flame/40 hover:text-sulo-flame"
            >
              <Bell className="h-4 w-4" />
              {visibleNotifications.length > 0 && (
                <span
                  className={`absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white ${
                    highPriorityCount > 0 ? "bg-sulo-flame" : "bg-sulo-navy"
                  }`}
                >
                  {visibleNotifications.length}
                </span>
              )}
            </button>

            {openMenu === "NOTIFICATIONS" && (
              <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-sulo-navy/15 bg-white p-3 shadow-xl shadow-sulo-navy/10">
                <div className="mb-2 flex items-center justify-between border-b border-sulo-navy/10 pb-2">
                  <span className="text-xs font-extrabold text-sulo-navy">
                    Notifikasi Operasional ({visibleNotifications.length})
                  </span>
                  {highPriorityCount > 0 && (
                    <span className="rounded bg-sulo-flame/15 px-1.5 py-0.5 text-[10px] font-bold text-sulo-flame">
                      {highPriorityCount} Prioritas Tinggi
                    </span>
                  )}
                </div>

                {visibleNotifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-sulo-navy/55">
                    Semua stok dan tagihan dalam kondisi aman.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-2 overflow-y-auto">
                    {visibleNotifications.map((notif) => (
                      <button
                        key={notif.id}
                        type="button"
                        onClick={() =>
                          handleNotificationClick(notif.actionHref)
                        }
                        className="flex w-full items-start gap-2.5 rounded-xl border border-sulo-navy/10 bg-sulo-navy/[0.02] p-2.5 text-left transition hover:border-sulo-flame/40 hover:bg-sulo-flame/[0.04]"
                      >
                        {notif.priority === "HIGH" ? (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-sulo-flame" />
                        ) : (
                          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sulo-tangerine" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-sulo-navy">
                            {notif.title}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-sulo-navy/65">
                            {notif.message}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Role Switcher dengan Pratinjau Kapabilitas Tiap Peran */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === "ROLE" ? null : "ROLE"))
              }
              className="flex items-center gap-1.5 rounded-xl border border-sulo-navy/15 bg-sulo-navy px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-sulo-navy/90"
            >
              <Shield className="h-3.5 w-3.5 text-sulo-amber" />
              <span>{effectiveRole}</span>
              <ChevronDown className="h-3.5 w-3.5 text-white/75" />
            </button>

            {openMenu === "ROLE" && (
              <div className="absolute right-0 mt-2 w-80 max-w-[92vw] rounded-2xl border border-sulo-navy/15 bg-white p-2.5 shadow-xl shadow-sulo-navy/10">
                <p className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/50">
                  Pilih Peran & Lihat Wewenang Akses
                </p>
                <div className="mt-1 space-y-1.5">
                  {USER_ROLES.map((roleOption) => {
                    const meta = ROLE_METADATA[roleOption];
                    const selected = roleOption === effectiveRole;

                    return (
                      <button
                        key={roleOption}
                        type="button"
                        onClick={() => handleRoleChange(roleOption)}
                        className={`w-full rounded-xl border p-2.5 text-left text-xs transition ${
                          selected
                            ? "border-sulo-navy bg-sulo-navy text-white"
                            : "border-sulo-navy/10 bg-white text-sulo-navy hover:border-sulo-flame/40 hover:bg-sulo-navy/[0.03]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold">{meta.label}</span>
                          {selected ? (
                            <Check className="h-4 w-4 text-sulo-amber" />
                          ) : (
                            <span className="font-mono text-[10px] opacity-60">
                              {meta.allowedModules.length} modul
                            </span>
                          )}
                        </div>
                        <p
                          className={`mt-1 flex items-start gap-1 text-[11px] leading-snug ${
                            selected ? "text-white/80" : "text-sulo-navy/65"
                          }`}
                        >
                          <CheckCircle2
                            className={`mt-0.5 h-3 w-3 shrink-0 ${
                              selected ? "text-sulo-amber" : "text-emerald-600"
                            }`}
                          />
                          <span>{meta.authoritySummary}</span>
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Profil Pengguna */}
          <div className="hidden items-center gap-2.5 border-l border-sulo-navy/10 pl-2.5 sm:flex">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sulo-navy to-sulo-navy/85 text-xs font-extrabold text-sulo-amber">
              {activeUser.avatarInitials}
            </div>
            <div className="leading-tight">
              <p className="text-xs font-bold text-sulo-navy">
                {activeUser.fullName}
              </p>
              <p className="text-[10px] font-medium text-sulo-navy/55">
                {activeUser.email}
              </p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}