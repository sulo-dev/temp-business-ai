// src/__tests__/all-pages-smoke.test.tsx
import React from "react";
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BusinessStoreProvider } from "@/store/BusinessStoreProvider";

// Landing Page
import HomePage from "@/app/page";

// Halaman Workspace OWNER
import OwnerDashboardPage from "@/app/owner/page";
import OwnerPosPage from "@/app/owner/pos/page";
import OwnerInventoryPage from "@/app/owner/inventory/page";
import OwnerSuppliersPage from "@/app/owner/suppliers/page";
import OwnerFinancePage from "@/app/owner/finance/page";
import OwnerSettingsPage from "@/app/owner/settings/page";

// Halaman Workspace ADMIN
import AdminDashboardPage from "@/app/admin/page";
import AdminPosPage from "@/app/admin/pos/page";
import AdminInventoryPage from "@/app/admin/inventory/page";
import AdminSuppliersPage from "@/app/admin/suppliers/page";
import AdminFinancePage from "@/app/admin/finance/page";
import AdminSettingsPage from "@/app/admin/settings/page";

// Halaman Workspace MANAGER
import ManagerDashboardPage from "@/app/manager/page";
import ManagerPosPage from "@/app/manager/pos/page";
import ManagerInventoryPage from "@/app/manager/inventory/page";
import ManagerSuppliersPage from "@/app/manager/suppliers/page";
import ManagerFinancePage from "@/app/manager/finance/page";
import ManagerSettingsPage from "@/app/manager/settings/page";

// Halaman Workspace STAF
import StafDashboardPage from "@/app/staf/page";
import StafPosPage from "@/app/staf/pos/page";
import StafInventoryPage from "@/app/staf/inventory/page";
import StafSuppliersPage from "@/app/staf/suppliers/page";
import StafFinancePage from "@/app/staf/finance/page";
import StafSettingsPage from "@/app/staf/settings/page";

let mockPathname = "/owner";
const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    prefetch: vi.fn(),
    back: vi.fn(),
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}));

function renderPage(ui: React.ReactElement, pathname = "/owner") {
  mockPathname = pathname;
  return render(<BusinessStoreProvider>{ui}</BusinessStoreProvider>);
}

describe("SULO Business OS — Smoke Test & Isolasi RBAC Seluruh Rute Halaman", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockPush.mockClear();
  });

  it("Landing Page (/): Merender gerbang 4 workspace peran & tombol masuk interaktif", () => {
    const { container } = renderPage(<HomePage />, "/");

    // 1. Pastikan keempat peran RBAC tampil di halaman utama
    expect(screen.getAllByText(/Owner/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Admin/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Manager/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Staf/i).length).toBeGreaterThan(0);

    // 2. Pastikan terdapat tombol atau tautan navigasi untuk keempat workspace
    const interactiveElements = container.querySelectorAll("button, a");
    expect(interactiveElements.length).toBeGreaterThanOrEqual(4);

    // 3. Simulasikan klik pada tombol masuk pertama untuk memastikan bebas runtime error
    const enterButtons = screen.queryAllByRole("button", {
      name: /Masuk|Buka|Owner/i,
    });
    if (enterButtons.length > 0) {
      fireEvent.click(enterButtons[0]);
    }
  });

  describe("Matriks Render Tanpa Crash (24 Rute Halaman Aktif)", () => {
    const routes: Array<{ path: string; element: React.ReactElement }> = [
      // OWNER
      { path: "/owner", element: <OwnerDashboardPage /> },
      { path: "/owner/pos", element: <OwnerPosPage /> },
      { path: "/owner/inventory", element: <OwnerInventoryPage /> },
      { path: "/owner/suppliers", element: <OwnerSuppliersPage /> },
      { path: "/owner/finance", element: <OwnerFinancePage /> },
      { path: "/owner/settings", element: <OwnerSettingsPage /> },
      // ADMIN
      { path: "/admin", element: <AdminDashboardPage /> },
      { path: "/admin/pos", element: <AdminPosPage /> },
      { path: "/admin/inventory", element: <AdminInventoryPage /> },
      { path: "/admin/suppliers", element: <AdminSuppliersPage /> },
      { path: "/admin/finance", element: <AdminFinancePage /> },
      { path: "/admin/settings", element: <AdminSettingsPage /> },
      // MANAGER
      { path: "/manager", element: <ManagerDashboardPage /> },
      { path: "/manager/pos", element: <ManagerPosPage /> },
      { path: "/manager/inventory", element: <ManagerInventoryPage /> },
      { path: "/manager/suppliers", element: <ManagerSuppliersPage /> },
      { path: "/manager/finance", element: <ManagerFinancePage /> },
      { path: "/manager/settings", element: <ManagerSettingsPage /> },
      // STAF
      { path: "/staf", element: <StafDashboardPage /> },
      { path: "/staf/pos", element: <StafPosPage /> },
      { path: "/staf/inventory", element: <StafInventoryPage /> },
      { path: "/staf/suppliers", element: <StafSuppliersPage /> },
      { path: "/staf/finance", element: <StafFinancePage /> },
      { path: "/staf/settings", element: <StafSettingsPage /> },
    ];

    for (const route of routes) {
      it(`Merender rute ${route.path} tanpa runtime error`, () => {
        const { container, unmount } = renderPage(route.element, route.path);
        expect(container.innerHTML.length).toBeGreaterThan(50);
        unmount();
      });
    }
  });

  it("Isolasi RBAC Lintas Peran: Saldo Kas Pusat & HPP WAC tersembunyi untuk STAF", () => {
    const stafDash = renderPage(<StafDashboardPage />, "/staf");
    expect(screen.queryByText(/Saldo Kas Terpusat/i)).toBeNull();
    expect(screen.queryByText(/Laba Bersih/i)).toBeNull();
    stafDash.unmount();

    const stafInv = renderPage(<StafInventoryPage />, "/staf/inventory");
    expect(screen.queryByText(/HPP WAC/i)).toBeNull();
    stafInv.unmount();

    const stafPos = renderPage(<StafPosPage />, "/staf/pos");
    expect(screen.queryByRole("button", { name: /Void/i })).toBeNull();
    stafPos.unmount();
  });
});