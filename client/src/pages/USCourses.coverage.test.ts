import { usCoursePassHref } from "@shared/funnelNavigation";
import { nyGradePaths } from "@shared/nyGradePractice";
import { municipalSelection } from "@shared/municipalMock";
import { wastewaterPaths, wastewaterProductKey, wastewaterPassHref } from "@shared/wastewaterPaths";
import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCourseByKey } from "@shared/courseRegistry";

import { US_STATE_CONFIGS, US_STREAMS, usCatalogueCourses } from "@shared/usExamRouting";
import { formatProductPrice } from "@shared/products";
import { getCourseSeoPage } from "@shared/seoCatalog";
import { usCatalogueProduct } from "@/lib/usCoursePass";

let signedPasses = false;
let reviewRole: string | undefined;
let search = "state=AK&stream=water-treatment";
let slug = "";

vi.mock("@/components/LandingNav", () => ({ default: () => null }));
vi.mock("@/components/SiteNav", async original => ({ ...await original<object>(), default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("wouter", () => ({
  Link: ({ children, ...props }: { children: React.ReactNode; href: string }) => createElement("a", props, children),
  useLocation: () => ["/us/courses", vi.fn()],
  useSearch: () => search,
  useParams: () => ({ slug }),
}));

vi.mock("@/lib/trpc", () => ({
  trpc: { auth: { me: { useQuery: () => ({ data: reviewRole ? { role: reviewRole } : null }) } }, stripe: { getCommercialAvailability: { useQuery: () => ({
    data: { products: signedPasses ? [
      { key: "us-ww-treatment", questionCount: 572 }, { key: "us-ww-collection", questionCount: 617 },
    ] : [{ key: "us-texas-class-d-water", questionCount: 135 }] },
  }) } } },
}));
vi.mock("@/components/UsCoursePurchase", () => ({ default: ({ courseKey }: { courseKey: string }) => createElement("div", { "data-us-purchase": courseKey }, "USD course pass") }));

import USCourses from "./USCourses";
import USStatePage from "./USStatePage";

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { host: "echelonpass.com" } });
});
afterEach(() => { signedPasses = false; reviewRole = undefined; vi.unstubAllGlobals(); });

function renderCourses(query: string) {
  search = query;
  return renderToStaticMarkup(createElement(USCourses));
}

const courseLink = (key: string, state?: string, stream?: string) =>
  `href="https://echelonpass.com/courses/${key}${state || stream ? `?country=US${state ? `&amp;state=${state}` : ""}${stream ? `&amp;stream=${stream}` : ""}` : ""}"`;
/** One course card, or a failure naming the course that is missing. */
function card(html: string, key: string) {
  const parts = html.split(`data-course-key="${key}"`);
  expect(parts, key).toHaveLength(2);
  return parts[1].split("</article>")[0];
}

function renderDetails(stateSlug: string, query: string) {
  slug = stateSlug;
  search = query;
  return renderToStaticMarkup(createElement(USStatePage));
}

