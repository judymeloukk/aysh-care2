"use client";
// Inventory (UC-12, SD-10; FR-069, FR-070): stock, reorder level and expiry per product, low stock first; restock.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { date } from "@/lib/format";
import type { Alternative, InventoryRow, Paged } from "@/lib/types";
import { Alert, Empty, Loading, Pager } from "@/components/ui/kit";
import { toast } from "@/components/ui/toast";
import { DeskTitle } from "./shell";

/** Co-pilot: for an out-of-stock product, the same medicine (ingredients and strength) that is in stock. */
function SameMedicine({ productId }: { productId: number }) {
  const q = useQuery({ queryKey: ["alternatives", productId], queryFn: () => api<{ items: Alternative[] }>(`/staff/products/${productId}/alternatives`) });
  if (!q.data?.items.length) return null;
  return (
    <span className="t-caption t-muted" style={{ display: "block" }}>
      Same medicine in stock: {q.data.items.map((a) => `${a.name} (${a.inStock})`).join(", ")}
    </span>
  );
}

export function InventoryDesk() {
  const params = useSearchParams();
  const qc = useQueryClient();
  const [kw, setKw] = useState(params.get("q") ?? "");
  const [low, setLow] = useState(params.get("low") === "1");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const qs = new URLSearchParams({ page: String(page), ...(kw ? { q: kw } : {}), ...(low ? { low: "1" } : {}) });
  const q = useQuery({ queryKey: ["inventory", qs.toString()], queryFn: () => api<Paged<InventoryRow>>(`/staff/inventory?${qs}`) });
  const today = new Date().toISOString().slice(0, 10);

  const restock = async (e: FormEvent<HTMLFormElement>, row: InventoryRow) => {
    e.preventDefault();
    const form = e.currentTarget;
    const quantity = new FormData(form).get("quantity");
    setError(null);
    try {
      const r = await api<{ quantityInStock: number }>(`/staff/inventory/${row.productId}/restock`, { method: "POST", json: { quantity } });
      form.reset();
      toast(`${row.name}: ${r.quantityInStock} in stock now.`, "ok");
      qc.invalidateQueries({ queryKey: ["inventory"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setError(err instanceof ApiError ? Object.values(err.details ?? {})[0] ?? err.message : "Restock failed.");
    }
  };

  return (
    <>
      <DeskTitle title="Inventory" />
      <form
        className="toolbar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setKw(String(new FormData(e.currentTarget).get("q") ?? "").trim());
          setPage(1);
        }}
      >
        <div className="field">
          <label className="field__label" htmlFor="inv-q">
            Product name
          </label>
          <input id="inv-q" name="q" className="field__control" defaultValue={kw} />
        </div>
        <label className="choice">
          <input
            type="checkbox"
            checked={low}
            onChange={(e) => {
              setLow(e.target.checked);
              setPage(1);
            }}
          />{" "}
          Low stock only
        </label>
        <button type="submit" className="btn-solid btn-solid--dark">
          Search
        </button>
      </form>
      <Alert>{error}</Alert>
      {q.isLoading || !q.data ? (
        <Loading />
      ) : !q.data.total ? (
        <Empty title="No products found." />
      ) : (
        <>
          <div className="table-wrap" tabIndex={0}>
            <table className="table-data">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="num">In stock</th>
                  <th className="num">Reorder at</th>
                  <th>Expiry</th>
                  <th>Restock</th>
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((r) => (
                  <tr key={r.productId} className={r.low ? "row-low" : !r.isActive ? "row-muted" : undefined}>
                    <td>
                      {r.name}
                      {r.requiresPrescription && <span className="tag-mini">Rx</span>}
                      {!r.isActive && <span className="tag-mini">Hidden</span>}
                      {r.quantityInStock === 0 && r.isActive && <SameMedicine productId={r.productId} />}
                    </td>
                    <td>{r.category}</td>
                    <td className="num">
                      {r.quantityInStock}
                      {r.low && <span className="visually-hidden"> (low)</span>}
                    </td>
                    <td className="num">{r.reorderLevel}</td>
                    <td>
                      {r.expiryDate ? date(r.expiryDate) : "—"}
                      {r.expiryDate && r.expiryDate.slice(0, 10) < today && <span className="avail avail--out"> expired</span>}
                    </td>
                    <td>
                      <form className="inline-input" onSubmit={(e) => restock(e, r)}>
                        <label className="visually-hidden" htmlFor={`rs-${r.productId}`}>
                          Units to add to {r.name}
                        </label>
                        <input id={`rs-${r.productId}`} name="quantity" type="number" min={1} max={100000} required />
                        <button type="submit" className="btn-solid btn-solid--ghost btn-solid--sm">
                          Add
                        </button>
                      </form>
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
