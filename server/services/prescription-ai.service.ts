/**
 * AI prescription check (UC-11 automated): after an order with prescription medicines is placed, the AI reads the
 * uploaded prescription and approves or rejects it on its own, through the same OrderLifecycle steps a pharmacist
 * uses (status history, stock restored and card refunded on rejection, customer e-mail and live update).
 *
 * It decides alone only when it is at least config.aiReview.minConfidence sure and its own checks agree (an approval
 * needs a readable prescription that covers every prescription item). Otherwise, or when the API fails, the
 * prescription stays in the pharmacist queue with the AI's note, exactly as before the AI existed.
 */
import { config } from "../config";
import { db } from "../db";
import { InvalidTransition } from "../domain/errors";
import { prescriptionReviewer, type RxReview } from "../adapters/prescription-reviewer";
import { OrderLifecycle } from "./order-lifecycle.service";
import { loadPrescription } from "./prescription.service";

export type AiOutcome = "APPROVED" | "REJECTED" | "PHARMACIST" | "SKIPPED";

/** The decision rule, kept apart so it can be unit-tested without the API. */
export function decide(review: RxReview, minConfidence = config.aiReview.minConfidence): "APPROVE" | "REJECT" | "PHARMACIST" {
  if (review.confidence < minConfidence) return "PHARMACIST";
  if (review.decision === "APPROVE") {
    return review.isPrescription && review.readable && review.notCovered.length === 0 ? "APPROVE" : "PHARMACIST";
  }
  if (review.decision === "REJECT") return review.reason.trim() ? "REJECT" : "PHARMACIST"; // BR-6: a reason is required
  return "PHARMACIST";
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

export async function reviewWithAi(orderId: number): Promise<AiOutcome> {
  const reviewer = prescriptionReviewer();
  if (!reviewer) return "SKIPPED";

  const rx = await db().prescription.findUnique({
    where: { orderId },
    include: {
      order: {
        include: {
          user: { select: { fullName: true } },
          items: { include: { product: { select: { name: true, dosageForm: true, requiresPrescription: true } } } },
        },
      },
    },
  });
  // Only once per prescription, and only while it still waits (a pharmacist may have been faster).
  if (!rx || rx.status !== "PENDING" || rx.order.status !== "AWAITING_RX" || rx.aiCheckedAt) return "SKIPPED";

  let review: RxReview;
  try {
    review = await reviewer.review({
      file: await loadPrescription(rx.fileUrl),
      contentType: rx.contentType ?? "image/jpeg",
      customerName: rx.order.user.fullName,
      orderDate: rx.order.orderDate,
      lines: rx.order.items.map((i) => ({
        name: i.product.name,
        dosageForm: i.product.dosageForm,
        quantity: i.quantity,
        requiresPrescription: i.product.requiresPrescription,
      })),
    });
  } catch (err) {
    console.error(`AI prescription check failed for order ${orderId}:`, err instanceof Error ? err.message : err);
    await db().prescription.update({
      where: { id: rx.id },
      data: { aiDecision: "ERROR", aiReason: "The automatic check was not available. Review by hand.", aiModel: reviewer.model, aiCheckedAt: new Date() },
    });
    return "PHARMACIST";
  }

  await db().prescription.update({
    where: { id: rx.id },
    data: {
      aiDecision: review.decision,
      aiConfidence: Number(review.confidence.toFixed(2)),
      aiReason: review.reason.slice(0, 500),
      aiModel: review.model.slice(0, 60),
      aiCheckedAt: new Date(),
    },
  });

  const verdict = decide(review);
  const lifecycle = new OrderLifecycle();
  try {
    if (verdict === "APPROVE") {
      await lifecycle.approvePrescription(orderId, null, `Prescription approved by the AI check (${pct(review.confidence)} sure)`);
      return "APPROVED";
    }
    if (verdict === "REJECT") {
      await lifecycle.rejectPrescription(orderId, null, review.reason, `Prescription rejected by the AI check (${pct(review.confidence)} sure)`);
      return "REJECTED";
    }
  } catch (err) {
    if (err instanceof InvalidTransition) return "SKIPPED"; // reviewed or cancelled meanwhile
    throw err;
  }
  return "PHARMACIST";
}

/** Prescriptions still waiting that the AI has not looked at (e.g. uploaded while the server was asleep). */
export async function uncheckedPrescriptionOrders(limit = 20): Promise<number[]> {
  const rows = await db().prescription.findMany({
    where: { status: "PENDING", aiCheckedAt: null, order: { status: "AWAITING_RX" } },
    orderBy: { uploadedAt: "asc" },
    take: limit,
    select: { orderId: true },
  });
  return rows.map((r) => r.orderId);
}
