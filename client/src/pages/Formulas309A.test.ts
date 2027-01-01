import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("wouter", async importOriginal => ({
  ...await importOriginal<typeof import("wouter")>(),
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => createElement("a", { href }, children),
}));
import { Router } from "wouter";
import { SiteLanguageProvider } from "@/lib/siteLanguage";
import Formulas309A, { FORMULA_309A_CATEGORIES, filterFormulas309A } from "./Formulas309A";
beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

const formulas = FORMULA_309A_CATEGORIES.flatMap(category => category.formulas);
const named = (name: string) => formulas.find(formula => formula.name === name)!;
const render = () => renderToStaticMarkup(createElement(Formulas309A));

/** Every entry on the sheet published at red-seal.ca, read January 1, 2027. */
const OFFICIAL_ENTRIES = [
  "Current", "Frequency", "Kilovolt-amperes", "Line current (I phase × √3)", "Line current (VA ÷ E line × √3)", "Line voltage",
  "Power (I² × R)", "Power (E × I)", "Power (E² ÷ R)", "Power factor", "Resistance", "Short-circuit current", "Three-phase power",
  "Total power (line values)", "Total power (phase values)", "Turn ratio", "Volt-amperes (line values)", "Volt-amperes (phase values)", "Watts",
];

/** Work out a printed arithmetic step, such as "√(20² + 21²)". */
function evaluate(work: string): number {
  const expression = work.replace(/,/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-")
    .replace(/²/g, "**2").replace(/√/g, "Math.sqrt");
  expect(expression.replace(/Math\.sqrt/g, "")).toMatch(/^[\d\s.+\-*/()]+$/);
  return new Function(`return ${expression};`)() as number;
}
function printed(result: string) {
  const digits = result.replace(/,/g, "").match(/^−?\d+(\.\d+)?/)![0].replace("−", "-");
  return { value: Number(digits), decimals: digits.split(".")[1]?.length ?? 0 };
}

/** The final answers, worked out here from the question text rather than from the page's own steps. */
const ANSWERS: Record<string, number> = {
  "Current from voltage and resistance": 240 / 19.2,
  "Voltage from current and resistance": 22 * 0.35,
  "Power from voltage and current": 120 * 11.5,
  "Power lost in a resistance": 40 * 40 * 0.08,
  "Power and resistance from voltage": 2500 * (208 / 240) ** 2,
  "Resistances in series": 120 / (15 + 27 + 33),
  "Resistances in parallel": 72 / (3 + 2 + 1),
  "Power factor": 18.4 / 23,
  "Inductive reactance": 2 * 3.14 * 60 * 0.15,
  "Capacitive reactance": 1e6 / (2 * 3.14 * 60 * 45),
  "Impedance of a series circuit": Math.hypot(20, 21),
  "Reactive power": 60 * Math.sin(Math.acos(48 / 60)),
  "Line voltage in a wye system": 347 * 1.73,
  "Line current in a delta system": 26 * 1.73,
  "Three-phase volt-amperes": 208 * 48 * 1.73,
  "Three-phase kilovolt-amperes": 0.6 * 72 * 1.73,
  "Three-phase power from line values": 0.6 * 32 * 1.73 * 0.85,
  "Three-phase power from phase values": 0.347 * 15 * 0.9 * 3,
  "Turns ratio": (30 * 120) / 600,
  "Full-load line current from VA": 45000 / 208 / 1.73,
  "Available short-circuit current": (180 * 100) / 4.5,
  "Frequency, poles and synchronous speed": (60 * 60) / (8 / 2),
  "Percent slip": (1 - 1152 / 1200) * 100,
  "Horsepower to watts": 15 * 746,
  "Motor efficiency": ((7.5 * 746) / 6300) * 100,
  "Voltage drop, single-phase or DC": (((65 * 2) / 1000) * 3.3 * 18 * 100) / 240,
  "Voltage drop, three-phase": 1.73 * 60 * 0.65 * 0.09,
  "Distance between offset bends": 180 * 2.61,
  "Shrink in an offset": 250 * 0.27,
  "Reading a 4 to 20 mA signal": ((13.6 - 4) / 16) * 120 - 20,
  "Cold-weather voltage of a solar string": 12 * 41.5 * 1.14,
  "Battery run time": (200 * 48 * 0.8 * 0.9) / 1200,
};

describe("Electrician 309A formula content", () => {
  it("covers the ten agreed groups with 28 to 32 uniquely named formulas", () => {
    expect(FORMULA_309A_CATEGORIES.map(category => category.label)).toEqual([
      "Ohm's law and power", "Series and parallel", "AC and power factor", "Three-phase", "Transformers", "Motors",
      "Voltage drop and conductors", "Raceway bending", "Control and signalling", "Generation and storage",
    ]);
    expect(formulas.length).toBeGreaterThanOrEqual(28);
    expect(formulas.length).toBeLessThanOrEqual(32);
    expect(new Set(formulas.map(formula => formula.name)).size).toBe(formulas.length);
  });

  it("places every official sheet entry on exactly one card", () => {
    expect(formulas.flatMap(formula => formula.official).sort()).toEqual([...OFFICIAL_ENTRIES].sort());
  });

  it("marks the calculations missing from the official sheet as ones to remember", () => {
    for (const name of [
      "Voltage from current and resistance", "Resistances in series", "Resistances in parallel", "Inductive reactance",
      "Impedance of a series circuit", "Percent slip", "Motor efficiency", "Voltage drop, single-phase or DC",
      "Voltage drop, three-phase", "Distance between offset bends",
    ]) expect(named(name).official, name).toEqual([]);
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
    expect(ANSWERS[name], "add an independent answer").toBeDefined();
    expect(Math.abs(ANSWERS[name] - value)).toBeLessThanOrEqual(0.5 * 10 ** -decimals + 1e-9);
  });

  it("keeps the numbers quoted in the mistakes and traps right", () => {
    expect(named("Impedance of a series circuit").mistake).toContain(`${20 + 21} Ω`);
    expect(named("Reactive power").mistake).toContain(`gives ${60 - 48} here`);
    expect(named("Full-load line current from VA").mistake).toContain(`about ${Math.round(45000 / (600 * 1.73))} A`);
    expect(named("Available short-circuit current").mistake).toContain(`${180 / 4.5} A`);
    expect(named("Cold-weather voltage of a solar string").mistake).toContain(`${12 * 41.5} V`);
    expect(named("Battery run time").mistake).toContain(`${(200 * 48) / 1200} hours`);
    for (const [angle, factor] of [[22.5, 2.61], [30, 2.0], [45, 1.41], [60, 1.15]]) {
      expect(Number((1 / Math.sin((angle * Math.PI) / 180)).toFixed(2))).toBe(factor);
      expect(named("Distance between offset bends").variables[2].desc).toContain(`${factor.toFixed(2)} for ${angle}°`);
    }
    for (const [angle, factor] of [[22.5, 0.2], [30, 0.27], [45, 0.41]]) {
      expect(Number(Math.tan((angle * Math.PI) / 360).toFixed(2))).toBe(factor);
      expect(named("Shrink in an offset").variables[2].desc).toContain(`${factor.toFixed(2)} for ${angle}°`);
    }
  });

  it("gives every card symbols, a use, a question and a mistake, and cites no Code rule numbers", () => {
    for (const formula of formulas) {
      expect(formula.variables.length, formula.name).toBeGreaterThan(0);
      for (const text of [formula.when, formula.example.problem, formula.mistake]) expect(text.length, formula.name).toBeGreaterThan(30);
      expect(JSON.stringify(formula)).not.toMatch(/\bRule \d|\bTable \d|\bSection \d/);
    }
  });
});

describe("Electrician 309A formula search", () => {
  const names = (...args: Parameters<typeof filterFormulas309A>) => filterFormulas309A(...args).flatMap(category => category.formulas.map(formula => formula.name));

  it("finds formulas by symbol, typed shorthand and topic", () => {
    expect(names("E=I*R", "all", null)).toContain("Voltage from current and resistance");
    expect(names("%z", "all", null)).toEqual(["Available short-circuit current"]);
    expect(names("raceway", "all", null)).toEqual(["Distance between offset bends", "Shrink in an offset"]);
    expect(names("chlorine", "all", null)).toEqual([]);
  });

  it("splits the sheet into given and remembered formulas with none lost", () => {
    const supplied = names("", "supplied", null);
    const remember = names("", "remember", null);
    expect(supplied.length + remember.length).toBe(formulas.length);
    expect(supplied).toContain("Turns ratio");
    expect(remember).toContain("Percent slip");
    expect(names("", "remember", "transformers")).toEqual([]);
  });
});

describe("rendered Electrician 309A formula sheet", () => {
  it("explains both traps and links to the official sheet and the course", () => {
    const html = render();
    expect(html).toContain("Kilovolt-amperes needs dividing by 1,000.");
    expect(html).toContain("Percent impedance goes in as a decimal.");
    expect(html.match(/Trap on the official sheet:/g)).toHaveLength(2);
    expect(html).toContain('href="https://red-seal.ca/eng/trades/constelectric/exam-information.shtml"');
    expect(html).toContain('href="https://red-seal.ca/_conf/assets/custom/docms/const-elect/formulas.pdf"');
    expect(html).toContain('href="/electrician-309a"');
    expect(html).toContain('href="/electrician-309a-mock"');
  });

  it("prints the status, working and answer on each card and states the course limits", () => {
    const html = render();
    const supplied = formulas.filter(formula => formula.official!.length > 0).length;
    expect(html.match(/>Given in the exam</g)).toHaveLength(supplied);
    expect(html.match(/>Remember this one</g)).toHaveLength(formulas.length - supplied);
    expect(html.match(/Common mistake:/g)).toHaveLength(formulas.length);
    expect(html).toContain("I short circuit = 180 ÷ 0.045 = 4,000 A");
    expect(html).toContain("kVA = 74,736 ÷ 1,000 ≈ 74.7 kVA");
    expect(html).toContain("not affiliated with the Red Seal Program, any apprenticeship authority or");
    expect(html).toContain("does not reproduce Canadian Electrical Code rules or tables");
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  it("shows French controls around English course content", () => {
    const page = createElement(SiteLanguageProvider, { initial: "fr", children: createElement(Formulas309A) });
    const html = renderToStaticMarkup(createElement(Router, { ssrPath: "/electrician-309a-formulas", children: page }));
    expect(html).toContain("Formules pour l&#x27;électricien 309A");
    expect(html).toContain("Le contenu est en anglais.");
    expect(html).toContain('lang="en"');
    expect(html).not.toContain("Showing ");
  });
});
