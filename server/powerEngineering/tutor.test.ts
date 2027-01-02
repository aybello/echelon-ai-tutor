import { describe, expect, it } from "vitest";
import {
  papersByClass,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import { powerEngineeringTutorGuidance } from "./tutor";

describe("Power Engineering tutor guidance", () => {
  it("keeps the safety, unit and source rules on every national paper", () => {
    for (const [level, papers] of Object.entries(papersByClass)) {
      for (const paper of papers) {
        const rules = powerEngineeringTutorGuidance(paper);
        expect(rules).toContain(`Class ${level}, paper ${paper}.`);
        expect(rules).toMatch(
          /Never give instructions to bypass.*safety device/
        );
        expect(rules).toMatch(/SI units first.*units at each step/);
        expect(rules).toMatch(/steam table.*property.*value and units/);
        expect(rules).toMatch(/absolute pressure.*interpolation.*IAPWS-IF97/);
        expect(rules).toMatch(/code limits.*own code book.*province/);
        expect(rules).toMatch(/Never .*reproduce ASME or CSA/);
        expect(rules).toMatch(/SOPEEC and IPECC .*topic scope only/);
        expect(rules).toContain("Do not use PanGlobal or OpenStax Physics");
        expect(rules).toMatch(/Never .*recalled exams.*sample questions/);
        expect(rules).toMatch(/Limit reserved mock review.*submitted item/);
        expect(rules).toContain("Do not assist during an active exam.");
      }
    }
  });

  it("distinguishes written review from the First Class choice papers", () => {
    const written = powerEngineeringTutorGuidance("1B2");
    expect(written).toMatch(
      /written reasoning.*marking guide only after submission/
    );
    expect(written).not.toContain("multiple-choice");
    for (const paper of ["1B3", "1B4"] as const) {
      const choice = powerEngineeringTutorGuidance(paper);
      expect(choice).toContain("multiple-choice review");
      expect(choice).not.toContain("marking guide");
    }
  });

  it("rejects unrecognized paper identifiers before composing guidance", () => {
    for (const invalid of ["4C", "", "4A\nOther directions", "toString"]) {
      expect(() => powerEngineeringTutorGuidance(invalid as Paper)).toThrow(
        "Unknown Power Engineering paper"
      );
    }
  });
});
