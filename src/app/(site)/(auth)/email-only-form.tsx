"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { Alert, Field, SubmitButton, formObject, useSubmit } from "@/components/ui/kit";

export function EmailOnlyForm({ title, intro, endpoint, button }: { title: string; intro?: string; endpoint: string; button: string }) {
  const [done, setDone] = useState<string | null>(null);
  const form = useSubmit((d) => api<{ message: string }>(endpoint, { method: "POST", json: formObject(d) }), (r) => setDone(r.message));
  return (
    <div className="auth__card">
      <h1 className="t-sub">{title}</h1>
      {intro && <p>{intro}</p>}
      {done ? (
        <Alert tone="ok">{done}</Alert>
      ) : (
        <form onSubmit={form.onSubmit} noValidate>
          <Alert>{form.error && !form.fields.email ? form.error : null}</Alert>
          <Field label="E-mail address" name="email" type="email" autoComplete="email" required error={form.fields.email} />
          <SubmitButton busy={form.busy} className="w-100">
            {button}
          </SubmitButton>
        </form>
      )}
      <p className="auth__links">
        <Link href="/login">Back to log in</Link>
      </p>
    </div>
  );
}
