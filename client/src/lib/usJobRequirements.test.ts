import { describe, expect, it } from "vitest";
import { US_STREAMS } from "@shared/usExamRouting";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { excerptLimit, usJobExamReference, usJobRequirements } from "./usJobRequirements";

describe("US operator job requirements", () => {
  it.each([
    ["Must hold an active Grade II wastewater operator certificate.", "now"],
    ["A distribution license is required at the time of application.", "now"],
    ["Class D license required at the time of hire.", "now"],
    ["Must obtain a license by the start date.", "now"],
    ["Applicants must possess a high school diploma.", "now"],
    ["Two years of plant experience preferred.", "preferred"],
    ["Current CDL is a plus.", "preferred"],
    ["Must obtain a water treatment license within six months of hire.", "later"],
    ["Obtain a Class D certificate within 90 days after employment.", "later"],
    ["OIT certification required in the first year of employment.", "later"],
    ["Must have an OIT license within 90 days of hire.", "later"],
    ["Must maintain certification after hire.", "confirm"],
    ["Must hold a CDL at hire and obtain a distribution license within 12 months of employment.", "confirm"],
    ["Water treatment certification required.", "confirm"],
    ["Current license preferred but training certificate required.", "confirm"],
    ["No experience required.", "confirm"],
    ["License required within six months.", "confirm"],
    ["Must hold a T2 or be eligible to obtain one within 30 days.", "confirm"],
    ["High school diploma or GED required at hire.", "confirm"],
    ["Must have two years of experience after employment.", "confirm"],
  ] as const)("preserves the source line for %s", (text, timing) => {
    expect(usJobRequirements(text)).toEqual({ items: [{ text, timing }], truncated: false });
  });

  it("resets the heading at a new section and handles bullets and duplicate lines", () => {
    const result = usJobRequirements("Required at hire:\n• High school diploma\n• High school diploma\nPreferred qualifications:\n• Utility experience\nAfter hire:\n• CDL\nResponsibilities:\nMaintain training certificates.");
    expect(result.items.map(row => row.timing)).toEqual(["now", "preferred", "later", "confirm"]);
  });

  it("ignores plant and job titles, rates, work hours and application instructions", () => {
    expect(usJobRequirements("Class A Plant\nWater Operator II\nRotating 12 hour shifts\n$36 / hr.\nApply online.").items).toEqual([]);
  });

  it("limits results without misreading a partially cut-off requirement", () => {
    const many = Array.from({ length: 15 }, (_, i) => `${i + 1} years of experience preferred`).join("\n");
    expect(usJobRequirements(many).items).toHaveLength(12);
    expect(usJobRequirements(many).truncated).toBe(true);
    expect(usJobRequirements("Must hold a CDL. " + "x".repeat(excerptLimit))).toEqual({ items: [], truncated: true });
    expect(usJobRequirements("Must hold a CDL " + "x".repeat(440)).items[0].timing).toBe("confirm");
  });

  it("builds a public exam reference for each state and stream without selecting a grade or paid product", () => {
    for (const { code, slug } of US_STATE_NAMES) {
      for (const { key } of US_STREAMS) {
        expect(usJobExamReference(code, key).href).toBe(`/us/states/${slug}?stream=${key}#exam-details`);
      }
    }
    expect(usJobExamReference("NY", null).href).toBe("/us/states/new-york#exam-details");
    expect(usJobExamReference("??", "water-treatment").href).toBe("/us/states?stream=water-treatment");
    expect(usJobExamReference("unknown", "water-treatment&x=1").href).toBe("/us/states");
  });
});
