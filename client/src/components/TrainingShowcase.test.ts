import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import TrainingShowcase from "./TrainingShowcase";
import { TRAINING_EXAMPLES } from "@/lib/trainingExamples";
import { countryEntry, isEmployerPath } from "@shared/sitePolicy";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());
const render = (compact = false) => renderToStaticMarkup(createElement(TrainingShowcase, { compact }));

describe("finished training showcase", () => {
  it("makes custom equipment assembly and training support explicit on both surfaces", () => {
    for (const html of [render(true), render()]) {
      expect(html).toContain("Need to show how your equipment is built?");
      expect(html).toContain("3D equipment models");
      expect(html).toContain("animated assembly");
      expect(html).toContain("cutaways");
      expect(html).toContain("Discuss your equipment project");
    }
    const landing = readFileSync("client/src/pages/Landing.tsx", "utf8");
    expect(landing).toMatch(/<details\s+open\s+className="homepage-disclosure homepage-tours"/);
  });

  it("shows both Peel examples on home and all four finished examples on Partnerships", () => {
    const compact = render(true), full = render();
    expect(compact.match(/<video\b/g)).toHaveLength(2);
    expect(full.match(/<video\b/g)).toHaveLength(4);
    expect(compact).not.toContain("R.C. Harris");
    expect(compact).not.toContain("Dewatering centrifuge");
    for (const title of ["Arthur P. Kennedy", "Peel Region Wastewater Treatment"]) {
      expect(compact).toContain(title);
      expect(full).toContain(title);
    }
    expect(full).toContain("R.C. Harris");
    expect(full).toContain("Dewatering centrifuge");
  });

  it("links the homepage and Partnerships to a separate public plant gallery", () => {
    const playlist = renderToStaticMarkup(createElement(TrainingShowcase, { playlist: true }));
    for (const html of [render(true), playlist]) {
      expect(html.match(/href="\/plant-tours"/g)).toHaveLength(1);
      expect(html).toContain("Explore 22 Canadian plant tours");
      expect(html).toContain("10 provinces · English narration");
    }
    expect(isEmployerPath("/plant-tours")).toBe(false);
  });

  it("uses native, inline, user-controlled video without auto-download or autoplay", () => {
    const html = render();
    expect(html.match(/controls=""/g)).toHaveLength(4);
    expect(html.match(/playsInline=""/g)).toHaveLength(4);
    expect(html.match(/crossorigin="anonymous"/gi)).toHaveLength(4);
    expect(html.match(/preload="none"/g)).toHaveLength(4);
    expect(html).not.toMatch(/autoplay|autoPlay|<iframe/);
    expect(html.match(/kind="captions"/g)).toHaveLength(4);
    expect(html.match(/srcLang="en"/g)).toHaveLength(4);
    expect(html).not.toContain('default=""');
  });

  it("keeps durable managed media, unique identities and measured video durations", () => {
    expect(new Set(TRAINING_EXAMPLES.map(item => item.id)).size).toBe(4);
    for (const item of TRAINING_EXAMPLES) {
      for (const field of [item.videoSrc, item.posterSrc, item.captionsSrc]) {
        expect(field).toMatch(/^\/manus-storage\/public\/[\w.-]+$/);
        expect(field).not.toMatch(/computer|localhost|127\.0\.0\.1|pending|-FINAL\./i);
        // Reject the retired Peel water video, poster and captions by upload suffix.
        expect(field).not.toMatch(/_(?:56c06889|a87c2fde|d530f8e3)\./);
      }
    }
    expect(TRAINING_EXAMPLES.map(item => item.durationLabel)).toEqual(["3:15", "3:17", "2:58", "3:56"]);
  });

  it("routes employer interest into the existing partnership contact form, never individual pricing", () => {
    expect(render(true)).toContain('href="/partnerships#contact"');
    expect(render(true)).toContain('href="/partnerships#training-examples"');
    expect(render()).toContain('href="#contact"');
    expect(render()).not.toMatch(/href="\/pricing|Individual Exam Pass|individual plan/i);
    expect(render()).toContain("Not commissioned or endorsed");
    expect(render()).toContain("not operating procedures");
  });

  it("keeps production model names and settings out of public copy and media filenames", () => {
    expect(JSON.stringify(TRAINING_EXAMPLES)).not.toMatch(/astra|openai|gpt|6_3|63max|63high|FINAL/i);
    expect(render()).not.toMatch(/astra|openai|gpt|reasoning effort/i);
  });

  it("mounts the component on both discovery surfaces and protects employer navigation", () => {
    const read = (file: string) => readFileSync(file, "utf8");
    expect(read("client/src/pages/Landing.tsx")).toContain("<TrainingShowcase compact");
    expect(read("client/src/pages/Partnerships.tsx")).toContain("<TrainingShowcase");
    const nav = read("client/src/components/SiteNav.tsx");
    // Regional navigation now delegates path classification to the shared boundary policy.
    expect(nav).toContain("const isEmployerRoute = isEmployerPath(currentPath)");
    expect(nav).toContain('const teamsHref = regionalUS ? "/us/teams" : "/teams"');
    expect(nav).toContain('const dashboardHref = isEmployerRoute ? "/team"');
    expect(nav).toMatch(/isEmployerRoute\s*\?\s*<Link href=\{teamsHref\}[^>]*>\{t\("Team training"\)\}<\/Link>/);
    expect(nav).toMatch(/!isEmployerRoute\s*&&\s*<PricingLink\b[^>]*className="echelon-mobile-pricing-link"/);
    expect(nav).toMatch(/!isEmployerRoute\s*&&\s*<PricingLink\b[^>]*className=\{`echelon-pricing-link/);
    expect(nav).toMatch(/!isEmployerRoute\s*&&\s*showCoursesMenu\s*&&\s*<div className="echelon-mobile-resources">\s*<span>\{t\("Course options"\)\}<\/span>/);
    expect(nav).toContain('countryEntry(onUSHost ? "CA" : "US", isEmployerRoute)');
  });

  it.each(["/partnerships", "/partnerships#contact", "/teams", "/team/login", "/us/teams", "/US/TEAMS/?state=TX", "/course-pass/claim"])("keeps %s in the employer funnel across regions", path => {
    expect(isEmployerPath(path)).toBe(true);
    expect(countryEntry("US", isEmployerPath(path))).toBe("https://echelonpass.com/us/teams");
    expect(countryEntry("CA", isEmployerPath(path))).toBe("https://echeloninstitute.ca/partnerships");
  });

  it.each(["/partnerships-extra", "/teamwork", "/us/teams-extra", "/pricing"])("does not misclassify the individual route %s as employer traffic", path => {
    expect(isEmployerPath(path)).toBe(false);
  });
});
