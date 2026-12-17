// Shapes returned by /api/v1 (see server/controllers and docs/openapi.yaml).
export type Role = "CUSTOMER" | "PHARMACIST" | "ADMIN";

export type SessionUser = { id: number; fullName: string; email: string; role: Role };

export type Category = { id: number; name: string; description: string | null; imageUrl: string | null; productCount: number };

export type StoreInfo = {
  delivery: { fee: string; freeFrom: string; maxQtyPerProduct: number };
  stats: { products: number; categories: number };
  paymentTestMode: boolean;
};

export type ApiErrorBody = { error: { code: string; message: string; details?: Record<string, string> } };

export type Paged<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };

export type Product = {
  id: number;
  name: string;
  manufacturer: string | null;
  description: string | null;
  dosageForm: string | null;
  activeIngredients: string[];
  strength: string | null;
  price: string;
  requiresPrescription: boolean;
  imageUrl: string | null;
  category: { id: number; name: string };
  availability: { label: string; level: "in" | "low" | "out" };
  inStock: boolean;
};

export type ProductSearch = Paged<Product> & { suggestions: Category[] };

export type CartLine = {
  productId: number;
  name: string;
  price: string;
  quantity: number;
  requiresPrescription: boolean;
  imageUrl: string | null;
  dosageForm: string | null;
  quantityInStock: number;
  lineTotal: string;
  problem: string | null;
};

export type CartView = {
  lines: CartLine[];
  bill: { subtotal: string; deliveryFee: string; total: string; freeDelivery: boolean; freeFrom: string };
  count: number;
  containsRx: boolean;
  hasProblems: boolean;
};

export type Address = { id: number; street: string; city: string; phone: string | null; isDefault: boolean };

export type Profile = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  createdAt: string;
  allergies: string[];
  allergyOptions: { key: string; label: string }[];
  conditions: string[];
  conditionOptions: { key: string; label: string }[];
};

/** Pharmacist co-pilot (server/services/copilot.service.ts). */
export type CopilotFinding = {
  kind: "INTERACTION" | "DUPLICATE" | "ALLERGY" | "CONDITION";
  severity: "MAJOR" | "MODERATE" | "INFO";
  title: string;
  message: string;
  advice: string;
  earlierOrder: { id: number; orderNumber: string; orderDate: string } | null;
  source: { label: string; url: string } | null;
};
export type CopilotReport = {
  findings: CopilotFinding[];
  checked: string[];
  notChecked: string[];
  allergies: string[];
  conditions: string[];
  historyDays: number;
  earlierMedicines: number;
  alternatives: { productId: number; name: string; inStock: number; options: Alternative[] }[];
};
export type Alternative = { id: number; name: string; manufacturer: string | null; strength: string | null; price: string; imageUrl: string | null; inStock: number };

export type OrderStatus = "PENDING" | "AWAITING_RX" | "CONFIRMED" | "SHIPPED" | "DELIVERED" | "CANCELLED";
export type PaymentMethod = "CARD" | "CASH_ON_DELIVERY";

export type OrderRow = {
  id: number;
  orderNumber: string;
  orderDate: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  totalAmount: string;
  _count?: { items: number };
  user?: { fullName: string; email: string };
  prescription?: { status: "PENDING" | "APPROVED" | "REJECTED" } | null;
};

export type OrderDetail = OrderRow & {
  shippingAddress: string;
  shippingPhone: string | null;
  subtotal: string;
  deliveryFee: string;
  user: { id: number; fullName: string; email: string; phone: string | null };
  items: Array<{
    id: number;
    productId: number;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
    product: { name: string; requiresPrescription: boolean; dosageForm: string | null; imageUrl: string | null };
  }>;
  history: Array<{ id: number; status: OrderStatus; changedAt: string; note: string | null; user: { fullName: string; role: Role } | null }>;
  payment: { amount: string; method: PaymentMethod; status: "PENDING" | "PAID" | "FAILED" | "REFUNDED"; transactionRef: string | null; paidAt: string | null } | null;
  prescription: {
    id: number;
    originalName: string | null;
    contentType: string | null;
    uploadedAt: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    reviewedAt: string | null;
    reviewNote: string | null;
    reviewer: { fullName: string } | null;
    aiDecision: "APPROVE" | "REJECT" | "UNSURE" | "ERROR" | null;
    aiConfidence: string | null;
    aiReason: string | null;
  } | null;
  nextStatus: OrderStatus | null;
  canCancel: boolean;
};

export type Dashboard = {
  counts: Partial<Record<OrderStatus, number>>;
  totals: { orders: number; revenue: string; customers: number; pendingRx: number; lowStock: number; expired: number };
  series: Array<{ day: string; orders: number; revenue: number }>;
  topProducts: Array<{ name: string; units: number; revenue: number }>;
  alerts: Array<{ id: number; productId: number; name: string; qty: number; level: number; since: string }>;
  recent: Array<{ id: number; orderNumber: string; customer: string; status: OrderStatus; total: string; date: string }>;
};

export type PendingPrescription = {
  id: number;
  orderId: number;
  originalName: string | null;
  contentType: string | null;
  uploadedAt: string;
  aiDecision: "APPROVE" | "REJECT" | "UNSURE" | "ERROR" | null;
  aiConfidence: string | null;
  aiReason: string | null;
  order: {
    orderNumber: string;
    orderDate: string;
    totalAmount: string;
    paymentMethod: PaymentMethod;
    user: { fullName: string; email: string };
    items: Array<{ quantity: number; product: { name: string } }>;
  };
};

export type InventoryRow = {
  productId: number;
  name: string;
  category: string;
  isActive: boolean;
  requiresPrescription: boolean;
  quantityInStock: number;
  reorderLevel: number;
  expiryDate: string | null;
  low: boolean;
  openAlertSince: string | null;
};

export type AdminProduct = {
  id: number;
  name: string;
  manufacturer: string | null;
  description: string | null;
  dosageForm: string | null;
  activeIngredients: string[];
  strength: string | null;
  price: string;
  requiresPrescription: boolean;
  imageUrl: string | null;
  isActive: boolean;
  categoryId: number;
  category: { id: number; name: string };
  inventory: { quantityInStock: number; reorderLevel: number; expiryDate: string | null } | null;
};

export type AdminUser = {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  lockedUntil: string | null;
  createdAt: string;
  _count?: { orders: number };
};

export type AdminUserDetail = AdminUser & { addresses: Address[]; orders: OrderRow[] };

export type Setting = { key: string; value: string; description: string | null; label: string; kind: "money" | "int" };

export type AuditEntry = {
  id: number;
  entityType: string;
  entityId: number | null;
  action: string;
  oldValue: string | null;
  newValue: string | null;
  createdAt: string;
  user: { fullName: string; role: Role } | null;
};
