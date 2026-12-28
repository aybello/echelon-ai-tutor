import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { wastewaterPaths, wastewaterProductKey } from "@shared/wastewaterPaths";
import { signInHref } from "@shared/funnelNavigation";
import { classifyAppRoute } from "@shared/appRoutes";
import { otpSuccessDestination } from "@/pages/accountAccess";
import { guideNavigation } from "@/lib/guideNavigation";
import { GUIDE_BY_ID, type GuideId } from "@/lib/guideRegistry";
import { getPracticeGuidePath } from "@/lib/practiceResources";
import { resolveCourseKey } from "@shared/courseRegistry";
import { guideSteps, labLink, wastewaterUnit, practiceLabLink } from "@/lib/processLabLinks";
import { useGuideProgress } from "@/hooks/useGuideProgress";
import { useGuideCourse } from "./GuideNav";

let search = "";
const queriedBanks: string[] = [];
vi.mock("wouter", async original => ({ ...await original<object>(), useSearch: () => search }));
vi.mock("@/lib/trpc", () => ({
  trpc: { quiz: { getBankMeta: { useQuery: ({ bankKey }: { bankKey: string }, options: { enabled: boolean }) => {
    if (options.enabled) queriedBanks.push(bankKey);
    return { data: { bankKey, modules: ["Treatment Process"] } };
  } } } },
}));

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("location", new URL("https://echelonpass.com/wastewater"));
  queriedBanks.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

function Practice({ guide, step }: { guide: GuideId; step: string }) {
  const progress = useGuideProgress(guide, GUIDE_BY_ID[guide].stepCount, step);
  return useGuideCourse(guide, step, progress).practice;
}

function render(query: string, guide: GuideId, step: string) {
  search = query;
  return renderToStaticMarkup(createElement(Practice, { guide, step }));
}

it.each(wastewaterPaths)("returns from the lab guide to the exact $key practice tab", ({ code, stream }) => {
  const origin = "https://echelonpass.com";
  const unit = wastewaterUnit(stream, stream === "collection" ? "5" : "3")!;
  const [guide, step] = guideSteps[unit]!;
  const course = wastewaterProductKey(stream);
  const lab = new URL(labLink(`state=${code}&stream=wastewater-${stream}`, {
    us: true, course, unit, plant: stream === "collection" ? "sewer" : "wastewater",
  }), origin);
  const notes = guideNavigation(lab.search, "echelonpass.com").link(GUIDE_BY_ID[guide].route, true, step);
  const html = render(new URL(notes, origin).search + "&token=discard&next=/admin", guide, step);
  const path = html.match(/<a href="([^"]+)"/)?.[1].replaceAll("&amp;", "&");
  expect(path).toBe(`/us/wastewater/${stream}?state=${code}&tab=practice`);
  expect(classifyAppRoute(path!).kind).toBe("private");
  const next = new URL(signInHref(path!), origin).searchParams.get("next");
  expect(otpSuccessDestination(next!, false)).toBe(path);
  expect(html).not.toMatch(/Find your exam|discard|\/admin|module=|course-prices/);
  expect(queriedBanks).toEqual([]);
});

it.each([
  ["CT", "collection", "I"], ["MA", "collection", "III"], ["ME", "collection", "IV"],
  ["RI", "collection", "II"], ["NY", "treatment", "2A"], ["NY", "collection", "3"],
  ["MA", "treatment", "5C"], ["MD", "treatment", "5A"], ["SD", "collection", "general"],
  ["SD", "treatment", "SP"], ["WY", "collection", "2"], ["TN", "treatment", "IV"],
] as const)("keeps %s %s %s through a bookmarked lab topic without launching the mock", (code, stream, grade) => {
  const origin = "https://echelonpass.com";
  const course = wastewaterProductKey(stream);
  const unit = wastewaterUnit(stream, stream === "collection" ? "5" : "3")!;
  const [guide, step] = guideSteps[unit]!;
  const source = `country=US&state=${code}&stream=wastewater-${stream}&course=${course}&editionGrade=${grade}`;
  const lab = new URL(labLink(source + "&token=discard&next=/admin", { us: true, course, unit }), origin);
  expect(lab.searchParams.get("editionGrade")).toBe(grade);
  const hub = new URL(guideNavigation(lab.search).link("/guides"), origin);
  const saved = new URL(guideNavigation(hub.search).link(GUIDE_BY_ID[guide].route, true, step), origin);
  const html = render(saved.search, guide, step);
  const path = html.match(/<a href="([^"]+)"/)?.[1].replaceAll("&amp;", "&");
  expect(path).toBe(`/us/wastewater/${stream}?state=${code}&tab=practice&grade=${grade}`);
  expect(otpSuccessDestination(new URL(signInHref(path!), origin).searchParams.get("next")!, false)).toBe(path);
  expect(lab.search + saved.search + html).not.toMatch(/discard|\/admin|token|tab=mock/);
  expect(queriedBanks).toEqual([]);
});

