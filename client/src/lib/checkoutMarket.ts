import { buildPricingHref } from "@shared/funnelNavigation";
import { ALL_PRODUCTS, usPricedProduct } from "@shared/products";
import { hostnameFromAuthority, siteForHostname, SITE_ORIGINS } from "@shared/sitePolicy";
import { readUSStudyContext } from "@shared/usStudyContext";

/**
 * A course can be shared across catalogues. Display the intended catalogue
 * price, but only open checkout on its own public site. Never copy a raw URL,
 * session or referral code between sites. The server independently prices the
 * purchase from the verified checkout origin, never from a client hint.
 */
export function checkoutMarket(productKey: string | undefined, search: string, usCatalogue?: boolean) {
  const site = siteForHostname(hostnameFromAuthority(globalThis.window?.location?.host))?.region;
  const query = new URLSearchParams(search);
  const product = ALL_PRODUCTS.find(item => item.key === productKey);
  const us = usCatalogue ?? (product?.currency === "usd" || (Boolean(usPricedProduct(product)) &&
    (readUSStudyContext(search).isUS || (site === "US" && !query.has("province") && !query.has("country")))));
  const market = us ? "US" : "CA";
  const otherSite = site && site !== market && product
    ? SITE_ORIGINS[market] + buildPricingHref(product.key, query.get("province"), us ? search : "")
    : undefined;
  return { us, otherSite };
}
