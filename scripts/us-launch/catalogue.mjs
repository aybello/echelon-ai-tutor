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

import { loadPackage } from "../us-practice-250.mjs";
import { loadPackage as loadDistributionPackage } from "../us-mn-abc-dist-500.mjs";
import { loadPackage as loadPlainsPackage } from "../us-il-ks-500.mjs";
import { loadPackage as loadStatePackage } from "../us-texas-pa-500.mjs";
import { loadPackage as loadClass1Package } from "../us-class1-500.mjs";

// A full-length mock can fit in a pool that is still short of the practice
// commitment. This release check never controls course visibility or access.
const practiceTarget = 250;
const transition = Date.parse("2027-01-01T06:00:00Z");

// A snapshot can precede both releases, include the first, or already
// contain the full expansion. Never fill an unexplained gap by assumption.
export function projectPracticeCount(key, observed, stages = []) {
  assert(Number.isSafeInteger(observed) && observed > 0, key);
  let expected = observed;
  for (const { live, total } of stages) {
    if (expected === live) expected = total;
    assert(expected >= total, `Unrecognized practice baseline for ${key}`);
  }
  assert(expected >= practiceTarget, `No reviewed practice plan for ${key}`);
  return expected;
}

export function sourceCatalogue() {
  const rows = auditUSCatalogue();
  const { counts, asOf } = JSON.parse(
    readFileSync("shared/operatorQuestionCounts.json", "utf8")
  );
  // Keep the public snapshot truthful before and after the reviewed release.
  // Use the reconstructed package only to project the required end state.
  const practice = loadPackage();
  const expansion = loadClass1Package();
  const states = loadStatePackage();
  const expansions = [expansion, states];
  for (const release of expansions)
    assert.equal(release.previousPackageSha256, practice.packageSha256);
  const additions = expansions.flatMap(release => release.banks);
  const targets = new Map(practice.banks.map(bank => [bank.key, [bank]]));
  for (const bank of additions) {
    const stages = targets.get(bank.key);
    assert.equal(stages?.at(-1).total, bank.live, bank.key);
    stages.push(bank);
  }
  const plains = loadPlainsPackage();
  const distribution = loadDistributionPackage();
  const independent = [...plains.banks, ...distribution.banks];
  for (const bank of independent) {
    assert(!targets.has(bank.key));
    targets.set(bank.key, [bank]);
  }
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
      const observed =
        wastewaterInventory.get(bank) ?? counts[bank] ?? counts[key];
      assert(Number.isSafeInteger(observed) && observed >= minimum, key);
      snapshot.set(bank, observed);
      const stages = targets.get(key);
      const expected = projectPracticeCount(key, observed, stages);
      if (!products.has(key)) currencies[currency]++;
      products.set(key, {
        key,
        expected,
        target: stages?.at(-1).total ?? practiceTarget,
        minimum: Math.max(minimum, products.get(key)?.minimum ?? 0),
      });
    }
  }
  assert.equal(moGrades, Date.now() >= transition ? 11 : 0);
  assert.equal(links, 314 + moGrades);
  assert.equal(routes.size, 310 + moGrades);
  assert.equal(products.size, 155);
  for (const key of targets.keys()) assert(products.has(key), key);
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
      practiceTarget,
      practicePackageSha256: practice.packageSha256,
      class1PackageSha256: expansion.packageSha256,
      texasPaPackageSha256: states.packageSha256,
      // Superseded insertion candidates, not the installed extension receipts.
      // Count targets below are independent of installed-release provenance.
      ilKsCandidatePackageSha256: plains.packageSha256,
      mnAbcDistributionCandidatePackageSha256: distribution.packageSha256,
      practiceTargetOverrides: Object.fromEntries(
        [...additions, ...independent].map(bank => [bank.key, bank.total])
      ),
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
  // The public response also includes Canadian products. Check additional
  // offers against the same eligibility rules as the endpoint. Counts use
  // product keys on the wire and question bank keys in the selector.
  const productsByKey = new Map(ALL_PRODUCTS.map(p => [p.key, p]));
  let unexpectedOffers = 0;
  for (const [key, count] of inventory) {
    if (catalogue.products.has(key)) continue;
    const product = productsByKey.get(key);
    const course = product && getCourseByKey(key);
    const available = course && selectCommercialAvailability(
      [product],
      new Map([[course.questionBankKey, count]])
    );
    if (!available?.length) unexpectedOffers++;
  }

  const missing = [],
    insufficient = [],
    belowPracticeTarget = [],
    countDrift = [];
  for (const { key, minimum, expected, target } of catalogue.products.values()) {
    if (!inventory.has(key)) {
      missing.push(key);
      continue;
    }
    const actual = inventory.get(key);
    assert(Number.isSafeInteger(actual) && actual > 0, `Invalid inventory for ${key}`);
    if (actual < target) {
      belowPracticeTarget.push({ key, actual, shortfall: target - actual });
    }
    if (actual < minimum) insufficient.push({ key, actual, minimum });
    else if (actual !== expected) countDrift.push({ key, actual, expected });
  }
  const affected = new Set([
    ...missing,
    ...insufficient.map(p => p.key),
    ...belowPracticeTarget.map(p => p.key),
    ...countDrift.map(p => p.key),
  ]);
  const affectedSelections = catalogue.rows
    .filter(r => r.products.some(p => affected.has(p.key)))
    .map(r => r.code + "/" + r.stream);
  const listed = catalogue.rows.filter(r =>
    r.products.some(p => inventory.has(p.key))
  ).length;
  return {
    listed,
    unexpectedOffers,
    missing,
    insufficient,
    belowPracticeTarget,
    practiceShortfall: belowPracticeTarget.reduce((sum, p) => sum + p.shortfall, 0),
    countDrift,
    affectedSelections,
  };
}
