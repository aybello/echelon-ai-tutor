import { describe, expect, it } from "vitest";
import { REPLACED_US_COURSES } from "../shared/usCommercialRelease";
import { readFileSync } from "node:fs";
import { getAllActiveCourseKeys, getAllCourses, getCourseByKey, getTeamAssignableCourses, getCoursesForSubscriptionTier } from "../shared/courseRegistry";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks";
import { independentUSPracticeCourses, getStateByCode, usCourseHref } from "../shared/usExamRouting";
import { getActiveIndividualProductByKey } from "../shared/products";
import { resolvePurchaseGateOffer } from "../shared/checkoutOffer";
import { FREE_EXAM_TYPES } from "./_core/access";
import { eligibleCourseKeys } from "./interactiveContent/engine/compiler";

const release = JSON.parse(readFileSync("content/us-state-activation-20261210.json", "utf8")) as { bankKeys: string[] };
// Frozen owner-approved December 12 cohort from scripts/lib/allBanksActivation.mjs.
// Do not derive expectations from whichever banks happen to be active.
const NEW_BANK_COUNTS = {
  "ca-wastewater-collection-csm1": 295,
  "ca-water-distribution-d1": 250,
  "ca-water-treatment-t1": 280,
  "fl-water-treatment-c": 150,
  "la-water-distribution": 250,
  "nm-cs1-wastewater-collection": 250,
  "pa-wastewater-treatment-part1-general": 122,
  "tx-wastewater-a": 302,
  "tx-wastewater-b": 302,
  "tx-wastewater-d": 400,
  "tx-wastewater-treatment-c": 402,
  "tx-water-a": 271,
  "tx-water-b": 250,
  "tx-water-c": 250,
  "ut-water-distribution-d1": 250,
} as const;
const approvedKeys = [...release.bankKeys, ...Object.keys(NEW_BANK_COUNTS)];
// Owner-authorized December 17 release: practice banks for the five previously uncovered states.
const FIVE_STATE_KEYS = ["co", "ia", "ms", "mo", "vt"].flatMap(state =>
  ["water-treatment", "water-distribution", "wastewater-treatment", "wastewater-collection"].map(stream => `${state}-${stream}`));
// Owner-authorized December 24 release: the remaining California grades, 500 questions each.
const CALIFORNIA_GRADE_KEYS = [
  ...["t2", "t3", "t4", "t5"].map(grade => `ca-water-treatment-${grade}`),
  ...["d2", "d3", "d4", "d5"].map(grade => `ca-water-distribution-${grade}`),
  ...["i", "iv", "v"].map(grade => `ca-wastewater-treatment-${grade}`),
  ...["csm2", "csm3", "csm4"].map(grade => `ca-wastewater-collection-${grade}`),
];
// Owner-authorized December 24 release: the remaining Florida classes and levels, 500 questions each.
const FLORIDA_CLASS_KEYS = [
  ...["a", "b", "d"].map(level => `fl-water-treatment-${level}`),
  ...["l1", "l2"].map(level => `fl-water-distribution-${level}`),
  ...["a", "b", "c", "d"].map(level => `fl-wastewater-treatment-${level}`),
];

