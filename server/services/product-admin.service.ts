/** ProductAdminService — product and category management (UC-08; FR-064..FR-068, FR-074, MOD-07). Admin role. */
import { db, transaction } from "../db";
import { NotFoundError, ValidationError } from "../domain/errors";
import { fileStorage } from "../adapters/file-storage";
import { config } from "../config";
import { sniffImage } from "../lib/filetypes";
import * as v from "../lib/validation";
import { parseIngredients } from "../domain/drug-knowledge";
import { ProductRepository, storeToday, type ProductRow } from "../repositories/product.repository";
import { SettingsRepository } from "../repositories/settings.repository";
import { recordAudit } from "./audit.service";
import { checkLowStock } from "./stock-alert.service";
import type { UploadedFile } from "./prescription.service";

/** Audit view of a product with its inventory values. */
export function snapshot(p: ProductRow | null) {
  if (!p) return null;
  return {
    name: p.name,
    category_id: p.categoryId,
    manufacturer: p.manufacturer,
    price: p.price.toFixed(2),
    dosage_form: p.dosageForm,
    active_ingredients: p.activeIngredients,
    strength: p.strength,
    requires_prescription: p.requiresPrescription,
    image_url: p.imageUrl,
    is_active: p.isActive,
    quantity_in_stock: p.inventory?.quantityInStock,
    reorder_level: p.inventory?.reorderLevel,
    expiry_date: p.inventory?.expiryDate?.toISOString().slice(0, 10) ?? null,
  };
}

function nonNegativeInt(errors: v.Errors, field: string, raw: unknown, fallback?: number): number {
  const s = String(raw ?? "").trim();
  if (s === "" && fallback !== undefined) return fallback;
  const n = Number(s);
  if (!Number.isInteger(n) || n < 0) {
    errors[field] = "Enter a whole number, 0 or more.";
    return -1;
  }
  return n;
}

export class ProductAdminService {
  private products = new ProductRepository(db());

