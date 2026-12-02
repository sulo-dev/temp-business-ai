import type { Metadata } from "next";
import React from "react";
import { RolePortalShell } from "@/components/layout/RolePortalShell";

export const metadata: Metadata = {
  title: "Workspace Owner",
};

export default function OwnerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RolePortalShell role="OWNER">{children}</RolePortalShell>;
}