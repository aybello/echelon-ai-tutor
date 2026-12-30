import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COLL_STEPS } from "@/lib/collectionData";
import { DIST_STEPS } from "@/lib/distributionData";
import { STEPS } from "@/lib/processData";
import { WW_STEPS } from "@/lib/wastewaterData";
import CollectionMap from "./CollectionMap";
import DistributionMap from "./DistributionMap";
import ProcessMap from "./ProcessMap";
import SnakeProcessMap, { SNAKE_MIN_WIDTH, snakeCardWidth, snakeLabelLines } from "./SnakeProcessMap";
import WastewaterMap from "./WastewaterMap";

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};
const guides = [
  ["drinking water", STEPS, ProcessMap],
  ["wastewater", WW_STEPS, WastewaterMap],
  ["collection", COLL_STEPS, CollectionMap],
  ["distribution", DIST_STEPS, DistributionMap],
] as const;
const onPhone = () => vi.stubGlobal("window", { innerWidth: 390 });

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

describe("process step colours", () => {
  it.each(guides)("keeps every %s step colour readable as text, on its tint and behind a white number", (_name, steps) => {
    for (const step of steps) {
      expect(contrast(step.color, "#FFFFFF"), `${step.label} on white`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(step.color, step.bg), `${step.label} on its tint`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("process diagram", () => {
  it.each(guides)("draws every %s step as a labelled, keyboard-reachable button on a wide screen", (_name, steps, Map) => {
    const html = renderToStaticMarkup(createElement(Map, { onStepClick: () => {}, activeStepId: steps[1].id }));
    expect(html).toContain("<svg");
    expect(html.match(/role="button"/g)).toHaveLength(steps.length);
    expect(html.match(/tabindex="0"/g)).toHaveLength(steps.length);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    for (const step of steps) expect(html).toContain(`aria-label="${step.label.replace(/&/g, "&amp;")}"`);
    // No label in the drawing is smaller than 11px.
    const sizes = Array.from(html.matchAll(/font-size="([\d.]+)"/g), match => Number(match[1]));
    expect(sizes.length).toBeGreaterThan(steps.length * 3);
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(11);
  });

  it.each(guides)("lists every %s step as a real button on a phone, with what flows between them", (_name, steps, Map) => {
    onPhone();
    const html = renderToStaticMarkup(createElement(Map, { onStepClick: () => {}, activeStepId: steps[0].id }));
    expect(html).not.toContain("<svg class=\"snake-map__svg\"");
    expect(html.match(/<button type="button" class="snake-map__step"/g)).toHaveLength(steps.length);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
    expect(html.match(/class="snake-map__flow"/g)).toHaveLength(steps.length - 1);
    for (const step of steps) expect(html).toContain(`>${step.label.replace(/&/g, "&amp;")}</span>`);
  });

  it("joins a two-line connector label into one readable phrase on a phone", () => {
    onPhone();
    const html = renderToStaticMarkup(createElement(SnakeProcessMap, {
      steps: STEPS.slice(0, 2), pipeLabels: ["Raw water\n5–500 NTU"], outcome: "Safe drinking water",
      name: "Process map", onStepClick: () => {},
    }));
    expect(html).toContain("Raw water 5–500 NTU");
    expect(html).toContain("Safe drinking water");
    expect(html).toContain('role="group" aria-label="Process map"');
  });

  it("sizes the cards to the space and never draws the wide diagram narrower than it can be read", () => {
    expect(snakeCardWidth(SNAKE_MIN_WIDTH)).toBe(132);
    expect(snakeCardWidth(1200)).toBe(176);
    expect(snakeCardWidth(900)).toBeGreaterThan(132);
    expect(SNAKE_MIN_WIDTH).toBe(16 * 2 + 4 * 132 + 3 * 92);
  });

  it("splits only names too long for one line", () => {
    expect(snakeLabelLines("Coagulation")).toEqual(["Coagulation"]);
    expect(snakeLabelLines("Screening & Grit Removal")).toEqual(["Screening &", "Grit Removal"]);
    expect(snakeLabelLines("Secondary Clarification")).toEqual(["Secondary", "Clarification"]);
  });
});
