import { ALL_PRODUCTS, usPricedProduct } from "./products";
import { US_TEAM_LIBRARY } from "./usTeamLibrary";
import { getCourseByKey } from "./courseRegistry";

export const US_FLEX_POLICY = "usd-flex-80-v1";
export const US_FLEX_MONTHS = 6;
export const US_FLEX_MAX_LINES = 20;
export const US_FLEX_MAX_PER_COURSE = 100;
export type UsFlexLine = { courseKey: string; quantity: number };
export type UsFlexPrice = { courseKey: string; listCents: number; unitCents: number };

const library = new Set(US_TEAM_LIBRARY["all-access"]);
export function usFlexPrice(key: string): UsFlexPrice | undefined {
  if (!library.has(key) || !getCourseByKey(key)?.isActive) return;
  const product = usPricedProduct(ALL_PRODUCTS.find(p => p.key === key));
  const listCents = product?.priceUSD;
  if (!listCents || !Number.isSafeInteger(listCents) || listCents <= 0) return;
  return { courseKey: key, listCents, unitCents: Math.round(listCents * 4 / 5) };
}

// The manager can combine exams on one invoice. One named pass covers
// one course. The agreed 80% is the final pre-tax unit price.
export function quoteUsFlex(items: UsFlexLine[], available: UsFlexPrice[]) {
  if (!items.length || items.length > US_FLEX_MAX_LINES) return null;
  const seen = new Set<string>();
  const lines: (UsFlexPrice & { quantity: number })[] = [];
  let count = 0, total = 0, regular = 0;
  for (const { courseKey, quantity } of items) {
    const price = available.find(p => p.courseKey === courseKey);
    if (!price || seen.has(courseKey) || !Number.isSafeInteger(quantity) || quantity < 1 ||
        quantity > US_FLEX_MAX_PER_COURSE) return null;
    seen.add(courseKey);
    count += quantity;
    total += price.unitCents * quantity;
    regular += price.listCents * quantity;
    lines.push({ ...price, quantity });
  }
  if (count > 500 || total > 99_999_999) return null;
  return { count, total, regular, lines };
}
