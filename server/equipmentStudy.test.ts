import { describe, expect, it } from "vitest";
import { equipmentChecks } from "../shared/equipmentChecks";
import { equipmentCatalogue } from "../shared/equipmentCatalogue";
import { equipmentContext } from "../shared/equipmentContext";
import {
  equipmentFocus,
  lessonLink,
  planLink,
  studyRoute,
} from "../shared/equipmentStudy";
import { findEquipment } from "../shared/equipmentRegistry";
import {
  drums,
  lowerPath,
  upperPath,
} from "../client/src/lib/beltPressGeometry";

const examples: Record<string, string> = {
  "circular-clarifier": "Secondary clarification",
  "aeration-basin": "Activated sludge",
  "centrifugal-pump": "Cavitation and NPSH",
  "rapid-gravity-filter": "Rapid sand filtration",
  "chlorine-contact-tank": "Chlorine contact time",
  "uv-reactor": "UV disinfection",
  "bar-screen": "Screening",
  "grit-chamber": "Grit removal",
  "lift-station": "Lift station pumps",
  "pressure-reducing-valve": "Pressure reducing valves",
  "belt-filter-press": "Belt filter presses",
  "anaerobic-digester": "Anaerobic digestion",
  "positive-displacement-pump": "Positive-displacement pumps",
  "membrane-filtration": "Membrane filtration",
  "chemical-dosing-system": "Chemical feed pumps",
  "ozone-generator": "Ozonation",
  "dissolved-air-flotation": "Dissolved air flotation",
  "sludge-thickener": "Gravity thickening",
  "air-compressor": "Compressed air",
  "backflow-preventer": "Cross-connections",
};

describe("Equipment study routes", () => {
  it("maps a realistic topic to a selectable part and a formative check for every unit", () => {
    for (const item of equipmentCatalogue()) {
      const focus = equipmentFocus(examples[item.id]);
      expect(focus?.slug, item.id).toBe(item.id);
      expect(equipmentContext(focus!)?.part.function.length).toBeGreaterThan(
        10
      );
      const check = equipmentChecks[item.id];
      expect(new Set(check.choices).size).toBe(3);
      expect(check.choices[check.answer]).toBeTruthy();
      expect(check.explanation.length).toBeGreaterThan(60);
      const path = item.definition?.practiceRoute ?? "/class1-ww";
      expect(studyRoute(item.id, path, "").practice.split("?")[0]).toBe(path);
    }
  });
  it("uses the question to focus the part and the exact original topic to generate practice", () => {
    const topic = "Pumps & Flow + 2 / pressure";
    const link = lessonLink(
      "class1-wastewater",
      topic,
      "Which inlet condition causes cavitation?"
    )!;
    const uri = new URL(link.href, "https://example.test");
    expect(uri.pathname).toBe("/equipment-lab/centrifugal-pump");
    expect(uri.searchParams.get("part")).toBe("suction");
    const route = studyRoute(link.slug, "/class1-water-dist", uri.search);
    const quiz = new URL(route.practice, "https://example.test");
    expect(quiz.pathname).toBe("/class1-ww");
    expect(quiz.searchParams.get("topic")).toBe(topic);
    expect(quiz.searchParams.get("fromLab")).toBe(link.slug);
    const dashboard = new URL(
      planLink(route.course!.courseKey, topic, ""),
      uri
    );
    expect(dashboard.pathname).toBe("/dashboard");
    expect(dashboard.searchParams.get("reviewTopic")).toBe(topic);
    expect(dashboard.searchParams.get("course")).toBe("class1-ww");
  });
  it("preserves the dedicated clarifier anchor and resolves only canonical text", () => {
    const link = lessonLink("oit-ww", "Weirs")!;
    expect(link.href).toMatch(/^\/equipment-lab\?.*part=weir#clarifier$/);
    expect(equipmentContext(link)?.part.label).toContain("Weir");
    expect(
      equipmentContext({ slug: link.slug, partId: "unknown" })
    ).toBeUndefined();
  });
  it("keeps unsupported tracks, unmatched topics and untrusted links out of the recommendation", () => {
    for (const course of [
      "electrician-309a",
      "qc-opa",
      "not-a-course",
      undefined,
    ])
      expect(lessonLink(course, "Pumps")).toBeUndefined();
    expect(lessonLink("oit", "General safety")).toBeUndefined();
    expect(lessonLink("oit", "Pumps " + "x".repeat(255))).toBeUndefined();
    const untrusted = studyRoute(
      "bar-screen",
      "/class1-ww",
      "?course=https://example.org&topic=Pumps&redirect=https://example.org"
    );
    expect(untrusted.practice).toBe("/class1-ww?fromLab=bar-screen");
  });
});

describe("Press geometry and worked examples", () => {
  it("keeps each fabric tangent to each roll and allows for the trapped layer", () => {
    for (const [i, d] of drums.entries()) {
      for (const path of [lowerPath, upperPath]) {
        const { first, last } = path.arcs[i + 1];
        const a = path.points[first],
          b = path.points[first - 1];
        expect(
          (a.x - d.x) * (a.x - b.x) + (a.y - d.y) * (a.y - b.y)
        ).toBeCloseTo(0, 6);
        for (const p of path.points.slice(first, last + 1))
          expect(Math.hypot(p.x - d.x, p.y - d.y)).toBeGreaterThan(d.r);
      }
      const radius = (path: typeof lowerPath) => {
        const p = path.points[path.arcs[i + 1].first];
        return Math.hypot(p.x - d.x, p.y - d.y);
      };
      expect(Math.abs(radius(lowerPath) - radius(upperPath))).toBeCloseTo(
        0.08,
        6
      );
    }
  });
  it.each([
    ["belt-filter-press", (100 * 114) / 120],
    ["anaerobic-digester", 1500 / 75],
    ["positive-displacement-pump", 0.0008 * 150],
    ["membrane-filtration", 4800 / 120],
    ["chemical-dosing-system", (2 * 3500) / 1000],
    ["ozone-generator", (100 * (2 - 0.3)) / 2],
    ["dissolved-air-flotation", (30 * 100) / 200],
    ["sludge-thickener", (100 * 10) / 40],
    ["air-compressor", (600 + 100) / 100],
    ["backflow-preventer", 430 - 390],
  ] as const)("checks the first worked result for %s", (slug, value) => {
    expect(
      parseFloat(findEquipment(slug)!.formulas[0].worked.result)
    ).toBeCloseTo(value, 4);
  });
});
