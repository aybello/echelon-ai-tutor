import { describe, expect, it } from "vitest";
import { regionalWaterPool, compactWaterPool } from "./regionalWaterMock";

const row = (module: string, option = "Four") => ({
  module, question: "Which response?", options: ["One", "Two", "Three", option],
});

describe("Regional drinking-water metadata", () => {
  it.each([
    ["wpi-class3-water-dist", "Water Quality Monitoring & Lab", "Water Quality Monitoring & Laboratory Analysis"],
    ["wpi-class2-water", "Source Water", "Source Water Characteristics"],
    ["wpi-class3-water", "Equipment O&M", "Equipment Operation & Maintenance"],
    ["wpi-class4-water", "Safety & Admin", "Security, Safety & Administrative Procedures"],
  ])("counts both names under the configured %s area %s without changing source rows", (key, short, long) => {
    const rows = [row(short), row(long)];
    expect(regionalWaterPool(key, rows, { [short]: 2 }, 2).map(q => q.module)).toEqual([short, short]);
    expect(regionalWaterPool(key, rows, { [long]: 2 }, 2).map(q => q.module)).toEqual([long, long]);
    expect(regionalWaterPool(key, rows, { [short]: 1, [long]: 1 }, 2)).toEqual(rows);
    expect(rows.map(q => q.module)).toEqual([short, long]);
  });

  it("keeps long choices intact when needed for coverage", () => {
    const rows = [row("A"), row("A"), row("B", "x".repeat(301))];
    expect(regionalWaterPool("wpi-class3-water", rows, { A: 2 }, 2)).toEqual(rows.slice(0, 2));
    expect(regionalWaterPool("wpi-class3-water", rows, { A: 1, B: 1 }, 2)).toEqual(rows);
    expect(compactWaterPool(rows, {}, 3)).toEqual(rows);
  });
});
