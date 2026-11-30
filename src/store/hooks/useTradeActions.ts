// src/store/hooks/useTradeActions.ts
"use client";

import { useCallback, useState } from "react";
import {
  INITIAL_CUSTOMERS,
  INITIAL_SUPPLIERS,
  type BusinessSettings,
  type MockCustomer,
  type MockProduct,
  type MockSupplier,
  type MockUser,
} from "@/data/initial-mock-data";
import { SEEDED_TRANSACTIONS } from "../seed-data";
import type {
  CashPaymentMethod,
  ExtendedTransaction,
  NewCashEntryInput,
  NewCustomerInput,
  NewPurchaseInput,
  NewSaleInput,
  NewSupplierInput,
  SaleLineDetail,
  SaleLineInput,
} from "../types";

interface TradeDependencies {
  activeUser: MockUser;
  products: MockProduct[];
  settings: BusinessSettings;
  adjustCashBalance: (delta: number) => void;
  applySaleStockDeduction: (items: SaleLineInput[], refNumber: string, partyName: string) => void;
  applyVoidStockReturn: (items: SaleLineDetail[], refNumber: string, reason: string) => void;
  applyPurchaseWacUpdate: (params: {
    productId: string;
    quantity: number;
    unitPurchasePrice: number;
    refNumber: string;
    supplierName: string;
  }) => {
    newWacHpp: number;
    newPurchaseValuation: number;
    productUnit: string;
    productName: string;
  };
}

