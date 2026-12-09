/** "500.00" → "500 EGP", "42.50" → "42.50 EGP". Prices arrive from the API as decimal strings. */
export function egp(value: string | number): string {
  const n = Number(value);
  return `${Number.isInteger(n) ? n.toString() : n.toFixed(2)} EGP`;
}

export function date(value: string | Date, withTime = false): string {
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "Africa/Cairo",
  });
}