describe("owner-authorized US state practice activation", () => {
  it("preserves the original 78 additions and activates exactly the final 15 approved banks", () => {
    expect(release.bankKeys).toHaveLength(78);
    expect(new Set(release.bankKeys).size).toBe(78);
    expect(Object.keys(NEW_BANK_COUNTS)).toHaveLength(15);
    expect(new Set(approvedKeys).size).toBe(93);
    expect(US_STATE_PRACTICE_BANKS.map(bank => bank.courseKey).sort()).toEqual([
      ...approvedKeys, ...FIVE_STATE_KEYS, ...CALIFORNIA_GRADE_KEYS, ...FLORIDA_CLASS_KEYS, "fl-water-distribution-l3", "pa-class-e-water-distribution", "pa-wastewater-collection-e4",
    ].sort());
    for (const [key, count] of Object.entries(NEW_BANK_COUNTS)) {
      expect(US_STATE_PRACTICE_BANKS.find(bank => bank.courseKey === key)).toMatchObject({ count });
    }
    expect(US_STATE_PRACTICE_BANKS.filter(bank => getCourseByKey(bank.courseKey)?.isActive)).toHaveLength(139);
    expect(US_STATE_PRACTICE_BANKS.filter(bank => !getCourseByKey(bank.courseKey)?.isActive)).toHaveLength(0);
    const courses = getAllCourses();
    const quebec = courses.filter(course => course.examFamily === "qc-state");
    const activeKeys = getAllActiveCourseKeys();
    const signed = ["us-ww-treatment", "us-ww-collection"];
    expect(courses.filter(course => signed.includes(course.courseKey))).toHaveLength(2);
    // Original SQL bank cohort, including Ontario Limited System Surface Water and the Texas electrician course.
    expect(courses.filter(course => course.examFamily !== "qc-state" && !signed.includes(course.courseKey))).toHaveLength(180);
    expect(quebec.map(course => course.courseKey).sort()).toEqual(["qc-ocare", "qc-ocare-uv", "qc-odci", "qc-opa", "qc-ord", "qc-oschv", "qc-ost", "qc-otufd", "qc-otund", "qc-ouca"]);
    expect(new Set(courses.map(course => course.courseKey)).size).toBe(192);
    for (const course of quebec) {
      expect(course.isActive).toBe(true);
      expect(activeKeys).toContain(course.courseKey);
    }
    // Two signed passes and 190 SQL courses.
    expect(activeKeys).toHaveLength(192);
    const previousCohort = activeKeys.filter(key => !signed.includes(key) && !key.startsWith("qc-") && key !== "limited-surface-water" && key !== "tx-journeyman-electrician");
    expect(previousCohort).toHaveLength(178);
    expect(previousCohort.filter(key => key !== "electrician-309a")).toHaveLength(177);
    for (const key of approvedKeys) {
      expect(getCourseByKey(key)).toMatchObject({ isActive: true, teamAssignable: false, aliases: [], productKey: key, questionBankKey: key });
    }
  });
  it("lists every activated bank without inventing state adoption for the four ABC banks", () => {
    const global = independentUSPracticeCourses().map(course => course.courseKey);
    expect(global).toHaveLength(138);
    for (const key of FIVE_STATE_KEYS) {
      const bank = US_STATE_PRACTICE_BANKS.find(item => item.courseKey === key)!;
      expect(bank).toMatchObject({ count: 250 });
      expect(independentUSPracticeCourses(getStateByCode(bank.stateCode)).map(course => course.courseKey)).toContain(key);
    }
    for (const [stateCode, keys] of [["CA", CALIFORNIA_GRADE_KEYS], ["FL", FLORIDA_CLASS_KEYS]] as const) for (const key of keys) {
      expect(US_STATE_PRACTICE_BANKS.find(item => item.courseKey === key)).toMatchObject({ count: 500, stateCode });
      expect(independentUSPracticeCourses(getStateByCode(stateCode)).map(course => course.courseKey)).toContain(key);
    }
    for (const key of approvedKeys) expect(global.includes(key), key).toBe(!Object.hasOwn(REPLACED_US_COURSES, key));
    for (const key of approvedKeys) {
      const bank = US_STATE_PRACTICE_BANKS.find(item => item.courseKey === key)!;
      const course = getCourseByKey(key)!;
      for (const tool of ["practice", "mock", "flashcards"] as const) {
        expect(usCourseHref(course, tool)).toContain("country=US");
        const state = getStateByCode(bank.stateCode);
        if (state) {
          if (!Object.hasOwn(REPLACED_US_COURSES, key)) expect(independentUSPracticeCourses(state, bank.track).map(item => item.courseKey)).toContain(key);
          expect(usCourseHref(course, tool, state.code)).toContain(`state=${state.code}`);
          const wrong = getStateByCode(state.code === "TX" ? "CA" : "TX")!;
          expect(usCourseHref(course, tool, wrong.code)).toBeNull();
        } else {
          expect(bank.stateCode).toBe("US");
          for (const code of ["TX", "CA", "PA"] as const) {
            expect(independentUSPracticeCourses(getStateByCode(code)!).map(item => item.courseKey)).not.toContain(key);
            expect(usCourseHref(course, tool, code)).toBeNull();
          }
        }
      }
    }
  });
  it("releases individual offers without granting free-full-access or Canadian subscriptions", () => {
    for (const key of approvedKeys.filter(key => !Object.hasOwn(REPLACED_US_COURSES, key))) {
      expect(getActiveIndividualProductByKey(key)).toBeUndefined();
      expect(resolvePurchaseGateOffer({ productKey: key }).available).toBe(true);
      expect(FREE_EXAM_TYPES.has(key)).toBe(false);
      expect(eligibleCourseKeys()).not.toContain(key);
      for (const family of ["ontario", "western", "us-state"] as const) {
        expect(getTeamAssignableCourses(family).map(item => item.courseKey)).not.toContain(key);
      }
      for (const family of ["ontario", "western"] as const) {
        expect(getCoursesForSubscriptionTier("all-access", family).map(item => item.courseKey)).not.toContain(key);
      }
    }
  });
});
