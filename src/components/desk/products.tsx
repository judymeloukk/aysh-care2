"use client";
// Product management (UC-11, SD-09; FR-064..FR-067): list with search, category and status filters; add, edit with
// picture upload; hide (soft delete) and restore. Every change is written to the audit log by the API (FR-074).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { futureDate, price } from "@/lib/field-rules";
import { egp } from "@/lib/format";
import type { AdminProduct, Category, Paged } from "@/lib/types";
import { Alert, Empty, Field, Loading, Pager, SubmitButton, useSubmit } from "@/components/ui/kit";
import { toast } from "@/components/ui/toast";
import { ProductImage } from "@/components/shop/product-card";
import { DeskTitle } from "./shell";

/** Every category for the admin screens, the skin care line included (the shop's /categories leaves it out). */
export function useCategories() {
  return useQuery({ queryKey: ["admin-categories"], queryFn: () => api<{ items: Category[] }>("/admin/categories") });
}

export function ProductsDesk() {
  const qc = useQueryClient();
  const cats = useCategories();
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const qs = new URLSearchParams({ ...filters, page: String(page) });
  const q = useQuery({ queryKey: ["admin-products", qs.toString()], queryFn: () => api<Paged<AdminProduct>>(`/admin/products?${qs}`) });

  const apply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => typeof v === "string" && v && (f[k] = v));
    setFilters(f);
    setPage(1);
  };
  const toggle = async (p: AdminProduct) => {
    // NFR-022: hiding is a destructive action, so it is confirmed first; restoring is not.
    if (p.isActive && !window.confirm(`Hide “${p.name}” from the shop? Past orders keep it, and you can restore it later.`)) return;
    setError(null);
    try {
      await api(`/admin/products/${p.id}/${p.isActive ? "hide" : "restore"}`, { method: "POST" });
      toast(`${p.name} ${p.isActive ? "hidden from the shop" : "back in the shop"}.`, "ok");
      qc.invalidateQueries({ queryKey: ["admin-products"] });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not change the product.");
    }
  };

  return (
    <>
      <DeskTitle title="Products">
        <Link href="/admin/products/new" className="btn-solid btn-solid--dark">
          Add product
        </Link>
      </DeskTitle>
      <form className="toolbar" onSubmit={apply} role="search">
        <div className="field">
          <label className="field__label" htmlFor="p-q">
            Name or manufacturer
          </label>
          <input id="p-q" name="q" className="field__control" />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="p-cat">
            Category
          </label>
          <select id="p-cat" name="category" className="field__control" defaultValue="">
            <option value="">All</option>
            {cats.data?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="p-status">
            Status
          </label>
          <select id="p-status" name="status" className="field__control" defaultValue="">
            <option value="">All</option>
            <option value="active">In the shop</option>
            <option value="hidden">Hidden</option>
          </select>
        </div>
        <button type="submit" className="btn-solid btn-solid--dark">
          Filter
        </button>
      </form>
      <Alert>{error}</Alert>
      {q.isLoading || !q.data ? (
        <Loading />
      ) : !q.data.total ? (
        <Empty title="No products match." />
      ) : (
        <>
          <div className="table-wrap" tabIndex={0}>
            <table className="table-data">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="num">Price</th>
                  <th className="num">Stock</th>
                  <th>Status</th>
                  <th>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((p) => (
                  <tr key={p.id} className={p.isActive ? undefined : "row-muted"}>
                    <td>
                      <Link href={`/admin/products/${p.id}/edit`}>{p.name}</Link>
                      {p.requiresPrescription && <span className="tag-mini">Rx</span>}
                      <br />
                      <span className="t-caption t-muted">{[p.dosageForm, p.manufacturer].filter(Boolean).join(" · ")}</span>
                    </td>
                    <td>{p.category.name}</td>
                    <td className="num">{egp(p.price)}</td>
                    <td className="num">{p.inventory?.quantityInStock ?? "—"}</td>
                    <td>{p.isActive ? "In the shop" : "Hidden"}</td>
                    <td>
                      <div className="actions">
                        <Link href={`/admin/products/${p.id}/edit`} className="link-quiet">
                          Edit
                        </Link>
                        <button type="button" className="link-quiet" onClick={() => toggle(p)}>
                          {p.isActive ? "Hide" : "Restore"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={q.data.page} totalPages={q.data.totalPages} onPage={setPage} />
        </>
      )}
    </>
  );
}

/** Add or edit a product (FR-064..FR-066). Sent as multipart so a picture can come with it. */
export function ProductForm({ id }: { id?: number }) {
  const router = useRouter();
  const qc = useQueryClient();
  const cats = useCategories();
  const existing = useQuery({ queryKey: ["admin-product", id], queryFn: () => api<AdminProduct>(`/admin/products/${id}`), enabled: !!id });
  const form = useSubmit(
    async (data) => {
      if (!data.get("requiresPrescription")) data.set("requiresPrescription", "false");
      const img = data.get("image");
      if (img instanceof File && !img.size) data.delete("image");
      return api<AdminProduct>(id ? `/admin/products/${id}` : "/admin/products", { method: id ? "PUT" : "POST", body: data });
    },
    (p) => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["admin-product", p.id] });
      toast(id ? "Product saved." : "Product added.", "ok");
      router.push("/admin/products");
    },
  );
  if ((id && existing.isLoading) || cats.isLoading) return <Loading />;
  if (id && !existing.data) return <Empty title="Product not found." />;
  const p = existing.data;
  const fe = form.fields;
  return (
    <>
      <DeskTitle title={id ? `Edit ${p?.name}` : "Add a product"}>
        <Link href="/admin/products" className="link-quiet">
          Back to products
        </Link>
      </DeskTitle>
      <form className="panel" onSubmit={form.onSubmit} noValidate encType="multipart/form-data">
        <Alert>{form.error}</Alert>
        <div className="field-row">
          <Field label="Name" name="name" defaultValue={p?.name} error={fe.name} required maxLength={150} />
          <Field label="Category" name="categoryId" as="select" defaultValue={p ? String(p.categoryId) : ""} error={fe.categoryId} required>
            <option value="">Choose…</option>
            {cats.data?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Field>
        </div>
        <div className="field-row">
          <Field label="Manufacturer" name="manufacturer" defaultValue={p?.manufacturer ?? ""} error={fe.manufacturer} maxLength={100} />
          <Field label="Dosage form" name="dosageForm" defaultValue={p?.dosageForm ?? ""} error={fe.dosageForm} maxLength={40} hint="e.g. Tablet, Capsule, Syrup" />
          <Field label="Price (EGP)" name="price" type="number" step="0.01" min="0.01" defaultValue={p?.price} error={fe.price} rules={[price]} required />
        </div>
        <div className="field-row">
          <Field
            label="Active ingredients"
            name="activeIngredients"
            defaultValue={p?.activeIngredients?.join(", ") ?? ""}
            error={fe.activeIngredients}
            maxLength={300}
            hint="Generic names, separated by commas, e.g. amoxicillin, clavulanic acid. Used by the pharmacist co-pilot."
          />
          <Field label="Strength" name="strength" defaultValue={p?.strength ?? ""} error={fe.strength} maxLength={60} hint="e.g. 500 mg or 875 mg / 125 mg" />
        </div>
        <Field label="Description" name="description" as="textarea" rows={4} defaultValue={p?.description ?? ""} error={fe.description} maxLength={4000} />
        <div className="field-row">
          {!id && <Field label="Units in stock" name="initialStock" type="number" min="0" defaultValue="0" error={fe.initialStock} required />}
          <Field label="Reorder level" name="reorderLevel" type="number" min="0" defaultValue={p?.inventory?.reorderLevel ?? ""} error={fe.reorderLevel} hint="Empty = the default from settings" />
          <Field label="Expiry date" name="expiryDate" type="date" defaultValue={p?.inventory?.expiryDate?.slice(0, 10) ?? ""} error={fe.expiryDate} rules={[futureDate]} required />
        </div>
        <label className="choice">
          <input type="checkbox" name="requiresPrescription" value="true" defaultChecked={p?.requiresPrescription} /> Prescription-only medicine
        </label>
        <div className="field-row">
          <Field label="Picture" name="image" type="file" accept="image/jpeg,image/png,image/webp" error={fe.image} hint="JPG, PNG or WebP. Leave empty to keep the current picture." />
          {p?.imageUrl && <ProductImage src={p.imageUrl} alt={`Current picture of ${p.name}`} className="line__img" sizes="72px" />}
        </div>
        {id && <p className="t-caption t-muted">Stock changes go through Inventory → Restock, so every change is recorded.</p>}
        <SubmitButton busy={form.busy}>{id ? "Save changes" : "Add product"}</SubmitButton>
      </form>
    </>
  );
}
