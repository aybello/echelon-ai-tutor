/**
 * Enumerate the actual Echelon choices, including forms behind grade pickers.
 * A local route, course mapping or provider name never proves equivalence.
 * No private rows, item keys, paid access, database or network required.
 */
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { auditUSCatalogue } from "./audit-us-catalogue";
import { getCourseByKey, wastewaterStreamForProduct } from "../shared/courseRegistry";
import { extendedStateFor } from "../shared/extendedMock";
import { californiaRule, municipalMock, municipalSelection, type MunicipalGrade } from "../shared/municipalMock";
import { isPaCourse, paForms, paTestsFor, paSessionMinutes } from "../shared/pennsylvaniaSession";
import { texasInstructions } from "../shared/texasPractice";
import { illinoisGuide } from "../shared/illinoisMock";
import { californiaOral } from "../shared/dedicatedWater";
import { nyGradePaths } from "../shared/nyGradePractice";
import { nyExamProfile } from "../shared/nyExamPrep";
import { sdMockProfiles, sdExamGuide } from "../shared/sdWastewaterMock";
import { outlineMockProfiles } from "../shared/outlineGradeMock";
import { treatmentMockProfiles } from "../shared/treatmentGradeMock";
import { US_STATE_CONFIGS, usCourseHref, usLocalExamLabel, resolveUSProgram } from "../shared/usExamRouting";
import { wastewaterEdition } from "../shared/wastewaterPaths";
import { banks } from "../server/wastewaterCourses/banks";
import { mockSpecification } from "../server/mockExamSession";
import { michiganWrittenBank } from "../server/michiganWrittenBank";

const neweaSource = "https://www.newea.org/wp-content/uploads/2026/06/CS-BROCHURE-Rev-06_2026-1.pdf";
const utahOutline = "https://deq.utah.gov/ddw/study-help";
const nyCollection = "https://nywea.org/operator-certification/voluntary-collections/";
const nyTreatment = "https://nywea.org/wp-content/uploads/2025/03/CertificationManual_Update_12.17.2024-revised-forms-and-website-links-3.12.2025.pdf#page=9";

type Form = {
  path: string;
  variant: "course" | "grade" | "extended" | "written" | "oral" | "mixed" | "section";
  label: string;
  questions: number;
  unscored: number;
  minutes: number;
  target: string;
  source: string;
  scope: string;
};
type Prior = {
  path: string; source: string; evidence: string;
  observed: { items: number | null; scored: number | null; minutes: number | null; threshold: string | null };
};

