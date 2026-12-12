/**
 * /api/v1/admin — products and categories (MOD-07), users and staff accounts (MOD-01), settings and audit log
 * (MOD-09). ADMIN role only, enforced on the server (NFR-012).
 */
import { Router } from "express";
import { config } from "../config";
import { idParam } from "../lib/validation";
import { recentAudit } from "../services/audit.service";
import { CatalogService } from "../services/catalog.service";
import { ProductAdminService } from "../services/product-admin.service";
import { UserAdminService } from "../services/user-admin.service";
import { pageResult, paging, q, requireAdmin, uid, upload } from "../http/middleware";

const products = new ProductAdminService();
const catalog = new CatalogService();
const users = new UserAdminService();

export const adminRouter = Router();
adminRouter.use(requireAdmin);

// ---- products (FR-064..FR-067) ----------------------------------------------------------------------------
adminRouter.get("/products", async (req, res) => {
  const { page, pageSize } = paging(req, 15);
  const { total, items } = await products.list({
    keyword: q(req.query.q),
    categoryId: idParam(req.query.category) || undefined,
    status: q(req.query.status),
    page,
    pageSize,
  });
  res.json(pageResult(items, total, page, pageSize));
});

adminRouter.get("/products/:id", async (req, res) => {
  res.json(await products.get(idParam(req.params.id)));
});

adminRouter.post("/products", upload("image", config.productImageMaxBytes + 1), async (req, res) => {
  const id = await products.create(req.body ?? {}, req.file, uid(req));
  res.status(201).json(await products.get(id));
});

adminRouter.put("/products/:id", upload("image", config.productImageMaxBytes + 1), async (req, res) => {
  await products.update(idParam(req.params.id), req.body ?? {}, req.file, uid(req));
  res.json(await products.get(idParam(req.params.id)));
});

adminRouter.post("/products/:id/hide", async (req, res) => {
  await products.setActive(idParam(req.params.id), false, uid(req));
  res.json(await products.get(idParam(req.params.id)));
});

adminRouter.post("/products/:id/restore", async (req, res) => {
  await products.setActive(idParam(req.params.id), true, uid(req));
  res.json(await products.get(idParam(req.params.id)));
});

// ---- categories (FR-068) ----------------------------------------------------------------------------------
// Every category, the skin care line included (the public /categories lists only the medicine categories).
adminRouter.get("/categories", async (_req, res) => {
  res.json({ items: await catalog.categories({ includeSkinCareLine: true }) });
});

adminRouter.post("/categories", async (req, res) => {
  res.status(201).json({ id: await products.addCategory(req.body ?? {}, uid(req)) });
});

adminRouter.put("/categories/:id", async (req, res) => {
  await products.renameCategory(idParam(req.params.id), req.body ?? {}, uid(req));
  res.json({ ok: true });
});

adminRouter.delete("/categories/:id", async (req, res) => {
  await products.deleteCategory(idParam(req.params.id), uid(req));
  res.status(204).end();
});

// ---- users (FR-015..FR-017) -------------------------------------------------------------------------------
adminRouter.get("/users", async (req, res) => {
  const { page, pageSize } = paging(req, 15);
  const { total, items } = await users.list({ keyword: q(req.query.q), role: q(req.query.role), status: q(req.query.status), page, pageSize });
  res.json(pageResult(items, total, page, pageSize));
});

adminRouter.get("/users/:id", async (req, res) => {
  res.json(await users.details(idParam(req.params.id)));
});

adminRouter.post("/users", async (req, res) => {
  res.status(201).json({ id: await users.createStaff(req.body ?? {}, uid(req)) });
});

adminRouter.post("/users/:id/activate", async (req, res) => {
  await users.setActive(idParam(req.params.id), true, uid(req));
  res.json(await users.details(idParam(req.params.id)));
});

adminRouter.post("/users/:id/deactivate", async (req, res) => {
  await users.setActive(idParam(req.params.id), false, uid(req));
  res.json(await users.details(idParam(req.params.id)));
});

// ---- settings and audit (FR-082, FR-074) ------------------------------------------------------------------
adminRouter.get("/settings", async (_req, res) => {
  res.json({ items: await users.settings() });
});

adminRouter.put("/settings", async (req, res) => {
  await users.updateSettings(req.body ?? {}, uid(req));
  res.json({ items: await users.settings() });
});

adminRouter.get("/audit", async (req, res) => {
  const { page, pageSize } = paging(req, 25, 100);
  const { total, items } = await recentAudit(page, pageSize, q(req.query.entity));
  res.json(pageResult(items, total, page, pageSize));
});
