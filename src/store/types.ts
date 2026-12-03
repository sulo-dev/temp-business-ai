// src/store/types.ts
import type { UserRole } from "@/lib/rbac";
import type {
  BusinessSettings,
  MockCustomer,
  MockProduct,
  MockSupplier,
  MockUser,
} from "@/data/initial-mock-data";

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

// ============================================================================
// Tipe Terpadu AI Co-Pilot & Structured Actions (/api/ai/chat & Store)
// ============================================================================

export type AiActionType =
  | "RECORD_OPEX"
  | "RECORD_CASH_EXPENSE"
  | "SETTLE_RECEIVABLE"
  | "SETTLE_SPECIFIC_AR"
  | "SETTLE_PAYABLE"
  | "DRAFT_RESTOCK_PO"
  | "CREATE_DRAFT_PO"
  | "CREATE_MULTI_PO"
  | "STOCK_OPNAME_ADJUST"
  | "STOCK_ADJUSTMENT"
  | "INBOUND_RECEIVING"
  | "REGISTER_CUSTOMER"
  | "SEND_WA_REMINDER"
  | "ADJUST_SELLING_PRICE";

export interface AiDraftPoItem {
  productId: string;
  sku?: string;
  productName: string;
  unit?: string;
  currentStock?: number;
  minStock?: number;
  quantity: number;
  unitCost: number;
}

export interface AiActionPayload {
  nominal?: number;
  amount?: number;
  qty?: number;
  unitCost?: number;
  productId?: string;
  productSku?: string;
  productName?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  supplierId?: string;
  supplierName?: string;
  transactionId?: string;
  refNumber?: string;
  dueDate?: string;
  paymentTerm?: "LUNAS" | "TEMPO";
  paymentMethod?: TransactionPaymentMethod;
  category?: string;
  note?: string;
  waMessageDraft?: string;
  currentSellingPrice?: number;
  recommendedSellingPrice?: number;
  currentWacCost?: number;
  physicalStock?: number;
  poItems?: AiDraftPoItem[];
}

export interface AiProposedAction {
  id: string;
  type: AiActionType;
  title: string;
  targetModuleLabel?: string;
  summary: string;
  impactFields?: { label: string; value: string }[];
  allowedRoles?: readonly UserRole[];
  requiresApproval?: boolean;
  status?: "PENDING" | "EXECUTED" | "REJECTED" | "DISMISSED";
  executedRefNumber?: string;
  payload?: AiActionPayload;

  // Properti opsional tingkat atas (kompatibilitas langsung tanpa nested payload)
  supplierId?: string;
  supplierName?: string;
  productId?: string;
  productName?: string;
  quantity?: number;
  unitCost?: number;
  poItems?: AiDraftPoItem[];
  poPaymentTerm?: "LUNAS" | "TEMPO";
  poPaymentMethod?: TransactionPaymentMethod;
  poDueDate?: string;
  expenseCategory?: string;
  expenseTitle?: string;
  amount?: number;
  paymentMethod?: CashPaymentMethod;
  transactionId?: string;
  refNumber?: string;
  partyId?: string;
  partyName?: string;
  dueDate?: string;
  waMessageDraft?: string;
  productSku?: string;
  currentSellingPrice?: number;
  recommendedSellingPrice?: number;
  currentWacCost?: number;
  physicalStock?: number;
  quantityDelta?: number;
  adjustmentReason?: string;
}

export interface AiAnalyticsCard {
  kind: "MARGIN_SIMULATION" | "CRITICAL_STOCK" | "OVERDUE_AR_SUMMARY";
  title: string;
  subtitle?: string;
  metrics: {
    label: string;
    value: string;
    tone?: "navy" | "flame" | "emerald" | "amber";
  }[];
  rows?: {
    id: string;
    primary: string;
    secondary: string;
    badge: string;
  }[];
}

export interface AiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  roleContext: UserRole;
  proposedActions?: AiProposedAction[];
  analyticsCards?: AiAnalyticsCard[];
}

export interface AiExecutionResult {
  success: boolean;
  message: string;
  refNumber?: string;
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