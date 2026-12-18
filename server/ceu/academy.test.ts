import { describe, expect, it } from "vitest";
import {
  academyProgress,
  coursePath,
  findCourses,
} from "../../shared/ceuAcademy";
import { CEU_COURSES } from "../../shared/ceuCourses";
import { findEquipment } from "../../shared/equipmentRegistry";
import { ceuCurricula } from "./catalogue";
import { newCeuRecord } from "./learningState";
import { fieldChecks } from "../../client/src/components/academy/fieldChecks";
import { modelIds } from "../../client/src/components/academy/LessonModels";
import { moduleEquipment } from "../../client/src/components/academy/moduleEquipment";
import { scenarios } from "../../client/src/components/academy/scenarios";

describe("Operator Academy", () => {
  it("assigns each course to one path, even when a foundation has a stream", () => {
    const paths = ["foundations", "drinking_water", "wastewater"] as const;
    const firstPage = findCourses("all", "").slice(0, 6).map(coursePath);
    for (const path of paths)
      expect(firstPage.filter(section => section === path)).toHaveLength(2);
    expect(paths.map(path => findCourses(path, "").length)).toEqual([9, 11, 8]);
    expect(
      paths.flatMap(path => findCourses(path, "").map(c => c.key)).sort()
    ).toEqual(CEU_COURSES.map(c => c.key).sort());
    expect(
      coursePath(
        CEU_COURSES.find(c => c.key === "ceu-wastewater-treatment-concepts")!
      )
    ).toBe("foundations");
    expect(findCourses("all", "  Solids-RETENTION ")[0].key).toBe(
      "ceu-activated-sludge-troubleshooting"
    );
    expect(findCourses("wastewater", "centrifugal")[0].key).toBe(
      "ceu-lift-stations"
    );
    expect(findCourses("drinking_water", "lift station")).toHaveLength(0);
  });
  it("covers every current module once and links only existing models and parts", () => {
    const modules = ceuCurricula.flatMap(c => c.modules.map(m => m.id));
    expect([...Object.keys(fieldChecks), ...modelIds].sort()).toEqual(
      [...modules].sort()
    );
    expect(new Set(Object.values(fieldChecks).map(c => c[4])).size).toBe(
      Object.keys(fieldChecks).length
    );
    for (const [id, slug] of Object.entries(moduleEquipment)) {
      expect(modules).toContain(id);
      expect(findEquipment(slug)?.parts.length).toBeGreaterThan(0);
    }
    for (const s of scenarios) {
      expect(
        ceuCurricula
          .find(c => c.key === s.courseKey)
          ?.modules.some(m => m.id === s.moduleId)
      ).toBe(true);
      expect(moduleEquipment[s.moduleId]).toBe(s.equipment);
      expect(
        findEquipment(s.equipment)?.parts.some(part => part.id === s.focus)
      ).toBe(true);
      expect(s.choices.filter(c => c.best)).toHaveLength(1);
    }
  });
  it("keeps a saved review position and distinguishes exam states without revealing drafts", () => {
    const c = ceuCurricula[0];
    const r = newCeuRecord(c, "Example Learner", "90000064");
    const m = r.modules[r.currentModule];
    m.slideIndex = 8;
    m.resumeSlideIndex = 3;
    expect(academyProgress(c, r)).toMatchObject({ slide: 4, state: "lesson" });
    Object.values(r.modules).forEach(item => {
      item.completedAt = r.updatedAt;
    });
    expect(academyProgress(c, r).state).toBe("ready");
    r.attempts.push({
      id: "first",
      answers: [1],
      score: 0,
      total: 1,
      passed: false,
      at: r.updatedAt,
    });
    expect(academyProgress(c, r).state).toBe("results");
    r.assessmentDraft = { attemptId: "secret-test-id", answers: [2, null] };
    const summary = academyProgress(c, r);
    expect(summary.state).toBe("draft");
    expect(JSON.stringify(summary)).not.toMatch(
      /90000064|Learner|secret-test-id|answers|flaggedQuestionIndexes|exerciseSeed|audit/
    );
  });
});
