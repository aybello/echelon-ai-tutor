import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { QUEBEC_PRACTICE_BANKS, QUEBEC_OFFICIAL_EXAM, QC_PRACTICE_MOCK, quebecBank } from "./quebecBanks";
import { getAllCourses, getCourseByKey, resolveCourseKey } from "./courseRegistry";
import { classifyAppRoute } from "./appRoutes";

const manifest = (bank: string) => JSON.parse(readFileSync(
  fileURLToPath(new URL(`../content/qc-banks/${bank}/manifest.json`, import.meta.url)), "utf8"));

describe("Quebec practice banks", () => {
  it("registers exactly the banks that exist as built content", () => {
    for (const bank of QUEBEC_PRACTICE_BANKS) {
      const built = manifest(bank.certificate.toLowerCase());
      expect(built.bankKey).toBe(bank.bankKey);
      expect(built.count).toBe(bank.count);
      expect(built.count - built.calculations).toBe(bank.conceptualCount);
      expect(built.locale).toBe("fr-CA");
    }
  });

  it("gives every Quebec bank a course whose question bank is that bank", () => {
    for (const bank of QUEBEC_PRACTICE_BANKS) {
      const course = getCourseByKey(bank.courseKey);
      expect(course, `no course for ${bank.courseKey}`).toBeDefined();
      expect(course!.questionBankKey).toBe(bank.bankKey);
      expect(course!.examFamily).toBe("qc-state");
      expect(course!.provinceOrRegion).toBe("quebec");
    }
  });

  it("has no Quebec course without a bank", () => {
    const quebec = getAllCourses().filter(course => course.examFamily === "qc-state");
    expect(quebec.map(course => course.courseKey).sort())
      .toEqual(QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey).sort());
  });

  it("activates the ten authorized certificates, without enabling team assignment", () => {
    const courses = getAllCourses().filter(c => c.examFamily === "qc-state");
    expect(courses.filter(c => c.isActive).map(c => c.courseKey).sort()).toEqual(["qc-ocare", "qc-ocare-uv", "qc-odci", "qc-opa", "qc-ord", "qc-oschv", "qc-ost", "qc-otufd", "qc-otund", "qc-ouca"]);
    for (const course of courses) expect(course.teamAssignable).toBe(false);
  });

  it("never shares a question bank with another exam family", () => {
    const quebecBankKeys = new Set<string>(QUEBEC_PRACTICE_BANKS.map(bank => bank.bankKey));
    const foreign = getAllCourses()
      .filter(course => course.examFamily !== "qc-state" && quebecBankKeys.has(course.questionBankKey));
    expect(foreign.map(course => course.courseKey)).toEqual([]);
  });

  it("routes every Quebec course under /quebec/ and nowhere else", () => {
    for (const course of getAllCourses().filter(c => c.examFamily === "qc-state")) {
      for (const path of [course.quizPath, course.mockExamPath, course.flashcardPath]) {
        expect(path, `${course.courseKey} path`).toMatch(/^\/quebec\//);
      }
    }
    const strays = getAllCourses()
      .filter(c => c.examFamily !== "qc-state" && c.quizPath.startsWith("/quebec/"));
    expect(strays.map(c => c.courseKey)).toEqual([]);
  });

  it("resolves Quebec course keys without colliding with another family", () => {
    for (const bank of QUEBEC_PRACTICE_BANKS) {
      expect(resolveCourseKey(bank.courseKey)?.examFamily).toBe("qc-state");
      expect(quebecBank(bank.courseKey)?.bankKey).toBe(bank.bankKey);
    }
    expect(quebecBank("pa-class-e-water-distribution")).toBeUndefined();
  });

  // Our practice session must never be mistaken for the Ministry's exam.
  it("keeps Echelon practice settings separate from the official exam facts", () => {
    for (const bank of QUEBEC_PRACTICE_BANKS) {
      const official = QUEBEC_OFFICIAL_EXAM[bank.courseKey];
      if (!official) {
        expect(["qc-oschv", "qc-ouca", "qc-odci"]).toContain(bank.courseKey);
        continue;
      }
      expect(official.maxQuestions).toBeGreaterThan(official.minQuestions);
      expect(official.passMark).toBe(0.6);
      expect(official.durationHours).toBe(3);
      expect(QC_PRACTICE_MOCK).toEqual({ count: 50, duration: 10800, passThreshold: 0.6 });
    }
  });

  it("serves the Quebec landing page as a public route", () => {
    expect(classifyAppRoute("/quebec").kind).toBe("public");
    expect(classifyAppRoute("/quebec/").kind).toBe("public");
    expect(classifyAppRoute("/quebec?utm_source=x").kind).toBe("public");
  });

  it("makes study tools reachable only for active Quebec courses", () => {
    for (const bank of QUEBEC_PRACTICE_BANKS) {
      const live = getCourseByKey(bank.courseKey)?.isActive ?? false;
      for (const tool of ["pratique", "examen", "cartes"]) {
        expect(classifyAppRoute(`/quebec/${tool}/${bank.courseKey}`).kind)
          .toBe(live ? "public" : "not-found");
      }
    }
  });

  it("refuses a non-Quebec course key on a Quebec route, and the reverse", () => {
    for (const tool of ["pratique", "examen", "cartes"]) {
      // An active US bank must not become reachable through the Quebec section.
      expect(classifyAppRoute(`/quebec/${tool}/ca-water-treatment-t1`).kind).toBe("not-found");
      expect(classifyAppRoute(`/quebec/${tool}/class1-water`).kind).toBe("not-found");
      expect(classifyAppRoute(`/quebec/${tool}/no-such-course`).kind).toBe("not-found");
    }
    for (const bank of QUEBEC_PRACTICE_BANKS) {
      expect(classifyAppRoute(`/us/practice/${bank.courseKey}`).kind).toBe("not-found");
    }
  });
});
