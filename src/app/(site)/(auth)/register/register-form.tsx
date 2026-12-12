"use client";
// Registration (UC-01, SD-01; FR-001..FR-004): the account stays inactive until the e-mail link is opened.
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { newPassword, sameAs } from "@/lib/field-rules";
import { Alert, Field, SubmitButton, formObject, useSubmit } from "@/components/ui/kit";

export function RegisterForm() {
  const [done, setDone] = useState<string | null>(null);
  const form = useSubmit(
    (data) => api<{ message: string }>("/auth/register", { method: "POST", json: formObject(data) }),
    (res) => setDone(res.message),
  );
  if (done)
    return (
      <div className="auth__card">
        <h1 className="t-sub">Check your e-mail</h1>
        <Alert tone="ok">{done}</Alert>
        <p>Open the link in the e-mail to activate your account, then log in. The link works for 24 hours.</p>
        <p className="auth__links">
          <Link href="/verify/resend">Send the link again</Link>
          <Link href="/login">Go to log in</Link>
        </p>
      </div>
    );
  const fe = form.fields;
  return (
    <div className="auth__card">
      <h1 className="t-sub">Create an account</h1>
      <Alert>{form.error && !Object.keys(fe).length ? form.error : null}</Alert>
      <form onSubmit={form.onSubmit} noValidate>
        <Field label="Full name" name="fullName" autoComplete="name" required maxLength={100} error={fe.fullName} />
        <Field label="E-mail address" name="email" type="email" autoComplete="email" required error={fe.email} />
        <Field label="Mobile number" name="phone" type="tel" autoComplete="tel" required error={fe.phone} hint="Egyptian mobile, e.g. 01012345678" />
        <Field label="Password" name="password" type="password" autoComplete="new-password" required error={fe.password} rules={[newPassword]} hint="At least 8 characters, with a letter and a number." />
        <Field label="Repeat the password" name="confirmPassword" type="password" autoComplete="new-password" required error={fe.confirmPassword} rules={[sameAs("password")]} />
        <SubmitButton busy={form.busy} className="w-100">
          Create account
        </SubmitButton>
      </form>
      <p className="auth__links">
        <span>
          Already registered? <Link href="/login">Log in</Link>
        </span>
        <Link href="/forgot-password">Forgot your password?</Link>
      </p>
    </div>
  );
}
