import { describe, expect, it } from "vitest";
import { flexOrderMoneyColumns, formatAdminAmounts, formatFlexOrder, formatAdminCurrency, formatAdminPercent, rateFromCounts } from "./adminDashboard";

describe("founder dashboard metric helpers", () => {
  it("does not turn unavailable commercial data into a false zero", () => {
    expect(formatAdminCurrency(undefined)).toBe("—");
    expect(formatAdminPercent(null)).toBe("—");
    expect(rateFromCounts(0, 0)).toBeNull();
  });

  it("formats available values consistently", () => {
    expect(formatAdminCurrency(249)).toBe("CA$249.00");
    expect(formatAdminPercent(14)).toBe("14%");
    expect(rateFromCounts(3, 8)).toBe(37.5);
  });
});

describe("Team Flex ledger amounts", () => {
  const paid = { status: "paid", currency: "usd", paidCents: 12345, beforeTaxCents: 10000 };
  const pending = { ...paid, status: "pending", paidCents: null };
  it("exports only the original currency and keeps quotes separate from payments", () => {
    expect(flexOrderMoneyColumns(paid)).toEqual({ currency: "USD", paid_usd: 123.45, paid_cad: "", quoted_pre_tax_cad: "", quoted_pre_tax_usd: "" });
    expect(flexOrderMoneyColumns(pending)).toEqual({ currency: "USD", paid_usd: "", paid_cad: "", quoted_pre_tax_cad: "", quoted_pre_tax_usd: 100 });
    expect(flexOrderMoneyColumns({ ...paid, currency: "cad" })).toMatchObject({ paid_usd: "", paid_cad: 123.45 });
    expect(flexOrderMoneyColumns({ ...pending, currency: "CAD" })).toMatchObject({ quoted_pre_tax_usd: "", quoted_pre_tax_cad: 100 });
  });
  it.each(["checkout_failed", "recovery_sent"])("includes %s quotes in the display and export", status => {
    const order = { ...pending, status };
    expect(formatFlexOrder(order)).toBe("US$100.00");
    expect(flexOrderMoneyColumns(order)).toMatchObject({ paid_usd: "", quoted_pre_tax_usd: 100, quoted_pre_tax_cad: "" });
  });
  it.each(["refunded", "disputed", "unknown"])("does not show an order marked %s as a payment or quote", status => {
    const order = { ...paid, status };
    expect(formatFlexOrder(order)).toBe("—");
    expect(flexOrderMoneyColumns(order)).toEqual({ currency: "USD", paid_cad: "", paid_usd: "", quoted_pre_tax_cad: "", quoted_pre_tax_usd: "" });
  });
  it("never assumes an unknown currency or unavailable payment is Canadian", () => {
    expect(formatAdminAmounts(100, 246.4)).toBe("CA$100.00 · US$246.40");
    expect(formatAdminAmounts(100, 0)).toBe("CA$100.00");
    expect(formatFlexOrder(paid)).toBe("US$123.45");
    expect(formatFlexOrder({ ...pending, currency: "cad" })).toBe("CA$100.00");
    expect(formatFlexOrder({ ...paid, currency: "xyz" })).toBe("—");
    expect(formatFlexOrder({ ...paid, paidCents: null })).toBe("—");
  });
});
