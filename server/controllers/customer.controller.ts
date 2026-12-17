/**
 * Customer endpoints — cart (MOD-03), checkout (MOD-04/05/06), own orders and account (MOD-01).
 * Every query is scoped to the logged-in customer: another customer's ids answer 404 (NFR-013).
 */
import { Router } from "express";
import { config } from "../config";
import { NotFoundError } from "../domain/errors";
import { idParam } from "../lib/validation";
import { AccountService } from "../services/account.service";
import { CartService } from "../services/cart.service";
import { OrderLifecycle } from "../services/order-lifecycle.service";
import { OrderQueries } from "../services/order-queries.service";
import { OrderService } from "../services/order.service";
import { loadPrescription } from "../services/prescription.service";
import { pageResult, paging, requireCustomer, requireLogin, uid, upload } from "../http/middleware";

const accounts = new AccountService();
const orders = new OrderService();
const lifecycle = new OrderLifecycle();
const queries = new OrderQueries();

export const customerRouter = Router();

// ---- cart (FR-026..FR-033) -----------------------------------------------------------------------------------
customerRouter.get("/cart", requireCustomer, async (req, res) => {
  res.json(await new CartService().view(uid(req)));
});

customerRouter.post("/cart/items", requireCustomer, async (req, res) => {
  await new CartService().addItem(uid(req), idParam(req.body?.productId), req.body?.quantity ?? 1);
  res.status(201).json(await new CartService().view(uid(req)));
});

customerRouter.patch("/cart/items/:productId", requireCustomer, async (req, res) => {
  await new CartService().setQuantity(uid(req), idParam(req.params.productId), req.body?.quantity);
  res.json(await new CartService().view(uid(req)));
});

customerRouter.delete("/cart/items/:productId", requireCustomer, async (req, res) => {
  await new CartService().remove(uid(req), idParam(req.params.productId));
  res.json(await new CartService().view(uid(req)));
});

// ---- checkout (UC-06; FR-036..FR-048) ----------------------------------------------------------------------
customerRouter.post("/orders", requireCustomer, upload("prescription", config.prescriptionMaxBytes + 1), async (req, res) => {
  const order = await orders.placeOrder(uid(req), req.body ?? {}, req.file);
  res.status(201).json({ id: order.id, orderNumber: order.orderNumber, status: order.status, total: order.totalAmount.toFixed(2) });
});

// ---- own orders (UC-07, UC-16; FR-061..FR-063, FR-035) -------------------------------------------------------
customerRouter.get("/orders", requireCustomer, async (req, res) => {
  const { page, pageSize } = paging(req, 10);
  const { total, items } = await queries.forCustomer(uid(req), page, pageSize);
  res.json(pageResult(items, total, page, pageSize));
});

customerRouter.get("/orders/:id", requireCustomer, async (req, res) => {
  const order = await queries.detail(idParam(req.params.id), uid(req));
  if (!order) throw new NotFoundError("Order");
  res.json(order);
});

customerRouter.post("/orders/:id/cancel", requireCustomer, async (req, res) => {
  await lifecycle.customerCancel(idParam(req.params.id), uid(req), req.body?.reason);
  res.json(await queries.detail(idParam(req.params.id), uid(req)));
});

/** FR-050: the prescription file, decrypted, only for its owner. */
customerRouter.get("/orders/:id/prescription", requireCustomer, async (req, res) => {
  const order = await queries.detail(idParam(req.params.id), uid(req));
  if (!order?.prescription) throw new NotFoundError("Prescription");
  const rx = await queries.prescription((order.prescription as { id: number }).id);
  const data = await loadPrescription(rx!.fileUrl);
  res.setHeader("Content-Type", rx!.contentType ?? "application/octet-stream");
  res.setHeader("Content-Disposition", `inline; filename="prescription-${order.orderNumber}"`);
  res.setHeader("Cache-Control", "private, no-store");
  res.send(data);
});

// ---- account (FR-005, FR-006, NFR-019) ----------------------------------------------------------------------
customerRouter.get("/account/profile", requireLogin, async (req, res) => {
  res.json(await accounts.profile(uid(req)));
});

customerRouter.patch("/account/profile", requireLogin, async (req, res) => {
  res.json(await accounts.updateProfile(uid(req), req.body ?? {}));
});

customerRouter.put("/account/allergies", requireLogin, async (req, res) => {
  res.json(await accounts.updateAllergies(uid(req), req.body ?? {}));
});

customerRouter.put("/account/conditions", requireLogin, async (req, res) => {
  res.json(await accounts.updateConditions(uid(req), req.body ?? {}));
});

customerRouter.post("/account/password", requireLogin, async (req, res) => {
  await accounts.changePassword(uid(req), req.body ?? {});
  res.json({ message: "Password changed." });
});

customerRouter.get("/account/summary", requireCustomer, async (req, res) => {
  res.json(await queries.customerSummary(uid(req)));
});

customerRouter.get("/account/addresses", requireCustomer, async (req, res) => {
  res.json({ items: await accounts.addresses(uid(req)) });
});

customerRouter.post("/account/addresses", requireCustomer, async (req, res) => {
  res.status(201).json(await accounts.addAddress(uid(req), req.body ?? {}));
});

customerRouter.patch("/account/addresses/:id", requireCustomer, async (req, res) => {
  await accounts.updateAddress(uid(req), idParam(req.params.id), req.body ?? {});
  res.json({ items: await accounts.addresses(uid(req)) });
});

customerRouter.post("/account/addresses/:id/default", requireCustomer, async (req, res) => {
  await accounts.setDefaultAddress(uid(req), idParam(req.params.id));
  res.json({ items: await accounts.addresses(uid(req)) });
});

customerRouter.delete("/account/addresses/:id", requireCustomer, async (req, res) => {
  await accounts.deleteAddress(uid(req), idParam(req.params.id));
  res.json({ items: await accounts.addresses(uid(req)) });
});

customerRouter.post("/account/remove", requireCustomer, async (req, res) => {
  await accounts.removeAccount(uid(req), req.body?.password);
  res.clearCookie("ac_at", { path: "/" });
  res.clearCookie("ac_rt", { path: "/" });
  res.json({ message: "Your personal data was removed." });
});
