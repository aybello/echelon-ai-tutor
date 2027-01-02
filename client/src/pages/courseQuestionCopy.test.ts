import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { META_MAP } from "../../../server/pageSsr";
import { operatorInventory } from "../../../shared/operatorInventory";
import { BUNDLES, INDIVIDUAL_PRODUCTS } from "../../../shared/products";
import { quebecBank, QUEBEC_PRACTICE_BANKS } from "../../../shared/quebecBanks";
import { TRADES, US_TRADES } from "../../../shared/trades";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const qcKeys: string[] = QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey);
const standard = INDIVIDUAL_PRODUCTS.filter(product =>
  !product.key.startsWith("us-") && !qcKeys.includes(product.key) && !["limited-surface-water", "electrician-309a"].includes(product.key),
);
const pricing = read("client/src/pages/Pricing.tsx");

function pricingBlock(key: string) {
  const start = pricing.indexOf(`    key: "${key}",`);
  expect(start, `Missing pricing card for ${key}`).toBeGreaterThan(-1);
  return pricing.slice(start, pricing.indexOf("\n  },", start));
}

describe("released standard-course question copy", () => {
  it("uses the catalogue inventory for the standard courses and avoids stale totals on checkout", () => {
    expect(standard).toHaveLength(35);
    const inventory = operatorInventory();
    for (const product of standard) {
      expect(inventory.countFor(product.key), product.key).toBeGreaterThanOrEqual(1000);
      expect(pricingBlock(product.key), product.key).not.toMatch(/\d[\d,]+\+? (?:original )?practice questions/);
    }
    for (const product of [...INDIVIDUAL_PRODUCTS, ...BUNDLES]) {
      expect(product.description, product.key).not.toMatch(/\d[\d,]+\+? (?:original )?(?:practice )?questions/);
    }
  });

  it("keeps the separate Limited System Surface Water inventory", () => {
    expect(operatorInventory().countFor("limited-surface-water")).toBe(500);
    expect(pricingBlock("limited-surface-water")).not.toContain("500 practice questions");
  });

  it.each(qcKeys)("keeps the separate French %s offer scoped to its verified 500-question bank", key => {
    const product = INDIVIDUAL_PRODUCTS.find(item => item.key === key);
    expect(product, key).toBeDefined();
    expect(product!.description, key).toContain("Préparation en français");
    expect(product!.description, key).toContain("12 mois");
    expect(product!.description, key).not.toMatch(/\b1[,\s]?000\b/);
    // The 250 count pins the original authored package; the verified live
    // inventory includes the separate additive package and is not that pin.
    expect(quebecBank(key)?.count, key).toBe(250);
    expect(operatorInventory().countFor(key), key).toBe(500);
    // /quebec is the homepage in French; its course finder states each Quebec course's offer.
    const offer = read("client/src/components/CourseFinder.tsx");
    expect(offer).toContain("{countLabel} questions de pratique");
    expect(offer).toContain("const questionCount = inventory.countFor(courseKey)");
    expect(offer).toContain('questionCount?.toLocaleString(fr ? "fr-CA" : "en-CA")');
    expect(offer).toContain("Aperçu gratuit de 15 questions.");
  });

  it("keeps separate dedicated US inventories aligned with verified live counts", () => {
    for (const [key, count] of [["us-class1-water", 500], ["us-class1-water-dist", 500], ["us-texas-class-d-water", 500]] as const) {
      expect(operatorInventory().countFor(key)).toBe(count);
      expect(pricingBlock(key)).not.toContain(`${count} original practice questions`);
      expect(pricingBlock(key)).not.toContain("1,000+");
    }
  });

  it("removes old static bank claims from standard quiz, hub, mock-intro and province copy", () => {
    const files = readdirSync(join(process.cwd(), "client/src/pages"))
      .filter(file => /^(?:Class\d\w*|WpiClass\d\w*|OIT\w*|WQA\w*|OitHub)\.tsx$/.test(file));
    for (const file of files) {
      expect(read(`client/src/pages/${file}`), file).not.toMatch(/\b(?:400\+|[2-9]\d\d) (?:questions|Questions|[^"`\n]{0,55}questions — unlimited attempts)/);
    }
    expect(read("client/src/lib/provinceConfig.ts")).not.toMatch(/\b[\d,]+\+ (?:practice )?questions/);
  });

  it("resolves all 16 WPI card routes to their own bank and keeps flashcard counts separate", () => {
    const wpi = read("client/src/pages/WpiLanding.tsx");
    const courses = [...wpi.matchAll(/quizHref: "\/(wpi-[^"]+)"/g)].map(match => match[1]);
    expect(new Set(courses).size).toBe(16);
    const inventory = operatorInventory();
    expect(courses.reduce((sum, key) => sum + inventory.countFor(key)!, 0)).toBe(inventory.western);
    expect(wpi).not.toMatch(/1,000\+ adaptive practice questions|16,000\+/);
    expect(wpi).toContain("400+ flashcards");
  });

  it("scopes the homepage claim rather than promising 1,000 for every course", () => {
    const discovery = read("client/src/components/HomepageCourseDiscovery.tsx");
    for (const region of ["questions", "canada", "us"]) {
      expect(discovery).toContain(`format(inventory.${region})`);
    }
    expect(discovery).not.toContain("1,000+ practice questions");
    expect(discovery).toContain('<TradePaths trades={TRADES} region="CA" />');
    expect(discovery).toContain('<TradePaths trades={US_TRADES} region="US" />');
    expect(US_TRADES.map(trade => trade.start)).toEqual(["/#find-course", "/courses/tx-journeyman-electrician"]);
    expect(TRADES.map(trade => trade.start)).toEqual(["/#find-course", "/courses/electrician-309a", "/machinist-429a"]);
  });

  it("preserves separate 309A inventory and mock length and OIT flashcard and mock counts", () => {
    const electrician = META_MAP.get("/electrician-309a");
    const oit = META_MAP.get("/oit")?.bodyHtml;
    expect(electrician?.description).toContain("Try 15 practice questions free");
    expect(electrician?.bodyHtml).toContain("Each mock has 100 questions, a four-hour limit and a 70% pass mark.");
    // The live count comes from the availability feed, so no page or card states one by hand.
    expect(pricingBlock("electrician-309a")).not.toMatch(/\d+ (?:original )?practice questions/);
    expect(oit).toContain("400+ flashcards");
    expect(oit).toContain("Water mock: 100 questions · 3 hours");
    expect(oit).toContain("Wastewater mock: 50 questions · 1 hour");
    expect(read("client/src/pages/OitHub.tsx")).toContain("400+ concept flashcards");
  });

  it("keeps generic enrollment emails course-scoped without a universal numeric promise", () => {
    const email = read("server/email.ts");
    expect(email).toContain("Your full course-specific practice question bank");
    expect(email).toContain("Full practice question bank for your assigned course");
    expect(email).not.toMatch(/(?:400\+|1,000\+) (?:practice )?questions per (?:course|exam level)/);
  });
});
