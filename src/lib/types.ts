// Shapes returned by /api/v1 (see server/controllers and openapi.yaml).
export type Role = "CUSTOMER" | "PHARMACIST" | "ADMIN";

export type SessionUser = { id: number; fullName: string; email: string; role: Role };

export type Category = { id: number; name: string; description: string | null; imageUrl: string | null; productCount: number };

export type StoreInfo = {
  delivery: { fee: string; freeFrom: string; maxQtyPerProduct: number };
  stats: { products: number; categories: number };
  paymentTestMode: boolean;
};

export type ApiErrorBody = { error: { code: string; message: string; details?: Record<string, string> } };