export function useTradeActions({
  activeUser,
  products,
  settings,
  adjustCashBalance,
  applySaleStockDeduction,
  applyVoidStockReturn,
  applyPurchaseWacUpdate,
}: TradeDependencies) {
  const [customers, setCustomers] = useState<MockCustomer[]>(INITIAL_CUSTOMERS);
  const [suppliers, setSuppliers] = useState<MockSupplier[]>(INITIAL_SUPPLIERS);
  const [transactions, setTransactions] = useState<ExtendedTransaction[]>(SEEDED_TRANSACTIONS);

  // Memulihkan state pelanggan, pemasok, dan transaksi dari localStorage atau Reset Data Demo
  const hydrateTrade = useCallback(
    (
      nextCustomers: MockCustomer[],
      nextSuppliers: MockSupplier[],
      nextTransactions: ExtendedTransaction[]
    ) => {
      setCustomers(nextCustomers);
      setSuppliers(nextSuppliers);
      setTransactions(nextTransactions);
    },
    []
  );

  const recordSale = (input: NewSaleInput) => {
    if (input.items.length === 0) throw new Error("Keranjang penjualan masih kosong.");
    if (input.paymentTerm === "TEMPO" && (!input.customerId || !input.dueDate)) {
      throw new Error("Penjualan Tempo wajib memilih pelanggan terdaftar dan tanggal jatuh tempo.");
    }

    let subtotal = 0;
    let totalCogs = 0;
    const summaryTitles: string[] = [];
    const lineDetails: SaleLineDetail[] = [];

    for (const line of input.items) {
      const product = products.find((p) => p.id === line.productId);
      if (!product) throw new Error("Produk tidak ditemukan.");
      if (line.quantity <= 0 || line.quantity > product.currentStock) {
        throw new Error(`Stok ${product.name} tidak mencukupi (tersisa ${product.currentStock}).`);
      }
      subtotal += product.sellingPrice * line.quantity;
      totalCogs += Math.round(product.activeWacHpp * line.quantity);
      summaryTitles.push(`${line.quantity}x ${product.name}`);
      lineDetails.push({
        productId: product.id,
        productName: product.name,
        quantity: line.quantity,
        unitPrice: product.sellingPrice,
      });
    }

    const discount = Math.min(subtotal, Math.max(0, input.discountAmount || 0));
    const netAmount = subtotal - discount;
    const taxAmount = input.applyGlobalTax
      ? Math.round((netAmount * settings.taxRate) / 100)
      : 0;
    const grandTotal = netAmount + taxAmount;

    const customer = input.customerId
      ? customers.find((c) => c.id === input.customerId)
      : undefined;
    const partyName = customer ? customer.name : "Pelanggan Umum";
    const refNumber = `INV-20261129-${String(transactions.length + 19).padStart(3, "0")}`;

    applySaleStockDeduction(input.items, refNumber, partyName);

    if (input.paymentTerm === "LUNAS") {
      adjustCashBalance(grandTotal);
    }

    if (customer) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customer.id
            ? {
                ...c,
                totalTransactionAmount: c.totalTransactionAmount + grandTotal,
                activeReceivableBalance:
                  input.paymentTerm === "TEMPO"
                    ? c.activeReceivableBalance + grandTotal
                    : c.activeReceivableBalance,
              }
            : c
        )
      );
    }

    const newTx: ExtendedTransaction = {
      id: `tx-${Date.now()}`,
      refNumber,
      type: "SALE",
      category: "Penjualan",
      title: summaryTitles.join(", "),
      partyName,
      customerId: customer?.id,
      items: lineDetails,
      netAmount,
      taxAmount,
      grandTotal,
      totalCogs,
      paymentTerm: input.paymentTerm,
      paymentStatus: input.paymentTerm === "LUNAS" ? "PAID" : "UNPAID",
      paymentMethod: input.paymentTerm === "LUNAS" ? input.paymentMethod : "Tempo",
      dueDate: input.dueDate,
      date: new Date().toISOString(),
      createdByUserId: activeUser.id,
    };

    setTransactions((prev) => [newTx, ...prev]);
    return { refNumber };
  };

  const voidSale = (transactionId: string, reason: string) => {
    const target = transactions.find((t) => t.id === transactionId);
    if (!target || target.type !== "SALE" || target.paymentStatus === "VOID") {
      throw new Error("Faktur tidak valid atau sudah dibatalkan.");
    }

    const cleanReason = reason.trim() || "Dibatalkan oleh otoritas";

    if (target.items && target.items.length > 0) {
      applyVoidStockReturn(target.items, target.refNumber, cleanReason);
    }

    if (target.paymentStatus === "PAID") {
      adjustCashBalance(-target.grandTotal);
    } else if (target.paymentStatus === "UNPAID" && target.customerId) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === target.customerId
            ? {
                ...c,
                totalTransactionAmount: Math.max(0, c.totalTransactionAmount - target.grandTotal),
                activeReceivableBalance: Math.max(0, c.activeReceivableBalance - target.grandTotal),
              }
            : c
        )
      );
    }

    setTransactions((prev) =>
      prev.map((t) =>
        t.id === transactionId
          ? { ...t, paymentStatus: "VOID", voidReason: cleanReason }
          : t
      )
    );
  };

  const recordPurchase = (input: NewPurchaseInput) => {
    const supplier = suppliers.find((s) => s.id === input.supplierId);
    if (!supplier) throw new Error("Pemasok tidak valid.");
    if (input.quantity <= 0 || input.unitPurchasePrice <= 0) {
      throw new Error("Jumlah barang dan harga beli satuan harus lebih besar dari 0.");
    }
    if (input.paymentTerm === "TEMPO" && !input.dueDate) {
      throw new Error("Pembelian Tempo wajib menentukan tanggal jatuh tempo.");
    }

    const refNumber = `PO-20261129-${String(transactions.length + 10).padStart(3, "0")}`;

    const { newWacHpp, newPurchaseValuation, productUnit, productName } = applyPurchaseWacUpdate({
      productId: input.productId,
      quantity: input.quantity,
      unitPurchasePrice: input.unitPurchasePrice,
      refNumber,
      supplierName: supplier.name,
    });

    if (input.paymentTerm === "LUNAS") {
      adjustCashBalance(-newPurchaseValuation);
    } else {
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === supplier.id
            ? { ...s, activePayableBalance: s.activePayableBalance + newPurchaseValuation }
            : s
        )
      );
    }

    const newTx: ExtendedTransaction = {
      id: `tx-${Date.now()}`,
      refNumber,
      type: "PURCHASE",
      category: "Pembelian Stok",
      title: `Restock ${input.quantity} ${productUnit} ${productName}`,
      partyName: supplier.name,
      supplierId: supplier.id,
      netAmount: newPurchaseValuation,
      taxAmount: 0,
      grandTotal: newPurchaseValuation,
      totalCogs: 0,
      paymentTerm: input.paymentTerm,
      paymentStatus: input.paymentTerm === "LUNAS" ? "PAID" : "UNPAID",
      paymentMethod: input.paymentTerm === "LUNAS" ? input.paymentMethod : "Tempo",
      dueDate: input.dueDate,
      date: new Date().toISOString(),
      createdByUserId: activeUser.id,
    };

    setTransactions((prev) => [newTx, ...prev]);
    return { refNumber, newWacHpp };
  };

  const recordCashTransaction = (input: NewCashEntryInput) => {
    if (input.amount <= 0) throw new Error("Nominal kas harus lebih besar dari Rp 0.");
    const refNumber = `FIN-20261129-${String(transactions.length + 5).padStart(3, "0")}`;

    adjustCashBalance(input.type === "INCOME" ? input.amount : -input.amount);

    const newTx: ExtendedTransaction = {
      id: `tx-${Date.now()}`,
      refNumber,
      type: input.type,
      category: input.category,
      title: input.title.trim(),
      partyName: "Operasional Internal",
      netAmount: input.amount,
      taxAmount: 0,
      grandTotal: input.amount,
      totalCogs: 0,
      paymentTerm: "LUNAS",
      paymentStatus: "PAID",
      paymentMethod: input.paymentMethod,
      date: new Date().toISOString(),
      createdByUserId: activeUser.id,
    };

    setTransactions((prev) => [newTx, ...prev]);
    return { refNumber };
  };

  const settleReceivable = (transactionId: string, paymentMethod: CashPaymentMethod) => {
    const target = transactions.find((t) => t.id === transactionId);
    if (!target || target.type !== "SALE" || target.paymentStatus !== "UNPAID") {
      throw new Error("Tagihan piutang tidak valid atau sudah lunas.");
    }

    adjustCashBalance(target.grandTotal);

    if (target.customerId) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === target.customerId
            ? {
                ...c,
                activeReceivableBalance: Math.max(0, c.activeReceivableBalance - target.grandTotal),
              }
            : c
        )
      );
    }

    setTransactions((prev) =>
      prev.map((t) =>
        t.id === transactionId ? { ...t, paymentStatus: "PAID", paymentMethod } : t
      )
    );
  };

  const settlePayable = (transactionId: string, paymentMethod: CashPaymentMethod) => {
    const target = transactions.find((t) => t.id === transactionId);
    if (!target || target.type !== "PURCHASE" || target.paymentStatus !== "UNPAID") {
      throw new Error("Tagihan utang pemasok tidak valid atau sudah lunas.");
    }

    adjustCashBalance(-target.grandTotal);

    if (target.supplierId) {
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === target.supplierId
            ? {
                ...s,
                activePayableBalance: Math.max(0, s.activePayableBalance - target.grandTotal),
              }
            : s
        )
      );
    }

    setTransactions((prev) =>
      prev.map((t) =>
        t.id === transactionId ? { ...t, paymentStatus: "PAID", paymentMethod } : t
      )
    );
  };

  const addCustomer = (input: NewCustomerInput): void => {
    const cleanName = input.name.trim();
    if (!cleanName) {
      throw new Error("Nama pelanggan wajib diisi.");
    }

    const normalizedCode =
      (input.code ?? "").trim().toUpperCase() ||
      `CUS-${String(customers.length + 1).padStart(4, "0")}`;

    if (customers.some((c) => c.code.toUpperCase() === normalizedCode)) {
      throw new Error(`Kode pelanggan ${normalizedCode} sudah terdaftar.`);
    }

    const newCust: MockCustomer = {
      id: `cus-${Date.now()}`,
      code: normalizedCode,
      name: cleanName,
      phone: input.phone.trim() || "-",
      address: input.address.trim() || "-",
      totalTransactionAmount: 0,
      activeReceivableBalance: 0,
    };

    setCustomers((prev) => [newCust, ...prev]);
  };

  const addSupplier = (input: NewSupplierInput): void => {
    if (!input.name.trim() || !input.picName.trim()) {
      throw new Error("Nama perusahaan pemasok dan nama PIC wajib diisi.");
    }

    const normalizedCode =
      (input.code ?? "").trim().toUpperCase() ||
      `SUP-${String(suppliers.length + 1).padStart(4, "0")}`;

    if (suppliers.some((s) => s.code.toUpperCase() === normalizedCode)) {
      throw new Error(`Kode pemasok ${normalizedCode} sudah terdaftar.`);
    }

    const newSup: MockSupplier = {
      id: `sup-${Date.now()}`,
      code: normalizedCode,
      name: input.name.trim(),
      picName: input.picName.trim(),
      phone: input.phone.trim() || "-",
      address: input.address.trim() || "-",
      activePayableBalance: 0,
    };

    setSuppliers((prev) => [newSup, ...prev]);
  };

  return {
    customers,
    suppliers,
    transactions,
    recordSale,
    voidSale,
    recordPurchase,
    recordCashTransaction,
    settleReceivable,
    settlePayable,
    addCustomer,
    addSupplier,
    hydrateTrade,
  };
}