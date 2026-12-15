/**
 * /api/v1/staff — pharmacist work: dashboard, orders, prescriptions, inventory (MOD-04/06/07; UC-09, UC-10, UC-11).
 * Allowed roles: PHARMACIST and ADMIN, checked on the server for every route (NFR-012).
 */
import { Router } from "express";
import { NotFoundError } from "../domain/errors";
import { idParam } from "../lib/validation";
import type { OrderStatus } from "../generated/prisma/enums";
import { CopilotService } from "../services/copilot.service";
import { DashboardService } from "../services/dashboard.service";
import { InventoryService } from "../services/inventory.service";
import { OrderLifecycle } from "../services/order-lifecycle.service";
import { OrderQueries } from "../services/order-queries.service";
import { loadPrescription } from "../services/prescription.service";
import { pageResult, paging, q, requireStaff, uid } from "../http/middleware";

const queries = new OrderQueries();
const lifecycle = new OrderLifecycle();
const inventory = new InventoryService();

export const staffRouter = Router();
staffRouter.use(requireStaff);

staffRouter.get("/dashboard", async (req, res) => {
  res.json(await new DashboardService().summary(Number(req.query.days) || 30));
});

// ---- orders (FR-057..FR-060) --------------------------------------------------------------------------------
staffRouter.get("/orders", async (req, res) => {
  const { page, pageSize } = paging(req, 15);
  const { total, items } = await queries.search({
    status: q(req.query.status),
    dateFrom: q(req.query.from),
    dateTo: q(req.query.to),
    customer: q(req.query.customer),
    payment: q(req.query.payment),
    page,
    pageSize,
  });
  res.json(pageResult(items, total, page, pageSize));
});

staffRouter.get("/orders/:id", async (req, res) => {
  const order = await queries.detail(idParam(req.params.id));
  if (!order) throw new NotFoundError("Order");
  res.json(order);
});

/** Pharmacist co-pilot: interactions, duplicate ingredients and allergies for this order (rules, no AI model). */
staffRouter.get("/orders/:id/copilot", async (req, res) => {
  const report = await new CopilotService().report(idParam(req.params.id));
  if (!report) throw new NotFoundError("Order");
  res.json(report);
});

staffRouter.get("/products/:id/alternatives", async (req, res) => {
  res.json({ items: await new CopilotService().alternatives(idParam(req.params.id)) });
});

staffRouter.post("/orders/:id/status", async (req, res) => {
  await lifecycle.advance(idParam(req.params.id), uid(req), req.body?.status as OrderStatus, req.body?.note);
  res.json(await queries.detail(idParam(req.params.id)));
});

staffRouter.post("/orders/:id/cancel", async (req, res) => {
  await lifecycle.staffCancel(idParam(req.params.id), uid(req), req.body?.reason);
  res.json(await queries.detail(idParam(req.params.id)));
});

// ---- prescriptions (FR-052..FR-056) -------------------------------------------------------------------------
staffRouter.get("/prescriptions", async (_req, res) => {
  res.json({ items: await queries.pendingPrescriptions() });
});

staffRouter.get("/prescriptions/:id/file", async (req, res) => {
  const rx = await queries.prescription(idParam(req.params.id));
  if (!rx) throw new NotFoundError("Prescription");
  const data = await loadPrescription(rx.fileUrl);
  res.setHeader("Content-Type", rx.contentType ?? "application/octet-stream");
  res.setHeader("Content-Disposition", "inline");
  res.setHeader("Cache-Control", "private, no-store");
  res.send(data);
});

staffRouter.post("/orders/:id/prescription/approve", async (req, res) => {
  await lifecycle.approvePrescription(idParam(req.params.id), uid(req));
  res.json(await queries.detail(idParam(req.params.id)));
});

staffRouter.post("/orders/:id/prescription/reject", async (req, res) => {
  await lifecycle.rejectPrescription(idParam(req.params.id), uid(req), req.body?.reason);
  res.json(await queries.detail(idParam(req.params.id)));
});

// ---- inventory (FR-069, FR-070) -----------------------------------------------------------------------------
staffRouter.get("/inventory", async (req, res) => {
  const { page, pageSize } = paging(req, 20);
  const { total, items } = await inventory.overview({ page, pageSize, keyword: q(req.query.q), lowOnly: req.query.low === "1" });
  res.json(pageResult(items, total, page, pageSize));
});

staffRouter.post("/inventory/:productId/restock", async (req, res) => {
  const stock = await inventory.restock(idParam(req.params.productId), req.body?.quantity, uid(req));
  res.json({ quantityInStock: stock });
});
