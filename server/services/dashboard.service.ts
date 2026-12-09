/**
 * DashboardService — aggregated metrics for the staff/admin dashboard (FR-009, FR-052, FR-072 and the web capstone
 * "interactive dashboard displaying aggregated metrics"). Aggregation happens in PostgreSQL, not in the browser.
 */
import { db } from "../db";
import { storeToday } from "../repositories/product.repository";

export class DashboardService {
  async summary(days = 30) {
    const span = Math.min(Math.max(Math.trunc(days) || 30, 7), 180);
    const since = new Date(Date.now() - span * 86_400_000);
    const [byStatus, daily, top, alerts, pendingRx, recent, customers, expired] = await Promise.all([
      db().order.groupBy({ by: ["status"], _count: { _all: true } }),
      db().$queryRaw<Array<{ day: Date; orders: bigint; revenue: string | null }>>`
        SELECT date_trunc('day', order_date AT TIME ZONE 'Africa/Cairo') AS day,
               COUNT(*) AS orders,
               SUM(CASE WHEN status <> 'CANCELLED' THEN total_amount ELSE 0 END)::text AS revenue
        FROM orders WHERE order_date >= ${since}
        GROUP BY 1 ORDER BY 1`,
      db().$queryRaw<Array<{ name: string; units: bigint; revenue: string }>>`
        SELECT p.name, SUM(oi.quantity) AS units, SUM(oi.quantity * oi.unit_price)::text AS revenue
        FROM order_items oi JOIN orders o ON o.order_id = oi.order_id JOIN products p ON p.product_id = oi.product_id
        WHERE o.status <> 'CANCELLED' AND o.order_date >= ${since}
        GROUP BY p.name ORDER BY units DESC LIMIT 5`,
      db().stockAlert.findMany({
        where: { isResolved: false },
        orderBy: { createdAt: "asc" },
        include: { product: { select: { name: true, inventory: { select: { quantityInStock: true, reorderLevel: true } } } } },
      }),
      db().prescription.count({ where: { status: "PENDING", order: { status: "AWAITING_RX" } } }),
      db().order.findMany({ orderBy: [{ orderDate: "desc" }, { id: "desc" }], take: 8, include: { user: { select: { fullName: true } } } }),
      db().user.count({ where: { role: "CUSTOMER" } }),
      db().inventory.count({ where: { expiryDate: { lt: storeToday() } } }),
    ]);

    // Fill missing days with zeros so the chart has a continuous axis.
    const map = new Map(daily.map((d) => [d.day.toISOString().slice(0, 10), d]));
    const series = Array.from({ length: span }, (_, i) => {
      const d = new Date(Date.now() - (span - 1 - i) * 86_400_000);
      const key = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(d);
      const row = map.get(key);
      return { day: key, orders: Number(row?.orders ?? 0), revenue: Number(row?.revenue ?? 0) };
    });
    const counts = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
    return {
      counts,
      totals: {
        orders: Object.values(counts).reduce((a, b) => a + b, 0),
        revenue: series.reduce((a, b) => a + b.revenue, 0).toFixed(2),
        customers,
        pendingRx,
        lowStock: alerts.length,
        expired,
      },
      series,
      topProducts: top.map((t) => ({ name: t.name, units: Number(t.units), revenue: Number(t.revenue) })),
      alerts: alerts.map((a) => ({
        id: a.id,
        productId: a.productId,
        name: a.product.name,
        qty: a.product.inventory?.quantityInStock ?? a.qtyAtAlert,
        level: a.product.inventory?.reorderLevel ?? 0,
        since: a.createdAt,
      })),
      recent: recent.map((o) => ({ id: o.id, orderNumber: o.orderNumber, customer: o.user.fullName, status: o.status, total: o.totalAmount.toFixed(2), date: o.orderDate })),
    };
  }
}
