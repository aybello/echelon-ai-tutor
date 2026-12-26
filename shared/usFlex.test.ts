import { expect, it } from "vitest";
import { US_TEAM_LIBRARY } from "./usTeamLibrary";
import { ALL_PRODUCTS, usPricedProduct } from "./products";
import { usFlexPrice, quoteUsFlex } from "./usFlex";

it("prices every released US team course from the American offer, including shared WPI keys", () => {
  const keys = US_TEAM_LIBRARY["all-access"];
  expect(keys.length).toBe(155);
  for (const key of keys) {
    const product = usPricedProduct(ALL_PRODUCTS.find(p => p.key === key));
    expect(usFlexPrice(key), key).toEqual({ courseKey: key, listCents: product!.priceUSD,
      unitCents: Math.round(product!.priceUSD! * 0.8) });
  }
  for (const key of ["oit", "class1-water", "class4-ww", "qc-opa", "__proto__", "fake"]) expect(usFlexPrice(key)).toBeUndefined();
});

it("quotes mixed one-time passes to the cent and rejects repeated and unavailable lines", () => {
  const a = usFlexPrice("us-ww-treatment")!, b = usFlexPrice("us-texas-class-d-water")!;
  const prices = [a, b];
  const items = [{ courseKey: a.courseKey, quantity: 4 }, { courseKey: b.courseKey, quantity: 7 }];
  expect(quoteUsFlex(items, prices)).toMatchObject({ count: 11, total: a.unitCents * 4 + b.unitCents * 7 });
  expect(quoteUsFlex([...items, items[0]], prices)).toBeNull();
  expect(quoteUsFlex(items, [a])).toBeNull();
  for (const quantity of [0, -1, NaN, 1.1, 101]) expect(quoteUsFlex([{ ...items[0], quantity }], prices)).toBeNull();
});
