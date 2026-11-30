// src/__tests__/business-store.test.tsx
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

describe("SULO Business OS — Automated QA Suite", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("POS-01 & POS-04: Checkout POS Lunas menambah kas, memotong stok, dan Void mengembalikannya", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    const targetProduct = result.current.products[0];
    const initialStock = targetProduct.currentStock;
    const initialCash = result.current.kpiSummary.centralCashBalance;

    let createdRef = "";

    // 1. Catat Penjualan Lunas (2 unit tanpa PPN)
    act(() => {
      const res = result.current.recordSale({
        items: [{ productId: targetProduct.id, quantity: 2 }],
        applyGlobalTax: false,
        paymentTerm: "LUNAS",
        paymentMethod: "Tunai",
      });
      createdRef = res.refNumber;
    });

    const expectedTotal = targetProduct.sellingPrice * 2;
    const updatedProduct = result.current.products.find(
      (p) => p.id === targetProduct.id
    )!;

    expect(updatedProduct.currentStock).toBe(initialStock - 2);
    expect(result.current.kpiSummary.centralCashBalance).toBe(
      initialCash + expectedTotal
    );

    // 2. Void Faktur tersebut
    const createdTx = result.current.transactions.find(
      (t) => t.refNumber === createdRef
    )!;

    act(() => {
      result.current.voidSale(createdTx.id, "Salah input kasir");
    });

    const restoredProduct = result.current.products.find(
      (p) => p.id === targetProduct.id
    )!;
    expect(restoredProduct.currentStock).toBe(initialStock);
    expect(result.current.kpiSummary.centralCashBalance).toBe(initialCash);
  });

  it("POS-03 & FIN-01: Penjualan Tempo masuk Piutang (AR) dan pelunasan menambah Kas Pusat", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    const customer = result.current.customers[0];
    const product = result.current.products[0];
    const initialReceivable = customer.activeReceivableBalance;
    const initialCash = result.current.kpiSummary.centralCashBalance;

    let refNumber = "";

    act(() => {
      const res = result.current.recordSale({
        items: [{ productId: product.id, quantity: 1 }],
        applyGlobalTax: false,
        paymentTerm: "TEMPO",
        paymentMethod: "Tempo",
        customerId: customer.id,
        dueDate: "2026-12-10",
      });
      refNumber = res.refNumber;
    });

    // Kas belum bertambah saat TEMPO, piutang pelanggan naik
    expect(result.current.kpiSummary.centralCashBalance).toBe(initialCash);
    const updatedCustomer = result.current.customers.find(
      (c) => c.id === customer.id
    )!;
    expect(updatedCustomer.activeReceivableBalance).toBe(
      initialReceivable + product.sellingPrice
    );

    // Pelunasan Piutang
    const tx = result.current.transactions.find(
      (t) => t.refNumber === refNumber
    )!;
    act(() => {
      result.current.settleReceivable(tx.id, "Transfer Bank");
    });

    expect(result.current.kpiSummary.centralCashBalance).toBe(
      initialCash + product.sellingPrice
    );
  });

  it("WAC-01: Purchase Order menghitung ulang HPP Weighted Average Cost secara akurat", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    const product = result.current.products[0];
    const supplier = result.current.suppliers[0];

    const oldStock = product.currentStock;
    const oldWac = product.activeWacHpp;
    const buyQty = 10;
    const buyPrice = oldWac + 10000;

    const expectedNewWac = Number(
      (
        (oldStock * oldWac + buyQty * buyPrice) /
        (oldStock + buyQty)
      ).toFixed(2)
    );

    let calculatedWac = 0;
    act(() => {
      const res = result.current.recordPurchase({
        supplierId: supplier.id,
        productId: product.id,
        quantity: buyQty,
        unitPurchasePrice: buyPrice,
        paymentTerm: "TEMPO",
        paymentMethod: "Tempo",
        dueDate: "2026-12-15",
      });
      calculatedWac = res.newWacHpp;
    });

    expect(calculatedWac).toBe(expectedNewWac);
    const updatedProd = result.current.products.find(
      (p) => p.id === product.id
    )!;
    expect(updatedProd.currentStock).toBe(oldStock + buyQty);
    expect(updatedProd.activeWacHpp).toBe(expectedNewWac);
  });

  it("RBAC-AI: Peran STAF diblokir saat mengeksekusi aksi OPEX dari AI Assistant", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    act(() => {
      result.current.setActiveRole("STAF");
    });

    let execResult = { success: true, message: "" };
    act(() => {
      execResult = result.current.executeAiAction({
        id: "test-opex",
        type: "RECORD_OPEX",
        title: "Uji OPEX Ilegal",
        targetModuleLabel: "Keuangan",
        summary: "Test",
        impactFields: [],
        allowedRoles: ["OWNER", "ADMIN"],
        status: "PENDING",
        payload: { nominal: 500000 },
      });
    });

    expect(execResult.success).toBe(false);
    expect(execResult.message).toContain("Akses ditolak");
  });

  it("PER-01 & PER-03: Perubahan tersimpan ke localStorage dan resetDemoData memulihkan kondisi awal", () => {
    const { result } = renderHook(() => useBusinessStore(), { wrapper });

    const baselineCash = result.current.kpiSummary.centralCashBalance;

    act(() => {
      result.current.recordCashTransaction({
        type: "EXPENSE",
        category: "Operasional",
        title: "Test Biaya Listrik",
        amount: 300000,
        paymentMethod: "Tunai",
      });
    });

    // Pastikan tersimpan ke localStorage
    const rawSaved = window.localStorage.getItem("sulo_business_os_state_v1");
    expect(rawSaved).not.toBeNull();
    expect(result.current.kpiSummary.centralCashBalance).toBe(
      baselineCash - 300000
    );

    // Jalankan Reset Data Demo
    act(() => {
      result.current.resetDemoData();
    });

    expect(result.current.kpiSummary.centralCashBalance).toBe(baselineCash);
  });
});