// src/store/types.ts
import type { UserRole } from "@/lib/rbac";
import type {
  BusinessSettings,
  MockCustomer,
  MockProduct,
  MockSupplier,
  MockTransaction,
  MockUser,
} from "@/data/initial-mock-data";
import type { AiProposedAction } from "@/components/ai/AiConfirmationCard";

export interface SaleLineDetail {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface ExtendedTransaction extends MockTransaction {
  customerId?: string;
  supplierId?: string;
  items?: SaleLineDetail[];
  voidReason?: string;
}

export interface StockMovementLog {
  id: string;
  date: string;
  productId: string;
  sku: string;
  productName: string;
  movementType: "SALE_OUT" | "PURCHASE_IN" | "OPNAME_ADJ" | "VOID_RETURN" | "WAREHOUSE_IN";
  quantityDelta: number;
  balanceAfter: number;
  reference: string;
  note: string;
  actorName: string;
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

export interface SaleLineInput {
  productId: string;
  quantity: number;
}

export interface NewSaleInput {
  items: SaleLineInput[];
  customerId?: string;
  paymentTerm: "LUNAS" | "TEMPO";
  paymentMethod: "Tunai" | "Transfer Bank" | "QRIS" | "Tempo";
  dueDate?: string;
  discountAmount?: number;
  applyGlobalTax: boolean;
}

export interface NewPurchaseInput {
  supplierId: string;
  productId: string;
  quantity: number;
  unitPurchasePrice: number;
  paymentTerm: "LUNAS" | "TEMPO";
  paymentMethod: "Tunai" | "Transfer Bank" | "QRIS" | "Tempo";
  dueDate?: string;
}

export interface NewCashEntryInput {
  type: "EXPENSE" | "INCOME";
  category: string;
  title: string;
  amount: number;
  paymentMethod: "Tunai" | "Transfer Bank" | "QRIS";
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

export type CashPaymentMethod = "Tunai" | "Transfer Bank" | "QRIS";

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
  customers: MockCustomer[];
  suppliers: MockSupplier[];
  transactions: ExtendedTransaction[];
  stockLogs: StockMovementLog[];
  notifications: DerivedNotification[];
  kpiSummary: KpiSummary;
  recordSale: (input: NewSaleInput) => { refNumber: string };
  voidSale: (transactionId: string, reason: string) => void;
  recordPurchase: (input: NewPurchaseInput) => { refNumber: string; newWacHpp: number };
  recordCashTransaction: (input: NewCashEntryInput) => { refNumber: string };
  settleReceivable: (transactionId: string, paymentMethod: CashPaymentMethod) => void;
  settlePayable: (transactionId: string, paymentMethod: CashPaymentMethod) => void;
  addCustomer: (input: NewCustomerInput) => void;
  addSupplier: (input: NewSupplierInput) => void;
  addProduct: (input: NewProductInput) => void;
  toggleProductArchive: (productId: string) => void;
  recordStockOpname: (input: StockOpnameInput) => { difference: number };
  recordWarehouseReceiving: (productId: string, quantity: number, note: string) => void;
  addUser: (input: NewUserInput) => void;
  updateUserRole: (userId: string, newRole: UserRole) => void;
  toggleUserStatus: (userId: string) => void;
  updateSettings: (input: UpdateSettingsInput) => void;
  executeAiAction: (action: AiProposedAction) => AiExecutionResult;
}