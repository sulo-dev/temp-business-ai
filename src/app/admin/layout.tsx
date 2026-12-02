import type { Metadata } from "next";
import React from "react";
import { RolePortalShell } from "@/components/layout/RolePortalShell";

export const metadata: Metadata = {
  title: "Workspace Admin",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RolePortalShell role="ADMIN">{children}</RolePortalShell>;
}