  /** FR-065: required fields, price > 0, expiry in the future, stock >= 0, reorder level >= 0. */
  async validate(body: Record<string, unknown>, creating: boolean) {
    const errors: v.Errors = {};
    const name = v.requireText(errors, "name", body.name, "Enter the product name.", 150);
    const categoryId = Number(body.categoryId) || 0;
    if (!(await this.products.category(categoryId))) errors.categoryId = "Choose a category.";
    const price = Number(String(body.price ?? "").trim());
    if (!Number.isFinite(price) || price <= 0 || price >= 100_000_000) errors.price = "Enter a price greater than 0, for example 45.00.";
    const reorderLevel = nonNegativeInt(errors, "reorderLevel", body.reorderLevel, await new SettingsRepository(db()).getInt("default_reorder_level"));
    const initialStock = creating ? nonNegativeInt(errors, "initialStock", body.initialStock) : 0;
    const expiryRaw = String(body.expiryDate ?? "").trim();
    let expiryDate: Date | null = null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryRaw) || Number.isNaN(Date.parse(expiryRaw))) {
      errors.expiryDate = "Enter the expiry date in the future (YYYY-MM-DD).";
    } else {
      expiryDate = new Date(`${expiryRaw}T00:00:00.000Z`);
      if (expiryDate <= storeToday()) errors.expiryDate = "The expiry date must be in the future.";
    }
    const rx = body.requiresPrescription;
    return {
      errors,
      values: {
        name,
        categoryId,
        manufacturer: v.optionalText(body.manufacturer, 100),
        description: v.optionalText(body.description, 4000),
        dosageForm: v.optionalText(body.dosageForm, 40),
        activeIngredients: parseIngredients(body.activeIngredients),
        strength: v.optionalText(body.strength, 60),
        price: price.toFixed(2),
        requiresPrescription: rx === true || rx === "true" || rx === "1" || rx === "on",
        reorderLevel,
        initialStock,
        expiryDate,
      },
    };
  }

  private async image(file: UploadedFile | undefined, errors: v.Errors): Promise<string | null> {
    if (!file) return null;
    if (file.size > config.productImageMaxBytes) {
      errors.image = "The image is larger than 2 MB.";
      return null;
    }
    const ext = sniffImage(file.buffer);
    if (!ext) {
      errors.image = "The image must be a JPG, PNG or WebP file.";
      return null;
    }
    return (await fileStorage().save("products", file.buffer, ext)).publicUrl;
  }

  async create(body: Record<string, unknown>, file: UploadedFile | undefined, adminId: number | null, imageUrlOverride?: string) {
    const { errors, values } = await this.validate(body, true);
    const imageUrl = Object.keys(errors).length ? null : (imageUrlOverride ?? (await this.image(file, errors)));
    v.throwIf(errors);
    return transaction(async (uow) => {
      const p = await uow.tx.product.create({
        data: {
          name: values.name,
          categoryId: values.categoryId,
          manufacturer: values.manufacturer,
          description: values.description,
          dosageForm: values.dosageForm,
          activeIngredients: values.activeIngredients,
          strength: values.strength,
          price: values.price,
          requiresPrescription: values.requiresPrescription,
          imageUrl,
          inventory: { create: { quantityInStock: values.initialStock, reorderLevel: values.reorderLevel, expiryDate: values.expiryDate } },
        },
      });
      const full = await new ProductRepository(uow.tx).findById(p.id);
      await recordAudit(uow.tx, adminId, "PRODUCT", p.id, "CREATE", null, snapshot(full));
      await checkLowStock(uow, p.id); // a new product can start at or below its reorder level
      return p.id;
    });
  }

  async update(productId: number, body: Record<string, unknown>, file: UploadedFile | undefined, adminId: number) {
    const before = await this.products.findById(productId);
    if (!before) throw new NotFoundError("Product");
    const { errors, values } = await this.validate(body, false);
    const imageUrl = Object.keys(errors).length ? null : await this.image(file, errors);
    v.throwIf(errors);
    await transaction(async (uow) => {
      // FR-066: price changes apply to carts and future orders only; order_items keep their unit_price.
      await uow.tx.product.update({
        where: { id: productId },
        data: {
          name: values.name,
          categoryId: values.categoryId,
          manufacturer: values.manufacturer,
          description: values.description,
          dosageForm: values.dosageForm,
          activeIngredients: values.activeIngredients,
          strength: values.strength,
          price: values.price,
          requiresPrescription: values.requiresPrescription,
          ...(imageUrl ? { imageUrl } : {}),
          inventory: { update: { reorderLevel: values.reorderLevel, expiryDate: values.expiryDate, updatedAt: new Date() } },
        },
      });
      const after = await new ProductRepository(uow.tx).findById(productId);
      await recordAudit(uow.tx, adminId, "PRODUCT", productId, "UPDATE", snapshot(before), snapshot(after));
      await checkLowStock(uow, productId); // the reorder level may have changed
    });
  }

  /** FR-067 / NFR-007: hidden from the store, never physically deleted. */
  async setActive(productId: number, active: boolean, adminId: number) {
    const before = await this.products.findById(productId);
    if (!before) throw new NotFoundError("Product");
    await transaction(async ({ tx }) => {
      await tx.product.update({ where: { id: productId }, data: { isActive: active } });
      if (!active) await tx.cartItem.deleteMany({ where: { productId } });
      const after = await new ProductRepository(tx).findById(productId);
      await recordAudit(tx, adminId, "PRODUCT", productId, active ? "RESTORE" : "DELETE", snapshot(before), snapshot(after));
    });
  }

  async list(opts: { keyword?: string; categoryId?: number; status?: string; page: number; pageSize: number }) {
    const kw = opts.keyword?.trim();
    const where = {
      AND: [
        kw ? { OR: [{ name: { contains: kw, mode: "insensitive" as const } }, { manufacturer: { contains: kw, mode: "insensitive" as const } }] } : {},
        opts.categoryId ? { categoryId: opts.categoryId } : {},
        opts.status === "active" ? { isActive: true } : opts.status === "hidden" ? { isActive: false } : {},
      ],
    };
    const [total, items] = await Promise.all([
      db().product.count({ where }),
      db().product.findMany({
        where,
        include: { category: true, inventory: true },
        orderBy: [{ isActive: "desc" }, { name: "asc" }],
        skip: (opts.page - 1) * opts.pageSize,
        take: opts.pageSize,
      }),
    ]);
    return { total, items };
  }

  async get(productId: number) {
    const p = await this.products.findById(productId);
    if (!p) throw new NotFoundError("Product");
    return p;
  }

  // ---- categories (FR-068) -------------------------------------------------------------------------------
  private async categoryValues(body: Record<string, unknown>, excludeId?: number) {
    const errors: v.Errors = {};
    const name = v.requireText(errors, "name", body.name, "Enter the category name.", 80);
    const description = v.optionalText(body.description, 255);
    if (name) {
      const clash = await db().category.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(excludeId ? { NOT: { id: excludeId } } : {}) } });
      if (clash) errors.name = `A category named “${name}” already exists.`;
    }
    v.throwIf(errors);
    return { name, description };
  }

  async addCategory(body: Record<string, unknown>, adminId: number | null, imageUrl?: string) {
    const values = await this.categoryValues(body);
    return transaction(async ({ tx }) => {
      const c = await tx.category.create({ data: { ...values, imageUrl: imageUrl ?? null } });
      await recordAudit(tx, adminId, "CATEGORY", c.id, "CREATE", null, values);
      return c.id;
    });
  }

  async renameCategory(categoryId: number, body: Record<string, unknown>, adminId: number) {
    const before = await this.products.category(categoryId);
    if (!before) throw new NotFoundError("Category");
    const values = await this.categoryValues(body, categoryId);
    await transaction(async ({ tx }) => {
      await tx.category.update({ where: { id: categoryId }, data: values });
      await recordAudit(tx, adminId, "CATEGORY", categoryId, "UPDATE", { name: before.name, description: before.description }, values);
    });
  }

  async deleteCategory(categoryId: number, adminId: number) {
    const before = await this.products.category(categoryId);
    if (!before) throw new NotFoundError("Category");
    const n = await db().product.count({ where: { categoryId } });
    if (n) throw new ValidationError({ category: `“${before.name}” contains products (${n}). Move or delete them first.` });
    await transaction(async ({ tx }) => {
      await tx.category.delete({ where: { id: categoryId } });
      await recordAudit(tx, adminId, "CATEGORY", categoryId, "DELETE", { name: before.name }, null);
    });
  }
}
