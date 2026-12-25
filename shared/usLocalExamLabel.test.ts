import { expect, it } from "vitest";
import { getCourseByKey } from "./courseRegistry";
import { US_STATE_CONFIGS, matchedUSCourses, resolveUSProgram, usLocalExamLabel, usCourseChoiceLabel } from "./usExamRouting";

const before = new Date("2027-01-01T05:59:59Z");
const after = new Date("2027-01-01T06:00:00Z");

it("uses the local name for the exact stream and WPI course, including descending class systems", () => {
  for (const stream of ["water-treatment", "wastewater-treatment"]) {
    const courses = matchedUSCourses(US_STATE_CONFIGS.VA, stream);
    expect(courses.map(course => usCourseChoiceLabel(US_STATE_CONFIGS.VA, course))).toEqual([
      "Class 4 · WPI Class I", "Class 3 · WPI Class II", "Class 2 · WPI Class III", "Class 1 · WPI Class IV",
    ]);
  }
  const label = (code: keyof typeof US_STATE_CONFIGS, key: string) => usLocalExamLabel(US_STATE_CONFIGS[code], getCourseByKey(key));
  expect(label("MT", "wpi-class2-wastewater")).toBe("Municipal Class 1C");
  expect(label("CT", "us-class1-water-dist")).toBe("Small Water System Operator");
  expect(label("CT", "wpi-class2-water-dist")).toBe("DS Class I");
  expect(label("GA", "wpi-class1-wastewater")).toBe("Biological Class III");
  expect(label("GA", "wpi-class2-wastewater")).toBeUndefined();
  expect(label("GA", "wpi-class3-wastewater")).toBe("Biological Class II");
  expect(label("GA", "wpi-class4-wastewater")).toBe("Biological Class I");
  expect(matchedUSCourses(US_STATE_CONFIGS.MS, "wastewater-treatment").map(course =>
    usLocalExamLabel(US_STATE_CONFIGS.MS, course))).toEqual(["Class I", "Class II", "Class III", "Class IV"]);
  expect(matchedUSCourses(US_STATE_CONFIGS.MS, "wastewater-collection")).toEqual([]);
  expect(label("OH", "us-class1-water-dist")).toBe("Water Distribution Class I");
  expect(label("OH", "wpi-class2-water-dist")).toBe("Water Distribution Class II");
  expect(label("OH", "wpi-class3-water-dist")).toBeUndefined();
  expect(label("VA", "wpi-class1-water")).toBeUndefined();
  expect(label("VA", "tx-wastewater-b")).toBeUndefined();
  expect(label("CA", "ca-water-treatment-t1")).toBeUndefined();
});

it("only attaches grade labels to verified WPI classes, including at the Missouri transition", () => {
  for (const now of [before, after]) for (const state of Object.values(US_STATE_CONFIGS)) {
    for (const evidence of state.programs) {
      const program = resolveUSProgram(evidence, now);
      const levels = Object.keys(program.localLabelsByWpiClass ?? {}).map(Number);
      expect(levels, state.code + " " + program.stream).toEqual(program.verifiedSharedLevels);
      if (state.code === "OH" && program.stream === "water-distribution") {
        expect(levels).toEqual([1, 2]);
        expect(program.sources.some(source => source.url.endsWith("/ABC-EEC.pdf") &&
          source.evidence.includes("Water Distribution Class I"))).toBe(true);
      }
      if (levels.length) expect(program.sources.length).toBeGreaterThan(0);
    }
  }
});

it("pairs the eleven Missouri grades with the DNR exam table only when the change takes effect", () => {
  const state = US_STATE_CONFIGS.MO;
  const exams = "https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams";
  const grades = {
    "us-class1-water": "Drinking Water D",
    "wpi-class2-water": "Drinking Water C",
    "wpi-class3-water": "Drinking Water B",
    "wpi-class4-water": "Drinking Water A",
    "wpi-class2-water-dist": "Distribution System 1",
    "wpi-class3-water-dist": "Distribution System 2",
    "wpi-class4-water-dist": "Distribution System 3",
    "wpi-class1-wastewater": "Wastewater D",
    "wpi-class2-wastewater": "Wastewater C",
    "wpi-class3-wastewater": "Wastewater B",
    "wpi-class4-wastewater": "Wastewater A",
  };
  expect(matchedUSCourses(state, undefined, after).map(c => c.courseKey).sort()).toEqual(Object.keys(grades).sort());
  for (const [key, grade] of Object.entries(grades)) {
    const course = getCourseByKey(key)!;
    expect(usLocalExamLabel(state, course, before)).toBeUndefined();
    expect(usLocalExamLabel(state, course, after)).toBe(grade);
    const program = state.programs.find(item => item.stream === course.track)!;
    expect(program.sources.some(source => source.url === exams)).toBe(true);
  }
  expect(resolveUSProgram(state.programs.find(p => p.stream === "wastewater-treatment")!, after).note).toContain("CAFO");
  expect(usLocalExamLabel(state, getCourseByKey("wpi-class1-water-coll"), after)).toBeUndefined();
});

it("links only the Nevada wastewater grades with an NWEA guide naming the ABC class", () => {
  const state = US_STATE_CONFIGS.NV;
  for (const stream of ["wastewater-treatment", "wastewater-collection"] as const) {
    const treatment = stream === "wastewater-treatment";
    const evidence = state.programs.find(p => p.stream === stream)!;
    const courses = matchedUSCourses(state, stream);
    expect(courses.map(c => c.classLevel)).toEqual(treatment ? [2, 3, 4] : [1, 2, 3, 4]);
    for (const course of courses) {
      const level = course.classLevel;
      const roman = ["", "I", "II", "III", "IV"][level];
      expect(usCourseChoiceLabel(state, course)).toBe(`Grade ${treatment ? roman : level} · WPI Class ${roman}`);
      const source = evidence.sources.find(s => s.title.includes(`Grade ${level} - Need to Know`));
      expect(source?.url).toMatch(/^https:\/\/www\.nvwea\.org\/_files\/.+\.pdf$/);
      expect(source?.evidence).toContain(`Standardized Wastewater ${treatment ? "Treatment" : "Collection"} Operator Class ${roman} exam`);
    }
  }
  expect(usLocalExamLabel(state, getCourseByKey("wpi-class1-wastewater"))).toBeUndefined();
});
