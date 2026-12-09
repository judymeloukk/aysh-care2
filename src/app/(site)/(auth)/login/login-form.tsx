"use client";
// Log-in (UC-02, SD-02; FR-007..FR-011). Each role lands on its own start page (FR-009) unless a page sent them here.
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { SessionUser } from "@/lib/types";
import { Alert, Field, SubmitButton, formObject, useSubmit } from "@/components/ui/kit";

export function LoginForm({ next, reason }: { next: string | null; reason: string | null }) {
  const qc = useQueryClient();
  const [unverified, setUnverified] = useState(false);
  const form = useSubmit(
    async (data) => {
      setUnverified(false);
      try {
        return await api<{ user: SessionUser; redirectTo: string }>("/auth/login", { method: "POST", json: formObject(data) });
      } catch (e) {
        if (e instanceof ApiError && /verif/i.test(e.message)) setUnverified(true);
        throw e;
      }
    },
    (res) => {
      qc.clear();
      const staffPage = next?.startsWith("/staff") || next?.startsWith("/admin");
      const target = next && (res.user.role === "CUSTOMER" ? !staffPage : true) ? next : res.redirectTo;
      window.location.assign(target);
    },
  );
  return (
    <div className="auth__card">
      <h1 className="t-sub">Log in</h1>
      {reason === "cart" && <Alert tone="info">Log in or create an account to add medicines to your cart.</Alert>}
      <Alert>{form.error}</Alert>
      {unverified && (
        <p className="t-caption">
          Did not get the e-mail? <Link href="/verify/resend">Send the verification link again</Link>.
        </p>
      )}
      <form onSubmit={form.onSubmit} noValidate>
        <Field label="E-mail address" name="email" type="email" autoComplete="email" required error={form.fields.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required error={form.fields.password} />
        <SubmitButton busy={form.busy} className="w-100">
          Log in
        </SubmitButton>
      </form>
      <p className="auth__links">
        <Link href="/forgot-password">Forgot your password?</Link>
        <span>
          New here? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link>
        </span>
      </p>
    </div>
  );
}
