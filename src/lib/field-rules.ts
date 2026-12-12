// Live form checks (web capstone 2.1: real-time validation). They reuse the server's own patterns and password policy
// (server/lib/validation.ts, server/domain/rules.ts), so a mistake shows as soon as the user leaves a field, worded
// the same way the server would word it. The server still checks every request.
import { passwordProblems } from "../../server/domain/rules";
import { EMAIL_RE, PHONE_RE } from "../../server/lib/validation";

/** Returns a message when the value is not acceptable, or null. `form` gives access to other fields. */
export type Rule = (value: string, form: HTMLFormElement | null) => string | null;

/** Checks every field gets from its attributes (required, type, min, max), before any `rules` of its own. */
export function builtInProblem(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string | null {
  if (el.disabled) return null;
  if (el instanceof HTMLInputElement && el.type === "file") {
    return el.required && !el.files?.length ? "Choose a file." : null;
  }
  const value = el.value.trim();
  if (!value) {
    if (el instanceof HTMLInputElement && el.validity.badInput) return "Enter a number.";
    return el.required ? (el instanceof HTMLSelectElement ? "Choose an option." : "This field is required.") : null;
  }
  if (!(el instanceof HTMLInputElement)) return null;
  if (el.type === "email" && (!EMAIL_RE.test(value.toLowerCase()) || value.length > 120)) return "Enter a valid e-mail address.";
  if (el.type === "tel" && !PHONE_RE.test(value)) return "Enter a valid phone number (digits only, 7 to 19 characters).";
  if (el.type === "number") {
    const n = Number(value);
    if (!Number.isFinite(n)) return "Enter a number.";
    if (el.min !== "" && n < Number(el.min)) return `Enter ${el.min} or more.`;
    if (el.max !== "" && n > Number(el.max)) return `Enter ${el.max} or less.`;
    if (el.step === "" || el.step === "1") {
      if (!Number.isInteger(n)) return "Enter a whole number.";
    }
  }
  return null;
}

/** The password policy (FR-002, NFR-010): at least 8 characters with a letter and a digit. */
export const newPassword: Rule = (value) => passwordProblems(value).join(" ") || null;

/** The value must equal another field of the same form, e.g. "Repeat the password". */
export const sameAs =
  (otherName: string, message = "Passwords do not match."): Rule =>
  (value, form) => {
    const other = form?.elements.namedItem(otherName);
    return value && other instanceof HTMLInputElement && other.value !== value ? message : null;
  };

/** A YYYY-MM-DD date after today (product expiry dates). */
export const futureDate: Rule = (value) => {
  if (!value) return null;
  const today = new Date().toISOString().slice(0, 10);
  return value <= today ? "The expiry date must be in the future." : null;
};

/** Store settings: whole numbers, or amounts with up to two decimals. The server also checks the allowed range. */
export const settingValue =
  (kind: "money" | "int"): Rule =>
  (value) => {
    if (!value) return null;
    if (kind === "int") return /^\d+$/.test(value) ? null : "Enter a whole number, 0 or more.";
    return /^\d+(\.\d{1,2})?$/.test(value) ? null : "Enter an amount, for example 30 or 29.50.";
  };

/** A price greater than 0 with at most two decimals (FR-064). */
export const price: Rule = (value) => {
  if (!value) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 && n < 100_000_000 && /^\d+(\.\d{1,2})?$/.test(value)
    ? null
    : "Enter a price greater than 0, for example 45.00.";
};