export function auditUSMockGrades() {
  const reviews: Prior[] = JSON.parse(readFileSync("docs/us-launch/us-format-review-2026-12.json", "utf8"));
  const prior = new Map(reviews.map(r => [r.path, r]));
  const catalogue = auditUSCatalogue();
  const records = catalogue.flatMap(row => {
    const state = US_STATE_CONFIGS[row.code];
    const program = resolveUSProgram(state.programs.find(p => p.stream === row.stream)!);
    return row.products.flatMap(product => {
      const key = product.key;
      const course = getCourseByKey(key)!;
      const path = usCourseHref(course, "mock", row.code);
      assert(path, key);
      const review = prior.get(path);
      const sources = program.sources.map(s => s.url);
      const source = review?.source ?? row.url;
      const options: Form[] = [];
      const track = wastewaterStreamForProduct(key);
      const local = usLocalExamLabel(state, course);
      const identity = { state: row.code, subject: row.stream, key, title: product.title, route: path,
        program: program.localLevels, provider: program.examSystem, systemReview: program.systemReview, mapped: product.matched };
      if (track) {
        const edition = wastewaterEdition(track, row.code)!;
        const general = banks[edition.key].metadata.exam;
        const sd = sdMockProfiles(edition.key);
        options.push({ path: path + (sd.length ? "&grade=general" : ""), variant: "course",
          questions: general.questions, unscored: 0, minutes: general.durationMinutes, target: general.passPercent + "%",
          label: "General practice", source, scope: row.code === "NH" && track === "treatment"
            ? "General timed practice. Separate matching and math for Grades I–IV and essay checklists for III and IV are untimed."
            : "Independent state edition. General practice spans topics." });
        for (const p of [...sd, ...treatmentMockProfiles(edition.key), ...outlineMockProfiles(edition.key)]) {
          options.push({ path: p.grade === "all" ? path : path + "&grade=" + p.grade,
            variant: p.grade === "all" ? "course" : "grade", label: p.label,
            questions: p.questions, unscored: "unscored" in p && typeof p.unscored === "number" ? p.unscored : 0,
            minutes: p.durationMinutes, target: p.passPercent + "%",
            source: "outlineUrl" in p && typeof p.outlineUrl === "string" ? p.outlineUrl : sd.length ? sdExamGuide : source,
            scope: "Grade practice. Confirm local adoption, timing and trial count separately." });
        }
        if (row.code === "NY") for (const g of nyGradePaths.filter(g => g.stream === row.stream)) {
          const p = nyExamProfile(g.stream, g.grade)!;
          options.push({ path: path + "&grade=" + g.grade, variant: "grade", label: "Grade " + g.grade,
            questions: p.questions, unscored: p.unscored, minutes: general.durationMinutes,
            target: general.passPercent + "%",
            source: track === "collection" ? nyCollection : nyTreatment,
            scope: track === "collection"
              ? "Voluntary NYWEA collection. The FAQ specifies 110 questions, ten unscored and three hours. Confirm the pass mark."
              : "NYWEA treatment practice. Confirm the current grade notice and criterion edition before booking." });
        }
      } else {
        const profile = municipalMock(key);
        const add = (label: string, scope: string, grade?: MunicipalGrade, longer = false) => {
          const form = mockSpecification(key, row.code, undefined, grade, longer);
          const rule = californiaRule(key, grade);
          const isTechnician = key === "ok-water-distribution" || key === "ok-wastewater-collection";
          options.push({ path: path + (grade ? "&grade=" + grade : longer ? "&mode=extended" : ""),
            variant: grade === "TX-MIX" ? "mixed" : grade ? "grade" : longer ? "extended" : "course", label,
            questions: form.count, unscored: form.count - form.scoredCount, minutes: form.duration / 60,
            target: rule ? rule.minimum + "/" + rule.points + " and " + rule.mathMinimum + "/" + rule.mathCount + " math"
              : isTechnician || (key === "mi-wastewater-treatment" && grade) ? "70/100 points"
              : Number((100 * form.passThreshold).toFixed(2)) + "%",
            source: grade === "TX-MIX" ? texasInstructions
              : grade?.startsWith("IL-") ? illinoisGuide
              : grade?.startsWith("VT-") || key === "newea-collection-grade-1" ? neweaSource
              : grade?.startsWith("UT-T") || key === "ut-water-distribution-d1" ? utahOutline
              : source, scope });
        };
        add(profile?.standard ?? local ?? course.displayName,
          profile?.standardDescription ?? (profile ? "General practice. See the separate grade options."
            : review?.evidence ?? row.note));
        if (isPaCourse(key)) {
          options[0].label = "General practice outside the Pennsylvania sitting";
          for (const test of paTestsFor(key)) {
            const form = paForms[test];
            options.push({ path, variant: "section", label: form.name, questions: form.count, unscored: 0,
              minutes: paSessionMinutes, target: form.minimum + "/" + form.count, source,
              scope: "One four-hour clock shared across the sitting. Each section has its own result." });
          }
        }
        if (extendedStateFor(key, row.code))
          add((local ?? course.displayName) + " · extended", "Optional maximum for pacing. Actual trial count can vary.", undefined, true);
        for (const choice of profile?.choices ?? []) {
          const grade = choice.grade;
          const link: string = path + "&grade=" + grade;
          assert.equal(municipalSelection(key, new URL(link, "https://echelonpass.com").searchParams), grade, link);
          if (grade === "T5") {
            assert(choice.written && choice.oral);
            options.push({ path: link, variant: "oral", label: choice.label, questions: choice.count,
              unscored: 0, minutes: choice.hours * 60, target: "Self-assessment", scope: choice.description, source: californiaOral.source });
          } else if (grade === "A" || grade === "B") {
            assert.equal(key, "mi-wastewater-treatment");
            for (const part of [1, 2] as const) options.push({ path: link, variant: "written",
              label: choice.label + " · part " + part, questions: michiganWrittenBank(grade, part).length,
              unscored: 0, minutes: part === 1 ? 150 : 300, target: "Self-assessment", scope: choice.description, source });
          } else add(choice.label, choice.description, grade);
        }
      }
      assert(options.some(o => o.path === path), "No default practice at " + path);
      assert.equal(new Set(options.map(o => o.path + "|" + o.label)).size, options.length, path);
      return options.map(o => {
        assert(o.questions > o.unscored && o.unscored >= 0 && o.minutes > 0 && o.target && o.label, o.path);
        assert(/^https?:\/\//.test(o.source), o.path);
        assert.equal(new URL(o.path, "https://echelonpass.com").searchParams.get("state"), row.code);
        // The 179-link review describes base routes only. Its numbers cannot
        // be silently projected onto other grades in the same course.
        const observed = o.path === path && o.variant === "course" ? review?.observed : undefined;
        return { ...identity, ...o, observed: observed ?? null, sources };
      });
    });
  });
  const routes = new Set(records.map(r => r.route));
  for (const row of reviews) assert(routes.has(row.path), "No live route for prior record " + row.path);
  return records;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(auditUSMockGrades(), null, 2));
}
