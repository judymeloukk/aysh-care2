/** /api/v1 catalog — categories, search with filters and server-side pagination, product details (MOD-02). */
import { Router } from "express";
import { NotFoundError } from "../domain/errors";
import { idParam } from "../lib/validation";
import { CatalogService } from "../services/catalog.service";
import { CopilotService } from "../services/copilot.service";
import { paging, q } from "../http/middleware";

const catalog = new CatalogService();
export const catalogRouter = Router();

catalogRouter.get("/store", async (_req, res) => {
  const [delivery, stats] = await Promise.all([catalog.deliveryTerms(), catalog.stats()]);
  res.json({ delivery, stats, paymentTestMode: true });
});

catalogRouter.get("/categories", async (_req, res) => {
  res.json({ items: await catalog.categories() });
});

catalogRouter.get("/categories/:id", async (req, res) => {
  const c = await catalog.category(idParam(req.params.id));
  if (!c) throw new NotFoundError("Category");
  res.json(c);
});

catalogRouter.get("/products/featured", async (_req, res) => {
  res.json({ items: await catalog.featured(8) });
});

/** The skin care line for the /skin-care page; these products never appear in GET /products or /categories. */
catalogRouter.get("/products/skin-care", async (_req, res) => {
  res.json({ items: await catalog.skinCare() });
});

/** FR-023..FR-025: keyword + category + availability + Rx + price range + sort, paginated. */
catalogRouter.get("/products", async (req, res) => {
  const { page, pageSize } = paging(req, 12, 48);
  const num = (v: unknown) => (q(v) !== undefined && Number.isFinite(Number(v)) ? Number(v) : undefined);
  const rx = q(req.query.rx);
  const sort = q(req.query.sort);
  const result = await catalog.search({
    keyword: q(req.query.q),
    categoryId: idParam(req.query.category) || undefined,
    inStockOnly: req.query.inStock === "1" || req.query.inStock === "true",
    rxOnly: rx === "1" || rx === "true" ? true : rx === "0" || rx === "false" ? false : undefined,
    minPrice: num(req.query.minPrice),
    maxPrice: num(req.query.maxPrice),
    sort: sort === "price_asc" || sort === "price_desc" || sort === "newest" ? sort : "name",
    page,
    pageSize,
  });
  // FR-025: suggest categories when nothing matches.
  const suggestions = result.total === 0 ? (await catalog.categories()).slice(0, 6) : [];
  res.json({ ...result, suggestions });
});

catalogRouter.get("/products/:id", async (req, res) => {
  const p = await catalog.product(idParam(req.params.id));
  if (!p) throw new NotFoundError("Product"); // inactive or expired products are not visible (FR-021)
  res.json(p);
});

/** The same medicine (same active ingredients and strength) in stock: shown when a product is out of stock. */
catalogRouter.get("/products/:id/alternatives", async (req, res) => {
  const p = await catalog.product(idParam(req.params.id));
  if (!p) throw new NotFoundError("Product");
  res.json({ items: await new CopilotService().alternatives(p.id) });
});
