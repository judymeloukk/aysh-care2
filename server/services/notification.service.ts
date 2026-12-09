/**
 * NotificationService — templated e-mails sent through INotificationService (FR-075..FR-081, NFR-026, NFR-031).
 *
 * E-mails are handed to the background job queue (pg-boss, "send-email" job) when it is running, so a slow or
 * failing mail server never delays a request; the queue retries failures. Without the queue (tests, scripts)
 * they are sent directly. Either way a failure is logged, never thrown (NFR-026).
 */
import { config } from "../config";
import { notificationService } from "../adapters/notifier";

type Data = Record<string, unknown>;
const egp = (v: unknown) => `${Number(v).toFixed(2)} EGP`;

const templates: Record<string, (d: Data) => string> = {
  verify: (d) =>
    `Hello ${d.name},\n\nWelcome to Aysh Care. Confirm your e-mail address to activate your account:\n` +
    `${config.baseUrl}/verify?token=${d.token}\n\nThe link works for ${d.hours} hours.\n`,
  reset: (d) =>
    `Hello ${d.name},\n\nSomeone asked to reset the password of your Aysh Care account. If it was you, open:\n` +
    `${config.baseUrl}/reset-password?token=${d.token}\n\nThe link works once, for ${d.minutes} minutes. ` +
    `If it was not you, ignore this e-mail.\n`,
  locked: (d) =>
    `Hello ${d.name},\n\nYour Aysh Care account was locked for ${d.minutes} minutes after ${d.attempts} failed ` +
    `log-in attempts. If this was not you, reset your password: ${config.baseUrl}/forgot-password\n`,
  order_placed: (d) => {
    const lines = (d.lines as Array<{ name: string; quantity: number; price: string }>)
      .map((l) => `  ${l.quantity} x ${l.name} — ${egp(Number(l.price) * l.quantity)}`)
      .join("\n");
    return (
      `Hello ${d.name},\n\nWe received order ${d.number}.\n\n${lines}\n\nSubtotal: ${egp(d.subtotal)}\n` +
      `Delivery: ${egp(d.deliveryFee)}\nTotal: ${egp(d.total)}\nPayment: ${d.method === "CARD" ? "card" : "cash on delivery"}\n` +
      `Deliver to: ${d.address}\n\n` +
      (d.status === "AWAITING_RX" ? "Our pharmacist will check your prescription before we prepare the order.\n" : "") +
      `Follow it here: ${config.baseUrl}/account/orders/${d.orderId}\n`
    );
  },
  status_changed: (d) =>
    `Hello ${d.name},\n\nOrder ${d.number} is now ${String(d.label).toLowerCase()}.\n` +
    (d.reason ? `Reason: ${d.reason}\n` : "") +
    `\nDetails: ${config.baseUrl}/account/orders/${d.orderId}\n`,
  low_stock: (d) =>
    `Low stock: ${d.name} has ${d.qty} units left (reorder level ${d.level}).\n` +
    `Restock it here: ${config.baseUrl}/staff/inventory\n`,
  daily_report: (d) =>
    `Aysh Care daily report for ${d.date}\n\nOrders placed: ${d.orders}\nRevenue (non-cancelled): ${egp(d.revenue)}\n` +
    `Prescriptions waiting: ${d.pendingRx}\nOpen low-stock alerts: ${d.alerts}\nExpired products hidden: ${d.expired}\n`,
};

export interface EmailJob {
  template: string;
  to: string;
  subject: string;
  data: Data;
}

type Dispatcher = (job: EmailJob) => Promise<void>;
let dispatcher: Dispatcher | null = null;

/** Called by the job queue when it starts. */
export function setEmailDispatcher(d: Dispatcher | null): void {
  dispatcher = d;
}

/** Render and send now (used by the "send-email" job worker and when no queue is running). */
export async function deliver(job: EmailJob): Promise<boolean> {
  const render = templates[job.template];
  if (!render) throw new Error(`Unknown e-mail template ${job.template}`);
  return notificationService().send({ to: job.to, subject: job.subject, text: render(job.data) });
}

/** Queue an e-mail. Never throws (NFR-026). */
export async function sendEmail(template: string, to: string, subject: string, data: Data = {}): Promise<void> {
  const job = { template, to, subject, data };
  try {
    if (dispatcher) await dispatcher(job);
    else await deliver(job);
  } catch (err) {
    console.error(`notification ${template} to ${to.replace(/(.).*@/, "$1***@")} failed`, err);
  }
}
