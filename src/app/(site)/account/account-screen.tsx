"use client";
// Account (FR-005, FR-006, NFR-019; TC-05, TC-06, TC-62): profile, password, delivery addresses, recent orders and
// the personal-data removal request.
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { newPassword, sameAs } from "@/lib/field-rules";
import { useLogout } from "@/lib/session";
import { date, egp } from "@/lib/format";
import type { Address, OrderRow, Profile } from "@/lib/types";
import { Alert, Field, Loading, StatusBadge, SubmitButton, formObject, useSubmit } from "@/components/ui/kit";
import { toast } from "@/components/ui/toast";

type Summary = { total: number; open: number; recent: OrderRow[] };

export function AccountScreen() {
  const qc = useQueryClient();
  const logout = useLogout();
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/account/profile") });
  const summary = useQuery({ queryKey: ["summary"], queryFn: () => api<Summary>("/account/summary") });

  const save = useSubmit(
    (d) => api<Profile>("/account/profile", { method: "PATCH", json: formObject(d) }),
    (p) => {
      qc.setQueryData(["profile"], p);
      qc.invalidateQueries({ queryKey: ["me"] });
      toast("Profile saved.", "ok");
    },
  );
  const pw = useSubmit(
    (d) => api("/account/password", { method: "POST", json: formObject(d) }),
    () => toast("Password changed.", "ok"),
  );
  const remove = useSubmit(
    (d) => api("/account/remove", { method: "POST", json: formObject(d) }),
    () => logout(),
  );

  if (profile.isLoading || !profile.data) return <Loading />;
  const p = profile.data;

  return (
    <div className="account">
      <section className="panel account__summary" aria-labelledby="sum-h">
        <h2 id="sum-h" className="t-card">
          Hello, {p.fullName.split(" ")[0]}
        </h2>
        {summary.data && (
          <>
            <p>
              {summary.data.total} orders · {summary.data.open} open
            </p>
            <ul className="mini-lines">
              {summary.data.recent.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`}>{o.orderNumber}</Link>
                  <span>{date(o.orderDate)}</span>
                  <span>{egp(o.totalAmount)}</span>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
            <div className="actions">
              <Link href="/orders" className="link-quiet">
                All orders
              </Link>
              <button type="button" className="link-quiet" onClick={logout}>
                Log out
              </button>
            </div>
          </>
        )}
      </section>

      <section className="panel" aria-labelledby="prof-h">
        <h2 id="prof-h" className="t-card">
          Profile
        </h2>
        <form onSubmit={save.onSubmit} noValidate>
          <Alert>{save.error && !Object.keys(save.fields).length ? save.error : null}</Alert>
          <Field label="Full name" name="fullName" defaultValue={p.fullName} required maxLength={100} error={save.fields.fullName} autoComplete="name" />
          <Field label="E-mail address" name="emailShown" defaultValue={p.email} disabled hint="Contact us to change the e-mail address." />
          <Field label="Mobile number" name="phone" type="tel" defaultValue={p.phone ?? ""} error={save.fields.phone} autoComplete="tel" />
          <SubmitButton busy={save.busy} variant="ghost">
            Save profile
          </SubmitButton>
        </form>
      </section>

      <Allergies profile={p} />
      <Conditions profile={p} />

      <Addresses />

      <section className="panel" aria-labelledby="pw-h">
        <h2 id="pw-h" className="t-card">
          Password
        </h2>
        <form onSubmit={pw.onSubmit} noValidate>
          <Alert>{pw.error && !Object.keys(pw.fields).length ? pw.error : null}</Alert>
          <Field label="Current password" name="currentPassword" type="password" autoComplete="current-password" error={pw.fields.currentPassword} required />
          <Field label="New password" name="password" type="password" autoComplete="new-password" error={pw.fields.password} rules={[newPassword]} required hint="At least 8 characters, with a letter and a number." />
          <Field label="Repeat the new password" name="confirmPassword" type="password" autoComplete="new-password" error={pw.fields.confirmPassword} rules={[sameAs("password")]} required />
          <SubmitButton busy={pw.busy} variant="ghost">
            Change password
          </SubmitButton>
        </form>
      </section>

      <section className="panel panel--quiet" aria-labelledby="rm-h">
        <h2 id="rm-h" className="t-card">
          Remove my data
        </h2>
        <p>
          We remove your name, e-mail address, phone, addresses and cart, and close the account. Past orders stay in our records without your
          personal details. You can only do this when you have no open orders.
        </p>
        <form onSubmit={remove.onSubmit} noValidate>
          <Field label="Enter your password to confirm" name="password" id="remove-password" type="password" autoComplete="current-password" error={remove.fields.password} required />
          <SubmitButton busy={remove.busy} variant="ghost" className="btn-solid--danger">
            Remove my data and close the account
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}

/** Declared allergies: the pharmacist co-pilot warns the pharmacist when an order contains one of them. */
/** A list of health tick boxes (allergies, long-term conditions) that only pharmacists see, saved with PUT. */
function HealthChoices(props: {
  id: string;
  title: string;
  intro: string;
  field: "allergies" | "conditions";
  options: { key: string; label: string }[];
  initial: string[];
  saveLabel: string;
  savedMessage: string;
}) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState<string[]>(props.initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (key: string) => setPicked((xs) => (xs.includes(key) ? xs.filter((x) => x !== key) : [...xs, key]));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      qc.setQueryData(["profile"], await api<Profile>(`/account/${props.field}`, { method: "PUT", json: { [props.field]: picked } }));
      toast(props.savedMessage, "ok");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="panel" aria-labelledby={`${props.id}-h`}>
      <h2 id={`${props.id}-h`} className="t-card">
        {props.title}
      </h2>
      <p className="t-caption t-muted">{props.intro}</p>
      <form onSubmit={save} noValidate>
        <Alert>{error}</Alert>
        <fieldset className="allergy-list">
          <legend className="visually-hidden">{props.title}</legend>
          {props.options.map((o) => (
            <label key={o.key} className="choice">
              <input type="checkbox" name={props.field} value={o.key} checked={picked.includes(o.key)} onChange={() => toggle(o.key)} /> {o.label}
            </label>
          ))}
        </fieldset>
        <SubmitButton busy={busy} variant="ghost">
          {props.saveLabel}
        </SubmitButton>
      </form>
    </section>
  );
}

function Allergies({ profile }: { profile: Profile }) {
  return (
    <HealthChoices
      id="allergy"
      title="Medicine allergies"
      intro="Tick any medicines you are allergic to. Our pharmacists see this when they check your orders, and we warn them if an order contains one of them. Only pharmacists can see it."
      field="allergies"
      options={profile.allergyOptions}
      initial={profile.allergies}
      saveLabel="Save allergies"
      savedMessage="Allergies saved."
    />
  );
}

function Conditions({ profile }: { profile: Profile }) {
  return (
    <HealthChoices
      id="condition"
      title="Long-term conditions"
      intro="Tick any that apply to you. Some medicines need care with these conditions, so we warn the pharmacist if an order contains one of them. Only pharmacists can see it."
      field="conditions"
      options={profile.conditionOptions}
      initial={profile.conditions}
      saveLabel="Save conditions"
      savedMessage="Conditions saved."
    />
  );
}

function Addresses() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["addresses"], queryFn: () => api<{ items: Address[] }>("/account/addresses") });
  const [editing, setEditing] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = (data: { items: Address[] }) => qc.setQueryData(["addresses"], data);
  const add = useSubmit(
    (d) => api<Address>("/account/addresses", { method: "POST", json: formObject(d) }),
    () => {
      qc.invalidateQueries({ queryKey: ["addresses"] });
      toast("Address added.", "ok");
    },
  );
  const edit = useSubmit(
    (d) => api<{ items: Address[] }>(`/account/addresses/${editing}`, { method: "PATCH", json: formObject(d) }),
    (r) => {
      set(r);
      setEditing(null);
    },
  );
  const act = async (path: string, method: "POST" | "DELETE") => {
    setError(null);
    try {
      set(await api<{ items: Address[] }>(path, { method }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not update the address.");
    }
  };
  return (
    <section className="panel" aria-labelledby="addr-h">
      <h2 id="addr-h" className="t-card">
        Delivery addresses
      </h2>
      <Alert>{error}</Alert>
      {q.data?.items.length ? (
        <ul className="addr-list">
          {q.data.items.map((a) =>
            editing === a.id ? (
              <li key={a.id}>
                <form onSubmit={edit.onSubmit} noValidate>
                  <Field label="Street and building" name="street" id={`street-${a.id}`} defaultValue={a.street} error={edit.fields.street} required />
                  <div className="field-row">
                    <Field label="City" name="city" id={`city-${a.id}`} defaultValue={a.city} error={edit.fields.city} required />
                    <Field label="Phone" name="phone" id={`phone-${a.id}`} defaultValue={a.phone ?? ""} error={edit.fields.phone} type="tel" />
                  </div>
                  <div className="actions">
                    <SubmitButton busy={edit.busy} variant="ghost">
                      Save
                    </SubmitButton>
                    <button type="button" className="link-quiet" onClick={() => setEditing(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </li>
            ) : (
              <li key={a.id} className="addr">
                <div>
                  <strong>{a.street}</strong>, {a.city}
                  {a.phone && ` · ${a.phone}`}
                  {a.isDefault && <span className="tag-mini">Default</span>}
                </div>
                <div className="actions">
                  <button type="button" className="link-quiet" onClick={() => setEditing(a.id)}>
                    Edit
                  </button>
                  {!a.isDefault && (
                    <button type="button" className="link-quiet" onClick={() => act(`/account/addresses/${a.id}/default`, "POST")}>
                      Make default
                    </button>
                  )}
                  <button type="button" className="link-quiet" onClick={() => act(`/account/addresses/${a.id}`, "DELETE")}>
                    Delete
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      ) : (
        <p>No saved addresses yet.</p>
      )}
      <details className="inline-form">
        <summary>Add an address</summary>
        <form onSubmit={add.onSubmit} noValidate>
          <Field label="Street and building" name="street" id="new-street" error={add.fields.street} required autoComplete="street-address" />
          <div className="field-row">
            <Field label="City" name="city" id="new-city" error={add.fields.city} required autoComplete="address-level2" />
            <Field label="Phone for the courier" name="phone" id="new-phone" error={add.fields.phone} type="tel" autoComplete="tel" />
          </div>
          <SubmitButton busy={add.busy} variant="ghost">
            Add address
          </SubmitButton>
        </form>
      </details>
    </section>
  );
}
