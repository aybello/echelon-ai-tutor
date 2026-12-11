import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getAllActiveCourseKeys, getCourseByKey, getTeamAssignableCourses, getCoursesForSubscriptionTier } from "../shared/courseRegistry";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks";
import { independentUSPracticeCourses, getStateByCode, usCourseHref } from "../shared/usExamRouting";
import { getActiveIndividualProductByKey } from "../shared/products";
import { resolvePurchaseGateOffer } from "../shared/checkoutOffer";
import { FREE_EXAM_TYPES } from "./_core/access";
import { eligibleCourseKeys } from "./interactiveContent/engine/compiler";

const release = JSON.parse(readFileSync("content/us-state-activation-20261210.json", "utf8")) as { bankKeys: string[] };

describe("owner-authorized US state practice activation", () => {
  it("activates exactly the 78 selected additions, with 15 earlier banks still inactive", () => {
    expect(release.bankKeys).toHaveLength(78);
    expect(new Set(release.bankKeys).size).toBe(78);
    expect(US_STATE_PRACTICE_BANKS.filter(bank => getCourseByKey(bank.courseKey)?.isActive)).toHaveLength(81);
    expect(US_STATE_PRACTICE_BANKS.filter(bank => !getCourseByKey(bank.courseKey)?.isActive)).toHaveLength(15);
    expect(getAllActiveCourseKeys().filter(key => key !== "electrician-309a")).toHaveLength(119);
    for (const key of release.bankKeys) {
      expect(getCourseByKey(key)).toMatchObject({ isActive: true, teamAssignable: false, aliases: [], productKey: key, questionBankKey: key });
    }
  });
  it("lists every activated bank without inventing state adoption for the four ABC banks", () => {
    const global = independentUSPracticeCourses().map(course => course.courseKey);
    for (const key of release.bankKeys) expect(global).toContain(key);
    for (const key of release.bankKeys) {
      const bank = US_STATE_PRACTICE_BANKS.find(item => item.courseKey === key)!;
      const course = getCourseByKey(key)!;
      for (const tool of ["practice", "mock", "flashcards"] as const) {
        expect(usCourseHref(course, tool)).toContain("country=US");
        const state = getStateByCode(bank.stateCode);
        if (state) {
          expect(independentUSPracticeCourses(state, bank.track).map(item => item.courseKey)).toContain(key);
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
    for (const key of release.bankKeys) {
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
