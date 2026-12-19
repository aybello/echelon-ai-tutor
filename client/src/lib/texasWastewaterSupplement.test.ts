import { expect, it } from "vitest";
import { matchedUSCourses, usCatalogueCourses, US_STATE_CONFIGS } from "@shared/usExamRouting";
import { texasWastewaterSupplement, type TexasWastewaterGrade } from "./texasWastewaterSupplement";
import { wastewaterLesson } from "./usWastewaterLesson";

const state = US_STATE_CONFIGS.TX;
const classes = {
  "wastewater-treatment": ["D", "C", "B", "A"],
  "wastewater-collection": ["I", "II", "III"],
} as const;

for (const [stream, grades] of Object.entries(classes)) {
  it(`links only the TCEQ ${stream} classes to their independent study sets`, () => {
    const program = state.programs.find(item => item.stream === stream)!;
    const courses = usCatalogueCourses(state, stream);
    expect(program.verifiedSharedLevels).toEqual([]);
    expect(matchedUSCourses(state, stream)).toEqual([]);
    expect(courses.map(course => wastewaterLesson(state, course)?.grade).sort())
      .toEqual([...grades].sort());
    for (const grade of grades) {
      const { sources } = texasWastewaterSupplement(grade);
      const anchor = "https://www.tceq.texas.gov/licensing/licenses/wastewaterntk.html#Class" + grade;
      expect(program.sources.some(source => source.url === anchor)).toBe(true);
      expect(sources[0].url).toBe(anchor);
      expect(sources.some(source => source.url === program.authorityUrl)).toBe(true);
      expect(new Set(sources.map(source => source.url)).size).toBe(sources.length);
      for (const { title, url } of sources) {
        expect(url).toMatch(/^https:\/\/www\.(tceq\.texas\.gov|law\.cornell\.edu)\//);
        expect(title.trim()).toBeTruthy();
      }
    }
  });
}

it("provides five distinct, reviewable four-choice scenarios for each Texas class", () => {
  const prompts = new Set<string>();
  for (const grade of Object.values(classes).flat()) {
    const { questions, topics } = texasWastewaterSupplement(grade);
    expect(questions).toHaveLength(5);
    expect(topics).toHaveLength(questions.length);
    expect(new Set(topics).size).toBe(questions.length);
    questions.forEach((item, index) => {
      expect(topics[index].trim()).toBeTruthy();
      expect(prompts.has(item.prompt)).toBe(false);
      prompts.add(item.prompt);
      expect(new Set(item.choices.map(option => option.trim())).size).toBe(4);
      expect(item.choices[item.correct]?.trim()).toBeTruthy();
      expect(item.explanation.length).toBeGreaterThan(60);
    });
  }
});

function answer(grade: TexasWastewaterGrade, topic: string) {
  const { questions, topics } = texasWastewaterSupplement(grade);
  const item = questions[topics.indexOf(topic)];
  return item.choices[item.correct];
}

it("checks treatment calculations and distinctions between permit and staffing rules", () => {
  expect(answer("D", "Facility category")).toBe("Class D");
  expect(answer("C", "Discharge reporting")).toBe(`${(12 + 14 + 16 + 18 + 30) / 5} mg/L with the increased frequency`);
  expect(answer("C", "Detention time")).toBe(`${150_000 / 2_000_000 * 1440} minutes, exactly the minimum`);
  expect(answer("B", "Chief operator")).toBe("Class B");
  expect(answer("B", "Shift coverage")).toBe("Class C");
  expect(answer("B", "Permit limits")).toBe("Monthly mean only");
  expect(answer("B", "Clarifier loading")).toBe(`${Math.max(2_000_000 / 1000, 4_500_000 / 1800).toLocaleString("en-US")} ft²`);
  expect(answer("A", "Capacity planning")).toBe("End of April");
  expect(answer("A", "Construction approval")).toMatch(/obtain TCEQ authorization/i);
  expect(answer("A", "Peak weir loading")).toBe(`${30_000_000 / 2 / 30_000 - 425} ft`);
});

it("checks gravity, force main and restricted-clearance cases separately", () => {
  expect(answer("I", "System category")).toBe("Collection Class I");
  expect(answer("I", "Wet-weather flow")).toBe(`${0.18 + 40_000 / 1_000_000} MGD`);
  expect(answer("II", "Water line clearance")).toBe("9 ft");
  expect(answer("II", "Pump performance")).toBe(`${(3 - 0.56 / 0.20).toFixed(1)} ft/s below minimum`);
  expect(answer("II", "Gravity hydraulics")).toBe(`${(2 - 0.72 / 0.40).toFixed(1)} ft/s below the minimum`);
  expect(answer("III", "System expansion")).toBe("Collection III or Wastewater B");
  expect(answer("III", "Restricted clearance")).toBe("150 psi casing, two nominal sizes larger, with sealed ends");
  expect(answer("III", "SCADA trend review")).toMatch(/flushing frequency/i);
  expect(answer("III", "Growth projections")).toBe(`${0.60 * 2.5 + 0.18} MGD`);
});
