"use client";
// New password from the e-mailed link (FR-012): the link works once, for 30 minutes.
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { newPassword, sameAs } from "@/lib/field-rules";
import { Alert, Field, Loading, SubmitButton, formObject, useSubmit } from "@/components/ui/kit";

export function ResetForm({ token }: { token: string }) {
  const check = useQuery({ queryKey: ["reset", token], queryFn: () => api(`/auth/reset-password/check?token=${encodeURIComponent(token)}`), enabled: !!token, retry: false });
  const [done, setDone] = useState<string | null>(null);
  const form = useSubmit((d) => api<{ message: string }>("/auth/reset-password", { method: "POST", json: { ...formObject(d), token } }), (r) => setDone(r.message));
  const invalid = !token || check.isError;
  return (
    <div className="auth__card">
      <h1 className="t-sub">Choose a new password</h1>
      {check.isLoading ? (
        <Loading />
      ) : invalid ? (
        <>
          <Alert>{check.error instanceof ApiError ? check.error.message : "This link is not valid. Ask for a new one."}</Alert>
          <p className="auth__links">
            <Link href="/forgot-password">Ask for a new link</Link>
          </p>
        </>
      ) : done ? (
        <>
          <Alert tone="ok">{done}</Alert>
          <p className="auth__links">
            <Link href="/login">Log in</Link>
          </p>
        </>
      ) : (
        <form onSubmit={form.onSubmit} noValidate>
          <Alert>{form.error && !Object.keys(form.fields).length ? form.error : null}</Alert>
          <Field label="New password" name="password" type="password" autoComplete="new-password" required error={form.fields.password} rules={[newPassword]} hint="At least 8 characters, with a letter and a number." />
          <Field label="Repeat the new password" name="confirmPassword" type="password" autoComplete="new-password" required error={form.fields.confirmPassword} rules={[sameAs("password")]} />
          <SubmitButton busy={form.busy} className="w-100">
            Save the new password
          </SubmitButton>
        </form>
      )}
    </div>
  );
}
