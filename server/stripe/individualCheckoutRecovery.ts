/** Options for creating a new cart, not for validating a paid session. */
export function individualCheckoutRecoveryOptions(productKey: string, nativeCurrency: string) {
  if (nativeCurrency === "usd" || productKey === "qc-opa" || productKey === "qc-ord") return {};
  return { after_expiration: { recovery: { enabled: true, allow_promotion_codes: true } } };
}
