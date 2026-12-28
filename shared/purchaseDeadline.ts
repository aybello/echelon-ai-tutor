/** Show the same paid-through instant in confirmations and receipts, regardless of device time zone. */
export function purchaseDeadline(value: Date | string | null, locale: "en" | "fr"): string | null {
  if (!value) return null;
  const expiry = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(expiry.getTime())) return null;
  const formatted = new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : "en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: expiry.getUTCSeconds() ? "2-digit" : undefined,
    hourCycle: "h23",
  }).format(expiry);
  return formatted + " UTC";
}
