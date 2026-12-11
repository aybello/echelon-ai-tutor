import {
  formatProductPrice,
  getActiveIndividualProductByKey,
  getProductByKey,
} from "./products";
import { getReleasedUSProduct } from "./usCommercialRelease";

export interface CheckoutOffer {
  available: boolean;
  productName: string;
  priceLabel?: string;
}

/**
 * Resolves a purchase offer without importing browser or tRPC dependencies.
 * Active individual catalogue products control new checkout. Unknown legacy
 * products may use a supplied positive fallback price. Known historical
 * products, including retired bundles, always remain unavailable for sale.
 */
export function resolvePurchaseGateOffer(input: {
  productKey: string;
  productName?: string;
  price?: number;
}): CheckoutOffer {
  const product = getActiveIndividualProductByKey(input.productKey) ?? getReleasedUSProduct(input.productKey);
  if (product) {
    return {
      available: true,
      productName: product.name,
      priceLabel: formatProductPrice(product),
    };
  }

  const fallbackName = input.productName?.trim() || undefined;
  if (getProductByKey(input.productKey)) {
    return { available: false, productName: fallbackName ?? "this course" };
  }

  const fallbackPrice = input.price;
  if (
    !fallbackName ||
    typeof fallbackPrice !== "number" ||
    !Number.isFinite(fallbackPrice) ||
    fallbackPrice <= 0
  ) {
    return { available: false, productName: fallbackName ?? "this course" };
  }

  return {
    available: true,
    productName: fallbackName,
    priceLabel: `CA$${fallbackPrice}`,
  };
}

/** Quiz Gate accepts checkout only for a current individual catalogue product. */
export function resolveQuizGateOffer(
  productKey: string | undefined,
): CheckoutOffer {
  const product = productKey
    ? getActiveIndividualProductByKey(productKey) ?? getReleasedUSProduct(productKey)
    : undefined;
  if (!product) return { available: false, productName: "this course" };

  return {
    available: true,
    productName: product.name,
    priceLabel: formatProductPrice(product),
  };
}
