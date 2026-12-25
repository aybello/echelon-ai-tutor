// Compare every offer, including grades that share one state and subject row.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { auditUSCatalogue } from "../audit-us-catalogue.ts";
import { purchasedCourseNavigation } from "../../client/src/pages/accountAccess.ts";
import { usCourseHref } from "../../shared/usExamRouting.ts";
import { getCourseByKey } from "../../shared/courseRegistry.ts";
import {
  ALL_PRODUCTS,
  getAllUnlockedExamTypes,
  productCurrency,
  productUnitAmountCents,
  usPricedProduct,
} from "../../shared/products.ts";
import { municipalMock } from "../../shared/municipalMock.ts";
import { usMockFormat } from "../../shared/usMockFormat.ts";
import {
  wastewaterPaths,
  wastewaterVersion,
} from "../../shared/wastewaterPaths.ts";
import { wastewaterInventory } from "../../server/wastewaterCourses/inventory.ts";
import {
  MINIMUM_LIVE_QUESTION_COUNT,
  selectCommercialAvailability,
} from "../../server/commercialAvailability.ts";

const transition = Date.parse("2027-01-01T06:00:00Z");

export function sourceCatalogue() {
  const rows = auditUSCatalogue();
  const { counts, asOf } = JSON.parse(
    readFileSync("shared/operatorQuestionCounts.json", "utf8")
  );
  // Banks added after the dated live snapshot use the count their import pins.
  for (const release of ["california-grades", "florida-classes"])
    for (const { key, count } of JSON.parse(
      readFileSync(`content/${release}-20261224.json`, "utf8")
    ).banks)
      counts[key] ??= count;
  const reviews = JSON.parse(
    readFileSync("docs/us-launch/us-format-review-2026-12.json", "utf8")
  );
  const routes = new Set();
  const extended = new Set();
  const products = new Map();
  const snapshot = new Map();
  const currencies = { usd: 0, cad: 0 };
  const editionRows = rows.filter(row => row.coverage === "edition");
  assert.equal(new Set(rows.map(row => row.code)).size, 50);
  assert.equal(rows.length, 200);
  assert.equal(editionRows.length, 35);
  assert.equal(new Set(editionRows.map(row => row.code)).size, 24);
  for (const path of wastewaterPaths) {
    assert(
      editionRows.some(
        row =>
          row.code === path.code && row.stream === "wastewater-" + path.stream
      )
    );
  }
  assert.equal(wastewaterPaths.length, 35);

  let links = 0;
  let moGrades = 0;
  for (const { code, products: offers } of rows) {
    assert(offers.length);
    for (const { key, price } of offers) {
      links++;
      const course = getCourseByKey(key);
      const bank = course.questionBankKey;
      const product = usPricedProduct(ALL_PRODUCTS.find(p => p.key === key));
      assert(product, `Missing US price for ${code}/${key}`);
      const currency = productCurrency(product);
      assert.equal(currency, "usd", key);
      const cents = productUnitAmountCents(product);
      assert.equal(price, `US$${cents / 100}`, `${code}/${key}`);
      if (wastewaterInventory.has(key)) assert.equal(cents, 7900);
      assert.deepEqual(getAllUnlockedExamTypes([key]), [key]);
      const linksFromAccount = purchasedCourseNavigation(
        key,
        "echelonpass.com",
        code
      ).links.map(link => link.path);
      const path = usCourseHref(course, "mock", code);
      assert(linksFromAccount.includes(path));
      assert(linksFromAccount.includes(usCourseHref(course, "practice", code)));
      routes.add(path);

      const form = usMockFormat(key, code);
      const longer = usMockFormat(key, code, undefined, undefined, true);
      if (longer) {
        assert.equal(longer.count, 110);
        assert.equal(longer.scoredCount, 100);
        extended.add(path);
      }
      if (code === "MO" && !key.startsWith("mo-")) {
        assert.equal(form?.pretestState, "MO");
        assert.equal(form.count, 110);
        assert.equal(form.scoredCount, 100);
        moGrades++;
      }
      const variants =
        municipalMock(key)?.choices.filter(choice => !choice.written) ?? [];
      for (const { grade, count } of variants)
        assert.equal(usMockFormat(key, code, undefined, grade)?.count, count);
      const minimum = Math.max(
        MINIMUM_LIVE_QUESTION_COUNT,
        form?.count ?? 0,
        longer?.count ?? 0,
        ...variants.map(v => v.count)
      );
      const expected =
        wastewaterInventory.get(bank) ?? counts[bank] ?? counts[key];
      assert(Number.isSafeInteger(expected) && expected >= minimum);
      snapshot.set(bank, expected);
      if (!products.has(key)) currencies[currency]++;
      products.set(key, {
        key,
        expected,
        minimum: Math.max(minimum, products.get(key)?.minimum ?? 0),
      });
    }
  }
  assert.equal(moGrades, Date.now() >= transition ? 11 : 0);
  assert.equal(links, 314 + moGrades);
  assert.equal(routes.size, 310 + moGrades);
  assert.equal(products.size, 155);
  assert.deepEqual(currencies, { usd: 155, cad: 0 });
  assert.equal(
    selectCommercialAvailability(
      [...products.values()],
      snapshot,
      wastewaterInventory
    ).length,
    products.size
  );
  assert.equal(new Set(reviews.map(row => row.path)).size, 179);
  assert.equal(reviews.length, 179);
  assert.equal(extended.size, 73);
  for (const row of reviews) {
    assert(routes.has(row.path));
    assert.equal(extended.has(row.path), row.extended);
  }
  return {
    rows,
    products,
    summary: {
      stateSubjects: rows.length,
      links,
      uniqueProducts: products.size,
      currencies,
      countsAsOf: asOf,
      distinctMockLinks: routes.size,
      reviewedMockLinks: reviews.length,
      optionalExtended: extended.size,
      missouriGradeLinks: moGrades,
      wastewaterVersion,
      editions: editionRows.length,
      wastewaterInventory: Object.fromEntries(wastewaterInventory),
    },
  };
}

export function compareInventory(catalogue, inventory) {
  const missing = [],
    insufficient = [],
    countDrift = [];
  for (const { key, minimum, expected } of catalogue.products.values()) {
    const actual = inventory.get(key);
    if (!actual) missing.push(key);
    else if (actual < minimum) insufficient.push({ key, actual, minimum });
    else if (actual !== expected) countDrift.push({ key, actual, expected });
  }
  const affected = new Set([
    ...missing,
    ...insufficient.map(p => p.key),
    ...countDrift.map(p => p.key),
  ]);
  const affectedSelections = catalogue.rows
    .filter(r => r.products.some(p => affected.has(p.key)))
    .map(r => r.code + "/" + r.stream);
  const listed = catalogue.rows.filter(r =>
    r.products.some(p => inventory.has(p.key))
  ).length;
  return { listed, missing, insufficient, countDrift, affectedSelections };
}
