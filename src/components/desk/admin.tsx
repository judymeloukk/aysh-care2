"use client";
// Admin pages: categories (FR-068), users and staff accounts (FR-015..FR-017), settings (FR-082), audit log (FR-074).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "@/lib/api";
import { newPassword, settingValue } from "@/lib/field-rules";
import { date, egp } from "@/lib/format";
import type { AdminUser, AdminUserDetail, AuditEntry, Paged, Setting } from "@/lib/types";
import { Alert, Empty, Field, Loading, Pager, StatusBadge, SubmitButton, formObject, useSubmit } from "@/components/ui/kit";
import { toast } from "@/components/ui/toast";
import { useCategories } from "./products";
import { DeskTitle } from "./shell";

const errText = (e: unknown) => (e instanceof ApiError ? Object.values(e.details ?? {})[0] ?? e.message : "Something went wrong.");

// ---- categories ----
export function CategoriesDesk() {
  const qc = useQueryClient();
  const cats = useCategories();
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = () => qc.invalidateQueries({ queryKey: ["admin-categories"] });
  const add = useSubmit((d) => api("/admin/categories", { method: "POST", json: formObject(d) }), () => {
    reload();
    toast("Category added.", "ok");
  });
  const rename = useSubmit((d) => api(`/admin/categories/${editing}`, { method: "PUT", json: formObject(d) }), () => {
    reload();
    setEditing(null);
    toast("Category saved.", "ok");
  });
  const remove = async (id: number, name: string) => {
    if (!window.confirm(`Delete the category “${name}”?`)) return;
    setError(null);
    try {
      await api(`/admin/categories/${id}`, { method: "DELETE" });
      reload();
      toast("Category deleted.", "ok");
    } catch (e) {
      setError(errText(e));
    }
  };
  return (
    <>
      <DeskTitle title="Categories" />
      <Alert>{error}</Alert>
      <div className="chart-grid">
        <div className="table-wrap" tabIndex={0}>
          <table className="table-data">
            <thead>
              <tr>
                <th>Name</th>
                <th>Description</th>
                <th className="num">Products</th>
                <th>
                  <span className="visually-hidden">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {cats.data?.items.map((c) =>
                editing === c.id ? (
                  <tr key={c.id}>
                    <td colSpan={4}>
                      <form onSubmit={rename.onSubmit} noValidate className="field-row">
                        <Field label="Name" name="name" id={`cn-${c.id}`} defaultValue={c.name} error={rename.fields.name} required />
                        <Field label="Description" name="description" id={`cd-${c.id}`} defaultValue={c.description ?? ""} error={rename.fields.description} />
                        <div className="actions">
                          <SubmitButton busy={rename.busy} variant="ghost">
                            Save
                          </SubmitButton>
                          <button type="button" className="link-quiet" onClick={() => setEditing(null)}>
                            Cancel
                          </button>
                        </div>
                      </form>
                    </td>
                  </tr>
                ) : (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.description}</td>
                    <td className="num">{c.productCount}</td>
                    <td>
                      <div className="actions">
                        <button type="button" className="link-quiet" onClick={() => setEditing(c.id)}>
                          Rename
                        </button>
                        <button type="button" className="link-quiet" onClick={() => remove(c.id, c.name)}>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
        <form className="panel" onSubmit={add.onSubmit} noValidate>
          <h2 className="t-card">Add a category</h2>
          <Field label="Name" name="name" error={add.fields.name} required maxLength={80} />
          <Field label="Description" name="description" error={add.fields.description} maxLength={255} />
          <SubmitButton busy={add.busy}>Add category</SubmitButton>
        </form>
      </div>
    </>
  );
}

// ---- users ----
export function UsersDesk() {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ ...filters, page: String(page) });
  const q = useQuery({ queryKey: ["admin-users", qs.toString()], queryFn: () => api<Paged<AdminUser>>(`/admin/users?${qs}`) });
  const apply = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => typeof v === "string" && v && (f[k] = v));
    setFilters(f);
    setPage(1);
  };
  return (
    <>
      <DeskTitle title="Users">
        <Link href="/admin/users/new" className="btn-solid btn-solid--dark">
          Add staff account
        </Link>
      </DeskTitle>
      <form className="toolbar" onSubmit={apply} role="search">
        <div className="field">
          <label className="field__label" htmlFor="u-q">
            Name, e-mail or phone
          </label>
          <input id="u-q" name="q" className="field__control" />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="u-role">
            Role
          </label>
          <select id="u-role" name="role" className="field__control" defaultValue="">
            <option value="">All</option>
            <option value="CUSTOMER">Customer</option>
            <option value="PHARMACIST">Pharmacist</option>
            <option value="ADMIN">Admin</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="u-status">
            Status
          </label>
          <select id="u-status" name="status" className="field__control" defaultValue="">
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <button type="submit" className="btn-solid btn-solid--dark">
          Filter
        </button>
      </form>
      {q.isLoading || !q.data ? (
        <Loading />
      ) : !q.data.total ? (
        <Empty title="No users match." />
      ) : (
        <>
          <div className="table-wrap" tabIndex={0}>
            <table className="table-data">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>E-mail</th>
                  <th>Phone</th>
                  <th>Role</th>
                  <th>Registered</th>
                  <th className="num">Orders</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((u) => (
                  <tr key={u.id} className={u.isActive ? undefined : "row-muted"}>
                    <td>
                      <Link href={`/admin/users/${u.id}`}>{u.fullName}</Link>
                    </td>
                    <td>{u.email}</td>
                    <td>{u.phone ?? "—"}</td>
                    <td>{u.role.toLowerCase()}</td>
                    <td>{date(u.createdAt)}</td>
                    <td className="num">{u._count?.orders ?? 0}</td>
                    <td>{u.isActive ? (u.lockedUntil && new Date(u.lockedUntil) > new Date() ? "Locked" : "Active") : "Inactive"}</td>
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

export function UserDetailDesk({ id }: { id: number }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin-user", id], queryFn: () => api<AdminUserDetail>(`/admin/users/${id}`) });
  const [error, setError] = useState<string | null>(null);
  if (q.isLoading) return <Loading />;
  if (!q.data) return <Empty title="User not found." />;
  const u = q.data;
  const toggle = async () => {
    // NFR-022: deactivating is a destructive action, so it is confirmed first; activating is not.
    if (u.isActive && !window.confirm(`Deactivate the account of ${u.fullName}? They are logged out and cannot log in until it is activated again.`)) return;
    setError(null);
    try {
      qc.setQueryData(["admin-user", id], await api<AdminUserDetail>(`/admin/users/${id}/${u.isActive ? "deactivate" : "activate"}`, { method: "POST" }));
      qc.invalidateQueries({ queryKey: ["admin-users"] });
      toast(u.isActive ? "Account deactivated; its sessions were ended." : "Account activated.", "ok");
    } catch (e) {
      setError(errText(e));
    }
  };
  return (
    <>
      <DeskTitle title={u.fullName}>
        <Link href="/admin/users" className="link-quiet">
          All users
        </Link>
      </DeskTitle>
      <Alert>{error}</Alert>
      <div className="order__grid">
        <section className="panel">
          <dl className="kv">
            <div>
              <dt>E-mail</dt>
              <dd>{u.email}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>{u.phone ?? "—"}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{u.role.toLowerCase()}</dd>
            </div>
            <div>
              <dt>Registered</dt>
              <dd>{date(u.createdAt, true)}</dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd>{u.isActive ? "Active" : "Inactive"}</dd>
            </div>
          </dl>
          <button type="button" className={`btn-solid ${u.isActive ? "btn-solid--danger" : "btn-solid--dark"}`} onClick={toggle}>
            {u.isActive ? "Deactivate account" : "Activate account"}
          </button>
        </section>
        <section className="panel">
          <h2 className="t-card">Addresses</h2>
          {u.addresses.length ? (
            <ul className="mini-lines">
              {u.addresses.map((a) => (
                <li key={a.id}>
                  {a.street}, {a.city}
                  {a.phone && ` · ${a.phone}`}
                </li>
              ))}
            </ul>
          ) : (
            <p>None.</p>
          )}
        </section>
        <section className="panel">
          <h2 className="t-card">Orders</h2>
          {u.orders.length ? (
            <ul className="mini-lines">
              {u.orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`}>{o.orderNumber}</Link>
                  <span>{date(o.orderDate)}</span>
                  <span>{egp(o.totalAmount)}</span>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          ) : (
            <p>No orders.</p>
          )}
        </section>
      </div>
    </>
  );
}

export function NewStaffDesk() {
  const router = useRouter();
  const form = useSubmit((d) => api<{ id: number }>("/admin/users", { method: "POST", json: formObject(d) }), (r) => {
    toast("Staff account created.", "ok");
    router.push(`/admin/users/${r.id}`);
  });
  const fe = form.fields;
  return (
    <>
      <DeskTitle title="Add a staff account">
        <Link href="/admin/users" className="link-quiet">
          All users
        </Link>
      </DeskTitle>
      <form className="panel" onSubmit={form.onSubmit} noValidate style={{ maxWidth: 640 }}>
        <Alert>{form.error && !Object.keys(fe).length ? form.error : null}</Alert>
        <Field label="Full name" name="fullName" error={fe.fullName} required />
        <Field label="E-mail address" name="email" type="email" error={fe.email} required />
        <Field label="Phone" name="phone" type="tel" error={fe.phone} />
        <Field label="Role" name="role" as="select" defaultValue="PHARMACIST" error={fe.role}>
          <option value="PHARMACIST">Pharmacist</option>
          <option value="ADMIN">Admin</option>
        </Field>
        <Field label="First password" name="password" type="password" autoComplete="new-password" error={fe.password} rules={[newPassword]} required hint="At least 8 characters with a letter and a number. Share it privately; the person can change it in their account." />
        <SubmitButton busy={form.busy}>Create account</SubmitButton>
      </form>
    </>
  );
}

// ---- settings ----
export function SettingsDesk() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["settings"], queryFn: () => api<{ items: Setting[] }>("/admin/settings") });
  const form = useSubmit((d) => api<{ items: Setting[] }>("/admin/settings", { method: "PUT", json: formObject(d) }), (r) => {
    qc.setQueryData(["settings"], r);
    toast("Settings saved. They apply to new carts and orders at once.", "ok");
  });
  if (q.isLoading || !q.data) return <Loading />;
  return (
    <>
      <DeskTitle title="Settings" />
      <form className="panel" onSubmit={form.onSubmit} noValidate style={{ maxWidth: 640 }}>
        <Alert>{form.error && !Object.keys(form.fields).length ? form.error : null}</Alert>
        {q.data.items.map((s) => (
          <Field key={s.key} label={s.label} name={s.key} defaultValue={s.value} inputMode={s.kind === "money" ? "decimal" : "numeric"} error={form.fields[s.key]} rules={[settingValue(s.kind)]} hint={s.description ?? undefined} required />
        ))}
        <SubmitButton busy={form.busy}>Save settings</SubmitButton>
      </form>
    </>
  );
}

// ---- audit ----
export function AuditDesk() {
  const [entity, setEntity] = useState("");
  const [page, setPage] = useState(1);
  const qs = new URLSearchParams({ page: String(page), ...(entity ? { entity } : {}) });
  const q = useQuery({ queryKey: ["audit", qs.toString()], queryFn: () => api<Paged<AuditEntry>>(`/admin/audit?${qs}`) });
  return (
    <>
      <DeskTitle title="Audit log">
        <label className="inline-input">
          <span className="visually-hidden">Record type</span>
          <select
            className="field__control"
            style={{ width: "auto" }}
            value={entity}
            onChange={(e) => {
              setEntity(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All records</option>
            {["PRODUCT", "CATEGORY", "INVENTORY", "USER", "SETTINGS"].map((t) => (
              <option key={t} value={t}>
                {t.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
      </DeskTitle>
      {q.isLoading || !q.data ? (
        <Loading />
      ) : !q.data.total ? (
        <Empty title="No entries yet." />
      ) : (
        <>
          <div className="table-wrap" tabIndex={0}>
            <table className="table-data">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Who</th>
                  <th>Record</th>
                  <th>Action</th>
                  <th>Before</th>
                  <th>After</th>
                </tr>
              </thead>
              <tbody>
                {q.data.items.map((a) => (
                  <tr key={a.id}>
                    <td>{date(a.createdAt, true)}</td>
                    <td>{a.user ? `${a.user.fullName} (${a.user.role.toLowerCase()})` : "System"}</td>
                    <td>
                      {a.entityType.toLowerCase()} {a.entityId ?? ""}
                    </td>
                    <td>{a.action.toLowerCase()}</td>
                    <td className="t-caption">
                      <code>{a.oldValue ?? "—"}</code>
                    </td>
                    <td className="t-caption">
                      <code>{a.newValue ?? "—"}</code>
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
