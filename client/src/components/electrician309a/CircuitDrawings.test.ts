import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CIRCUIT_DRAWINGS, CircuitDrawing, hasCircuitDrawing } from "./CircuitDrawings";

// Labels and test points promised to question writers. A question names these
// parts, so a drawing that drops or renames one breaks the question.
const SPEC: Record<string, { labels: string[]; points?: number }> = {
  E01: { labels: ["L1", "Stop", "PB1", "Start", "PB2", "M-1", "M", "OL", "N"], points: 5 },
  E02: { labels: ["L1", "Stop", "PB1", "FWD", "PB2", "F-1", "R-2", "F", "REV", "PB3", "R-1", "F-2", "R", "OL", "N"], points: 6 },
  E03: { labels: ["L1", "L2", "L3", "F", "R", "T1", "T2", "T3", "OL", "M"] },
  E04: { labels: ["Panel", "120 V", "Hot", "S1", "S2", "A", "B", "Switch leg", "LT", "Neutral"] },
  E05: { labels: ["Panel", "Hot", "S1", "S2", "S3", "A", "B", "C", "D", "Switch leg", "LT", "Neutral"] },
  E06: { labels: ["X1", "X0", "X2", "Load A", "Load B", "Load C", "Neutral", "Panel"], points: 1 },
  E07: { labels: ["H1", "H2", "H3", "X1", "X2", "X3", "X0", "System bonding jumper", "Case", "Grounding", "conductor", "Electrode", "N"] },
  E08: { labels: ["Wye", "Delta", "connection", "1", "2", "3", "4", "5", "6"] },
  E09: { labels: ["High-voltage connection", "Low-voltage connection", "1", "2", "3", "4", "5", "6", "7", "8", "9"] },
  E10: { labels: ["Supply", "transformer", "Hot", "Neutral", "Service box", "Bond", "CB", "Motor frame", "F", "Bonding conductor", "G"] },
  E11: { labels: ["L1", "L2", "L3", "Rectifier", "DC bus", "C", "DC+", "DC-", "Inverter", "T1", "T2", "T3", "M", "Keypad and control terminals"] },
  E12: { labels: ["Control", "panel", "+", "-", "SD1", "SD2", "MS1", "EOL"], points: 2 },
  E13: { labels: ["24 V DC", "Input module I", "PB", "I0", "PX", "I1", "Output module Q", "Q0", "120 V", "M", "Contactor coil", "Q1", "SV"] },
  E14: { labels: ["Utility supply", "M", "CT", "Meter", "600 V bus", "F1", "MCC", "F2", "600-208Y/120 V", "T1", "208 V", "P", "LP", "B1"] },
  E15: { labels: ["S1", "S2", "String", "fuses", "Combiner", "DC", "disconnect", "Inverter", "AC", "Back-fed", "breaker", "Service panel", "Utility meter"] },
  E16: { labels: ["Normal input", "Rectifier-", "charger", "DC bus", "Battery", "Inverter", "Critical", "load", "Static bypass switch", "Bypass input", "MBP"] },
  E17: { labels: ["L", "N", "Run", "Start", "winding", "C", "CS"], points: 1 },
  E18: { labels: ["120/24 V", "R", "C", "Thermostat", "W", "Y", "G", "HR", "CC", "HPS", "FR", "Outdoor unit"] },
  E19: { labels: ["24 V DC", "TX", "Controller input", "RL", "250 ohm"], points: 2 },
  E20: { labels: ["D", "L", "A", "Obstruction"] },
  E21: { labels: ["kW", "kvar", "kVA"] },
  E22: { labels: ["L1", "L2", "L3", "1M", "2M", "S", "1", "2", "3", "4", "5", "6"] },
};

const decode = (text: string) => text.replaceAll("&amp;", "&").replaceAll("&#x27;", "'");
const render = (id: string, compact = false) => renderToStaticMarkup(createElement(CircuitDrawing, { id, compact }));

