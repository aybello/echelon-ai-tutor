import { describe, expect, it } from "vitest";
import { LEVELS } from "./careerData";
import { PROVINCES } from "./careerDataProvinces";

const ontario = PROVINCES.find(province => province.id === "on")!;
const bc = PROVINCES.find(province => province.id === "bc")!;
const ontarioLabel = "Ontario Ministry of the Environment, Conservation and Parks (program administrator: OWWCO)";
const eocpLabel = "EOCP (Environmental Operators Certification Program)";

// These values are displayed under “Certification Body” or beside the province selector.
describe("career map certification bodies", () => {
  it("names Ontario's ministry and program administrator in the province selector", () => {
    expect(ontario.certBody).toBe(ontarioLabel);
  });

  describe.each([
    { dataset: "province map", levels: ontario.levels },
    { dataset: "Ontario-only map", levels: LEVELS },
  ])("$dataset", ({ levels }) => {
    it.each(["oit", "class1", "class2", "class3", "class4"])("names Ontario's program for %s", id => {
      expect(levels.find(level => level.id === id)?.certBody).toBe(ontarioLabel);
    });

    it("keeps the separate Ontario WQA label intact", () => {
      expect(levels.find(level => level.id === "wqa")?.certBody).toBe("OWWCO");
    });
  });

  it("retains EOCP in the BC province selector and operator ladder", () => {
    expect(bc.certBody).toBe(eocpLabel);
    expect(bc.levels.find(level => level.id === "oit")?.certBody).toBe(eocpLabel);
    for (const id of ["level1", "level2", "level3", "level4"]) {
      expect(bc.levels.find(level => level.id === id)?.certBody).toBe("EOCP");
    }
  });
});
