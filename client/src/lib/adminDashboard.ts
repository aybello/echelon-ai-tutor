export function formatAdminCurrency(value: number | null | undefined): string {
  return value == null || !Number.isFinite(value) ? "—" : `CA$${value.toFixed(2)}`;
}

export function formatAdminAmounts(cad?: number, usd?: number): string {
  const amounts = [];
  if (cad != null && Number.isFinite(cad)) amounts.push(formatAdminCurrency(cad));
  if (usd != null && Number.isFinite(usd) && (usd !== 0 || !amounts.length)) amounts.push(`US$${usd.toFixed(2)}`);
  return amounts.join(" · ") || "—";
}

type FlexLedgerOrder = { status: string; currency: string; paidCents: number | null; beforeTaxCents: number };

export function isFlexQuote(status: string): boolean {
  return status === "pending" || status === "checkout_failed" || status === "recovery_sent";
}

export function formatFlexOrder(order: FlexLedgerOrder): string {
  const cents = order.status === "paid" ? order.paidCents : isFlexQuote(order.status) ? order.beforeTaxCents : null;
  if (cents == null) return "—";
  const currency = order.currency?.toLowerCase();
  return formatAdminAmounts(currency === "cad" ? cents / 100 : undefined, currency === "usd" ? cents / 100 : undefined);
}

export function flexOrderMoneyColumns(order: FlexLedgerOrder) {
  const currency = order.currency?.toLowerCase();
  const paid = order.status === "paid" && order.paidCents != null ? order.paidCents / 100 : "";
  const quote = isFlexQuote(order.status) ? order.beforeTaxCents / 100 : "";
  return {
    currency: currency?.toUpperCase() ?? "",
    paid_cad: currency === "cad" ? paid : "",
    paid_usd: currency === "usd" ? paid : "",
    quoted_pre_tax_cad: currency === "cad" ? quote : "",
    quoted_pre_tax_usd: currency === "usd" ? quote : "",
  };
}

export function formatAdminPercent(value: number | null | undefined): string {
  // Expects a percentage (3.4 for 3.4%), shown with at most one decimal.
  return value == null || !Number.isFinite(value) ? "—" : `${Math.round(value * 10) / 10}%`;
}

export function rateFromCounts(numerator: number | null | undefined, denominator: number | null | undefined): number | null {
  if (numerator == null || denominator == null || denominator <= 0) return null;
  return Math.round((numerator / denominator) * 1000) / 10;
}
