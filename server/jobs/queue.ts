/**
 * Background jobs (web capstone advanced feature 2) with pg-boss — a job queue stored in PostgreSQL, so no extra
 * service (Redis) is needed on Railway/Neon.
 *
 *   send-email        every e-mail (verification, reset, order, status, low stock); retried 3 times on failure
 *   expiry-sweep      daily 02:00 Cairo: hides products whose expiry date passed (FR-073, NFR-005) and logs it
 *   low-stock-sweep   daily 02:10 Cairo: makes sure every product at/below its reorder level has an open alert
 *   daily-report      daily 07:00 Cairo: e-mails the admin yesterday's orders, revenue, Rx queue and alerts
 *   review-prescription  the AI prescription check, queued when an order with prescription medicines is placed
 */
import { PgBoss } from "pg-boss";
import { config } from "../config";
import { db, transaction } from "../db";
import { storeToday } from "../repositories/product.repository";
import { recordAudit } from "../services/audit.service";
import { deliver, sendEmail, setEmailDispatcher, type EmailJob } from "../services/notification.service";
import { checkLowStock } from "../services/stock-alert.service";
import { events } from "../events";
import { prescriptionReviewer } from "../adapters/prescription-reviewer";
import { reviewWithAi, uncheckedPrescriptionOrders } from "../services/prescription-ai.service";

let boss: PgBoss | null = null;
let stopRxListener: (() => void) | null = null;
export const jobsRunning = () => boss !== null;

/** FR-073: deactivate products that expired. Returns how many were hidden. */
export async function runExpirySweep(): Promise<number> {
  const expired = await db().product.findMany({
    where: { isActive: true, inventory: { expiryDate: { lt: storeToday() } } },
    select: { id: true, name: true },
  });
  for (const p of expired) {
    await transaction(async ({ tx }) => {
      await tx.product.update({ where: { id: p.id }, data: { isActive: false } });
      await tx.cartItem.deleteMany({ where: { productId: p.id } });
      await recordAudit(tx, null, "PRODUCT", p.id, "EXPIRED", { is_active: true }, { is_active: false });
    });
  }
  return expired.length;
}

export async function runLowStockSweep(): Promise<void> {
  const rows = await db().inventory.findMany({ select: { productId: true } });
  for (const r of rows) await transaction((uow) => checkLowStock(uow, r.productId));
}

export async function runDailyReport(): Promise<void> {
  const end = storeToday();
  const start = new Date(end.getTime() - 86_400_000);
  const [orders, revenue, pendingRx, alerts, expired] = await Promise.all([
    db().order.count({ where: { orderDate: { gte: start, lt: end } } }),
    db().order.aggregate({ _sum: { totalAmount: true }, where: { orderDate: { gte: start, lt: end }, status: { not: "CANCELLED" } } }),
    db().prescription.count({ where: { status: "PENDING" } }),
    db().stockAlert.count({ where: { isResolved: false } }),
    db().product.count({ where: { isActive: false, inventory: { expiryDate: { lt: end } } } }),
  ]);
  await sendEmail("daily_report", config.adminEmail, `Aysh Care daily report ${start.toISOString().slice(0, 10)}`, {
    date: start.toISOString().slice(0, 10),
    orders,
    revenue: revenue._sum.totalAmount?.toFixed(2) ?? "0.00",
    pendingRx,
    alerts,
    expired,
  });
}

export async function startJobs(): Promise<void> {
  boss = new PgBoss({ connectionString: config.directUrl, schema: "pgboss" });
  boss.on("error", (err) => console.error("job queue error", err));
  await boss.start();

  const queues = ["send-email", "expiry-sweep", "low-stock-sweep", "daily-report", "review-prescription"];
  for (const name of queues) await boss.createQueue(name);

  await boss.work<EmailJob>("send-email", async ([job]) => {
    await deliver(job.data);
  });
  await boss.work("expiry-sweep", async () => {
    const n = await runExpirySweep();
    if (n) console.log(`expiry-sweep hid ${n} product(s)`);
  });
  await boss.work("low-stock-sweep", () => runLowStockSweep());
  await boss.work("daily-report", () => runDailyReport());
  await boss.work<{ orderId: number }>("review-prescription", async ([job]) => {
    const outcome = await reviewWithAi(job.data.orderId);
    if (outcome !== "SKIPPED") console.log(`AI prescription check, order ${job.data.orderId}: ${outcome.toLowerCase()}`);
  });

  await boss.schedule("expiry-sweep", "0 2 * * *", null, { tz: config.timezone });
  await boss.schedule("low-stock-sweep", "10 2 * * *", null, { tz: config.timezone });
  await boss.schedule("daily-report", "0 7 * * *", null, { tz: config.timezone });

  setEmailDispatcher(async (job) => {
    await boss!.send("send-email", job, { retryLimit: 3, retryDelay: 30, retryBackoff: true });
  });
  // Catch up once at start-up (free hosting sleeps, so a scheduled run may have been missed).
  await boss.send("expiry-sweep", {});

  if (prescriptionReviewer()) {
    const queue = (orderId: number) => boss?.send("review-prescription", { orderId }, { retryLimit: 1, retryDelay: 60 });
    stopRxListener = events.on("prescription.pending", ({ orderId }) => {
      void queue(orderId)?.catch((err) => console.error("could not queue the AI prescription check", err));
    });
    for (const orderId of await uncheckedPrescriptionOrders()) await queue(orderId);
  }
}

export async function stopJobs(): Promise<void> {
  setEmailDispatcher(null);
  stopRxListener?.();
  stopRxListener = null;
  if (boss) await boss.stop({ graceful: true });
  boss = null;
}
