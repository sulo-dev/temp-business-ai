// src/store/types.ts
import type { UserRole } from "@/lib/rbac";
import type {
  BusinessSettings,
  MockCustomer,
  MockProduct,
  MockSupplier,
  MockUser,
} from "@/data/initial-mock-data";
import type { AiProposedAction } from "@/components/ai/AiConfirmationCard";

export type CashPaymentMethod = "Tunai" | "Transfer Bank" | "QRIS";
export type TransactionPaymentMethod = CashPaymentMethod | "Tempo";

export interface SaleLineInput {
  productId: string;
  quantity: number;
}

export interface SaleLineDetail {
  productId: string;
  productName: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
}

export interface PartialReturnItemInput {
  productId: string;
  quantity: number;
}

export interface PartialReturnSaleInput {
  transactionId: string;
  items: PartialReturnItemInput[];
  reason: string;
  refundMethod?: CashPaymentMethod;
}

export interface NewSaleInput {
  items: SaleLineInput[];
  discountAmount?: number;
  applyGlobalTax: boolean;
  paymentTerm: "LUNAS" | "TEMPO";
  paymentMethod: TransactionPaymentMethod;
  customerId?: string;
  dueDate?: string;
}

export interface NewPurchaseInput {
  supplierId: string;
  productId: string;
  quantity: number;
  unitPurchasePrice: number;
  paymentTerm: "LUNAS" | "TEMPO";
  paymentMethod: TransactionPaymentMethod;
  dueDate?: string;
}

export interface NewCashEntryInput {
  type: "INCOME" | "EXPENSE";
  category: string;
  title: string;
  amount: number;
  paymentMethod: CashPaymentMethod;
}

export interface NewCustomerInput {
  code?: string;
  name: string;
  phone: string;
  address: string;
}

export interface NewSupplierInput {
  code?: string;
  name: string;
  picName: string;
  phone: string;
  address: string;
}

export interface NewProductInput {
  sku: string;
  name: string;
  category: string;
  unit: string;
  sellingPrice: number;
  initialWacHpp: number;
  initialStock: number;
  minStock: number;
}

export interface StockOpnameInput {
  productId: string;
  physicalStock: number;
  reason: string;
}

export interface NewUserInput {
  fullName: string;
  email: string;
  role: UserRole;
}

export interface UpdateSettingsInput {
  businessName: string;
  address: string;
  phone: string;
  npwp: string;
  taxName: string;
  taxRate: number;
  taxDefaultEnabled: boolean;
}

export type StockMovementType =
  | "PURCHASE_IN"
  | "SALE_OUT"
  | "OPNAME_ADJ"
  | "WAREHOUSE_IN"
  | "VOID_RETURN"
  | "PARTIAL_RETURN";

export interface StockMovementLog {
  id: string;
  date: string;
  productId: string;
  sku: string;
  productName: string;
  movementType: StockMovementType;
  quantityDelta: number;
  balanceAfter: number;
  reference: string;
  note: string;
  actorName: string;
}

export interface ExtendedTransaction {
  id: string;
  refNumber: string;
  type: "SALE" | "PURCHASE" | "INCOME" | "EXPENSE";
  category: string;
  title: string;
  partyName: string;
  customerId?: string;
  supplierId?: string;
  items?: SaleLineDetail[];
  netAmount: number;
  taxAmount: number;
  grandTotal: number;
  totalCogs: number;
  paymentTerm: "LUNAS" | "TEMPO";
  paymentStatus: "PAID" | "PARTIAL" | "UNPAID" | "VOID";
  paymentMethod: TransactionPaymentMethod | string;
  dueDate?: string;
  voidReason?: string;
  voidedAt?: string;
  voidedByUserId?: string;
  date: string;
  createdByUserId: string;
}

export interface DerivedNotification {
  id: string;
  priority: "HIGH" | "NORMAL";
  title: string;
  message: string;
  actionHref: string;
}

export interface KpiSummary {
  totalRevenue: number;
  totalCogs: number;
  operatingExpenses: number;
  netProfit: number;
  centralCashBalance: number;
}

export interface AiExecutionResult {
  success: boolean;
  message: string;
}

export interface BusinessStoreContextValue {
  activeRole: UserRole;
  activeUser: MockUser;
  setActiveRole: (role: UserRole) => void;
  settings: BusinessSettings;
  users: MockUser[];
  products: MockProduct[];
  stockLogs: StockMovementLog[];
  customers: MockCustomer[];
  suppliers: MockSupplier[];
  transactions: ExtendedTransaction[];
  notifications: DerivedNotification[];
  kpiSummary: KpiSummary;
// src/store/types.ts (di dalam interface BusinessStoreContextValue)
  recordSale: (input: NewSaleInput) => { refNumber: string };
  voidSale: (transactionId: string, reason: string) => void;
  partialReturnSale: (input: PartialReturnSaleInput) => {
    refNumber: string;
    refundGrandTotal: number;
  };
  recordPurchase: (input: NewPurchaseInput) => {
    refNumber: string;
    newWacHpp: number;
  };
  recordCashTransaction: (input: NewCashEntryInput) => { refNumber: string };
  settleReceivable: (
    transactionId: string,
    paymentMethod: CashPaymentMethod
  ) => void;
  settlePayable: (
    transactionId: string,
    paymentMethod: CashPaymentMethod
  ) => void;
  addCustomer: (input: NewCustomerInput) => void;
  addSupplier: (input: NewSupplierInput) => void;
  addProduct: (input: NewProductInput) => void;
  toggleProductArchive: (productId: string) => void;
  recordStockOpname: (input: StockOpnameInput) => { difference: number };
  recordWarehouseReceiving: (
    productId: string,
    quantity: number,
    note: string
  ) => void;
  addUser: (input: NewUserInput) => void;
  updateUserRole: (userId: string, newRole: UserRole) => void;
  toggleUserStatus: (userId: string) => void;
  updateSettings: (input: UpdateSettingsInput) => void;
  executeAiAction: (action: AiProposedAction) => AiExecutionResult;
  resetDemoData: () => void;
  isStoreHydrated: boolean;
}