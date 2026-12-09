"use client";
// Opens the link from the verification e-mail (FR-004).
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Alert, Loading } from "@/components/ui/kit";

export function VerifyScreen({ token }: { token: string }) {
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(token ? null : { ok: false, text: "This link is incomplete. Open the link from the e-mail again." });
  const sent = useRef(false);
  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    api<{ message: string }>("/auth/verify", { method: "POST", json: { token } })
      .then((r) => setState({ ok: true, text: r.message }))
      .catch((e) => setState({ ok: false, text: e instanceof ApiError ? e.message : "We could not verify the link. Try again." }));
  }, [token]);
  return (
    <div className="auth__card">
      <h1 className="t-sub">E-mail verification</h1>
      {!state ? <Loading label="Checking the link" /> : <Alert tone={state.ok ? "ok" : "error"}>{state.text}</Alert>}
      <p className="auth__links">
        {state?.ok ? <Link href="/login">Log in</Link> : <Link href="/verify/resend">Send a new link</Link>}
      </p>
    </div>
  );
}
