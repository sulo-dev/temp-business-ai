// src/components/users/UsersModuleView.tsx
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Users,
  UserPlus,
  Search,
  ShieldCheck,
  ShieldAlert,
  Lock,
  ArrowLeft,
  CheckCircle2,
  X,
  Mail,
  UserCheck,
  UserX,
  KeyRound,
} from "lucide-react";
import { GlassCard, FlameButton } from "@/components/ui";
import { ROLE_METADATA, type UserRole } from "@/lib/rbac";
import { useBusinessStore } from "@/store/BusinessStoreProvider";

type RoleFilterTab = "ALL" | UserRole;

const ALL_ROLES: UserRole[] = ["OWNER", "ADMIN", "MANAGER", "STAF"];

const ROLE_VISUAL_CONFIG: Record<
  UserRole,
  { badgeClass: string; scopeSummary: string }
> = {
  OWNER: {
    badgeClass: "bg-sulo-navy text-sulo-amber border border-sulo-navy",
    scopeSummary:
      "Akses penuh ke seluruh modul, kas pusat, laba rugi bersih, pengaturan pajak, dan manajemen seluruh akun.",
  },
  ADMIN: {
    badgeClass:
      "bg-sulo-flame/15 text-sulo-flame border border-sulo-flame/30",
    scopeSummary:
      "Kelola kas terpusat, pelunasan AR/AP, pajak PPN, laporan keuangan, serta akun operasional Manager & Staf.",
  },
  MANAGER: {
    badgeClass:
      "bg-sulo-amber/25 text-sulo-navy border border-sulo-amber/50",
    scopeSummary:
      "Pantau omzet kotor, valuasi stok (HPP WAC), Purchase Order pemasok, stock opname, dan piutang pelanggan.",
  },
  STAF: {
    badgeClass:
      "bg-emerald-500/15 text-emerald-800 border border-emerald-500/30",
    scopeSummary:
      "Operasional kasir POS, registrasi pelanggan baru, dan pencatatan fisik barang masuk gudang (tanpa akses HPP/Laba).",
  },
};

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return "US";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function UsersModuleView({ routeRole }: { routeRole: UserRole }) {
  const {
    users,
    activeUser,
    addUser,
    updateUserRole,
    toggleUserStatus,
  } = useBusinessStore();

  const roleMeta = ROLE_METADATA[routeRole];

  // Hanya OWNER dan ADMIN yang diizinkan mengakses modul Users
  const isBlockedRole = routeRole === "MANAGER" || routeRole === "STAF";
  const isOwner = routeRole === "OWNER";

  // Peran yang boleh dibuat/ditetapkan oleh operator saat ini
  const assignableRoles: UserRole[] = isOwner
    ? ["OWNER", "ADMIN", "MANAGER", "STAF"]
    : ["MANAGER", "STAF"];

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilterTab>("ALL");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // State form tambah pengguna baru
  const [formFullName, setFormFullName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formRole, setFormRole] = useState<UserRole>("STAF");

  // Ringkasan KPI Pengguna
  const userStats = useMemo(() => {
    const totalUsers = users.length;
    const activeCount = users.filter((u) => u.status === "ACTIVE").length;
    const inactiveCount = totalUsers - activeCount;
    const strategicCount = users.filter(
      (u) => u.role === "OWNER" || u.role === "ADMIN"
    ).length;

    return {
      totalUsers,
      activeCount,
      inactiveCount,
      strategicCount,
    };
  }, [users]);

  // Filter daftar pengguna
  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((user) => {
      const matchesRole = roleFilter === "ALL" || user.role === roleFilter;
      if (!matchesRole) return false;

      if (!q) return true;
      return (
        user.fullName.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        user.role.toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter]);

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    setTimeout(() => {
      setFeedbackBanner((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Cek apakah operator saat ini berhak memodifikasi akun target
  const canManageTargetUser = (targetUserId: string, targetRole: UserRole) => {
    // Cegah menonaktifkan atau menurunkan peran diri sendiri yang sedang aktif
    if (targetUserId === activeUser.id) return false;
    if (isOwner) return true;
    // ADMIN hanya dapat mengelola akun MANAGER dan STAF
    return targetRole === "MANAGER" || targetRole === "STAF";
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFullName.trim() || !formEmail.trim()) return;
    if (!assignableRoles.includes(formRole)) return;

    const duplicateEmail = users.some(
      (u) => u.email.toLowerCase() === formEmail.trim().toLowerCase()
    );
    if (duplicateEmail) {
      showToast(
        `Email "${formEmail.trim()}" sudah terdaftar. Gunakan alamat email lain.`
      );
      return;
    }

    addUser({
      fullName: formFullName.trim(),
      email: formEmail.trim().toLowerCase(),
      role: formRole,
    });

    showToast(
      `Akun ${formFullName.trim()} (${ROLE_METADATA[formRole].shortTitle}) berhasil ditambahkan.`
    );
    setFormFullName("");
    setFormEmail("");
    setFormRole("STAF");
    setIsAddModalOpen(false);
  };

  const handleRoleChange = (
    userId: string,
    fullName: string,
    currentRole: UserRole,
    nextRole: UserRole
  ) => {
    if (currentRole === nextRole) return;
    if (!canManageTargetUser(userId, currentRole)) return;
    if (!assignableRoles.includes(nextRole)) return;

    updateUserRole(userId, nextRole);
    showToast(
      `Peran ${fullName} diperbarui dari ${currentRole} menjadi ${nextRole}.`
    );
  };

  const handleToggleStatus = (
    userId: string,
    fullName: string,
    targetRole: UserRole,
    currentStatus: "ACTIVE" | "INACTIVE"
  ) => {
    if (!canManageTargetUser(userId, targetRole)) return;
    toggleUserStatus(userId);
    const nextLabel =
      currentStatus === "ACTIVE" ? "dinonaktifkan" : "diaktifkan kembali";
    showToast(`Status akses akun ${fullName} berhasil ${nextLabel}.`);
  };

  // Penjaga RBAC jika peran MANAGER atau STAF mengakses rute /users
  if (isBlockedRole) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <GlassCard variant="card" aiHighlight className="p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sulo-flame/15 text-sulo-flame">
            <Lock className="h-7 w-7" />
          </div>
          <p className="mt-4 font-mono text-xs font-extrabold uppercase tracking-wider text-sulo-flame">
            Akses Dibatasi • Kebijakan RBAC
          </p>
          <h1 className="mt-1.5 text-xl font-extrabold text-sulo-navy">
            Manajemen Pengguna Tidak Tersedia untuk {roleMeta.shortTitle}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-sulo-navy/70 sm:text-sm">
            Pengaturan akun tim, penetapan peran RBAC, dan aktivasi akses sistem hanya dapat dikelola oleh Owner dan Admin.
          </p>
          <div className="mt-6 flex justify-center">
            <Link href={roleMeta.basePath}>
              <FlameButton
                type="button"
                variant="primary"
                size="md"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Kembali ke Workspace {roleMeta.shortTitle}
              </FlameButton>
            </Link>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-sulo-navy/10 bg-white/85 px-3 py-1 text-[11px] font-bold text-sulo-navy">
            <KeyRound className="h-3.5 w-3.5 text-sulo-flame" />
            <span>Otoritas & Kontrol Akses RBAC • {roleMeta.shortTitle}</span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-sulo-navy">
            Manajemen Pengguna & Hak Akses
          </h1>
          <p className="mt-1 text-xs text-sulo-navy/65 sm:text-sm">
            {isOwner
              ? "Kelola seluruh akun anggota tim, tetapkan peran RBAC (Owner, Admin, Manager, Staf), dan kendalikan status aktif."
              : "Kelola akun operasional Manager & Staf. Akun dengan tingkat otoritas Owner dan Admin terlindungi dari perubahan."}
          </p>
        </div>

        <FlameButton
          type="button"
          variant="primary"
          size="md"
          leftIcon={<UserPlus className="h-4 w-4" />}
          onClick={() => setIsAddModalOpen(true)}
        >
          Tambah Pengguna
        </FlameButton>
      </div>

      {/* Notifikasi Umpan Balik */}
      {feedbackBanner && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-500/30 bg-emerald-50/90 px-4 py-3 text-xs font-bold text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{feedbackBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-emerald-700 hover:text-emerald-950"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Kartu Ringkasan KPI Pengguna */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GlassCard variant="card" className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sulo-navy/65">
              Total Akun Terdaftar
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sulo-navy/10 text-sulo-navy">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-currency mt-3 text-2xl font-extrabold text-sulo-navy">
            {userStats.totalUsers}{" "}
            <span className="text-xs font-semibold text-sulo-navy/55">
              Pengguna
            </span>
          </p>
          <p className="mt-1 text-[11px] font-semibold text-sulo-navy/60">
            {userStats.strategicCount} akun strategis (Owner/Admin)
          </p>
        </GlassCard>

        <GlassCard variant="card" aiHighlight className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sulo-navy/65">
              Akun Aktif Beroperasi
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700">
              <UserCheck className="h-4 w-4" />
            </span>
          </div>
          <p className="tabular-currency mt-3 text-2xl font-extrabold text-emerald-700">
            {userStats.activeCount}{" "}
            <span className="text-xs font-semibold text-sulo-navy/55">
              Aktif
            </span>
          </p>
          <p className="mt-1 text-[11px] font-semibold text-sulo-navy/60">
            {userStats.inactiveCount} akun dalam status nonaktif
          </p>
        </GlassCard>

        <GlassCard variant="operational" className="p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sulo-flame/15 text-sulo-flame">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-sulo-navy">
                Sesi Operator: {activeUser.fullName}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-sulo-navy/70">
                {isOwner
                  ? "Otoritas penuh Owner aktif. Akun Anda sendiri dikunci dari penonaktifan untuk mencegah lockout."
                  : "Otoritas Admin aktif. Perubahan peran dibatasi hanya untuk tingkat Manager dan Staf."}
              </p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Toolbar Pencarian & Filter Peran */}
      <GlassCard variant="card" className="p-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sulo-navy/45" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama lengkap, email, atau peran pengguna..."
              className="w-full rounded-xl border border-sulo-navy/15 bg-white py-2.5 pl-10 pr-4 text-xs font-medium text-sulo-navy placeholder:text-sulo-navy/45 focus:border-sulo-flame focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", ...ALL_ROLES] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setRoleFilter(tab)}
                className={`rounded-xl px-3 py-2 text-xs font-bold transition ${
                  roleFilter === tab
                    ? "bg-sulo-navy text-white shadow-xs"
                    : "border border-sulo-navy/10 bg-white/80 text-sulo-navy/75 hover:border-sulo-flame/40"
                }`}
              >
                {tab === "ALL" ? "Semua Peran" : tab}
              </button>
            ))}
          </div>
        </div>

        {/* Tabel Daftar Pengguna */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-sulo-navy/10 text-[11px] font-extrabold uppercase tracking-wider text-sulo-navy/55">
                <th className="px-3 py-3">Pengguna</th>
                <th className="px-3 py-3">Peran RBAC</th>
                <th className="px-3 py-3 text-center">Status Akses</th>
                <th className="px-3 py-3 text-right">Pengaturan Otoritas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sulo-navy/10">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-4 py-10 text-center text-xs font-semibold text-sulo-navy/55"
                  >
                    Tidak ada akun pengguna yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const isSelf = user.id === activeUser.id;
                  const isEditable = canManageTargetUser(user.id, user.role);
                  const isActive = user.status === "ACTIVE";
                  const visual = ROLE_VISUAL_CONFIG[user.role];

                  return (
                    <tr
                      key={user.id}
                      className="transition hover:bg-sulo-navy/[0.02]"
                    >
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sulo-navy to-[#032d85] font-mono text-xs font-extrabold text-sulo-amber">
                            {getInitials(user.fullName)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-extrabold text-sulo-navy">
                                {user.fullName}
                              </p>
                              {isSelf && (
                                <span className="rounded-md bg-sulo-amber/30 px-1.5 py-0.5 text-[10px] font-extrabold text-sulo-navy">
                                  Sesi Anda
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-sulo-navy/60">
                              <Mail className="h-3 w-3" />
                              <span>{user.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-lg px-2.5 py-1 font-mono text-[11px] font-extrabold ${visual.badgeClass}`}
                        >
                          {ROLE_METADATA[user.role].shortTitle} ({user.role})
                        </span>
                      </td>

                      <td className="px-3 py-3.5 text-center">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            AKTIF
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                            NONAKTIF
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-3.5 text-right">
                        {isEditable ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            <select
                              aria-label={`Ubah peran untuk ${user.fullName}`}
                              value={user.role}
                              onChange={(e) =>
                                handleRoleChange(
                                  user.id,
                                  user.fullName,
                                  user.role,
                                  e.target.value as UserRole
                                )
                              }
                              className="rounded-xl border border-sulo-navy/15 bg-white px-2.5 py-1.5 text-xs font-bold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                            >
                              {assignableRoles.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_METADATA[r].shortTitle}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                handleToggleStatus(
                                  user.id,
                                  user.fullName,
                                  user.role,
                                  user.status
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                                isActive
                                  ? "border border-sulo-flame/30 bg-sulo-flame/10 text-sulo-flame hover:bg-sulo-flame hover:text-white"
                                  : "border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 hover:bg-emerald-600 hover:text-white"
                              }`}
                            >
                              {isActive ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" />
                                  <span>Nonaktifkan</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" />
                                  <span>Aktifkan</span>
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-sulo-navy/55">
                            <ShieldAlert className="h-3.5 w-3.5 text-sulo-navy/45" />
                            {isSelf ? "Akun Terkunci" : "Otoritas Terlindungi"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Referensi Matriks Cakupan Peran */}
      <GlassCard variant="operational" className="p-5">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-sulo-navy">
          Ringkasan Cakupan Otoritas 4 Peran SULO Business OS
        </h2>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ALL_ROLES.map((role) => (
            <div
              key={role}
              className="rounded-xl border border-sulo-navy/10 bg-white/85 p-3.5 text-xs"
            >
              <span
                className={`inline-block rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold ${ROLE_VISUAL_CONFIG[role].badgeClass}`}
              >
                {ROLE_METADATA[role].shortTitle}
              </span>
              <p className="mt-2 text-[11px] leading-relaxed text-sulo-navy/75">
                {ROLE_VISUAL_CONFIG[role].scopeSummary}
              </p>
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Modal Tambah Pengguna Baru */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sulo-navy/45 p-4 backdrop-blur-xs">
          <GlassCard variant="card" className="w-full max-w-md p-6">
            <div className="flex items-center justify-between border-b border-sulo-navy/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sulo-flame to-sulo-amber text-white">
                  <UserPlus className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-sulo-navy">
                    Tambah Pengguna Sistem
                  </h2>
                  <p className="text-[11px] text-sulo-navy/60">
                    Tetapkan kredensial dan batas otoritas RBAC
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="rounded-lg p-1 text-sulo-navy/50 hover:bg-sulo-navy/10 hover:text-sulo-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-sulo-navy">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={formFullName}
                  onChange={(e) => setFormFullName(e.target.value)}
                  placeholder="Contoh: Rina Kartika"
                  className="mt-1 w-full rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-sulo-navy">
                  Alamat Email Kerja *
                </label>
                <input
                  type="email"
                  required
                  value={formEmail}
                  onChange={(e) => setFormEmail(e.target.value)}
                  placeholder="Contoh: rina.kasir@sulo.id"
                  className="mt-1 w-full rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs text-sulo-navy focus:border-sulo-flame focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-bold text-sulo-navy">
                  Peran Otoritas (RBAC) *
                </label>
                <select
                  value={formRole}
                  onChange={(e) => setFormRole(e.target.value as UserRole)}
                  className="mt-1 w-full rounded-xl border border-sulo-navy/15 bg-white px-3.5 py-2.5 text-xs font-bold text-sulo-navy focus:border-sulo-flame focus:outline-none"
                >
                  {assignableRoles.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_METADATA[r].label} ({r})
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 rounded-xl border border-sulo-navy/10 bg-sulo-navy/[0.03] p-2.5 text-[11px] leading-relaxed text-sulo-navy/75">
                  {ROLE_VISUAL_CONFIG[formRole].scopeSummary}
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <FlameButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Batal
                </FlameButton>
                <FlameButton type="submit" variant="primary" size="sm">
                  Simpan Pengguna
                </FlameButton>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  );
}