import type { Metadata } from "next";
import React from "react";
import { RolePortalShell } from "@/components/layout/RolePortalShell";

export const metadata: Metadata = {
  title: "Workspace Staf",
};

export default function StafLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RolePortalShell role="STAF">{children}</RolePortalShell>;
}