it("discards unsupported, conflicting and ambiguous edition grades on public guides", () => {
  const query = "country=US&state=MA&stream=wastewater-collection&course=us-ww-collection&editionGrade=III";
  for (const invalid of [
    query + "&editionGrade=III", query + "&grade=III", query + "&province=ON", query + "&state=ME",
    query + "&country=US", query + "&usProduct=us-ww-treatment", query + "&course=us-ww-collection",
    query.replace("III", "6C"), query.replace("MA", "NY"), query.replace("US", "CA"),
    query.replace("ww-collection", "ww-treatment"), query.replace("wastewater-collection", "wastewater-treatment"),
  ]) {
    expect(guideNavigation(invalid).link("/guides")).not.toContain("editionGrade");
    expect(labLink(invalid, { us: true, course: "us-ww-collection" })).not.toContain("editionGrade");
    expect(render(invalid, "wastewater-collection", "liftstation")).not.toContain("grade=");
  }
});

it("never infers a signed edition from generic, invalid or conflicting guide hints", () => {
  const query = "country=US&state=NY&stream=wastewater-treatment&course=us-ww-treatment";
  for (const search of [
    "country=US&state=NY&stream=wastewater-treatment",
    query.replace("NY", "AK"), query.replace("US", "CA"), query.replace("wastewater-treatment", "wastewater-collection"),
    query + "&course=us-ww-collection", query + "&country=CA", query + "&province=ON", query + "&state=NY",
    query + "&stream=wastewater-treatment", query + "&usProduct=us-ww-collection", query + "&grade=1",
  ]) {
    expect(render(search, "wastewater-treatment", "biological")).not.toContain("/us/wastewater/");
  }
  expect(render(query, "wastewater-collection", "liftstation")).not.toContain("/us/wastewater/");
});

it("keeps the normal course picker and chapter lookup for a US quiz bank", () => {
  const html = render("country=US&state=TX&stream=wastewater-treatment&course=tx-wastewater-treatment-c",
    "wastewater-treatment", "biological");
  expect(html).toContain('href="/us/practice/tx-wastewater-treatment-c?country=US&amp;state=TX&amp;source=process-guides');
  expect(queriedBanks).toEqual(["tx-wastewater-treatment-c"]);
});

it.each([
  ["TX", "us-texas-class-d-water"],
  ["IL", "il-water-supply"],
  ["KS", "ks-water-supply"],
  ["MN", "mn-water-supply"],
])("returns %s combined course feedback to the same pass with or without a stream", (state, key) => {
  const host = "echelonpass.com";
  vi.stubGlobal("window", { location: new URL("https://" + host) });
  const course = resolveCourseKey(key)!;
  for (const incoming of ["", "country=US", "mode=missed&token=opaque"]) {
    const link = new URL(getPracticeGuidePath(course.quizPath, incoming, host)!, "https://" + host);
    expect(link.pathname).toBe("/process");
    expect(Object.fromEntries(link.searchParams)).toEqual({ country: "US", state, course: key, stream: "water-treatment" });
    expect(guideNavigation(link.search, host).originCourse?.courseKey).toBe(key);
    expect(render(link.search, "drinking-water", "filtration")).toContain('href="' + course.quizPath + '?country=US&amp;state=' + state);
    const lab = Object.fromEntries(new URL(practiceLabLink(incoming, course, course.quizPath, "Backflow")!, "https://" + host).searchParams);
    expect(lab).toEqual({ country: "US", state, course: key, stream: "water-treatment", plant: "supply", unit: "backflow" });
  }
  const request = "country=US&state=" + state + "&stream=water-distribution";
  const selected = new URL(getPracticeGuidePath(course.quizPath, request, host)!, "https://" + host);
  expect(selected.pathname).toBe("/distribution-guide");
  expect(render(selected.search, "water-distribution", "storage"))
    .toContain('href="' + course.quizPath + '?country=US&amp;state=' + state + '&amp;stream=water-distribution');
  const lab = new URL(practiceLabLink(request, course, course.quizPath, "Filtration")!, "https://" + host);
  expect(Object.fromEntries(lab.searchParams)).toEqual({
    country: "US", state, course: key, stream: "water-distribution", plant: "water", unit: "filters",
  });
});
