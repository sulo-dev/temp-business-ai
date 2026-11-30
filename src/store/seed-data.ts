// src/store/seed-data.ts
import { INITIAL_TRANSACTIONS } from "@/data/initial-mock-data";
import type { ExtendedTransaction, StockMovementLog } from "./types";

export const BASELINE_MONTH_REVENUE = 46975000;
export const BASELINE_MONTH_COGS = 21396500;
export const BASELINE_MONTH_OPEX = 8715000;

export const SEEDED_TRANSACTIONS: ExtendedTransaction[] = [
  ...INITIAL_TRANSACTIONS.map((tx) => {
    if (tx.id === "tx-01") {
      return {
        ...tx,
        items: [
          { productId: "prd-01", productName: "Kopi Arabika Toraja 250g", quantity: 3, unitPrice: 85000 },
          { productId: "prd-02", productName: "Kopi Susu Gula Aren 250ml", quantity: 5, unitPrice: 18000 },
        ],
      };
    }
    if (tx.id === "tx-02") {
      return {
        ...tx,
        customerId: "cus-01",
        items: [
          { productId: "prd-03", productName: "Kopi Susu Gula Aren 1L", quantity: 15, unitPrice: 62000 },
        ],
      };
    }
    return tx;
  }),
  {
    id: "tx-05",
    refNumber: "PO-20261125-006",
    type: "PURCHASE",
    category: "Pembelian Stok",
    title: "Restock 30 pcs Kopi Arabika Toraja 250g",
    partyName: "Roastery Toraja Maju",
    supplierId: "sup-01",
    netAmount: 1650000,
    taxAmount: 0,
    grandTotal: 1650000,
    totalCogs: 0,
    paymentTerm: "TEMPO",
    paymentStatus: "UNPAID",
    paymentMethod: "Tempo",
    dueDate: "2026-12-05",
    date: "2026-11-25T14:00:00",
    createdByUserId: "usr-03",
  },
];

export const INITIAL_STOCK_LOGS: StockMovementLog[] = [
  {
    id: "stk-01",
    date: "2026-11-25T14:00:00",
    productId: "prd-01",
    sku: "SKU-KP-001",
    productName: "Kopi Arabika Toraja 250g",
    movementType: "PURCHASE_IN",
    quantityDelta: 30,
    balanceAfter: 45,
    reference: "PO-20261125-006",
    note: "Restock dari Roastery Toraja Maju",
    actorName: "Rina Kartika",
  },
  {
    id: "stk-02",
    date: "2026-11-28T10:15:00",
    productId: "prd-03",
    sku: "SKU-MN-002",
    productName: "Kopi Susu Gula Aren 1L",
    movementType: "SALE_OUT",
    quantityDelta: -15,
    balanceAfter: 8,
    reference: "INV-20261128-015",
    note: "Penjualan Tempo ke Kafe Senja Makassar",
    actorName: "Fajar Pratama",
  },
];