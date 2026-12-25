import { describe, expect, it } from "vitest";
import {
  INDIVIDUAL_PRICES_CAD,
  TEAMS_ALL_ACCESS_PRICE_CENTS,
} from "../shared/pricingCatalogue";
import { inventoryDate, mathCourseCount, mathQuestionCount, operatorCountAnswer, operatorInventory } from "../shared/operatorInventory";
import { faqSchema } from "../client/src/lib/structuredData";
import { buildLlmsTxt, STATIC_PAGE_META } from "./pageSsr";

function bodyFor(path: string): string {
  const page = STATIC_PAGE_META.find(candidate => candidate.path === path);
  if (!page?.bodyHtml) throw new Error(`No SSR body for ${path}`);
  return page.bodyHtml;
}

describe("crawlable pricing", () => {
  const body = bodyFor("/pricing");

  it("renders every individual price tier from the canonical catalogue", () => {
    const priceTiers = new Set(Object.values(INDIVIDUAL_PRICES_CAD));
    for (const cents of priceTiers) {
      expect(body).toContain(`CA$${cents / 100}`);
    }
  });

  it("distinguishes Flex from Annual", () => {
    expect(body).toContain("Teams Flex");
    expect(body).toContain("Teams Annual");
    expect(body).toContain(`CA$${TEAMS_ALL_ACCESS_PRICE_CENTS / 100}`);
    expect(body).toMatch(/require at least 5 operators/i);
    expect(body).toMatch(/6 months of access to one released certification course from activation/i);
    expect(body).toContain("starts at CA$49 per operator for Ontario OIT");
    expect(body).not.toMatch(/3 or 6 months|CA\$39\b/i);
  });

  it.each(["/pricing", "/teams"])("shows new annual pricing and protects existing renewals on %s", path => {
    const html = bodyFor(path);
    expect(html).toContain("CA$599");
    expect(html).toContain("CA$449");
    expect(html).toContain("CA$329");
    expect(html).not.toContain("CA$549");
    expect(html).toContain("Existing annual subscribers keep their contracted price.");
  });

  it("states the graduated discounts and exact refund limits", () => {
    expect(body).toMatch(/10% off/);
    expect(body).toMatch(/15% off/);
    expect(body).toMatch(/20% off/);
    expect(body).toMatch(/within 7 days/);
    expect(body).toMatch(/fewer than 50 questions/);
    expect(body).toMatch(/no operator seat or Course Pass has been assigned or activated/);
  });

  it("links directly to free previews with no account or card", () => {
    expect(body).toMatch(/href="[^"]*\/quiz"/);
    expect(body).toMatch(/href="[^"]*\/oit-ww"/);
    expect(body).toMatch(/no account or credit card/i);
  });

  it("does not overstate question inventory or spaced repetition", () => {
    expect(body).not.toMatch(/over 500|500\+/i);
    expect(body).not.toMatch(/spaced repetition/i);
    expect(body).toMatch(/course-specific practice questions/i);
    expect(body).toContain("Question counts, flashcards, notes and other resources vary by course.");
    expect(body).not.toMatch(/\b400\+\s+(?:(?:digital|concept)\s+)?flashcards\b/i);
  });
});

describe("Ontario OIT hub SSR", () => {
  const body = bodyFor("/oit");

  it("has direct routes for both practice streams and study modes", () => {
    for (const path of [
      "/quiz",
      "/oit-ww",
      "/oit-mock",
      "/oit-ww-mock",
      "/oit-water-flashcards",
      "/oit-ww-flashcards",
    ]) {
      expect(body).toContain(`href="https://echeloninstitute.ca${path}"`);
    }
  });

  it("states product scope, price, access term, and independence", () => {
    expect(body).toContain("CA$49");
    expect(body).toMatch(/12 months of access from successful payment for one named learner/i);
    expect(body).toMatch(/one selected OIT course/i);
    expect(body).toMatch(/\b400\+\s+(?:(?:digital|concept)\s+)?flashcards\b/i);
    expect(body).toMatch(/OWWCO/);
    expect(body).toMatch(/independent exam-preparation provider/i);
  });

  it("links to pricing and the complete Ontario catalogue", () => {
    expect(body).toContain('href="https://echeloninstitute.ca/pricing"');
    expect(body).toContain('href="https://echeloninstitute.ca/canada/ontario"');
  });
});

describe("public inventory claims", () => {
  const inventory = operatorInventory();
  const date = inventoryDate("en");

  it("uses the same dated catalogue count in page copy, discovery text and FAQ structured data", () => {
    const answer = operatorCountAnswer(inventory, "en");
    expect(answer).toContain(date);
    expect(bodyFor("/")).toContain("Inclusions and question totals vary by course");
    for (const copy of [bodyFor("/"), bodyFor("/faq"), buildLlmsTxt()]) {
      expect(copy).toContain(answer);
      expect(copy).not.toMatch(/over 500|500\+/i);
    }
    const faq = STATIC_PAGE_META.find(page => page.path === "/faq");
    expect(faq?.jsonLd).not.toMatch(/over 500|500\+/i);
    for (const schema of [faqSchema, JSON.parse(faq!.jsonLd!)]) {
      expect(schema.mainEntity).toContainEqual(expect.objectContaining({
        name: "How many practice questions are available?",
        acceptedAnswer: { "@type": "Answer", text: answer },
      }));
    }
  });

  it("scopes practice counts to a region or course without changing free previews or mock lengths", () => {
    const counts = [
      ["/wpi", inventory.western],
      ["/us", inventory.us],
      ["/us/courses", inventory.us],
      ["/oit", inventory.countFor("oit")!],
      ["/oit", inventory.countFor("oit-ww")!],
      ["/courses/oit", inventory.countFor("oit")!],
      ["/courses/us-class1-water-dist", inventory.countFor("us-class1-water-dist")!],
    ] as const;
    for (const [path, count] of counts) {
      const html = bodyFor(path);
      expect(html, path).toContain(date);
      expect(html, path).toContain(`${count.toLocaleString("en-CA")} practice questions`);
      expect(html, path).not.toContain(inventory.questions.toLocaleString("en-CA"));
    }
    expect(bodyFor("/oit")).toContain("Try 15 Water OIT questions");
    expect(bodyFor("/oit")).toContain("Water mock: 100 questions · 3 hours");
    expect(bodyFor("/oit")).toContain("Wastewater mock: 50 questions · 1 hour");
    expect(bodyFor("/oit")).not.toContain("a timed 100-question mock exam");
  });

  it("limits the math total to the calculation questions in the listed courses", () => {
    const page = STATIC_PAGE_META.find(page => page.path === "/math-practice")!;
    const count = mathQuestionCount().toLocaleString("en-CA");
    for (const text of [page.description, page.bodyHtml, JSON.parse(page.jsonLd!).description]) {
      expect(text).toContain(date);
      expect(text).toContain(`${count} calculation questions across ${mathCourseCount()} water and wastewater courses`);
      expect(text).not.toMatch(/800\+|18 courses/);
    }
  });
});
