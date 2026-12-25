import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  overrides: new Map<unknown, unknown>(),
  index: 0,
  indexed: new Map<number, unknown>(),
}));
vi.mock("react", async original => {
  const actual: any = await original();
  return {
    ...actual,
    useState: (initial: any) => {
      const value = typeof initial === "function" ? initial() : initial;
      const index = state.index++;
      return actual.useState(
        state.indexed.has(index)
          ? state.indexed.get(index)
          : state.overrides.has(value)
            ? state.overrides.get(value)
            : value
      );
    },
  };
});
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("@/components/GuideNav", () => ({ default: () => null }));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: () => {} }));
vi.mock("@/hooks/useGuideProgress", () => ({ getGuideResumeStep: () => null }));
import { Calculators } from "@/components/dosing/Calculators";
import type { Chemical } from "@shared/dosing";
const renderCalculator = (chemical: Chemical) =>
  renderToStaticMarkup(createElement(Calculators, { chemical }));
import { LabCalculators } from "./Lab";
const renderLab = () => renderToStaticMarkup(createElement(LabCalculators));
beforeEach(() => {
  vi.stubGlobal("React", React);
  state.overrides.clear();
  state.indexed.clear();
  state.index = 0;
});
describe("actual public calculator regression", () => {
  it("blank RPD is incomplete, not a failed sample", () => {
    state.overrides.set("12.5", "");
    const html = renderLab();
    expect(html).toContain('role="status"');
    expect(html).not.toContain("Re-sample required");
    expect(html).toContain('aria-label="Sample Result"');
    expect(html).toContain("at least one must be greater than zero");
    expect(html).not.toContain("Final DO");
  });
  it("a large RPD is outside an example limit, without mandatory resampling", () => {
    state.overrides.set("13.1", "37.5");
    const html = renderLab();
    expect(html).toContain("100.0%");
    expect(html).toContain("Above the example limit");
    expect(html).not.toMatch(/Re-sample required|PASS|FAIL/);
    expect(html).toContain('aria-pressed="true"');
  });
  it("recovery outside an example range does not diagnose the cause", () => {
    state.overrides.set("rpd", "recovery");
    state.overrides.set("14.8", "12.7");
    const html = renderLab();
    expect(html).toContain("50.0%");
    expect(html).toContain("Outside the example range");
    expect(html).not.toMatch(/indicates matrix interference|PASS|FAIL/);
  });
  it("a blank spike addition cannot produce recovery feedback", () => {
    state.overrides.set("rpd", "recovery");
    state.overrides.set("5.0", "");
    const html = renderLab();
    expect(html).toContain("spike-added value greater than zero");
    expect(html).not.toMatch(/Within the example range|Outside the example range/);
  });
  it.each(["", "9"])("invalid BOD does not claim compliance: %s", finalDO => {
    state.overrides.set("rpd", "bod");
    state.overrides.set("3.2", finalDO);
    const html = renderLab();
    expect(html).toContain('role="status"');
    expect(html).not.toContain("Low BOD");
    expect(html).not.toContain("meets typical");
  });
  it.each([
    ["8.5", "20", "0.0"],
    ["8", "20", "10.0"],
    ["7.25", "20", "25.0"],
    ["3.2", "20", "106.0"],
    ["3.2", "40", "212.0"],
  ])(
    "BOD arithmetic %s/%s is not an analytical or compliance result",
    (finalDO, factor, expected) => {
      state.overrides.set("rpd", "bod");
      state.overrides.set("3.2", finalDO);
      state.overrides.set("20", factor);
      const html = renderLab();
      expect(html).toContain(`${expected} mg/L`);
      expect(html).toContain("Educational BOD₅ arithmetic estimate");
      expect(html).toContain(
        "not a valid analytical BOD₅ result or a compliance determination"
      );
      expect(html).toContain("blank/seed corrections");
      expect(html).not.toMatch(
        /Low BOD|Moderate BOD|High BOD|meets typical|may not meet|PASS|FAIL/
      );
      expect(html).not.toContain("O. Reg. 129/04");
    }
  );
  it("zero final dilution volume cannot render Infinity", () => {
    state.overrides.set("rpd", "dilution");
    state.indexed.set(8, "0"); // V₂ shares its default value with C₁.
    const html = renderLab();
    expect(html).not.toContain("Infinity");
    expect(html).toContain('role="status"');
    expect(html).toContain("final volume at least as large as initial volume");
    expect(html).not.toContain("Final DO");
  });
  it.each(["", "0", "-1"])(
    "polymer rejects missing/invalid concentration %s",
    concentration => {
      state.indexed.set(3, concentration);
      const html = renderCalculator("polymer");
      expect(html).toContain('role="status"');
      expect(html).not.toContain("1000 L/day");
      expect(html).not.toContain("metering pump");
    }
  );
  it("lime removes the inert pH control and explains its unchanged fixed target", () => {
    const html = renderCalculator("lime");
    expect(html).not.toContain("Target pH");
    expect(html).toContain("fixed target of 100 mg/L");
    expect(html).toContain("124.44 kg/day");
    expect(html).toContain("12.44 mg/L");
    expect(html).not.toContain("164.44 kg/day");
    expect(html).toContain("56/100 = 0.56");
    expect(html).toContain("× 0.56 ÷ (CaO purity % / 100)");
    expect(html).toContain(
      "https://www.mrwa.com/wp-content/uploads/2021/04/16-Lime-Softening.pdf#page=6"
    );
    expect(html).toContain(
      "Educational estimate only — not a complete softening demand"
    );
    expect(html).toContain('for="lime-purity"');
    expect(html).toContain('id="lime-purity"');
  });
  it("lime at or above target does not issue a dosing instruction", () => {
    state.overrides.set("80", "120");
    const html = renderCalculator("lime");
    expect(html).toContain(
      "No alkalinity deficit in this educational estimate"
    );
    expect(html).not.toContain("no lime addition required");
    expect(html).not.toContain("124.44 kg/day");
  });
  it.each([
    ["naf", "13.33 kg/day", "9.26 g/min"],
    ["fsa", "9.88 kg/day", "6.86 g/min"],
  ])(
    "dry fluoride %s renders mass units, never pump volume",
    (chemical, mass, feed) => {
      state.overrides.set("hfs", chemical);
      const html = renderCalculator("fluoride");
      expect(html).toContain(mass);
      expect(html).toContain(feed);
      expect(html).toContain("Dry Product Feed Rate");
      expect(html).toContain("elemental F by product mass");
      expect(html).not.toContain("mL/min");
      expect(html).not.toContain("metering pump");
    }
  );
  it("liquid fluoride retains 23% F and liquid volume feed units", () => {
    const html = renderCalculator("fluoride");
    expect(html).toContain("Hydrofluosilicic Acid (23% F)");
    expect(html).toContain("not 23% H₂SiF₆");
    expect(html).toContain("21.38 L/day");
    expect(html).toContain("14.85 mL/min");
    expect(html).toContain("Solution Feed Rate");
    expect(html).not.toContain("Dry Product Feed Rate");
  });
  it("invalid dry fluoride cannot display a finite feed result", () => {
    state.overrides.set("hfs", "naf");
    state.overrides.set("10000", "");
    const html = renderCalculator("fluoride");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("9.26 g/min");
    expect(html).not.toContain("NaN");
    expect(html).not.toContain("Infinity");
  });
  it("changing irrelevant granular purity never changes liquid feed math", () => {
    state.overrides.set("granular", "liquid");
    state.overrides.set("65", "30");
    const html = renderCalculator("chlorine");
    expect(html).toContain("166.67 L/day");
    expect(html).toContain("115.74 mL/min");
    expect(html).not.toContain("555.56");
  });

  it("uses liquid alum density to convert dry mass to volume", () => {
    const html = renderCalculator("alum");
    expect(html).toContain("300 kg/day");
    expect(html).toContain("469.92 L/day");
    expect(html).toContain("1.33 kg/L");
    expect(html).toContain("15 mg/L");
    expect(html).toContain("132 kg dry/day");
  });
  it("distinguishes a zero fluoride increment from invalid data", () => {
    state.overrides.set("0.1", "0.8");
    const html = renderCalculator("fluoride");
    expect(html).toContain("The calculated increase is 0 mg/L F⁻.");
    expect(html).not.toContain("Solution Feed Rate");
    expect(html).not.toContain("21.38 L/day");
  });
});
