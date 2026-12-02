import type { Metadata } from "next";
import React from "react";
import { RolePortalShell } from "@/components/layout/RolePortalShell";

export const metadata: Metadata = {
  title: "Workspace Manager",
};

export default function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RolePortalShell role="MANAGER">{children}</RolePortalShell>;
}