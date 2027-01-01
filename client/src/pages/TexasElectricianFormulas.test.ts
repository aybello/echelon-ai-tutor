import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("wouter", async importOriginal => ({
  ...await importOriginal<typeof import("wouter")>(),
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => createElement("a", { href }, children),
}));
import { filterFormulas } from "@/components/ElectricianFormulaSheet";
import TexasElectricianFormulas, { TEXAS_FORMULA_CATEGORIES } from "./TexasElectricianFormulas";
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const formulas = TEXAS_FORMULA_CATEGORIES.flatMap(category => category.formulas);

/** Work out a printed arithmetic step, such as "6,000 × (208 ÷ 240)²". */
function evaluate(work: string): number {
  const expression = work.replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/²/g, "**2");
  expect(expression).toMatch(/^[\d\s.+\-*/()]+$/);
  return new Function(`return ${expression};`)() as number;
}
function printed(result: string) {
  const digits = result.replace(/,/g, "").match(/^\d+(\.\d+)?/)![0];
  return { value: Number(digits), decimals: digits.split(".")[1]?.length ?? 0 };
}

const R3 = 1.732;
/** The final answers, worked out here from the question text rather than from the page's own steps. */
const ANSWERS: Record<string, number> = {
  "Current of a single-phase load": 9000 / 240,
  "Power at a different voltage": (208 * 208) / ((240 * 240) / 6000),
  "Current of a three-phase load": 36000 / 480 / R3,
  "Three-phase power": 0.208 * 60 * R3 * 0.85,
  "Voltage drop, single phase": ((12.9 * 300 * 16) / 10380 / 240) * 100,
  "Voltage drop, three phase": ((R3 * 12.9 * 80 * 250) / 52620 / 480) * 100,
  "Wire size for a voltage-drop limit": (12.9 * 220 * 12) / 3.6,
  "Lighting and small-appliance demand": 3000 + 0.35 * (2 * 2100 + 4500 - 3000),
  "Number of lighting circuits": (2300 * 3) / 120 / 15,
  "Four or more fixed appliances": (7600 * 3) / 4,
  "Optional method for a house": 8000 + 0.4 * 20500,
  "Range over 12 kW": 8 + 8 * 0.15,
  "Service conductors for a house": 166,
  "Continuous and noncontinuous load": 57.5 + 30,
  "Ampacity with heat and bundling": 55 * 0.728,
  "Feeder taps": 100,
  "Feeder neutral of a house": (7200 + 5600 + 3500) / 240,
  "Full-load current of a transformer": 75000 / 208 / R3,
  "Turns ratio": 80 / 4,
  "Available fault current": (208.2 * 100) / 3.5,
  "Transformer overcurrent limits": (45000 / 480 / R3) * 1.25,
  "Motor circuit conductors": 52 + 13,
  "Motor breaker or fuse": 130,
  "Motor overload protection": 48 + 12,
  "Feeder for several motors": 65 + 21 + 11,
  "Motor speed and slip": (36 / 1200) * 100,
  "Box fill": (3 * 2 + 2 + 1 + 1) * 2.25,
  "Conduit fill": 0.1266 + 0.1098,
  "Pull and junction boxes": 18 + 2,
  "PVC expansion": 4 * 0.8 * 0.9,
  "Fixed electric space heating": (10000 / 240 + 3.5) * 1.25,
  "Air-conditioning compressor": 22 * 1.75,
  "Arc welder supply": 48 * 0.78,
  "Solar string current": 13.2 * 1.5625,
  "Solar string voltage in the cold": 8 * 47.5 * 1.12,
};

describe("Texas electrician formula sheet", () => {
  it("has eight groups and a unique name for every formula", () => {
    expect(TEXAS_FORMULA_CATEGORIES).toHaveLength(8);
    expect(new Set(formulas.map(formula => formula.name)).size).toBe(formulas.length);
    expect(formulas.map(formula => formula.name).sort()).toEqual(Object.keys(ANSWERS).sort());
  });

  it.each(formulas.map(formula => [formula.name, formula] as const))("recomputes the worked example: %s", (name, formula) => {
    for (const step of formula.example.steps) {
      const exact = evaluate(step.work);
      const { value, decimals } = printed(step.result);
      expect(Math.abs(exact - value), `${step.find} = ${step.work}`).toBeLessThanOrEqual(0.5 * 10 ** -decimals + 1e-9);
      expect(Boolean(step.rounded), `${step.find} rounding sign`).toBe(Math.abs(exact - value) > 1e-9);
    }
    const last = formula.example.steps.at(-1)!;
    expect(formula.example.answer).toContain(last.result);
    const { value, decimals } = printed(last.result);
    // One more unit in the last place, because a printed answer may carry a rounded first step.
    expect(Math.abs(ANSWERS[name] - value)).toBeLessThanOrEqual(10 ** -decimals + 1e-9);
  });

  it("keeps the numbers quoted in the mistakes right", () => {
    const mistake = (name: string) => formulas.find(formula => formula.name === name)!.mistake;
    expect(mistake("Current of a single-phase load")).toContain(`${9000 / 120} A`);
    expect(mistake("Current of a three-phase load")).toContain(`${36000 / 480} A`);
    expect(mistake("Three-phase power")).toContain(`${((208 * 60 * R3) / 1000).toFixed(1)} kVA`);
    expect(Math.round((2 / R3 - 1) * 100)).toBe(15);
    expect(mistake("Optional method for a house")).toContain((10000 + 0.4 * 18500).toLocaleString("en-US"));
    expect(mistake("Continuous and noncontinuous load")).toContain(`${76 * 1.25} A`);
    expect(mistake("Available fault current")).toContain(`${Math.round(208.2 / 3.5)} A`);
    expect(mistake("Motor overload protection")).toContain(`${52 * 1.25} A`);
  });

  it("uses US units and makes no claim about the code book", () => {
    const copy = renderToStaticMarkup(createElement(TexasElectricianFormulas));
    expect(copy).toContain(`${formulas.length} formulas in 8 groups`);
    expect(copy).not.toMatch(/ mm|metre|centimetre|practise|Red Seal|CSA|309A|Given in the exam|Remember this one|\u2014/);
    expect(copy).toContain("does not reproduce the code book or its tables");
    expect(copy).toContain("No formula sheet.");
  });

  it("finds a formula by its code section", () => {
    const names = filterFormulas(TEXAS_FORMULA_CATEGORIES, "430.22", "all", null).flatMap(category => category.formulas.map(formula => formula.name));
    expect(names).toEqual(["Motor circuit conductors"]);
  });
});
