// src/store/hooks/useInventoryActions.ts
"use client";

import { useCallback, useState } from "react";
import { INITIAL_PRODUCTS, type MockProduct, type MockUser } from "@/data/initial-mock-data";
import { INITIAL_STOCK_LOGS } from "../seed-data";
import type {
  NewProductInput,
  SaleLineDetail,
  SaleLineInput,
  StockMovementLog,
  StockOpnameInput,
} from "../types";

export function useInventoryActions(activeUser: MockUser) {
  const [products, setProducts] = useState<MockProduct[]>(INITIAL_PRODUCTS);
  const [stockLogs, setStockLogs] = useState<StockMovementLog[]>(INITIAL_STOCK_LOGS);

  // Memulihkan state inventori & kartu stok dari localStorage atau Reset Data Demo
  const hydrateInventory = useCallback(
    (nextProducts: MockProduct[], nextStockLogs: StockMovementLog[]) => {
      setProducts(nextProducts);
      setStockLogs(nextStockLogs);
    },
    []
  );

  const addProduct = (input: NewProductInput) => {
    const normalizedSku = input.sku.trim().toUpperCase();
    if (!normalizedSku || !input.name.trim()) {
      throw new Error("Kode SKU dan Nama Produk wajib diisi.");
    }
    if (products.some((p) => p.sku.toUpperCase() === normalizedSku)) {
      throw new Error(`Kode SKU ${normalizedSku} sudah terdaftar.`);
    }

    const timestamp = Date.now();
    const newProduct: MockProduct = {
      id: `prd-${timestamp}`,
      sku: normalizedSku,
      name: input.name.trim(),
      category: input.category.trim() || "Umum",
      unit: input.unit.trim() || "pcs",
      sellingPrice: Math.max(0, input.sellingPrice),
      activeWacHpp: Math.max(0, input.initialWacHpp),
      currentStock: Math.max(0, input.initialStock),
      minStock: Math.max(0, input.minStock),
      status: "ACTIVE",
    };

    setProducts((prev) => [newProduct, ...prev]);

    if (newProduct.currentStock > 0) {
      setStockLogs((prev) => [
        {
          id: `stk-${timestamp}-init`,
          date: new Date().toISOString(),
          productId: newProduct.id,
          sku: newProduct.sku,
          productName: newProduct.name,
          movementType: "PURCHASE_IN",
          quantityDelta: newProduct.currentStock,
          balanceAfter: newProduct.currentStock,
          reference: "INIT-SKU",
          note: "Saldo stok awal pendaftaran SKU",
          actorName: activeUser.fullName,
        },
        ...prev,
      ]);
    }
  };

  const toggleProductArchive = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, status: p.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE" }
          : p
      )
    );
  };

  const recordStockOpname = (input: StockOpnameInput) => {
    const product = products.find((p) => p.id === input.productId);
    if (!product) throw new Error("Produk tidak ditemukan.");
    if (input.physicalStock < 0) throw new Error("Stok fisik tidak boleh negatif.");

    const difference = input.physicalStock - product.currentStock;
    if (difference === 0) {
      throw new Error("Stok fisik sama dengan stok sistem. Tidak ada selisih penyesuaian.");
    }

    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
    const opnameRef = `OPN-${dateStamp}-${String(stockLogs.length + 1).padStart(3, "0")}`;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, currentStock: input.physicalStock } : p
      )
    );

    setStockLogs((prev) => [
      {
        id: `stk-${now.getTime()}-opn`,
        date: now.toISOString(),
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        movementType: "OPNAME_ADJ",
        quantityDelta: difference,
        balanceAfter: input.physicalStock,
        reference: opnameRef,
        note: input.reason.trim() || "Penyesuaian Stock Opname fisik",
        actorName: activeUser.fullName,
      },
      ...prev,
    ]);

    return { difference };
  };

  const recordWarehouseReceiving = (productId: string, quantity: number, note: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) throw new Error("Produk tidak ditemukan.");
    if (quantity <= 0) throw new Error("Jumlah barang masuk harus lebih dari 0.");

    const nextStock = product.currentStock + quantity;
    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, "");
    const ref = `RCV-${dateStamp}-${String(stockLogs.length + 1).padStart(3, "0")}`;

    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, currentStock: nextStock } : p))
    );

    setStockLogs((prev) => [
      {
        id: `stk-${now.getTime()}-rcv`,
        date: now.toISOString(),
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        movementType: "WAREHOUSE_IN",
        quantityDelta: quantity,
        balanceAfter: nextStock,
        reference: ref,
        note: note.trim() || "Penerimaan fisik barang masuk oleh Staf",
        actorName: activeUser.fullName,
      },
      ...prev,
    ]);
  };

  // Helper internal untuk pemotongan stok saat Penjualan POS
  const applySaleStockDeduction = (
    items: SaleLineInput[],
    refNumber: string,
    partyName: string
  ) => {
    const newLogs: StockMovementLog[] = [];
    const nowIso = new Date().toISOString();
    const timestamp = Date.now();

    setProducts((prev) =>
      prev.map((prod) => {
        const sold = items.find((i) => i.productId === prod.id);
        if (!sold) return prod;
        const nextStock = prod.currentStock - sold.quantity;
        newLogs.push({
          id: `stk-${timestamp}-sale-${prod.id}`,
          date: nowIso,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          movementType: "SALE_OUT",
          quantityDelta: -sold.quantity,
          balanceAfter: nextStock,
          reference: refNumber,
          note: `Penjualan ke ${partyName}`,
          actorName: activeUser.fullName,
        });
        return { ...prod, currentStock: nextStock };
      })
    );
    setStockLogs((prev) => [...newLogs, ...prev]);
  };

  // Helper internal untuk pengembalian stok saat Void Faktur
  const applyVoidStockReturn = (
    items: SaleLineDetail[],
    refNumber: string,
    reason: string
  ) => {
    const returnLogs: StockMovementLog[] = [];
    const nowIso = new Date().toISOString();
    const timestamp = Date.now();

    setProducts((prev) =>
      prev.map((prod) => {
        const item = items.find((i) => i.productId === prod.id);
        if (!item) return prod;
        const nextStock = prod.currentStock + item.quantity;
        returnLogs.push({
          id: `stk-${timestamp}-void-${prod.id}`,
          date: nowIso,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          movementType: "VOID_RETURN",
          quantityDelta: item.quantity,
          balanceAfter: nextStock,
          reference: refNumber,
          note: `Pengembalian stok akibat Void (${reason})`,
          actorName: activeUser.fullName,
        });
        return { ...prod, currentStock: nextStock };
      })
    );
    setStockLogs((prev) => [...returnLogs, ...prev]);
  };

  // Helper internal untuk pembaruan stok & HPP WAC saat Restock (PO)
  const applyPurchaseWacUpdate = (params: {
    productId: string;
    quantity: number;
    unitPurchasePrice: number;
    refNumber: string;
    supplierName: string;
  }) => {
    const product = products.find((p) => p.id === params.productId);
    if (!product) throw new Error("Produk tidak ditemukan.");

    const oldValuation = product.currentStock * product.activeWacHpp;
    const newPurchaseValuation = params.quantity * params.unitPurchasePrice;
    const combinedStock = product.currentStock + params.quantity;
    const newWacHpp =
      combinedStock > 0
        ? Number(((oldValuation + newPurchaseValuation) / combinedStock).toFixed(2))
        : params.unitPurchasePrice;

    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? { ...p, currentStock: combinedStock, activeWacHpp: newWacHpp }
          : p
      )
    );

    setStockLogs((prev) => [
      {
        id: `stk-${Date.now()}-po-${product.id}`,
        date: new Date().toISOString(),
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        movementType: "PURCHASE_IN",
        quantityDelta: params.quantity,
        balanceAfter: combinedStock,
        reference: params.refNumber,
        note: `Restock dari ${params.supplierName} (HPP WAC baru: Rp ${newWacHpp.toLocaleString("id-ID")})`,
        actorName: activeUser.fullName,
      },
      ...prev,
    ]);

    return { newWacHpp, newPurchaseValuation, productUnit: product.unit, productName: product.name };
  };

  return {
    products,
    stockLogs,
    addProduct,
    toggleProductArchive,
    recordStockOpname,
    recordWarehouseReceiving,
    applySaleStockDeduction,
    applyVoidStockReturn,
    applyPurchaseWacUpdate,
    hydrateInventory,
  };
}