import { describe, expect, it } from "vitest";
import { ALL_PRODUCTS, productCurrency } from "./products";
import { individualCheckoutRecoveryOptions } from "./individualCheckoutRecovery";

function optionsFor(key: string) {
  const product = ALL_PRODUCTS.find(item => item.key === key)!;
  return individualCheckoutRecoveryOptions(product.key, productCurrency(product));
}

describe("new individual checkout recovery options", () => {
  it.each(["qc-opa", "qc-ord", "qc-ost", "qc-otufd", "qc-otund", "qc-oschv", "qc-ouca", "qc-odci", "qc-ocare", "qc-ocare-uv", "tx-water-a"])("omits Stripe recovery for %s", key => {
    expect(optionsFor(key)).toStrictEqual({});
  });

  it("preserves recovery with promotion codes for an ordinary CAD cart", () => {
    expect(optionsFor("oit")).toStrictEqual({ after_expiration: { recovery: { enabled: true, allow_promotion_codes: true } } });
  });
});
