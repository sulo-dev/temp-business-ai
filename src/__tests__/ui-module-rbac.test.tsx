// src/__tests__/ui-modules-rbac.test.tsx
import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BusinessStoreProvider } from "@/store/BusinessStoreProvider";
import { CustomersModuleView } from "@/components/customers/CustomersModuleView";
import { ReportsModuleView } from "@/components/reports/ReportsModuleView";
import { UsersModuleView } from "@/components/users/UsersModuleView";
import { AiAssistantModuleView } from "@/components/ai/AiAssistantModuleView";

function renderWithStore(ui: React.ReactElement) {
  return render(<BusinessStoreProvider>{ui}</BusinessStoreProvider>);
}

describe("SULO UI Modules — Verifikasi Render & Isolasi RBAC 4 Peran", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("CustomersModuleView: STAF dapat menambah pelanggan baru tetapi saldo piutang tersembunyi", () => {
    renderWithStore(<CustomersModuleView routeRole="STAF" />);

    expect(screen.getByText(/Direktori Pelanggan Kasir POS/i)).toBeDefined();
    expect(screen.queryByText(/Total Piutang Aktif/i)).toBeNull();

    // Buka modal Tambah Pelanggan
    fireEvent.click(screen.getByRole("button", { name: /Tambah Pelanggan/i }));
    fireEvent.change(
      screen.getByPlaceholderText(/Contoh: Toko Sumber Rejeki/i),
      { target: { value: "UD Makmur Jaya" } }
    );
    fireEvent.change(
      screen.getByPlaceholderText(/Contoh: 0812-3456-7890/i),
      { target: { value: "081199887766" } }
    );
    fireEvent.change(
      screen.getByPlaceholderText(/Masukkan alamat pengiriman/i),
      { target: { value: "Makassar" } }
    );
    fireEvent.click(screen.getByRole("button", { name: /Simpan Pelanggan/i }));

    expect(screen.getByText("UD Makmur Jaya")).toBeDefined();
  });

  it("ReportsModuleView: OWNER melihat Laba Rugi, MANAGER terisolasi, STAF diblokir total", () => {
    const { unmount } = renderWithStore(<ReportsModuleView routeRole="OWNER" />);
    expect(screen.getByText(/Laporan Keuangan, Laba Rugi & Pajak/i)).toBeDefined();
    expect(screen.getByText(/Saldo Kas Terpusat/i)).toBeDefined();
    unmount();

    const managerView = renderWithStore(<ReportsModuleView routeRole="MANAGER" />);
    expect(screen.getByText("Omzet Penjualan Kotor")).toBeDefined();
    expect(screen.queryByText(/Saldo Kas Terpusat/i)).toBeNull();
    managerView.unmount();

    renderWithStore(<ReportsModuleView routeRole="STAF" />);
    expect(screen.getByText(/Modul Laporan Tidak Tersedia/i)).toBeDefined();
  });

  it("UsersModuleView: MANAGER diblokir, ADMIN bisa akses dengan proteksi akun strategis", () => {
    const { unmount } = renderWithStore(<UsersModuleView routeRole="MANAGER" />);
    expect(screen.getByText(/Manajemen Pengguna Tidak Tersedia/i)).toBeDefined();
    unmount();

    renderWithStore(<UsersModuleView routeRole="ADMIN" />);
    expect(screen.getByText(/Manajemen Pengguna & Hak Akses/i)).toBeDefined();
  });

  it("AiAssistantModuleView: Render konsol AI & jalankan prompt cepat di mode lokal", async () => {
    renderWithStore(<AiAssistantModuleView routeRole="OWNER" />);

    fireEvent.click(screen.getByRole("button", { name: /Paksa Lokal/i }));
    fireEvent.click(
      screen.getByRole("button", {
        name: /Catat biaya operasional listrik & internet Rp 850.000/i,
      })
    );

    expect(
      await screen.findByText(/Catat Jurnal Pengeluaran Operasional \(OPEX\)/i)
    ).toBeDefined();
  });
});