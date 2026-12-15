/** Read-side queries for orders (FR-035, FR-052, FR-057, FR-058, FR-061, FR-062, MOD-04). Server-side pagination. */
import { db } from "../db";
import { allowedNext, canCancel, ORDER_STATUSES } from "../domain/rules";
import type { Prisma } from "../generated/prisma/client";
import type { OrderStatus } from "../generated/prisma/enums";

export interface OrderFilters {
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  customer?: string;
  payment?: string;
  page: number;
  pageSize: number;
}

const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export class OrderQueries {
  async forCustomer(userId: number, page: number, pageSize: number) {
    const where = { userId };
    const [total, items] = await Promise.all([
      db().order.count({ where }),
      db().order.findMany({
        where,
        orderBy: [{ orderDate: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { _count: { select: { items: true } } },
      }),
    ]);
    return { total, items };
  }

  async customerSummary(userId: number) {
    const [total, open, recent] = await Promise.all([
      db().order.count({ where: { userId } }),
      db().order.count({ where: { userId, status: { notIn: ["DELIVERED", "CANCELLED"] } } }),
      db().order.findMany({ where: { userId }, orderBy: [{ orderDate: "desc" }, { id: "desc" }], take: 3 }),
    ]);
    return { total, open, recent };
  }

  /** FR-057: all orders, newest first, filtered by status, date range, customer and payment method. */
  async search(f: OrderFilters) {
    const and: Prisma.OrderWhereInput[] = [];
    if (f.status && (ORDER_STATUSES as string[]).includes(f.status)) and.push({ status: f.status as OrderStatus });
    if (f.payment === "CARD" || f.payment === "CASH_ON_DELIVERY") and.push({ paymentMethod: f.payment });
    if (isDate(f.dateFrom)) and.push({ orderDate: { gte: new Date(`${f.dateFrom}T00:00:00+02:00`) } });
    if (isDate(f.dateTo)) and.push({ orderDate: { lt: new Date(new Date(`${f.dateTo}T00:00:00+02:00`).getTime() + 86_400_000) } });
    const c = f.customer?.trim().slice(0, 100);
    if (c) {
      and.push({
        OR: [
          { orderNumber: { contains: c, mode: "insensitive" } },
          { user: { fullName: { contains: c, mode: "insensitive" } } },
          { user: { email: { contains: c, mode: "insensitive" } } },
          { user: { phone: { contains: c } } },
        ],
      });
    }
    const where = { AND: and };
    const [total, items] = await Promise.all([
      db().order.count({ where }),
      db().order.findMany({
        where,
        orderBy: [{ orderDate: "desc" }, { id: "desc" }],
        skip: (f.page - 1) * f.pageSize,
        take: f.pageSize,
        include: { user: { select: { fullName: true, email: true } }, prescription: { select: { status: true } } },
      }),
    ]);
    return { total, items };
  }

  /** Full order for staff, or for its owner when userId is given (anyone else gets null — NFR-013). */
  async detail(orderId: number, userId?: number) {
    const order = await db().order.findFirst({
      where: { id: orderId, ...(userId !== undefined ? { userId } : {}) },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        items: { orderBy: { id: "asc" }, include: { product: { select: { name: true, requiresPrescription: true, dosageForm: true, imageUrl: true } } } },
        history: { orderBy: { id: "asc" }, include: { user: { select: { fullName: true, role: true } } } },
        payment: true,
        prescription: { include: { reviewer: { select: { fullName: true } } } },
      },
    });
    if (!order) return null;
    const { fileUrl: _hidden, ...rx } = order.prescription ?? ({} as Record<string, unknown>);
    return {
      ...order,
      prescription: order.prescription ? rx : null,
      items: order.items.map((i) => ({ ...i, lineTotal: (Number(i.unitPrice) * i.quantity).toFixed(2) })),
      nextStatus: allowedNext(order.status),
      canCancel: canCancel(order.status),
    };
  }

  /** FR-052: orders whose prescriptions wait for review, oldest first. */
  pendingPrescriptions() {
    return db().prescription.findMany({
      where: { status: "PENDING", order: { status: "AWAITING_RX" } },
      orderBy: { uploadedAt: "asc" },
      select: {
        id: true,
        orderId: true,
        originalName: true,
        contentType: true,
        uploadedAt: true,
        aiDecision: true,
        aiConfidence: true,
        aiReason: true,
        order: {
          select: {
            orderNumber: true,
            orderDate: true,
            totalAmount: true,
            paymentMethod: true,
            user: { select: { fullName: true, email: true } },
            items: { where: { product: { requiresPrescription: true } }, select: { quantity: true, product: { select: { name: true } } } },
          },
        },
      },
    });
  }

  prescription(prescriptionId: number) {
    return db().prescription.findUnique({ where: { id: prescriptionId } });
  }
}
