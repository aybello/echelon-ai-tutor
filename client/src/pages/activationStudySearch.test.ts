import { describe, expect, it } from "vitest";
import { activationStudySearch } from "./activationStudySearch";

describe("setup practice selection", () => {
  it.each([
    ["wpi-class1-wastewater-coll", "province=AB&token=drop", "echelonpass.com", "?province=AB"],
    ["wpi-class1-wastewater-coll", "province=BC&province=NS&country=US", "echelonpass.com", "?province=NS"],
    ["wpi-class2-water-dist", "country=US&token=drop", "echeloninstitute.ca", "?country=US"],
    ["wpi-class2-water-dist", "country=CA&country=US&state=MO", "echelonpass.com", ""],
    ["us-class1-water", "country=US&state=HI", "echeloninstitute.ca", ""],
    ["us-class1-water-dist", "country=US&state=SD", "echeloninstitute.ca", ""],
    ["us-class1-water", "country=US&state=HI", "echelonpass.com", "?country=US&state=HI"],
    ["us-class1-water", "country=US&state=HI&state=MO", "echelonpass.com", ""],
    ["class1-water", "country=US&state=HI", "echelonpass.com", ""],
    ["not-a-course", "province=AB", "echelonpass.com", ""],
  ])("keeps only the selected pool on %s with %s at %s", (key, search, host, expected) => {
    expect(activationStudySearch(key, search, host)).toBe(expected);
  });
});
