import { describe, expect, it } from "vitest";
import { wastewaterPaths } from "../shared/wastewaterPaths";
import { banks } from "./wastewaterCourses/banks";
import { localTreatment } from "./wastewaterCourses/localTreatment";

const editions = wastewaterPaths.filter(path => path.stream === "treatment");

describe("State wastewater treatment chapters", () => {
  it("binds the reviewed editions to their own chapter, references, cards and assessment keys", () => {
    expect(Object.keys(localTreatment).sort()).toEqual(editions.map(path => path.code).sort());
    for (const { key, code } of editions) {
      const chapter = localTreatment[code]!;
      const edition = banks[key]!;
      expect(edition.lessons[0]).toEqual({ ...chapter.lesson, area: "1" });
      expect(edition.references[0]!.sources).toEqual(chapter.sources);
      expect(edition.cards.filter(card => card.area === "1").map(card => [card.front, card.back]))
        .toEqual(chapter.cards);
      for (const pool of ["practice", "mock"] as const) {
        const questions = edition[pool].filter(row => row.area === "1");
        expect(questions.map(row => [row.stem, row.options[row.key], row.explanation]))
          .toEqual(chapter[pool].map(([stem, key, , , , reasoning]) => [stem, key, reasoning]));
      }
    }
  });

  it("keeps New Jersey S and N admission rules separate from the collection route", () => {
    const chapter = localTreatment.NJ!;
    const answer = (pattern: RegExp) =>
      [...chapter.practice, ...chapter.mock].find(([stem]) => pattern.test(stem))?.[1];
    expect(answer(/designated N-3/)).toBe("Industrial treatment under Table IIIB");
    expect(answer(/S-2 applicant/)).toBe("An approved advanced treatment course");
    expect(answer(/compares S-3 and N-3/)).toBe("Three years in direct responsible charge");
    expect(chapter.sources.some(source => source.url.endsWith("7-10A-1-15"))).toBe(true);
  });

  it("distinguishes New York process scope, application approval and chief/shift grade boundaries", () => {
    const bank = banks["us-ww-ny-treatment"]!;
    const answer = (pool: "practice" | "mock", pattern: RegExp) => {
      const matches = bank[pool].filter(row => row.area === "1" && pattern.test(row.stem));
      expect(matches).toHaveLength(1);
      return matches[0]!.options[matches[0]!.key];
    };
    expect(answer("practice", /both process families/)).toBe("3A treatment");
    expect(answer("practice", /DEC nForm/)).toMatch(/Approval.*2A.*NYWEA/);
    expect(answer("practice", /55 points/)).toBe("2A");
    expect(answer("mock", /76 points/)).toBe("4A and 3A");
  });
});