describe("Electrician 309A circuit drawings", () => {
  it("offers exactly E01 to E22 and nothing for an unknown id", () => {
    expect(CIRCUIT_DRAWINGS.map(drawing => drawing.id)).toEqual(Object.keys(SPEC));
    expect(CIRCUIT_DRAWINGS).toHaveLength(22);
    for (const { id } of CIRCUIT_DRAWINGS) expect(hasCircuitDrawing(id)).toBe(true);
    for (const id of ["E00", "E23", "309A-D01", "", null, undefined]) expect(hasCircuitDrawing(id)).toBe(false);
    expect(render("E23")).toBe("");
  });

  for (const [id, { labels, points = 0 }] of Object.entries(SPEC)) {
    it(`${id} has its labels, test points, title and description`, () => {
      const { title, description } = CIRCUIT_DRAWINGS.find(drawing => drawing.id === id)!;
      const markup = render(id);
      const drawn = [...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(match => decode(match[1]));
      for (const label of labels) expect(drawn, `${id} label`).toContain(label);
      expect([...markup.matchAll(/data-test-point="(\d+)"/g)].map(match => +match[1]).sort()).toEqual(
        Array.from({ length: points }, (_, index) => index + 1));

      expect(title.length).toBeGreaterThan(5);
      expect(description.length).toBeGreaterThan(150);
      // A numbered point must be findable without seeing the drawing.
      for (let point = 1; point <= points; point++) expect(description.toLowerCase()).toContain(`test point ${point}`);
      // Every part code in the drawing is named in the description.
      for (const label of labels.filter(text => /^(?=.*[A-Z])(?=.*\d)[A-Z0-9-]+$/.test(text))) expect(description).toContain(label);
      // The description states connections. It never diagnoses or advises.
      expect(description).not.toMatch(/\b(because|therefore|so that|will|would|should|welded|stuck|trips?|correct|wrong|answer)\b/i);

      // The image takes its name and description from text on the page.
      const figure = decode(markup);
      const names = /role="img" aria-labelledby="([^"]+)" aria-describedby="([^"]+)"/.exec(figure)!;
      expect(figure).toContain(`id="${names[1]}"`);
      expect(figure).toContain(`<p id="${names[2]}" lang="en" class="circuit-drawing-hidden">${description}</p>`);
      expect(figure).toContain(`role="region" aria-label="Circuit drawing: ${title}"`);
      expect(decode(render(id, true))).toContain(description);
    });
  }

  it("feeds E22 delta contactor 2M from the supply ahead of line contactor 1M", () => {
    const markup = render("E22");
    const wires = [...markup.matchAll(/class="cd-line" points="([^"]+)"/g)]
      .map(match => match[1].split(" ").map(point => point.split(",").map(Number)));
    const columns = [30, 70, 110];
    // Each pole of 2M leaves a supply line above 1M (y 116) and lands below the windings (y 222).
    const poles = wires.filter(wire => wire.some(([x]) => x > 150)).map(wire => {
      const [from, to] = [wire[0], wire.at(-1)!];
      expect(from[1]).toBeLessThan(116);
      expect(to[1]).toBeGreaterThan(222);
      return [`L${columns.indexOf(from[0]) + 1}`, columns.indexOf(to[0]) + 4];
    }).sort();
    expect(poles).toEqual([["L1", 6], ["L2", 4], ["L3", 5]]);
    expect(CIRCUIT_DRAWINGS.find(drawing => drawing.id === "E22")!.description).toContain("ahead of 1M");
  });

  it("draws E17 switch CS as a closed blade, not as plain wire between two terminals", () => {
    // The blade leaves the first terminal at a slant and ends past and beside the second one.
    const [, x, y] = /translate\(206 64\) rotate\(90\)[\s\S]*?d="M-14,0L(-?\d+),(-?\d+)"/.exec(render("E17"))!;
    expect(+x).toBeGreaterThan(14);
    expect(Math.abs(+y)).toBeGreaterThanOrEqual(5);
    // At the second terminal (radius 3.5, 2px line) the blade still touches it.
    expect(Math.abs(+y) * 28 / (+x + 14)).toBeLessThan(5.5);
  });

  it("joins the E07 case to X0 through the bonding jumper only", () => {
    const markup = render("E07");
    const bottom = 28 + 206;
    expect(markup).toContain(`class="cd-dash" x="6" y="28" width="268" height="206"`);
    const onCase = [...markup.matchAll(/class="cd-solid" cx="(\d+)" cy="(\d+)"/g)].filter(match => +match[2] === bottom || +match[1] === 274);
    expect(onCase.map(match => +match[1])).toEqual([168]);
    // The outline is broken where the grounding conductor and N pass through it.
    expect(markup).toMatch(/class="cd-gap" x="190" y="228" width="20"/);
    expect(markup).toMatch(/class="cd-gap" x="268" y="187" width="12"/);
  });

  it("measures E20 offset D between conduit centre lines", () => {
    const markup = render("E20");
    expect(markup).toContain('class="cd-dash" points="86,178 216,103 326,103"');
    expect(markup).toContain('translate(312 103) rotate(-90)');
    expect(markup).toContain('translate(312 178) rotate(90)');
  });
});
