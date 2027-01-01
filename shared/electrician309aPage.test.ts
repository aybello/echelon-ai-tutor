import { describe, expect, it } from "vitest";
import { META_MAP } from "../server/pageSsr";
import { brandedShell } from "../server/staticHead";
import { ELECTRICIAN_309A } from "./electrician309aBlueprint";
import { ELECTRICIAN_309A_EXAM_FACTS, ELECTRICIAN_309A_EXAM_SECTIONS, ELECTRICIAN_309A_FAQ, ELECTRICIAN_309A_FREE_TOOLS } from "./electrician309aPage";
import { TRADES, tradeForPath } from "./trades";

const html = (path: string) => META_MAP.get(path)!.bodyHtml!;

describe("the 309A course page", () => {
  it("states the published exam facts, and its sections add up to the whole exam", () => {
    expect(ELECTRICIAN_309A_EXAM_FACTS.map(fact => fact.value)).toEqual(["100", "4 hours", "70%"]);
    expect(ELECTRICIAN_309A_EXAM_SECTIONS.reduce((sum, section) => sum + section.questions, 0)).toBe(ELECTRICIAN_309A.examQuestions);
  });

  it("tells search engines what the app tells visitors", () => {
    const page = html("/courses/electrician-309a").replace(/&#39;/g, "'");
    for (const section of ELECTRICIAN_309A_EXAM_SECTIONS) expect(page).toContain(`${section.name}: ${section.questions} questions`);
    for (const item of ELECTRICIAN_309A_FAQ) { expect(page).toContain(item.question); expect(page).toContain(item.answer); }
    for (const tool of ELECTRICIAN_309A_FREE_TOOLS) expect(page).toContain(tool.label);
  });

  it("keeps the quiz and the sales page as two addresses", () => {
    expect(META_MAP.has("/electrician-309a")).toBe(true);
    expect(html("/courses/electrician-309a")).toContain('href="/electrician-309a"');
  });
});

describe("pages outside water", () => {
  it("knows each trade from the address, and leaves shared pages without one", () => {
    for (const path of ["/electrician-309a", "/electrician-309a-mock", "/electrician-309a-flashcards", "/electrician-309a-formulas", "/electrician-309a-games", "/courses/electrician-309a?utm_source=x"]) expect(tradeForPath(path), path).toBe("electrician");
    expect(tradeForPath("/machinist-429a/")).toBe("machinist");
    for (const path of ["/class1-water", "/courses/oit", "/wpi-class2-water-mock"]) expect(tradeForPath(path), path).toBe("water");
    for (const path of ["/", "/pricing", "/about", "/courses/not-a-course"]) expect(tradeForPath(path), path).toBeUndefined();
  });

  it("does not call an electrician or machinist a water operator before the app loads", () => {
    for (const trade of TRADES.filter(item => item.id !== "water")) {
      const shell = brandedShell("", "echeloninstitute.ca", trade.start);
      expect(shell).toContain("Exam prep for the skilled trades");
      expect(shell).not.toMatch(/water|OIT|WPI/i);
      for (const link of trade.links) expect(shell).toContain(`href="${link.href}"`);
    }
    expect(brandedShell("", "echeloninstitute.ca", "/class1-water")).toContain("Exam prep for water and wastewater operators");
  });

  it("lists the free Machinist course for search engines, at the address it already had", () => {
    expect(META_MAP.get("/machinist-429a")).toMatchObject({ path: "/machinist-429a", h1: "Free Ontario 429A Machinist Course" });
  });
});
