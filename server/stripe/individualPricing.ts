import { usPricedProduct, type EchelonProduct } from "../../shared/products";

// Separate from the Teams price version. Existing US sessions have no marker
// and must still reconcile against the exact price in force when created.
export const US_INDIVIDUAL_PRICING = "us-usd-v1";

export function productForPaidSession(
  product: EchelonProduct,
  metadata: Record<string, string> | null,
): EchelonProduct | undefined {
  if (metadata?.individual_pricing == null) return product;
  if (metadata.individual_pricing !== US_INDIVIDUAL_PRICING || metadata.checkout_site !== "US") return undefined;
  return usPricedProduct(product);
}
