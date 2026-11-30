# SULO Business OS

**SULO Business OS** adalah sistem manajemen bisnis, *Point of Sale* (POS), inventori berbasis *Weighted Average Cost* (WAC), keuangan terpusat, dan asisten operasional AI berbasis **Role-Based Access Control (RBAC)** yang dirancang untuk operasional UMKM hingga perusahaan distribusi multi-divisi.

Dibangun menggunakan **Next.js (App Router)**, **TypeScript (`strict: true`)**, dan **Tailwind CSS** dengan identitas visual **SULO Design System** (*Deep Navy* `#011D58`, *Flame Orange* `#FA4D09`, *Tangerine* `#FC7A0B`, dan *Amber Gold* `#FF9F03`).

---

## 1. Arsitektur Sistem

SULO Business OS menerapkan arsitektur **Single-Source-of-Truth Client Store** dengan pemisahan rute berbasis peran (*Role-Isolated Route Workspaces*) dan pagar pengaman ganda (*UI Guard + Store Execution Guard*).

### A. Lapisan Manajemen State (`BusinessStoreProvider`)
Seluruh modul terhubung secara reaktif ke `BusinessStoreProvider` yang mengorkestrasi empat *domain hooks* independen:

1. **`useInventoryActions`**: Mengelola katalog SKU, pengarsipan produk, penerimaan fisik gudang (`WAREHOUSE_IN`), *Stock Opname* (`OPNAME_ADJ`), kalkulasi ulang HPP WAC, serta pencatatan riwayat mutasi di Kartu Stok (`stockLogs`).
2. **`useFinanceActions`**: Mengelola profil entitas bisnis, NPWP, konfigurasi tarif pajak PPN global, serta mutasi likuiditas **Saldo Kas Terpusat** (`centralCashBalance`).
3. **`useTradeActions`**: Mengelola transaksi kasir POS (`SALE`), pembatalan faktur (`VOID`), *Purchase Order* pembelian pemasok (`PURCHASE`), jurnal kas masuk/keluar (`INCOME` / `EXPENSE`), serta pelunasan Piutang Usaha (`AR`) dan Utang Usaha (`AP`).
4. **`useSystemActions`**: Mengelola direktori akun tim, penetapan peran RBAC (`OWNER`, `ADMIN`, `MANAGER`, `STAF`), serta aktivasi/penonaktifan akses akun.

### B. Alur Kalkulasi KPI & Notifikasi Otomatis
* **`kpiSummary` (Memoized)**: Menghitung `totalRevenue`, `totalCogs`, `operatingExpenses`, dan `netProfit` secara *real-time* dari akumulasi *baseline* bulanan ditambah transaksi aktif (otomatis mengabaikan transaksi berstatus `VOID`).
* **`notifications` (Derived)**: Memantau stok aktif yang menyentuh batas minimum (`currentStock <= minStock`) serta faktur penjualan tempo yang belum dilunasi (`paymentStatus === "UNPAID"`).

### C. Arsitektur Human-in-the-Loop AI Assistant
* **`AiAssistantModuleView`**: Menyaring konteks data dan prompt cepat sesuai peran aktif (`routeRole`), dilengkapi visualisasi status **`AiReactiveOrb`** (`IDLE`, `THINKING`, `ACTION_READY`, `SPEAKING`).
* **`AiConfirmationCard` → `executeAiAction`**: Setiap usulan mutasi data dari AI ditampilkan dalam kartu pratinjau dampak. Perubahan ke *store* hanya dieksekusi setelah pengguna menekan **"Setujui & Eksekusi"** dan lolos validasi ulang RBAC di dalam `BusinessStoreProvider`.

---

## 2. Struktur Folder Proyek

```text
sulo-business-os/
├── src/
│   ├── app/
│   │   ├── owner/                  # Workspace Otoritas Penuh (Owner)
│   │   │   ├── page.tsx            # Dashboard Eksekutif & Laba Rugi
│   │   │   ├── pos/page.tsx        # Kasir POS
│   │   │   ├── inventory/page.tsx  # Inventori, HPP WAC & Kartu Stok
│   │   │   ├── customers/page.tsx  # Pelanggan & Pelunasan Piutang (AR)
│   │   │   ├── suppliers/page.tsx  # Pemasok, PO & Pelunasan Utang (AP)
│   │   │   ├── finance/page.tsx    # Buku Kas Pusat & Jurnal OPEX
│   │   │   ├── reports/page.tsx    # Laporan Laba Rugi, PPN & Ekspor CSV
│   │   │   ├── ai/page.tsx         # AI Business Assistant
│   │   │   ├── users/page.tsx      # Manajemen Pengguna & Peran
│   │   │   └── settings/page.tsx   # Profil Bisnis & Tarif Pajak PPN
│   │   ├── admin/                  # Workspace Keuangan & Administrasi
│   │   │   └── ...                 # (Rute terisolasi dengan routeRole="ADMIN")
│   │   ├── manager/                # Workspace Operasional Toko & Gudang
│   │   │   └── ...                 # (Rute terisolasi dengan routeRole="MANAGER")
│   │   └── staf/                   # Workspace Kasir POS & Penerimaan Gudang
│   │       └── ...                 # (Rute terisolasi dengan routeRole="STAF")
│   │
│   ├── components/
│   │   ├── ai/
│   │   │   ├── AiAssistantModuleView.tsx
│   │   │   ├── AiConfirmationCard.tsx
│   │   │   ├── AiReactiveOrb.tsx
│   │   │   └── AiOrbFallback.tsx
│   │   ├── customers/
│   │   │   └── CustomersModuleView.tsx
│   │   ├── reports/
│   │   │   └── ReportsModuleView.tsx
│   │   ├── users/
│   │   │   └── UsersModuleView.tsx
│   │   └── ui/                     # Komponen GlassCard, FlameButton, dll.
│   │
│   ├── store/
│   │   ├── BusinessStoreProvider.tsx
│   │   ├── types.ts                # Kontrak antarmuka TypeScript store
│   │   ├── seed-data.ts            # Konstanta baseline KPI bulanan
│   │   └── hooks/
│   │       ├── useInventoryActions.ts
│   │       ├── useFinanceActions.ts
│   │       ├── useTradeActions.ts
│   │       └── useSystemActions.ts
│   │
│   ├── data/
│   │   └── initial-mock-data.ts    # Dataset awal produk, pengguna, mitra & transaksi
│   └── lib/
│       ├── rbac.ts                 # Definisi UserRole, metadata & basePath
│       └── format.ts               # Utilitas formatRupiah & penanggalan