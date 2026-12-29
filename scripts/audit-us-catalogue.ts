/** Read-only. Supply a saved public stripe.getCommercialAvailability response to compare inventory. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { getUSFinderCourses } from "../client/src/lib/courseFinder";
import { usCataloguePassHref, usCatalogueProduct } from "../client/src/lib/usCoursePass";
import { getCourseByKey } from "../shared/courseRegistry";
import { individualCheckoutState } from "../shared/funnelNavigation";
import { formatProductPrice, productCurrency, productUnitAmountCents } from "../shared/products";
import {
  matchedUSCourses, resolveUSProgram, selectedUSCatalogueCourse, US_STATE_CONFIGS,
  US_STREAMS, usCatalogueCourses, usCourseHref,
} from "../shared/usExamRouting";
import { waterPracticeForCourse, waterPracticeHref } from "../shared/usWaterPractice";
import { wastewaterPassHref, wastewaterPaths, wastewaterProductKey } from "../shared/wastewaterPaths";

export function readAvailability(text: string) {
  const response = JSON.parse(text);
  assert(response && !Object.hasOwn(response, "error"), "Invalid inventory response");
  const products = response.result?.data?.json?.products;
  assert(Array.isArray(products) && products.length > 0, "Expected the public product list");
  const counts = new Map<string, number>();
  for (const { key, questionCount } of products) {
    assert(typeof key === "string" && key.length && !counts.has(key), "Invalid or duplicate product");
    assert(Number.isSafeInteger(questionCount) && questionCount > 0, "Invalid inventory for " + key);
    counts.set(key, questionCount);
  }
  return counts;
}

export function auditUSCatalogue(inventory?: ReadonlyMap<string, number>) {
  const rows = Object.values(US_STATE_CONFIGS).flatMap(state => US_STREAMS.map(({ key, label }) => {
    const code = state.code;
    const id = code + "/" + key;
    const program = resolveUSProgram(state.programs.find(p => p.stream === key)!);
    assert(program.authorityUrl && program.sources.length, id + " has no evidence");
    const courses = usCatalogueCourses(state, key);
    const matches = new Set(matchedUSCourses(state, key).map(c => c.courseKey));
    const editions = wastewaterPaths.filter(p => p.code === code && "wastewater-" + p.stream === key);
    assert.equal(editions.length, courses.length ? 0 : 1, id + " must have a catalogue or a single edition");
    const edition = editions[0];
    assert.deepEqual(getUSFinderCourses(code, key).map(c => c.courseKey), courses.map(c => c.courseKey), id + " finder mismatch");
    const offerings = edition ? [getCourseByKey(wastewaterProductKey(edition.stream))] : courses;
    const products = offerings.map(course => {
      assert(course?.isActive, id + " has an inactive course");
      const product = usCatalogueProduct(course);
      assert(product && product.key === course.productKey && productUnitAmountCents(product) > 0, id + " product mismatch");
      assert.equal(productCurrency(product), "usd", id + " non-USD offer for " + product.key);
      assert.equal(individualCheckoutState(product.key, code), code, id + " checkout lost state");
      const href = edition ? wastewaterPassHref(edition.stream, code) : usCataloguePassHref(course, state, key);
      const query = new URL(href, "https://echelonpass.com").searchParams;
      assert.equal(query.get("state"), code, id);
      assert.equal(query.get("stream"), key, id);
      assert.equal(query.get("usProduct"), product.key, id);
      if (!edition) assert.equal(selectedUSCatalogueCourse(courses, query.get("usProduct"))?.courseKey, course.courseKey, id);
      const tools = ["practice", "mock", "flashcards", "formula"] as const;
      for (const tool of tools) {
        if (edition && tool === "formula") continue; // Integrated notes instead of a separate route.
        const path = usCourseHref(course, tool, code);
        assert(path && path.startsWith("/"), id + " missing " + tool);
        const link = new URL(path, "https://echelonpass.com");
        assert.equal(link.origin, "https://echelonpass.com");
        assert.equal(link.searchParams.get("state"), code, id + " lost " + tool + " state");
      }
      const guide = waterPracticeForCourse(code, course.courseKey);
      return {
        key: product.key, title: course.displayName, price: formatProductPrice(product),
        count: inventory ? inventory.get(product.key) ?? 0 : null,
        matched: matches.has(course.courseKey), pass: href, guide: guide && waterPracticeHref(guide),
      };
    });
    const coverage = edition ? "edition" : matches.size ? "match" : products.some(p => p.guide) ? "guided" : "independent";
    return {
      code, state: state.name, stream: key, label, coverage,
      listed: inventory ? products.some(p => p.count) : null, products,
      authority: program.authorityName, url: program.authorityUrl, levels: program.localLevels,
      system: program.examSystem, systemReview: program.systemReview, evidence: program.sources.length, note: program.note,
      catalogue: `/us/courses?state=${code}&stream=${key}`,
    };
  }));
  assert.equal(new Set(rows.map(r => r.code + "/" + r.stream)).size, 200);
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  const inventory = file ? readAvailability(readFileSync(file, "utf8")) : undefined;
  console.log(JSON.stringify(auditUSCatalogue(inventory), null, 2));
}
