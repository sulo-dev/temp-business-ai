// src/__tests__/all-store-flows.test.tsx
import React from "react";
import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  BusinessStoreProvider,
  useBusinessStore,
} from "@/store/BusinessStoreProvider";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <BusinessStoreProvider>{children}</BusinessStoreProvider>
);

describe("SULO Store — Pengujian Modul Suppliers, Inventori, Users & Settings", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("Modul Suppliers & AP: Pembelian Tempo menambah utang pemasok & pelunasan mengurangi kas", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    const supplier = result.current.suppliers[0];
    const product = result.current.products[0];
    const initialPayable = supplier.activePayableBalance;
    const initialCash = result.current.kpiSummary.centralCashBalance;

    let poRef = "";
    act(() => {
      const res = result.current.recordPurchase({
        supplierId: supplier.id,
        productId: product.id,
        quantity: 5,
        unitPurchasePrice: 40000,
        paymentTerm: "TEMPO",
        paymentMethod: "Tempo",
        dueDate: "2026-12-20",
      });
      poRef = res.refNumber;
    });

    // Utang pemasok naik Rp 200.000, kas pusat belum berkurang
    const updatedSupplier = result.current.suppliers.find((s) => s.id === supplier.id)!;
    expect(updatedSupplier.activePayableBalance).toBe(initialPayable + 200000);
    expect(result.current.kpiSummary.centralCashBalance).toBe(initialCash);

    // Pelunasan Utang Pemasok (AP)
    const poTx = result.current.transactions.find((t) => t.refNumber === poRef)!;
    act(() => {
      result.current.settlePayable(poTx.id, "Transfer Bank");
    });

    expect(result.current.kpiSummary.centralCashBalance).toBe(initialCash - 200000);
  });

  it("Modul Inventori: Warehouse Receiving & Stock Opname mencatat log kartu stok", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    const product = result.current.products[0];
    const startStock = product.currentStock;
    const startWac = product.activeWacHpp;

    // 1. Penerimaan gudang non-PO (+10 unit, HPP WAC tidak boleh berubah)
    act(() => {
      result.current.recordWarehouseReceiving(product.id, 10, "Kiriman cabang");
    });

    const afterReceive = result.current.products.find((p) => p.id === product.id)!;
    expect(afterReceive.currentStock).toBe(startStock + 10);
    expect(afterReceive.activeWacHpp).toBe(startWac);

    // 2. Stock Opname selisih -2 unit
    act(() => {
      result.current.recordStockOpname({
        productId: product.id,
        physicalStock: startStock + 8,
        reason: "Barang rusak kemasan",
      });
    });

    const afterOpname = result.current.products.find((p) => p.id === product.id)!;
    expect(afterOpname.currentStock).toBe(startStock + 8);
    expect(result.current.stockLogs[0].movementType).toBe("OPNAME_ADJ");
    expect(result.current.stockLogs[0].quantityDelta).toBe(-2);
  });

  it("Modul Users & Settings: Tambah user, ubah peran, & perbarui tarif pajak PPN", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    act(() => {
      result.current.addUser({
        fullName: "Budi Santoso",
        email: "budi.kasir@sulo.id",
        role: "STAF",
      });
    });

    const createdUser = result.current.users.find((u) => u.email === "budi.kasir@sulo.id")!;
    expect(createdUser).toBeDefined();
    expect(createdUser.role).toBe("STAF");

    act(() => {
      result.current.updateUserRole(createdUser.id, "MANAGER");
      result.current.updateSettings({
        businessName: "SULO Mart Makassar",
        address: "Jl. Perintis Kemerdekaan",
        phone: "08123456789",
        npwp: "09.123.456.7-801.000",
        taxName: "PPN",
        taxRate: 12,
        taxDefaultEnabled: true,
      });
    });

    expect(result.current.users.find((u) => u.id === createdUser.id)?.role).toBe("MANAGER");
    expect(result.current.settings.taxRate).toBe(12);
    expect(result.current.settings.businessName).toBe("SULO Mart Makassar");
  });
});