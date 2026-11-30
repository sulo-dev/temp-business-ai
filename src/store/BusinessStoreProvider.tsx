// src/store/BusinessStoreProvider.tsx
"use client";

import React, { createContext, useContext, useMemo, useState } from "react";
import type { UserRole } from "@/lib/rbac";
import { MOCK_USERS_BY_ROLE } from "@/data/initial-mock-data";
import {
  BASELINE_MONTH_COGS,
  BASELINE_MONTH_OPEX,
  BASELINE_MONTH_REVENUE,
} from "./seed-data";
import { useInventoryActions } from "./hooks/useInventoryActions";
import { useFinanceActions } from "./hooks/useFinanceActions";
import { useTradeActions } from "./hooks/useTradeActions";
import { useSystemActions } from "./hooks/useSystemActions";
import type {
  AiExecutionResult,
  BusinessStoreContextValue,
  DerivedNotification,
  KpiSummary,
} from "./types";
import type { AiProposedAction } from "@/components/ai/AiConfirmationCard";
import { formatRupiah } from "@/lib/format";

export * from "./types";

const BusinessStoreContext = createContext<BusinessStoreContextValue | null>(null);

function getDefaultDueDate(daysAhead = 7): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().split("T")[0];
}

export function BusinessStoreProvider({ children }: { children: React.ReactNode }) {
  const [activeRole, setActiveRole] = useState<UserRole>("OWNER");
  const activeUser = MOCK_USERS_BY_ROLE[activeRole];

  const inventory = useInventoryActions(activeUser);
  const finance = useFinanceActions();
  const system = useSystemActions(activeUser);
  const trade = useTradeActions({
    activeUser,
    products: inventory.products,
    settings: finance.settings,
    adjustCashBalance: finance.adjustCashBalance,
    applySaleStockDeduction: inventory.applySaleStockDeduction,
    applyVoidStockReturn: inventory.applyVoidStockReturn,
    applyPurchaseWacUpdate: inventory.applyPurchaseWacUpdate,
  });

  const notifications = useMemo<DerivedNotification[]>(() => {
    const lowStockAlerts: DerivedNotification[] = inventory.products
      .filter((p) => p.status === "ACTIVE" && p.currentStock <= p.minStock)
      .map((p) => ({
        id: `low-${p.id}`,
        priority: "HIGH",
        title: `Stok Menipis: ${p.name}`,
        message: `Sisa ${p.currentStock} ${p.unit} (batas minimum ${p.minStock} ${p.unit}). Segera restock.`,
        actionHref: "/inventory",
      }));

    const unpaidReceivables: DerivedNotification[] = trade.transactions
      .filter((tx) => tx.type === "SALE" && tx.paymentStatus === "UNPAID")
      .map((tx) => ({
        id: `ar-${tx.id}`,
        priority: "NORMAL",
        title: `Piutang Tempo: ${tx.partyName}`,
        message: `${tx.refNumber} menunggu pelunasan (jatuh tempo ${tx.dueDate || "-"}).`,
        actionHref: "/finance",
      }));

    return [...lowStockAlerts, ...unpaidReceivables];
  }, [inventory.products, trade.transactions]);

  const kpiSummary = useMemo<KpiSummary>(() => {
    let dynamicRevenue = 0;
    let dynamicCogs = 0;
    let dynamicOpex = 0;

    for (const tx of trade.transactions) {
      if (tx.paymentStatus === "VOID") continue;
      if (tx.type === "SALE") {
        dynamicRevenue += tx.netAmount;
        dynamicCogs += tx.totalCogs;
      } else if (tx.type === "EXPENSE") {
        dynamicOpex += tx.netAmount;
      }
    }

    const totalRevenue = BASELINE_MONTH_REVENUE + dynamicRevenue;
    const totalCogs = BASELINE_MONTH_COGS + dynamicCogs;
    const operatingExpenses = BASELINE_MONTH_OPEX + dynamicOpex;
    const netProfit = totalRevenue - totalCogs - operatingExpenses;

    return {
      totalRevenue,
      totalCogs,
      operatingExpenses,
      netProfit,
      centralCashBalance: finance.settings.centralCashBalance,
    };
  }, [trade.transactions, finance.settings.centralCashBalance]);

  const executeAiAction = (action: AiProposedAction): AiExecutionResult => {
    if (!action.allowedRoles.includes(activeRole)) {
      return {
        success: false,
        message: `Akses ditolak: peran ${activeRole} tidak memiliki izin mengeksekusi ${action.type}.`,
      };
    }

    const payload = action.payload ?? {};

    try {
      switch (action.type) {
        case "RECORD_OPEX": {
          const nominal = Math.max(0, Number(payload.nominal ?? 850000));
          const { refNumber } = trade.recordCashTransaction({
            type: "EXPENSE",
            category: "Operasional & Utilitas",
            title:
              payload.note?.trim() ||
              `Pengeluaran Operasional (AI • ${activeUser.fullName})`,
            amount: nominal,
            paymentMethod: "Transfer Bank",
          });

          return {
            success: true,
            message: `Jurnal ${refNumber} sebesar ${formatRupiah(nominal)} tercatat. Saldo kas pusat & laba bersih diperbarui.`,
          };
        }

        case "SETTLE_RECEIVABLE": {
          const unpaidSaleTx = trade.transactions.find(
            (tx) => tx.type === "SALE" && tx.paymentStatus === "UNPAID"
          );

          if (!unpaidSaleTx) {
            return {
              success: false,
              message: "Tidak ditemukan faktur penjualan tempo yang belum lunas.",
            };
          }

          trade.settleReceivable(unpaidSaleTx.id, "Transfer Bank");

          return {
            success: true,
            message: `Faktur ${unpaidSaleTx.refNumber} (${unpaidSaleTx.partyName}) sebesar ${formatRupiah(unpaidSaleTx.grandTotal)} dilunasi ke kas pusat.`,
          };
        }

        case "DRAFT_RESTOCK_PO": {
          const targetProduct =
            inventory.products.find((p) => p.id === payload.productId) ??
            inventory.products[0];
          const targetSupplier = trade.suppliers[0];
          const qty = Math.max(1, Number(payload.qty ?? 25));

          if (!targetProduct || !targetSupplier) {
            return {
              success: false,
              message: "Data produk atau pemasok tidak tersedia untuk membuat PO.",
            };
          }

          const unitPurchasePrice = Number(
            payload.unitCost ?? targetProduct.activeWacHpp
          );

          const { refNumber, newWacHpp } = trade.recordPurchase({
            supplierId: targetSupplier.id,
            productId: targetProduct.id,
            quantity: qty,
            unitPurchasePrice,
            paymentTerm: "TEMPO",
            paymentMethod: "Tempo",
            dueDate: getDefaultDueDate(7),
          });

          return {
            success: true,
            message: `PO ${refNumber} (+${qty} ${targetProduct.unit} ${targetProduct.name}) diproses dengan HPP WAC baru ${formatRupiah(newWacHpp)}.`,
          };
        }

        case "STOCK_OPNAME_ADJUST": {
          const targetProduct =
            inventory.products.find((p) => p.id === payload.productId) ??
            inventory.products[0];

          if (!targetProduct) {
            return {
              success: false,
              message: "Produk audit opname tidak ditemukan.",
            };
          }

          const physicalStock = Math.max(
            0,
            targetProduct.currentStock + Number(payload.qty ?? 0)
          );

          const { difference } = inventory.recordStockOpname({
            productId: targetProduct.id,
            physicalStock,
            reason:
              payload.note?.trim() ||
              `Audit Stock Opname via AI Assistant oleh ${activeUser.fullName}`,
          });

          return {
            success: true,
            message: `Stock Opname ${targetProduct.name} tercatat (stok fisik: ${physicalStock} ${targetProduct.unit}, selisih: ${difference}).`,
          };
        }

        case "INBOUND_RECEIVING": {
          const targetProduct =
            inventory.products.find((p) => p.id === payload.productId) ??
            inventory.products[0];
          const qty = Math.max(1, Number(payload.qty ?? 20));

          if (!targetProduct) {
            return {
              success: false,
              message: "Produk penerimaan barang tidak ditemukan.",
            };
          }

          inventory.recordWarehouseReceiving(
            targetProduct.id,
            qty,
            `Penerimaan fisik gudang via AI Assistant oleh ${activeUser.fullName}`
          );

          return {
            success: true,
            message: `Penerimaan +${qty} ${targetProduct.unit} ${targetProduct.name} tercatat ke Kartu Stok.`,
          };
        }

        case "REGISTER_CUSTOMER": {
          const customerName = (
            payload.customerName ?? "CV Mitra Sejahtera"
          ).trim();

          trade.addCustomer({
            name: customerName,
            phone: payload.customerPhone ?? "0812-4400-8899",
            address: "Makassar, Sulawesi Selatan",
          });

          return {
            success: true,
            message: `Pelanggan "${customerName}" berhasil ditambahkan ke direktori POS.`,
          };
        }

        default:
          return { success: false, message: "Jenis aksi AI tidak dikenali." };
      }
    } catch (err) {
      return {
        success: false,
        message:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat mengeksekusi aksi AI.",
      };
    }
  };

  return (
    <BusinessStoreContext.Provider
      value={{
        activeRole,
        activeUser,
        setActiveRole,
        settings: finance.settings,
        users: system.users,
        products: inventory.products,
        stockLogs: inventory.stockLogs,
        customers: trade.customers,
        suppliers: trade.suppliers,
        transactions: trade.transactions,
        notifications,
        kpiSummary,
        recordSale: trade.recordSale,
        voidSale: trade.voidSale,
        recordPurchase: trade.recordPurchase,
        recordCashTransaction: trade.recordCashTransaction,
        settleReceivable: trade.settleReceivable,
        settlePayable: trade.settlePayable,
        addCustomer: trade.addCustomer,
        addSupplier: trade.addSupplier,
        addProduct: inventory.addProduct,
        toggleProductArchive: inventory.toggleProductArchive,
        recordStockOpname: inventory.recordStockOpname,
        recordWarehouseReceiving: inventory.recordWarehouseReceiving,
        addUser: system.addUser,
        updateUserRole: system.updateUserRole,
        toggleUserStatus: system.toggleUserStatus,
        updateSettings: finance.updateSettings,
        executeAiAction,
      }}
    >
      {children}
    </BusinessStoreContext.Provider>
  );
}

export function useBusinessStore() {
  const ctx = useContext(BusinessStoreContext);
  if (!ctx) {
    throw new Error("useBusinessStore harus digunakan di dalam BusinessStoreProvider");
  }
  return ctx;
}