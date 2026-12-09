/** Server-side input validation shared by all services (NFR-014, NFR-022). Ported from validation.py. */
import { ValidationError } from "../domain/errors";

export const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/;
export const PHONE_RE = /^\+?[0-9][0-9 -]{6,18}$/;

export type Errors = Record<string, string>;

const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v)).trim();

export function requireText(errors: Errors, field: string, value: unknown, message: string, maxLen?: number): string {
  const s = str(value);
  if (!s) errors[field] = message;
  else if (maxLen && s.length > maxLen) errors[field] = `Use at most ${maxLen} characters.`;
  return s;
}

export function email(errors: Errors, value: unknown, field = "email"): string {
  const s = str(value).toLowerCase();
  if (!EMAIL_RE.test(s) || s.length > 120) errors[field] = "Enter a valid e-mail address.";
  return s;
}

export function phone(errors: Errors, value: unknown, field = "phone", required = true): string | null {
  const s = str(value);
  if (!s && !required) return null;
  if (!PHONE_RE.test(s)) errors[field] = "Enter a valid phone number (digits only, 7 to 19 characters).";
  return s;
}

export function optionalText(value: unknown, maxLen: number): string | null {
  const s = str(value).slice(0, maxLen);
  return s || null;
}

export function positiveInt(errors: Errors, field: string, value: unknown, message: string): number {
  const n = Number(str(value));
  if (!Number.isInteger(n) || n < 1) {
    errors[field] = message;
    return 0;
  }
  return n;
}

export function throwIf(errors: Errors): void {
  if (Object.keys(errors).length) throw new ValidationError(errors);
}

/** Parse a route id; anything that is not a positive integer is treated as not found by callers. */
export const idParam = (raw: unknown): number => {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : 0;
};
