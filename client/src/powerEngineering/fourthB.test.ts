import { describe, expect, it } from "vitest";
import { fourthBFormulas, fourthBNotes } from "./fourthB";

describe("Fourth Class Part B reference", () => {
  it("covers the 12 sections in order with a distinct worked example for each", () => {
    expect(fourthBNotes.map(note => note.code)).toEqual(
      Array.from({ length: 12 }, (_, index) => `B${index + 1}`)
    );
    const examples = new Set(fourthBNotes.map(note => note.example));
    expect(examples.size).toBe(fourthBNotes.length);
    for (const note of fourthBNotes) {
      expect(note.facts.length).toBeGreaterThan(0);
      for (const text of [
        note.title,
        note.goal,
        ...note.facts,
        note.example,
        note.mistake,
      ]) {
        expect(text.trim()).not.toBe("");
      }
    }
  });

  it("keeps gas turbine maintenance and refrigerant safety in scope", () => {
    const engines = fourthBNotes.find(note => note.code === "B7");
    const refrigeration = fourthBNotes.find(note => note.code === "B9");
    expect(engines?.facts.join(" ")).toMatch(/gas turbine maintenance/i);
    expect(refrigeration?.facts.join(" ")).toMatch(/CSA B52/);
    expect(refrigeration?.facts.join(" ")).toMatch(/leak response/i);
  });

  it("links each complete formula entry to its topic", () => {
    const topics = new Set(fourthBNotes.map(note => note.code));
    const titles = new Set(fourthBFormulas.map(entry => entry.title));
    expect(titles.size).toBe(fourthBFormulas.length);
    for (const entry of fourthBFormulas) {
      expect(topics.has(entry.code)).toBe(true);
      for (const text of [
        entry.title,
        entry.formula,
        entry.units,
        entry.example,
        entry.mistake,
      ]) {
        expect(text.trim()).not.toBe("");
      }
    }
  });

  // Recalculate worked illustrations with their own input values.
  it("keeps unit conversions and reference conditions consistent", () => {
    const example = (title: string) =>
      fourthBFormulas.find(entry => entry.title === title)?.example;
    const hydraulicKW = (1000 * 9.81 * 0.02 * 30) / 1000;
    expect(example("Hydraulic power and pump efficiency")).toContain(
      `${((100 * hydraulicKW) / 8).toFixed(1)}%`
    );
    const pressureRatio = (500 + 100) / (50 + 100);
    expect(example("Compressor pressure ratio")).toContain(
      `= ${pressureRatio}.`
    );
    const legForce = 6 / (2 * Math.sin(Math.PI / 6));
    expect(example("Ideal two-leg sling forces")).toContain(
      `= ${legForce.toFixed(0)} kN`
    );
    const volume = (24 * 1000) / 160;
    expect(example("Softener service volume")).toContain(`${volume} m³`);
    expect(example("Refrigerating effect and capacity")).toContain(
      `${0.3 * (350 - 190)} kW`
    );
    const totalPressure = -95 + (1.2 * 10 ** 2) / 2;
    expect(example("Static, velocity and total pressure")).toContain(
      `= −${Math.abs(totalPressure)} Pa`
    );
    const recovery = (100 * (13 - -5)) / (20 - -5);
    expect(example("Sensible heat recovery")).toContain(`${recovery}%`);
  });
});
