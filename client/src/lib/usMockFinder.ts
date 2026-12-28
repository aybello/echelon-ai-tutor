import { bankMockGuidance, editionMockGuidance } from "./usMockGuidance";
import { getCourseByKey } from "@shared/courseRegistry";
import { extendedStateFor } from "@shared/extendedMock";
import { californiaRule, municipalMock, type MunicipalGrade } from "@shared/municipalMock";
import { nyGradePaths } from "@shared/nyGradePractice";
import { nyExamProfile, nyWaterGrades } from "@shared/nyExamPrep";
import { outlineMockProfiles } from "@shared/outlineGradeMock";
import { isPaCourse, paForms, paTestsFor, paSessionMinutes } from "@shared/pennsylvaniaSession";
import { sdMockProfiles } from "@shared/sdWastewaterMock";
import { TEXAS_CLASS_D_WATER_COURSE_KEY, TEXAS_CLASS_D_WATER_MOCK_QUESTIONS, TEXAS_CLASS_D_WATER_MOCK_DURATION_SECONDS } from "@shared/texasClassD";
import { treatmentMockProfiles } from "@shared/treatmentGradeMock";
import { type USStateConfig, type USStreamKey, usCatalogueCourses, usCourseChoiceLabel, usCourseHref } from "@shared/usExamRouting";
import { usMockFormat } from "@shared/usMockFormat";
import { wastewaterPaths, wastewaterProductKey } from "@shared/wastewaterPaths";

export type MockPart = {
  label: string;
  questions: number;
  minutes: number;
  unscored: number;
  target: string;
};
export type MockChoice = {
  label: string;
  href: string;
  parts: MockPart[];
  sharedClock?: boolean;
  note?: string;
};
export type MockCourse = { key: string; name: string; choices: MockChoice[] };

// This reader only needs public setup details. The full grade audit
// independently checks each entry against the issued form and bank metadata.
export function mockCourses(state: USStateConfig, stream: USStreamKey): MockCourse[] {
  const edition = wastewaterPaths.find(p => p.code === state.code && "wastewater-" + p.stream === stream);
  if (edition) {
    const key = wastewaterProductKey(edition.stream);
    const course = getCourseByKey(key);
    const path = course && usCourseHref(course, "mock", state.code);
    if (!path) return [];
    const sd = sdMockProfiles(edition.key);
    const general: MockPart = { label: "General practice", questions: 100, unscored: 0, minutes: 180, target: "70%" };
    const choices: MockChoice[] = [{
      href: path + (sd.length ? "&grade=general" : ""), label: general.label, parts: [general],
      note: state.code === "NH" && edition.stream === "treatment"
        ? "The course also has untimed matching and math practice for Grades I–IV, plus essay checklists for Grades III and IV."
        : editionMockGuidance(state.code, edition.stream) ?? "General practice covers topics across the course.",
    }];
    const treatment = treatmentMockProfiles(edition.key).map(p => ({ ...p, unscored: 0 }));
    for (const p of [...sd, ...treatment, ...outlineMockProfiles(edition.key)]) {
      // A bare South Dakota route may restore an older 100-question draft.
      // Explicitly choose the full 110-question form when that is what the learner selected.
      const href = path + "&grade=" + p.grade;
      choices.push({ label: p.label, href, parts: [{
        label: p.label, questions: p.questions, unscored: p.unscored,
        minutes: p.durationMinutes, target: p.passPercent + "%",
      }] });
    }
    if (state.code === "NY") for (const { grade } of nyGradePaths.filter(item => item.stream === stream)) {
      const p = nyExamProfile(stream, grade);
      if (!p) continue;
      const label = "Grade " + grade;
      choices.push({
        href: path + "&grade=" + grade, label,
        parts: [{ ...general, label, questions: p.questions, unscored: p.unscored }],
        note: edition.stream === "collection" ? "Voluntary NYWEA collection certification."
          : p.track === "activated" ? "Activated sludge treatment." : "Non-activated sludge treatment.",
      });
    }
    return [{ key, name: edition.title, choices }];
  }

  return usCatalogueCourses(state, stream).flatMap(course => {
    const key = course.courseKey;
    const path = usCourseHref(course, "mock", state.code);
    if (!path) return [];
    const profile = municipalMock(key);
    const choices: MockChoice[] = [];
    function add(label: string, note?: string, grade?: MunicipalGrade, extended = false) {
      const format = usMockFormat(key, state.code, undefined, grade, extended);
      if (!format && (grade || extended)) return;
      const classD = key === TEXAS_CLASS_D_WATER_COURSE_KEY;
      const questions = format?.count ?? (classD ? TEXAS_CLASS_D_WATER_MOCK_QUESTIONS : 100);
      const unscored = questions - (format?.scoredCount ?? questions);
      const minutes = (format?.duration ?? (classD ? TEXAS_CLASS_D_WATER_MOCK_DURATION_SECONDS : 10800)) / 60;
      const rule = californiaRule(key, grade);
      const points = key === "ok-water-distribution" || key === "ok-wastewater-collection" || (key === "mi-wastewater-treatment" && grade);
      const target = rule ? rule.minimum + "/" + rule.points + " and " + rule.mathMinimum + "/" + rule.mathCount + " math"
        : points ? "70/100 points" : Number(((format?.passThreshold ?? .7) * 100).toFixed(2)) + "%";
      const href = path + (grade ? "&grade=" + grade : extended ? "&mode=extended" : "");
      choices.push({ href, label, parts: [{ label, questions, unscored, minutes, target }], note });
    }

    const nyGrades = key === "ny-water-treatment" ? nyWaterGrades["water-treatment"]
      : key === "ny-water-distribution" ? nyWaterGrades["water-distribution"] : undefined;
    add(profile?.standard ?? "Standard practice", nyGrades
      ? `This practice combines grades ${new Intl.ListFormat("en-US").format(nyGrades)}. Your grade selection only changes the study material. Echelon sets the question count, timer and target score. Check your NYSDOH instructions for written, oral or practical tasks.`
      : profile?.standardDescription ?? bankMockGuidance(key, state.code));
    if (isPaCourse(key)) {
      // The sitting builder and general practice share one entry point.
      // A section does not get its own four-hour clock.
      const parts = paTestsFor(key).map(test => {
        const form = paForms[test];
        return { label: form.name, minutes: paSessionMinutes, questions: form.count,
          unscored: 0, target: form.minimum + "/" + form.count };
      });
      choices[0].label = "General practice";
      choices[0].note = "In session setup, choose “Open 100-question practice or resume an older mock” for standalone practice.";
      choices.push({ href: path, label: "Pennsylvania sitting", parts, sharedClock: true,
        note: "Select the sections in the sitting builder. They share one four-hour clock and each has a separate result." });
    }
    if (extendedStateFor(key, state.code)) {
      add("Extended practice", "Optional pacing practice with all ten possible trial questions. The number on exam day can vary.", undefined, true);
    }
    for (const option of profile?.choices ?? []) {
      if (!option.written) {
        add(option.label, option.description, option.grade);
        continue;
      }
      const parts = option.oral
        ? [{ label: option.label, questions: option.count, minutes: option.hours * 60, unscored: 0, target: "Self-assessment" }]
        : [{ label: "Part 1", questions: 14, minutes: 150, unscored: 0, target: "Self-assessment" },
           { label: "Part 2", questions: 18, minutes: 300, unscored: 0, target: "Self-assessment" }];
      choices.push({ href: path + "&grade=" + option.grade, label: option.label, parts, note: option.description });
    }
    return [{ key, name: usCourseChoiceLabel(state, course), choices }];
  });
}
