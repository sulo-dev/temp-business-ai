// src/store/BusinessStoreProvider.tsx
"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  canAccessModule,
  ROLE_METADATA,
  type UserRole,
} from "@/lib/rbac";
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
import {
  clearPersistedStore,
  loadPersistedStore,
  savePersistedStore,
  type SuloPersistedSnapshot,
} from "./persistence";
import type {
  AiExecutionResult,
  BusinessStoreContextValue,
  DerivedNotification,
  KpiSummary,
  PartialReturnSaleInput,
  StockMovementLog,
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

/** Menghapus entri StockMovementLog dengan ID kembar (misalnya akibat double-invocation React Strict Mode) */
function deduplicateStockLogs(logs: StockMovementLog[]): StockMovementLog[] {
  const seen = new Set<string>();
  const uniqueLogs: StockMovementLog[] = [];

  for (const log of logs) {
    if (!seen.has(log.id)) {
      seen.add(log.id);
      uniqueLogs.push(log);
    }
  }

  return uniqueLogs;
}

export function BusinessStoreProvider({ children }: { children: React.ReactNode }) {
  const [activeRole, setActiveRole] = useState<UserRole>("OWNER");
  const [isStoreHydrated, setIsStoreHydrated] = useState(false);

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

  // Pastikan daftar mutasi stok selalu bebas duplikat ID
  const uniqueStockLogs = useMemo(
    () => deduplicateStockLogs(inventory.stockLogs),
    [inventory.stockLogs]
  );

  // Simpan snapshot data bawaan (seed) untuk kebutuhan Reset Data Demo
  const initialSeedRef = useRef<Omit<
    SuloPersistedSnapshot,
    "version" | "updatedAt"
  > | null>(null);

  // 1. Hidrasi state dari localStorage sekali saat mount di klien
  useEffect(() => {
    if (!initialSeedRef.current) {
      initialSeedRef.current = {
        activeRole: "OWNER",
        settings: finance.settings,
        users: system.users,
        products: inventory.products,
        stockLogs: deduplicateStockLogs(inventory.stockLogs),
        customers: trade.customers,
        suppliers: trade.suppliers,
        transactions: trade.transactions,
      };
    }

    const saved = loadPersistedStore();
    if (saved) {
      setActiveRole(saved.activeRole);
      finance.hydrateFinance(saved.settings);
      system.hydrateSystem(saved.users);
      inventory.hydrateInventory(
        saved.products,
        deduplicateStockLogs(saved.stockLogs)
      );
      trade.hydrateTrade(
        saved.customers,
        saved.suppliers,
        saved.transactions
      );
    }

    setIsStoreHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 2. Auto-save ke localStorage setiap kali state bisnis berubah setelah hidrasi
  useEffect(() => {
    if (!isStoreHydrated) return;

    savePersistedStore({
      activeRole,
      settings: finance.settings,
      users: system.users,
      products: inventory.products,
      stockLogs: uniqueStockLogs,
      customers: trade.customers,
      suppliers: trade.suppliers,
      transactions: trade.transactions,
    });
  }, [
    isStoreHydrated,
    activeRole,
    finance.settings,
    system.users,
    inventory.products,
    uniqueStockLogs,
    trade.customers,
    trade.suppliers,
    trade.transactions,
  ]);

  // 3. Fungsi Reset Data Demo ke kondisi awal
  const resetDemoData = useCallback(() => {
    clearPersistedStore();

    const seed = initialSeedRef.current;
    if (!seed) return;

    setActiveRole(seed.activeRole);
    finance.hydrateFinance(seed.settings);
    system.hydrateSystem(seed.users);
    inventory.hydrateInventory(
      seed.products,
      deduplicateStockLogs(seed.stockLogs)
    );
    trade.hydrateTrade(seed.customers, seed.suppliers, seed.transactions);
  }, [finance, system, inventory, trade]);

  // Guard idempoten agar faktur yang sudah VOID tidak diproses ulang
  const voidSale = useCallback(
    (transactionId: string, reason = "") => {
      const targetTx = trade.transactions.find((tx) => tx.id === transactionId);
      if (targetTx?.paymentStatus === "VOID") {
        return;
      }
      trade.voidSale(transactionId, reason);
    },
    [trade]
  );

  // Retur barang sebagian (Partial Refund) dengan pemulihan stok, PPN, HPP & kas/piutang proporsional
  const partialReturnSale = useCallback(
    (input: PartialReturnSaleInput) => {
      const targetTx = trade.transactions.find(
        (tx) => tx.id === input.transactionId
      );
      if (!targetTx || targetTx.type !== "SALE") {
        throw new Error("Faktur penjualan tidak ditemukan.");
      }
      if (targetTx.paymentStatus === "VOID") {
        throw new Error("Faktur yang sudah VOID tidak dapat diretur.");
      }
      if (!targetTx.items || targetTx.items.length === 0) {
        throw new Error("Faktur ini tidak memiliki rincian item untuk diretur.");
      }

      const validReturnLines = input.items
        .filter((entry) => entry.quantity > 0)
        .map((entry) => {
          const origLine = targetTx.items!.find(
            (l) => l.productId === entry.productId
          );
          if (!origLine) {
            throw new Error("Item retur tidak ditemukan pada faktur.");
          }
          if (entry.quantity > origLine.quantity) {
            throw new Error(
              `Jumlah retur ${origLine.productName} melebihi jumlah beli (${origLine.quantity}).`
            );
          }
          return { origLine, returnQty: entry.quantity };
        });

      if (validReturnLines.length === 0) {
        throw new Error("Pilih minimal 1 item dengan jumlah retur lebih dari 0.");
      }

      const origGrossSubtotal = targetTx.items.reduce(
        (sum, l) => sum + l.unitPrice * l.quantity,
        0
      );
      const returnedGrossSubtotal = validReturnLines.reduce(
        (sum, r) => sum + r.origLine.unitPrice * r.returnQty,
        0
      );

      // Hitung proporsi diskon & PPN agar pembukuan tetap presisi
      const netRatio =
        origGrossSubtotal > 0 ? targetTx.netAmount / origGrossSubtotal : 1;
      const taxRatio =
        targetTx.netAmount > 0 ? targetTx.taxAmount / targetTx.netAmount : 0;

      const returnedNetAmount = Math.round(returnedGrossSubtotal * netRatio);
      const returnedTaxAmount = Math.round(returnedNetAmount * taxRatio);
      const refundGrandTotal = returnedNetAmount + returnedTaxAmount;

      const nowIso = new Date().toISOString();
      const todayStr = nowIso.split("T")[0];
      const uniqueSeed =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().slice(0, 8)
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const returnRefNumber = `RTR-${targetTx.refNumber.replace(
        /^INV-/,
        ""
      )}-${uniqueSeed.slice(0, 4).toUpperCase()}`;
      const cleanReason = input.reason.trim() || "Retur sebagian oleh pelanggan";

      let returnedCogs = 0;
      const newLogs: StockMovementLog[] = [];

      // 1. Kembalikan stok fisik ke produk & catat kartu stok PARTIAL_RETURN
      const updatedProducts = inventory.products.map((prod) => {
        const matchedReturn = validReturnLines.find(
          (r) => r.origLine.productId === prod.id
        );
        if (!matchedReturn) return prod;

        const unitCost = matchedReturn.origLine.unitCost ?? prod.activeWacHpp;
        returnedCogs += unitCost * matchedReturn.returnQty;
        const nextStock = prod.currentStock + matchedReturn.returnQty;

        newLogs.push({
          id: `stk-${uniqueSeed}-rtr-${prod.id}`,
          date: todayStr,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name,
          movementType: "PARTIAL_RETURN",
          quantityDelta: matchedReturn.returnQty,
          balanceAfter: nextStock,
          reference: returnRefNumber,
          note: `Retur sebagian ${targetTx.refNumber}: ${cleanReason}`,
          actorName: activeUser.fullName,
        });

        return {
          ...prod,
          currentStock: nextStock,
        };
      });

      inventory.hydrateInventory(
        updatedProducts,
        deduplicateStockLogs([...newLogs, ...inventory.stockLogs])
      );

      // 2. Perbarui item & nilai nominal pada faktur asli
      const remainingItems = targetTx.items
        .map((line) => {
          const ret = validReturnLines.find(
            (r) => r.origLine.productId === line.productId
          );
          if (!ret) return line;
          return {
            ...line,
            quantity: line.quantity - ret.returnQty,
          };
        })
        .filter((line) => line.quantity > 0);

      const isFullyReturned = remainingItems.length === 0;
      const updatedTitle = isFullyReturned
        ? `${targetTx.title} [Retur Penuh]`
        : `${remainingItems
            .map((i) => `${i.productName} (${i.quantity}x)`)
            .join(", ")} [Retur Sebagian]`;

      const updatedTransactions = trade.transactions.map((tx) => {
        if (tx.id !== targetTx.id) return tx;
        return {
          ...tx,
          items: remainingItems,
          title: updatedTitle,
          netAmount: isFullyReturned
            ? 0
            : Math.max(0, tx.netAmount - returnedNetAmount),
          taxAmount: isFullyReturned
            ? 0
            : Math.max(0, tx.taxAmount - returnedTaxAmount),
          grandTotal: isFullyReturned
            ? 0
            : Math.max(0, tx.grandTotal - refundGrandTotal),
          totalCogs: isFullyReturned
            ? 0
            : Math.max(0, tx.totalCogs - returnedCogs),
          paymentStatus: isFullyReturned ? ("VOID" as const) : tx.paymentStatus,
          voidReason: isFullyReturned ? cleanReason : tx.voidReason,
        };
      });

      // 3. Sinkronkan arus kas (jika PAID) atau saldo piutang pelanggan (jika TEMPO/UNPAID)
      if (targetTx.paymentStatus === "PAID" && refundGrandTotal > 0) {
        const refundMethod = input.refundMethod ?? "Tunai";
        finance.adjustCashBalance(-refundGrandTotal);

        const refundAuditTx = {
          id: `tx-rtr-${uniqueSeed}`,
          refNumber: returnRefNumber,
          type: "EXPENSE" as const,
          category: "Retur Penjualan",
          title: `Refund Retur ${targetTx.refNumber} (${cleanReason})`,
          partyName: targetTx.partyName,
          customerId: targetTx.customerId,
          netAmount: returnedNetAmount,
          taxAmount: returnedTaxAmount,
          grandTotal: refundGrandTotal,
          totalCogs: 0,
          paymentTerm: "LUNAS" as const,
          paymentStatus: "PAID" as const,
          paymentMethod: refundMethod,
          date: todayStr,
          createdByUserId: activeUser.id,
        };

        trade.hydrateTrade(trade.customers, trade.suppliers, [
          refundAuditTx,
          ...updatedTransactions,
        ]);
      } else {
        // Kurangi activeReceivableBalance pada pelanggan terkait agar piutang tetap sinkron
        const updatedCustomers =
          targetTx.customerId && refundGrandTotal > 0
            ? trade.customers.map((cust) =>
                cust.id === targetTx.customerId
                  ? {
                      ...cust,
                      activeReceivableBalance: Math.max(
                        0,
                        cust.activeReceivableBalance - refundGrandTotal
                      ),
                    }
                  : cust
              )
            : trade.customers;

        trade.hydrateTrade(
          updatedCustomers,
          trade.suppliers,
          updatedTransactions
        );
      }

      return { refNumber: returnRefNumber, refundGrandTotal };
    },
    [activeUser, finance, inventory, trade]
  );

  const notifications = useMemo<DerivedNotification[]>(() => {
    const basePath = ROLE_METADATA[activeRole].basePath;
    const receivableTargetHref = canAccessModule(activeRole, "finance")
      ? `${basePath}/finance`
      : `${basePath}/customers`;

    const lowStockAlerts: DerivedNotification[] = inventory.products
      .filter((p) => p.status === "ACTIVE" && p.currentStock <= p.minStock)
      .map((p) => ({
        id: `low-${p.id}`,
        priority: "HIGH",
        title: `Stok Menipis: ${p.name}`,
        message: `Sisa ${p.currentStock} ${p.unit} (batas minimum ${p.minStock} ${p.unit}). Segera restock.`,
        actionHref: `${basePath}/inventory`,
      }));

    const unpaidReceivables: DerivedNotification[] = trade.transactions
      .filter((tx) => tx.type === "SALE" && tx.paymentStatus === "UNPAID")
      .map((tx) => ({
        id: `ar-${tx.id}`,
        priority: "NORMAL",
        title: `Piutang Tempo: ${tx.partyName}`,
        message: `${tx.refNumber} menunggu pelunasan (jatuh tempo ${tx.dueDate || "-"}).`,
        actionHref: receivableTargetHref,
      }));

    return [...lowStockAlerts, ...unpaidReceivables];
  }, [activeRole, inventory.products, trade.transactions]);

  const kpiSummary = useMemo<KpiSummary>(() => {
    let dynamicRevenue = 0;
    let dynamicCogs = 0;
    let dynamicOpex = 0;

    for (const tx of trade.transactions) {
      if (tx.paymentStatus === "VOID") continue;
      if (tx.type === "SALE") {
        dynamicRevenue += tx.netAmount;
        dynamicCogs += tx.totalCogs;
      } else if (
        tx.type === "EXPENSE" &&
        tx.category !== "Retur Penjualan"
      ) {
        // Jurnal refund retur mengecualikan OPEX karena pendapatan pada faktur asli sudah dikurangi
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

  const executeAiAction = useCallback(
    (action: AiProposedAction): AiExecutionResult => {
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
    },
    [activeRole, activeUser.fullName, inventory, trade]
  );

  const contextValue = useMemo<BusinessStoreContextValue>(
    () => ({
      activeRole,
      activeUser,
      setActiveRole,
      settings: finance.settings,
      users: system.users,
      products: inventory.products,
      stockLogs: uniqueStockLogs,
      customers: trade.customers,
      suppliers: trade.suppliers,
      transactions: trade.transactions,
      notifications,
      kpiSummary,
      recordSale: trade.recordSale,
      voidSale,
      partialReturnSale,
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
      resetDemoData,
      isStoreHydrated,
    }),
    [
      activeRole,
      activeUser,
      finance.settings,
      finance.updateSettings,
      system.users,
      system.addUser,
      system.updateUserRole,
      system.toggleUserStatus,
      inventory.products,
      inventory.addProduct,
      inventory.toggleProductArchive,
      inventory.recordStockOpname,
      inventory.recordWarehouseReceiving,
      uniqueStockLogs,
      trade.customers,
      trade.suppliers,
      trade.transactions,
      trade.recordSale,
      trade.recordPurchase,
      trade.recordCashTransaction,
      trade.settleReceivable,
      trade.settlePayable,
      trade.addCustomer,
      trade.addSupplier,
      notifications,
      kpiSummary,
      voidSale,
      partialReturnSale,
      executeAiAction,
      resetDemoData,
      isStoreHydrated,
    ]
  );

  return (
    <BusinessStoreContext.Provider value={contextValue}>
      {children}
    </BusinessStoreContext.Provider>
  );
}

export function useBusinessStore() {
  const ctx = useContext(BusinessStoreContext);
  if (!ctx) {
    throw new Error(
      "useBusinessStore harus digunakan di dalam BusinessStoreProvider"
    );
  }
  return ctx;
}