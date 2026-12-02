// src/components/ui/RbacRestrictedView.tsx
import Link from "next/link";
import { ShieldAlert, ArrowLeft, ShoppingCart } from "lucide-react";
import {
  getModuleLabel,
  ROLE_METADATA,
  type AppModule,
  type UserRole,
} from "@/lib/rbac";

interface RbacRestrictedViewProps {
  role: UserRole;
  blockedModule: AppModule;
  reason?: string;
}

export function RbacRestrictedView({
  role,
  blockedModule,
  reason,
}: RbacRestrictedViewProps) {
  const meta = ROLE_METADATA[role];
  const moduleLabel = getModuleLabel(blockedModule);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="glass-tier-2 max-w-lg rounded-3xl border border-sulo-navy/10 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sulo-flame/15 text-sulo-flame">
          <ShieldAlert className="h-6 w-6" />
        </div>

        <span className="mt-4 inline-block rounded-full bg-sulo-navy/[0.06] px-3 py-1 font-mono text-[10px] font-extrabold uppercase tracking-wider text-sulo-navy/70">
          RBAC Guard • {meta.shortTitle}
        </span>

        <h1 className="mt-2 text-lg font-extrabold text-sulo-navy">
          Akses Modul &ldquo;{moduleLabel}&rdquo; Dibatasi
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-sulo-navy/70">
          {reason ??
            `Peran ${meta.label} (${role}) tidak memiliki otorisasi untuk membuka modul ${moduleLabel}. Gunakan menu operasional yang tersedia pada workspace Anda.`}
        </p>

        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link
            href={`${meta.basePath}/pos`}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sulo-flame px-5 py-2.5 text-xs font-extrabold text-white transition hover:opacity-90"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Buka Kasir POS</span>
          </Link>

          <Link
            href={meta.basePath}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sulo-navy px-5 py-2.5 text-xs font-extrabold text-white transition hover:opacity-90"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Workspace {meta.shortTitle}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}