describe("U.S. catalogue by state and stream", () => {
  it("shows the new Missouri mock instructions only on the eleven scheduled grade cards", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2027-01-01T05:59:59.999Z"));
      expect(renderCourses("state=MO")).not.toContain("Practice all 110 questions");
      vi.setSystemTime(new Date("2027-01-01T06:00:00.000Z"));
      const html = renderCourses("state=MO");
      expect(html.match(/Practice all 110 questions/g)).toHaveLength(11);
      for (const grade of ["Drinking Water D", "Wastewater A", "Distribution System 1"]) {
        expect(html).toContain(">" + grade + "</span>");
        expect(html).toContain("Practice all 110 questions for " + grade);
      }
      expect(card(html, "wpi-class2-water-dist")).toContain(courseLink("wpi-class2-water-dist", "MO"));
      expect(html).not.toContain(courseLink("us-class1-water-dist", "MO"));
      expect(renderCourses("state=MO&stream=wastewater-collection")).not.toContain("Practice all 110 questions");
      expect(renderDetails("missouri", "")).toContain("Distribution Systems 1, 2 and 3 use WPI Classes II, III and IV");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps price-section copy accurate for free cards and empty results", () => {
    for (const query of ["state=invalid&stream=wastewater-collection", "state=invalid"]) {
      const html = renderCourses(query);
      expect(html).toContain('id="course-prices"');
      expect(html).toContain("Cards offering a course pass show its price and currency.");
      expect(html).toContain("If no courses are listed, change your state or stream filters.");
      expect(html).not.toContain("each course card below");
    }
    const texas = renderCourses("state=TX&stream=water-distribution");
    expect(texas).toContain("All passes are billed in US dollars (US$)");
    expect(texas).not.toContain("Canadian dollars");
    expect(texas).toContain("Try 15 questions free");
    expect(texas).not.toContain("If no courses are listed");
  });

  it("tells learners to check their class and links the state's exam details", () => {
    const html = renderCourses("state=AK&stream=water-treatment");
    expect(html).toContain("Alaska exam details");
    expect(html).toContain("Try up to 15 questions free");
    expect(html).toContain("Confirm your facility classification, required level and current exam edition with Alaska DEC.");
    expect(html).toContain('href="/us/states/alaska?stream=water-treatment"');
  });

  it("lists only California's own courses where the state does not use a shared exam", () => {
    const html = renderCourses("state=CA&stream=water-treatment");
    expect(getCourseByKey("ca-water-treatment-t1")?.isActive).toBe(true);
    expect([...html.matchAll(/data-course-key="([^"]+)"/g)].map(match => match[1])).toEqual(
      ["t1", "t2", "t3", "t4", "t5"].map(grade => "ca-water-treatment-" + grade));
    expect(html).not.toContain('class="us-empty"');
  });

  it.each(["KS", "MN", "IL"])("keeps both %s water supply previews in their selected stream", code => {
    const key = code.toLowerCase() + "-water-supply";
    for (const stream of ["water-treatment", "water-distribution"]) {
      const filters = `state=${code}&stream=${stream}`;
      const heading = stream === "water-treatment" ? "Water Treatment" : "Water Distribution";
      expect(renderCourses(filters)).toContain(`class="us-stream-courses"><h2>${heading}</h2>`);
      const entry = card(renderCourses(`${filters}&usProduct=${key}&token=private`), key);
      const link = entry.match(/href="([^"]+)"[^>]*>Practice Quiz<\/a>/)?.[1]?.replaceAll("&amp;", "&");
      const context = `country=US&state=${code}` + (stream === "water-distribution" ? "&stream=water-distribution" : "");
      expect(link).toBe(`/us/practice/${key}?${context}`);
      expect(usCoursePassHref(key, link!.split("?")[1])).toBe(`/us/courses?country=US&${filters}&usProduct=${key}#course-prices`);
    }
  });

  it("shows Texas Class D once as a combined course and never under a treatment-only section for distribution", () => {
    const html = renderCourses("state=TX&stream=water-distribution");
    expect(html.match(/data-course-key="us-texas-class-d-water"/g)).toHaveLength(1);
    const combined = card(html, "us-texas-class-d-water");
    expect(combined).toContain("Water Treatment and Distribution");
    expect(combined).toContain("Covers both water treatment and distribution.");
    expect(combined).toContain("135 practice questions");
  });
});

 describe("Pennsylvania preview catalogue", () => {
  it("shows each state course once, with its price and a link scoped to the state", () => {
    const html = renderCourses("state=PA");
    for (const key of ["pa-class-e-water-distribution", "pa-wastewater-collection-e4"]) {
      const item = card(html, key);
      expect(item).toContain("US$79");
      expect(item).toContain("12 months from successful payment");
      expect(item).toContain(courseLink(key, "PA"));
      // The open course links every study tool with the same state.
      const open = renderCourses(`state=PA&stream=${getCourseByKey(key)!.track}&usProduct=${key}`);
      for (const tool of ["practice", "mock", "flashcards"]) expect(open).toContain(`/us/${tool}/${key}?country=US&amp;state=PA`);
    }
    expect(html).not.toContain("data-course-key=\"us-class1-water\"");
  });
  it("never offers Pennsylvania banks for Texas or an invalid state", () => {
    for (const query of ["state=TX", "state=unknown"]) expect(renderCourses(query)).not.toContain("data-course-key=\"pa-");
  });
});

