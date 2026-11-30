// src/store/hooks/useSystemActions.ts
"use client";

import { useCallback, useState } from "react";
import { INITIAL_USERS, type MockUser } from "@/data/initial-mock-data";
import type { UserRole } from "@/lib/rbac";
import type { NewUserInput } from "../types";

function buildInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function useSystemActions(activeUser: MockUser) {
  const [users, setUsers] = useState<MockUser[]>(INITIAL_USERS);

  // Memulihkan state daftar pengguna & peran RBAC dari localStorage atau Reset Data Demo
  const hydrateSystem = useCallback((nextUsers: MockUser[]) => {
    setUsers(nextUsers);
  }, []);

  const addUser = (input: NewUserInput): void => {
    const cleanName = input.fullName.trim();
    const cleanEmail = input.email.trim().toLowerCase();

    if (!cleanName || !cleanEmail) {
      throw new Error("Nama lengkap dan email pengguna wajib diisi.");
    }
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error(`Email ${cleanEmail} sudah terdaftar.`);
    }

    const newUser: MockUser = {
      id: `usr-${Date.now()}`,
      fullName: cleanName,
      email: cleanEmail,
      role: input.role,
      avatarInitials: buildInitials(cleanName),
      status: "ACTIVE",
    };

    setUsers((prev) => [...prev, newUser]);
  };

  const updateUserRole = (userId: string, newRole: UserRole): void => {
    if (userId === activeUser.id) {
      throw new Error("Anda tidak dapat mengubah peran akun Anda sendiri.");
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
    );
  };

  const toggleUserStatus = (userId: string): void => {
    if (userId === activeUser.id) {
      throw new Error("Anda tidak dapat menonaktifkan akun Anda sendiri.");
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, status: u.status === "ACTIVE" ? "INACTIVE" : "ACTIVE" }
          : u
      )
    );
  };

  return {
    users,
    addUser,
    updateUserRole,
    toggleUserStatus,
    hydrateSystem,
  };
}