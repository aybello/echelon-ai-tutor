import {
  formatProductPrice,
  getActiveIndividualProductByKey,
  getProductByKey,
  usPricedProduct,
} from "./products";
import { getReleasedUSProduct } from "./usCommercialRelease";

export interface CheckoutOffer {
  available: boolean;
  productName: string;
  priceLabel?: string;
}

function gateProduct(key: string, us: boolean) {
  const product = getActiveIndividualProductByKey(key) ?? getReleasedUSProduct(key);
  return us ? usPricedProduct(product) : product;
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
  us?: boolean;
}): CheckoutOffer {
  const product = gateProduct(input.productKey, input.us === true);
  if (product) {
    return {
      available: true,
      productName: product.name,
      priceLabel: formatProductPrice(product),
    };
  }

  const fallbackName = input.productName?.trim() || undefined;
  if (input.us || getProductByKey(input.productKey)) {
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
  us = false,
): CheckoutOffer {
  const product = productKey ? gateProduct(productKey, us) : undefined;
  if (!product) return { available: false, productName: "this course" };

  return {
    available: true,
    productName: product.name,
    priceLabel: formatProductPrice(product),
  };
}
