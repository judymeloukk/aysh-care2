"use client";
// Shared building blocks for forms, lists and states. Errors from the API arrive as
// { error: { code, message, details: { field: message } } } and are shown next to the field they belong to.
// Fields also check themselves as the user types (see `Field` and src/lib/field-rules.ts).
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type ComponentProps, type FocusEvent, type FormEvent, type ReactNode, type Ref } from "react";
import { ApiError } from "@/lib/api";
import { builtInProblem, type Rule } from "@/lib/field-rules";
import { STATUS_LABEL, STATUS_TONE } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

export type FieldErrors = Record<string, string>;

/** Event a form sends to its fields before submitting; each live field checks itself and marks itself invalid. */
const CHECK_EVENT = "aysh:check-fields";

/** Runs an async submit and turns API errors into a general message plus per-field messages. */
export function useSubmit<T>(action: (form: FormData) => Promise<T>, onDone?: (result: T) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<FieldErrors>({});
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    setError(null);
    setFields({});
    // Check every field in the browser first, so nothing is sent while a field still shows a problem.
    formEl.dispatchEvent(new Event(CHECK_EVENT));
    const firstBad = formEl.querySelector<HTMLElement>("[data-invalid='true']");
    if (firstBad) {
      firstBad.focus();
      setError("Check the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      const result = await action(new FormData(formEl));
      onDone?.(result);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFields(err.details ?? {});
      } else {
        setError("We could not reach the server. Check your connection and try again.");
      }
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, fields, onSubmit, setError, setFields };
}

/** FormData → plain object (text fields only). */
export function formObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  form.forEach((v, k) => {
    if (typeof v === "string") out[k] = v;
  });
  return out;
}

type FieldProps = {
  label: string;
  name: string;
  /** Message from the server for this field. It is shown until the user edits the field. */
  error?: string;
  /** Extra checks after the built-in ones (required, e-mail, phone, number range). */
  rules?: Rule[];
  /** false for fields that run their own live checks (the card form). */
  live?: boolean;
  hint?: ReactNode;
  as?: "input" | "textarea" | "select";
  children?: ReactNode;
} & Omit<ComponentProps<"input">, "name"> &
  Pick<ComponentProps<"textarea">, "rows">;

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * A labelled form control with live validation: it checks itself when the user leaves it, again on every change after
 * that, and when the form is submitted. Problems are announced through aria-invalid and aria-describedby.
 */
export function Field({ label, name, error, rules, live = true, hint, as = "input", children, className, rows, ...rest }: FieldProps) {
  const id = rest.id ?? `f-${name}`;
  const ref = useRef<Control>(null);
  const [touched, setTouched] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [edited, setEdited] = useState(false);
  const [lastError, setLastError] = useState(error);
  if (error !== lastError) {
    // A new message from the server: show it until the user changes the field.
    setLastError(error);
    if (error) setEdited(false);
  }
  const rulesRef = useRef(rules);
  useEffect(() => {
    rulesRef.current = rules;
  });

  const check = (el: Control) => {
    const problem = builtInProblem(el) ?? rulesRef.current?.map((rule) => rule(el.value, el.form)).find(Boolean) ?? null;
    el.dataset.invalid = problem ? "true" : "false";
    setLiveError(problem);
    return problem;
  };

  useEffect(() => {
    const el = ref.current;
    const form = el?.form;
    if (!live || !el || !form) return;
    const onCheck = () => {
      setTouched(true);
      setEdited(true);
      check(el);
    };
    form.addEventListener(CHECK_EVENT, onCheck);
    return () => form.removeEventListener(CHECK_EVENT, onCheck);
  }, [live]);

  const shown = live ? (error && !edited ? error : liveError) || undefined : error;
  const describedBy = [shown && `${id}-err`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  const onBlur = (e: FocusEvent<Control>) => {
    if (live) {
      setTouched(true);
      check(e.currentTarget);
    }
    (rest.onBlur as ((e: FocusEvent<Control>) => void) | undefined)?.(e);
  };
  const onChange = (e: ChangeEvent<Control>) => {
    if (live) {
      setEdited(true);
      if (touched || (e.currentTarget instanceof HTMLInputElement && e.currentTarget.type === "file")) check(e.currentTarget);
    }
    (rest.onChange as ((e: ChangeEvent<Control>) => void) | undefined)?.(e);
  };
  const common = {
    id,
    name,
    "aria-invalid": shown ? true : undefined,
    "aria-describedby": describedBy,
    className: `field__control${shown ? " is-invalid" : ""}`,
    onBlur,
    onChange,
  };
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id} className="field__label">
        {label}
      </label>
      {as === "textarea" ? (
        <textarea
          {...common}
          ref={ref as Ref<HTMLTextAreaElement>}
          rows={rows ?? 4}
          defaultValue={rest.defaultValue as string}
          required={rest.required}
          maxLength={rest.maxLength}
        />
      ) : as === "select" ? (
        <select {...common} ref={ref as Ref<HTMLSelectElement>} defaultValue={rest.defaultValue as string} required={rest.required}>
          {children}
        </select>
      ) : (
        <input {...rest} {...common} ref={ref as Ref<HTMLInputElement>} id={id} />
      )}
      {hint && (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      )}
      {shown && (
        <p id={`${id}-err`} className="field__error">
          {shown}
        </p>
      )}
    </div>
  );
}

export function Alert({ tone = "error", children }: { tone?: "error" | "ok" | "info"; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className={`alert-box alert-box--${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

export function SubmitButton({ busy, children, variant = "dark", className }: { busy: boolean; children: ReactNode; variant?: "dark" | "light" | "ghost"; className?: string }) {
  return (
    <button type="submit" className={`btn-solid btn-solid--${variant} ${className ?? ""}`} disabled={busy} aria-busy={busy}>
      {busy ? "Please wait…" : children}
    </button>
  );
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`badge-status badge-status--${STATUS_TONE[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h2 className="t-card">{title}</h2>
      {children}
    </div>
  );
}

export function Loading({ label = "Loading" }: { label?: string }) {
  return (
    <div className="loading" role="status">
      <span className="loading__dot" />
      <span className="loading__dot" />
      <span className="loading__dot" />
      <span className="visually-hidden">{label}…</span>
    </div>
  );
}

/** Previous / next pager for server-side pagination. */
export function Pager({ page, totalPages, onPage, hrefFor }: { page: number; totalPages: number; onPage?: (p: number) => void; hrefFor?: (p: number) => string }) {
  if (totalPages <= 1) return null;
  const item = (p: number, label: string, disabled: boolean) =>
    disabled ? (
      <span className="pager__btn is-disabled" aria-disabled="true">
        {label}
      </span>
    ) : hrefFor ? (
      <Link className="pager__btn" href={hrefFor(p)}>
        {label}
      </Link>
    ) : (
      <button type="button" className="pager__btn" onClick={() => onPage?.(p)}>
        {label}
      </button>
    );
  return (
    <nav className="pager" aria-label="Pages">
      {item(page - 1, "Previous", page <= 1)}
      <span className="pager__info">
        Page {page} of {totalPages}
      </span>
      {item(page + 1, "Next", page >= totalPages)}
    </nav>
  );
}