it("describes Florida's dedicated distribution preview without Pennsylvania copy", () => {
  const html = renderCourses("state=FL&stream=water-distribution");
  expect(html).toContain('data-course-key="fl-water-distribution-l3"');
  expect(html).toContain("Florida Water Distribution Level 3");
  expect(card(html, "fl-water-distribution-l3")).toContain("Level 3");
  expect(html).not.toContain("Pennsylvania-specific");
  expect(html).not.toContain("Full Pennsylvania");
});


describe("Course availability by state and stream", () => {
  it("provides a paid route in all 50 states, with only listed courses in each stream", () => {
    const states = Object.values(US_STATE_CONFIGS);
    expect(states).toHaveLength(50);
    for (const state of states) {
      const all = usCatalogueCourses(state);
      expect(all.length, state.name).toBeGreaterThan(0);
      for (const course of all) {
        expect(usCatalogueProduct(course)?.key, `${state.name}: ${course.courseKey}`).toBe(course.courseKey);
      }
      const available = US_STREAMS.filter(item => usCatalogueCourses(state, item.key).length);
      for (const stream of US_STREAMS) {
        const query = `state=${state.code}&stream=${stream.key}`;
        const html = renderCourses(query);
        const keys = usCatalogueCourses(state, stream.key).map(course => course.courseKey).sort();
        const offered = Array.from(html.matchAll(/data-course-key="([^"]+)"/g), match => match[1]).sort();
        expect(offered, query).toEqual(keys);
        for (const course of usCatalogueCourses(state, stream.key)) {
          const item = card(html, course.courseKey);
          expect(item).toContain(formatProductPrice(usCatalogueProduct(course)!));
          expect(item).toContain(courseLink(course.courseKey, state.code, stream.key));
          expect(getCourseSeoPage(course.courseKey), course.courseKey).toBeDefined();
          // No card carries its own warning. The page and footer say it once.
          expect(item).not.toMatch(/not an official|confirmed|unconfirmed/i);
        }
        // Prices are shown for every course, but nothing is on sale until one is opened.
        expect(html).not.toContain("data-us-purchase");
        if (state.code === "NY" && stream.key.startsWith("wastewater-")) {
          expect(keys).toHaveLength(0);
          expect(html).toContain(`data-ny-guide="${stream.key}"`);
          expect(html).not.toContain("Course prices and access");
          expect(html).not.toContain("Other streams available");
        } else if (["MA", "ME", "CT", "RI"].includes(state.code) && stream.key === "wastewater-collection") {
          expect(keys).toHaveLength(0);
          expect(html).toContain('data-newea-grade="I"');
          expect(html).not.toContain("Course prices and access");
          expect(html).not.toContain("Other streams available");
        } else if (!keys.length && stream.key.startsWith("wastewater-")) {
          expect(html, query).toContain(`data-study-guide="${state.code}"`);
          expect(html).toContain("Practice 3 questions");
          expect(html).toContain(`href="/us/courses?state=${state.code}&amp;stream=${stream.key}&amp;practice=guide-1"`);
          expect(html).not.toContain('data-testid="practice-question"');
          expect(html).not.toContain("Course prices and access");
          expect(html).not.toContain("Other streams available");
        } else if (!keys.length) {
          expect(html, query).toContain(`Other streams available in ${state.name}`);
          for (const other of available) expect(html).toContain(`/us/courses?state=${state.code}&amp;stream=${other.key}#course-prices`);
        }
      }
    }
  }, 20000);

  it("opens the requested course and never substitutes an unrelated one", () => {
    const selected = renderCourses("state=CA&stream=water-treatment&usProduct=ca-water-treatment-t1");
    expect(selected).toContain('data-selected-course="ca-water-treatment-t1"');
    expect(selected).toContain("California course");
    expect(selected.match(/data-us-purchase=/g)).toHaveLength(1);
    expect(selected.match(/data-course-key="ca-water-treatment-t1"/g)).toHaveLength(1);
    const wrongState = renderCourses("state=CA&stream=water-treatment&usProduct=us-texas-class-d-water");
    expect(wrongState).not.toContain("data-selected-course");
    expect(wrongState).toContain("Your requested course is not listed for this selection.");
    expect(wrongState).not.toContain("us-texas-class-d-water");
    const badStream = renderCourses("state=TX&stream=invalid&usProduct=us-texas-class-d-water");
    expect(badStream).toContain("That certification stream is not recognized.");
    expect(badStream).not.toContain("data-us-purchase");
  });

  it("opens one pass at a time without checking every bank in the national catalogue", () => {
    const first = renderCourses("");
    expect(first).not.toContain("data-us-purchase");
    expect(first).not.toContain("CA$");
    expect(first).toContain("US$179");
    expect(first).toContain("US$129");
    // Courses written for one state sit behind that state's own page.
    expect(first).toContain('href="/us/states/texas"');
    expect(first).not.toMatch(/data-course-key="(?:tx|ca|us-texas)-/);
    expect(renderCourses("stream=water-distribution")).toContain('href="/us/states/texas?stream=water-distribution"');
    // Arizona uses only the shared exams already listed on this page.
    expect(first).not.toContain('href="/us/states/arizona"');
    const requested = renderCourses("country=US&stream=water-treatment&usProduct=us-class1-water");
    expect(requested.match(/data-us-purchase=/g)).toHaveLength(1);
    expect(requested).toContain('data-us-purchase="us-class1-water"');
  });
});

it("shows the Nevada edition caveat and rejects unverified treatment Grade I", () => {
  const treatment = renderCourses("state=NV&stream=wastewater-treatment&usProduct=wpi-class1-wastewater");
  expect(treatment).toContain("Grades II–IV");
  expect(treatment).toContain("Confirm your exam edition");
  expect(treatment).toContain("https://www.nvwea.org/needtoknow");
  expect(treatment).not.toContain('data-selected-course=');
  expect(treatment).not.toContain('data-us-purchase="wpi-class1-wastewater"');
  const collection = renderCourses("state=NV&stream=wastewater-collection&usProduct=wpi-class1-water-coll");
  expect(collection).toContain("collection certification is voluntary");
  expect(collection).toContain('data-selected-course="wpi-class1-water-coll"');
  expect(renderCourses("state=NV&stream=water-treatment")).not.toContain("nvwea.org");
});

it("separates regional practice from course selection and rejects ambiguous filters", () => {
  const suffix = "&stream=wastewater-collection&grade=III";
  for (const code of ["CT", "MA", "ME", "NH", "RI", "VT"]) {
    const html = renderCourses(`state=${code}${suffix}`);
    expect(html).toContain('data-newea-grade="III"');
    expect(html).toContain("add up to 99%");
    expect(html).not.toContain("data-selected-course");
    expect(html).toContain("wastewater-collection&amp;grade=III");
    if (code === "NH" || code === "VT") {
      const key = usCatalogueCourses(US_STATE_CONFIGS[code], "wastewater-collection")[0].courseKey;
      expect(card(html, key)).toContain(courseLink(key, code, "wastewater-collection"));
      const selected = renderCourses(`state=${code}${suffix}&usProduct=${key}`);
      expect(selected).not.toContain("data-newea-grade");
      expect(selected).toContain(`data-selected-course="${key}"`);
    }
  }
  for (const query of ["state=MA&state=ME", "state=MA&stream=water-treatment", "state=NY", "state=HI", "", "state=CT&grade=I"]) {
    expect(renderCourses(query + suffix)).not.toContain("data-newea-grade");
  }
  expect(renderCourses("state=CT&stream=wastewater-collection&grade=2A")).toContain("identify a single grade");
});

it("links a selected guide to its draft for admins without listing a public product", () => {
  const query = "state=MD&stream=wastewater-treatment";
  const route = "/admin/course-review/wastewater/us-ww-md-treatment";
  expect(renderCourses(query)).not.toContain(route);
  reviewRole = "user";
  expect(renderCourses(query)).not.toContain(route);
  reviewRole = "admin";
  expect(renderCourses(query)).toContain(route);
  expect(renderCourses("state=MD&state=ME&stream=wastewater-treatment")).not.toContain(route);
  expect(renderCourses("state=MD&stream=water-treatment")).not.toContain(route);
});

it("preserves just one listed course through exam details and back", () => {
  const course = "us-texas-class-d-water";
  const filters = `stream=water-distribution&usProduct=${course}`;
  expect(renderCourses(`state=TX&${filters}`)).toContain(`href="/us/states/texas?stream=water-distribution&amp;usProduct=${course}"`);
  expect(renderDetails("texas", filters)).toContain(`href="/us/courses?state=TX&amp;stream=water-distribution&amp;usProduct=${course}"`);
  expect(renderDetails("texas", filters)).toContain(`href="/us/courses?state=TX&amp;stream=water-distribution&amp;usProduct=${course}#course-prices"`);
  for (const query of [`${filters}&usProduct=${course}`, `stream=wastewater-treatment&usProduct=${course}`]) {
    expect(renderCourses(`state=TX&${query}`)).not.toContain("data-selected-course");
    expect(renderDetails("texas", query)).not.toContain("usProduct=");
  }
});

it("keeps a NEWEA grade visible when a pass key is stale, empty or ambiguous", () => {
  for (const state of ["NH", "VT"] as const) {
    const key = usCatalogueCourses(US_STATE_CONFIGS[state], "wastewater-collection")[0].courseKey;
    for (const product of ["", "unknown", `${key}&usProduct=${key}`]) {
      const html = renderCourses(`state=${state}&stream=wastewater-collection&grade=IV&usProduct=${product}`);
      expect(html).toContain('data-newea-grade="IV"');
      expect(html).not.toContain("data-selected-course");
      expect(card(html, key)).toContain(courseLink(key, state, "wastewater-collection"));
    }
  }
});

it("forwards only valid public grades to private review links", () => {
  reviewRole = "admin";
  const ny = "state=NY&stream=wastewater-treatment";
  const ma = "state=MA&stream=wastewater-collection";
  expect(renderCourses(ny + "&grade=2a")).toContain('us-ww-ny-treatment?grade=2A"');
  expect(renderCourses(ma + "&grade=III")).toContain('us-ww-ma-collection?grade=III"');
  for (const query of [ny + "&grade=III", ma + "&grade=III&grade=II", ma + "&grade=2A"]) {
    const html = renderCourses(query);
    expect(html).not.toContain("?grade=");
    expect(html).not.toContain("data-us-purchase");
  }
});

describe("Independent wastewater pass discovery", () => {
  it.each([
    ["treatment", "1A", 110], ["treatment", "2A", 110], ["treatment", "3A", 110],
    ["treatment", "4A", 100], ["treatment", "3", 100], ["collection", "4", 110],
  ] as const)("shows the NY %s Grade %s mock format with the pass", (stream, grade, questions) => {
    signedPasses = true;
    const html = renderCourses(`state=NY&stream=wastewater-${stream}&grade=${grade}`);
    expect(html).toContain(`lists ${questions} questions in three hours for Grade ${grade}.`);
    expect(html).toContain("10 unscored");
    expect(html.includes("Of those, 10 are unscored.")).toBe(questions === 110);
    expect(html).not.toContain("take a 100-question mock");
  });

  it.each(wastewaterPaths)("keeps the free guide and sells only the corresponding stream for $key", path => {
    const key = wastewaterProductKey(path.stream);
    const selection = `state=${path.code}&stream=wastewater-${path.stream}`;
    const url = wastewaterPassHref(path.stream, path.code);
    expect(renderCourses(selection)).not.toContain("data-wastewater-offer");
    signedPasses = true;
    const html = renderCourses(selection);
    expect(html).toContain('id="free-study"');
    expect(html).toContain(`data-wastewater-offer="${key}"`);
    expect(html).toContain(`data-us-purchase="${key}"`);
    expect(html.match(/data-us-purchase=/g)).toHaveLength(1);
    expect(html).toContain("494 shared practice questions and 6 local questions");
    expect(html).toContain("Switch states at no extra charge");
    expect(html).not.toContain("available yet");
    expect(html).not.toContain("/admin/course-review");
    expect(renderCourses(selection + "&usProduct=" + key)).toContain(`data-us-purchase="${key}"`);
    const state = US_STATE_CONFIGS[path.code];
    const details = renderDetails(state.slug, "stream=wastewater-" + path.stream);
    expect(details).toContain(url.replaceAll("&", "&amp;"));
    expect(details).toContain(`href="/us/courses?state=${path.code}&amp;stream=wastewater-${path.stream}#course-prices"`);
    const passQuery = `stream=wastewater-${path.stream}&usProduct=${key}`;
    expect(renderCourses("state=" + path.code + "&" + passQuery))
      .toContain(`href="/us/states/${state.slug}?${passQuery.replaceAll("&", "&amp;")}"`);
    expect(renderDetails(state.slug, passQuery).split("data-region-hero")[1].split("</section>")[0])
      .toContain(url.replaceAll("&", "&amp;"));
    if (path.stream === "collection" && ["DE", "HI", "MT", "VA"].includes(path.code))
      expect(html).toContain("separate state collection exam has not been confirmed");
    if (path.stream === "collection" && path.code === "NE") {
      expect(html).toContain("Nebraska collection systems operator certification. This credential is voluntary.");
      expect(html).not.toContain("separate state collection exam has not been confirmed");
    }
  });

  it("never substitutes a different edition, duplicated key, stream or stale pass", () => {
    signedPasses = true;
    const ny = "state=NY&stream=wastewater-treatment";
    for (const suffix of ["&usProduct=", "&usProduct=us-ww-ny-treatment", "&usProduct=us-ww-collection",
      "&usProduct=us-ww-treatment&usProduct=us-ww-treatment", "&state=NY", "&stream=wastewater-collection"]) {
      expect(renderCourses(ny + suffix), suffix).not.toContain("data-us-purchase");
    }
    expect(renderCourses("stream=wastewater-treatment&usProduct=us-ww-treatment")).toContain("Choose your state to review local coverage");
    expect(renderCourses("stream=wastewater-treatment&usProduct=us-ww-treatment")).not.toContain('data-us-purchase="us-ww-treatment"');
    expect(renderCourses("state=NY")).toContain("US Wastewater Treatment");
    expect(renderCourses("state=NY")).toContain("US Wastewater Collection");
  });
});

describe("US course discovery", () => {
  it("links every shared and multi-state course to its public page", () => {
    const html = renderCourses("");
    const details = [...html.matchAll(/href="https:\/\/echelonpass\.com\/courses\/([^"]+)"/g)].map(match => match[1]);
    expect(details.sort()).toEqual([...usCatalogueCourses().filter(course =>
      course.examFamily === "western" || course.examFamily === "us-wpi" || course.courseKey.startsWith("abc-")
    ).map(course => course.courseKey)].sort());
    expect(details).toHaveLength(20);
  });

  it("preserves the matched class, local grade and state on each guide’s detail links", () => {
    for (const state of Object.values(US_STATE_CONFIGS)) {
      const html = renderDetails(state.slug, "");
      const links = [...html.matchAll(/href="https:\/\/echelonpass\.com\/courses\/([^"]+)"/g)].map(match => match[1]);
      const expected = usCatalogueCourses(state)
        .map(course => `${course.courseKey}?country=US&amp;state=${state.code}&amp;stream=${course.track}`);
      expect(links.sort(), state.code).toEqual(expected.sort());
    }
    const nevada = renderDetails("nevada", "stream=wastewater-treatment");
    expect(card(nevada, "wpi-class2-wastewater")).toContain(">Grade II</span>");
    expect(nevada).toContain("/courses/wpi-class2-wastewater?country=US&amp;state=NV");
    expect(nevada).not.toContain("/courses/wpi-class1-wastewater?");
  });
});

describe("State course selection and exam limits", () => {
  it.each(nyGradePaths)("preserves $stream grade $grade only on its own course and study guide", selection => {
    const { stream, grade } = selection;
    const query = `stream=${stream}&grade=${grade.toLowerCase()}`;
    const html = renderDetails("new-york", query);
    const study = `/us/courses?state=NY&amp;stream=${stream}&amp;grade=${grade}`;
    expect(html).toContain(study + "#free-study");
    if (stream.startsWith("water-")) {
      expect(html).toContain(study + "#course-prices");
      const key = "ny-" + stream;
      const detail = `/courses/${key}?country=US&amp;state=NY&amp;stream=${stream}&amp;grade=${grade}`;
      expect(card(html, key)).toContain(detail);
      const other = stream === "water-treatment" ? "ny-water-distribution" : "ny-water-treatment";
      expect(card(html, other)).not.toContain("grade=");
      expect(card(renderCourses("state=NY&" + query), key)).toContain(detail);
      const selected = card(renderCourses("state=NY&" + query + "&usProduct=" + key), key);
      expect(selected).toContain(`/us/practice/${key}?country=US&amp;state=NY&amp;grade=${grade}`);
      expect(selected).toContain(study + "#free-study");
      // Water grades guide practice. The timed mock covers the stream.
      expect(selected).toContain(`/us/mock/${key}?country=US&amp;state=NY"`);
    } else {
      const key = stream === "wastewater-treatment" ? "us-ww-treatment" : "us-ww-collection";
      expect(html).not.toContain("usProduct=" + key);
      expect(html).not.toContain(study + "#course-prices");
      signedPasses = true;
      const withOffer = renderDetails("new-york", query);
      expect(withOffer).toContain(study + "#course-prices");
      expect(withOffer).toContain(`/us/courses?state=NY&amp;stream=${stream}&amp;usProduct=${key}&amp;grade=${grade}#course-prices`);
    }
  });

  it.each(["grade=1A", "grade=C&grade=D", "grade=D&province=ON", "grade=D&state=NJ",
    "grade=D&country=CA", "grade=D&usProduct=ny-water-treatment", "grade=D&usProduct=ny-water-distribution&usProduct=ny-water-distribution"])
    ("does not carry an ambiguous New York grade into another link for %s", suffix => {
      const html = renderDetails("new-york", "stream=water-distribution&" + suffix);
      expect(html).not.toMatch(/href="[^"]*grade=/);
    });

  it("keeps New Mexico WS3 as one practice choice in the existing treatment pass", () => {
    const key = "nm-water-treatment";
    for (const html of [renderDetails("new-mexico", ""), renderCourses("state=NM"),
      renderCourses("state=NM&stream=water-treatment&usProduct=" + key)]) {
      const item = card(html, key);
      expect(item).toContain("Level 3");
      expect(item).toContain("120 questions");
      const links = [...html.matchAll(/href="([^"]*grade=WS3)"/g)];
      expect(links).toHaveLength(1);
      const link = new URL(links[0][1].replaceAll("&amp;", "&"), "https://echelonpass.com");
      expect(link.pathname).toBe(getCourseByKey(key)?.mockExamPath);
      expect(municipalSelection(key, link.searchParams)).toBe("WS3");
    }
  });

  it("distinguishes the Alabama grades from WPI class numbers without offering unsupported matches", () => {
    for (const html of [renderDetails("alabama", ""), renderCourses("state=AL")]) {
      expect(card(html, "us-class1-water")).toContain("Alabama Water Grade II.");
      expect(card(html, "wpi-class2-water")).toContain("Alabama Water Grade III.");
      expect(card(html, "wpi-class2-water")).toContain("Grade IV, ask ADEM");
      expect(card(html, "wpi-class1-wastewater")).toContain("Grades II–IV, ask ADEM");
      expect(card(html, "us-class1-water-dist")).toContain("Water Grade I");
      expect(html).not.toMatch(/data-course-key="(?:wpi-class[34]-water|wpi-class[234]-wastewater)"/);
    }
    const selected = renderCourses("state=AL&stream=wastewater-treatment&usProduct=wpi-class1-wastewater");
    expect(card(selected, "wpi-class1-wastewater")).toContain("Grades II–IV, ask ADEM");
  });
});

it("distinguishes the Delaware mock mix from state requirements on the course card", () => {
  const scope = card(renderCourses("state=DE&stream=wastewater-treatment"), "de-wastewater-treatment");
  expect(scope).toContain("Level I, Level II or mixed practice");
  expect(scope).toContain("Echelon sets the mix of 90 multiple-choice and 10 true or false questions");
  expect(scope).toContain("Delaware tests each level separately");
});
