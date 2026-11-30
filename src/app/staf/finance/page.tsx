// src/app/staf/finance/page.tsx
import Link from "next/link";
import { ShieldAlert, ArrowLeft, ShoppingCart } from "lucide-react";

export default function StafFinancePage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="glass-tier-2 max-w-md rounded-3xl border border-sulo-navy/10 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sulo-flame/15 text-sulo-flame">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-extrabold text-sulo-navy">
          Modul Keuangan Pusat Dibatasi
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-sulo-navy/70">
          Saldo kas terpusat, buku besar arus kas, dan pencatatan beban
          operasional (OPEX) hanya dapat diakses oleh peran{" "}
          <strong>Owner</strong> dan <strong>Admin</strong>. Untuk transaksi
          penjualan harian, gunakan modul Kasir POS.
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link
            href="/staf/pos"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sulo-flame px-5 py-2.5 text-xs font-extrabold text-white transition hover:opacity-90"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Buka Kasir POS</span>
          </Link>
          <Link
            href="/staf"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sulo-navy px-5 py-2.5 text-xs font-extrabold text-white transition hover:opacity-90"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Workspace Staf</span>
          </Link>
        </div>
      </div>
    </div>
  );
}