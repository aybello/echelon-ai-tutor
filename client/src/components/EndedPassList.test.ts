import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readPricingSelection } from "@shared/funnelNavigation";
import { sharedUSCourses } from "@shared/usExamRouting";
import { readUSStudyContext } from "@shared/usStudyContext";
import { EndedPassList } from "./EndedPassList";

const US = "www.echelonpass.com:443";
const CA = "echeloninstitute.ca";
afterEach(() => vi.unstubAllGlobals());

function renewal(site: string, productKey: string) {
  vi.stubGlobal("React", React);
  vi.stubGlobal("window", { location: { host: site } });
  const html = renderToStaticMarkup(React.createElement(EndedPassList, {
    passes: [{ productKey, endsAt: "2026-06-15T12:00:00Z", state: "ended" }],
  }));
  const link = html.match(/<a class="ended-passes-action" href="([^"]+)">([^<]+)<\/a>/);
  expect(link, html).toBeTruthy();
  const url = new URL(link![1].replaceAll("&amp;", "&"), "https://site.test");
  return { url, label: link![2] };
}

describe("renewing an ended pass", () => {
  const shared = sharedUSCourses().filter(course => course.examFamily === "western");

  // These passes are sold in both countries. The button's price and the page it opens must agree.
  it.each(shared)("opens the catalogue that charges the price on the button for $courseKey", ({ courseKey }) => {
    for (const [site, currency, us] of [[US, "US$", true], [CA, "CA$", false]] as const) {
      const { url, label } = renewal(site, courseKey);
      expect(label).toContain(`Renew for 12 months · ${currency}`);
      expect(url.pathname).toBe("/pricing");
      expect(readUSStudyContext(url.search.slice(1)).isUS).toBe(us);
      expect(readPricingSelection(url.search.slice(1)).requestedProductKey).toBe(courseKey);
    }
  });

  it("keeps an Ontario pass on the Canadian page, on either site", () => {
    for (const site of [US, CA]) {
      const { url, label } = renewal(site, "oit");
      expect(label).toContain("CA$");
      expect(url.searchParams.get("province")).toBe("ON");
      expect(url.searchParams.has("country")).toBe(false);
    }
  });

  it("sends a US state pass to its own course card, on either site", () => {
    for (const site of [US, CA]) {
      const { url, label } = renewal(site, "fl-water-treatment-c");
      expect(label).toContain("US$");
      expect(url.pathname + url.hash).toBe("/us/courses#course-prices");
      expect(url.searchParams.get("usProduct")).toBe("fl-water-treatment-c");
    }
  });
});
