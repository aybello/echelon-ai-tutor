import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { wastewaterPaths, wastewaterProductKey } from "@shared/wastewaterPaths";
import { signInHref } from "@shared/funnelNavigation";
import { classifyAppRoute } from "@shared/appRoutes";
import { otpSuccessDestination } from "@/pages/accountAccess";
import { guideNavigation } from "@/lib/guideNavigation";
import { GUIDE_BY_ID, type GuideId } from "@/lib/guideRegistry";
import { guideSteps, labLink, wastewaterUnit } from "@/lib/processLabLinks";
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
