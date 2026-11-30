import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function StafSuppliersPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="glass-tier-2 max-w-md rounded-3xl border border-sulo-navy/10 p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sulo-flame/15 text-sulo-flame">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-extrabold text-sulo-navy">
          Modul Pemasok & Utang Dibatasi
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-sulo-navy/70">
          Data harga beli pemasok (HPP WAC), Purchase Order, dan pelunasan utang usaha hanya dapat diakses oleh <strong>Manager</strong>, <strong>Admin</strong>, dan <strong>Owner</strong>. Untuk penerimaan barang fisik, gunakan modul Inventori.
        </p>
        <Link
          href="/staf/inventory"
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-sulo-navy px-5 py-2.5 text-xs font-extrabold text-white transition hover:opacity-90"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Buka Modul Inventori Gudang</span>
        </Link>
      </div>
    </div>
  );
}