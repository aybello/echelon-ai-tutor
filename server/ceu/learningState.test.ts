import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { ceuExamQuestions } from "./assessment";
import { ceuCourse, ceuCurricula } from "./catalogue";
import { exerciseFor, gradeExercise, publicExercise } from "./exerciseBank";
import {
  learnerAction,
  newCeuRecord,
  torontoDate,
  transitionCeu,
} from "./learningState";
import {
  ceuReadiness,
  moduleMinimumMinutes,
  type CeuCurriculum,
  type CeuLearningRecord,
} from "../../shared/ceuLearning";
import { ceuModuleSlideCount } from "../../shared/ceuSlides";

const short = ceuCourse("ceu-sampling-data-quality")!;
const flagship = ceuCourse("ceu-water-treatment-process-control")!;
const t0 = "2026-09-25T15:00:00.000Z";
function act(
  course: CeuCurriculum,
  r: CeuLearningRecord,
  action: any,
  now = t0
) {
  return transitionCeu(
    course,
    r,
    learnerAction.parse(action),
    "learner@example.test",
    now
  );
}
function answers(course: CeuCurriculum, r: CeuLearningRecord, id: string) {
  const mod = r.modules[id];
  return exerciseFor(
    course.key,
    id,
    mod.exerciseSeed,
    mod.exerciseAttempts.length
  ).map(q => q.correct);
}
function completeModules(course: CeuCurriculum) {
  let r = newCeuRecord(course, "Example Learner", "90000064", t0);
  for (const m of course.modules) {
    for (let slideIndex = 1; slideIndex < ceuModuleSlideCount(m); slideIndex++)
      r = act(course, r, {
        type: "slideProgress",
        moduleId: m.id,
        slideIndex,
      });
    r = act(course, r, {
      type: "completeModule",
      moduleId: m.id,
      slideIndex: ceuModuleSlideCount(m) - 1,
    });
  }
  return r;
}
describe("fully self-paced CEU decisions", () => {
  it.each(ceuCurricula)("can finish the authored slides of $key in order", course => {
    const record = completeModules(course);
    expect(ceuReadiness(course, record).modulesCompleted).toBe(true);
    const exam = act(course, record, { type: "beginExam" });
    expect(exam.assessmentDraft?.manifest).toHaveLength(course.finalAssessment.length);
  });
  it("still rejects skipped slides and indexes outside the selected module", () => {
    const course = ceuCourse("ceu-sludge-thickening")!;
    const record = newCeuRecord(course, "Example Learner", "90000064", t0);
    const module = course.modules[2];
    const action = { type: "slideProgress", moduleId: module.id };
    expect(() => act(course, record, { ...action, slideIndex: 2 })).toThrow(/in order/);
    const slideIndex = ceuModuleSlideCount(module);
    expect(() => act(course, record, { ...action, slideIndex })).toThrow(/Unknown lesson slide/);
    expect(() => act(course, record, {
      type: "completeModule", moduleId: module.id, slideIndex: slideIndex - 1,
    })).toThrow(/Reach the final/);
    for (const value of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(learnerAction.safeParse({ ...action, slideIndex: value }).success).toBe(false);
    }
  });
  it("has one keyed item for every case rubric criterion in all ten courses", () => {
    for (const key of [
      "ceu-activated-sludge-troubleshooting",
      "ceu-coagulation-filtration",
      "ceu-collection-wet-weather",
      "ceu-disinfection-ct",
      "ceu-distribution-water-quality",
      "ceu-drinking-water-compliance",
      "ceu-instrumentation-scada",
      "ceu-sampling-data-quality",
      "ceu-wastewater-treatment-process-control",
      "ceu-water-treatment-process-control",
    ]) {
      const course = ceuCourse(key)!;
      for (const m of course.modules) {
        const items = exerciseFor(key, m.id, "fixture");
        expect(
          m.rubric.every((_, i) => items.some(x => x.criterion === i))
        ).toBe(true);
        expect(publicExercise(items)).not.toHaveProperty("correct");
        expect(JSON.stringify(publicExercise(items))).not.toContain(
          '"correct"'
        );
      }
    }
  });
  it("grades numeric tolerance, multiple select and ordering, with keys absent from public items", () => {
    const ct = exerciseFor("ceu-disinfection-ct", "hydraulics", "fixture");
    expect(ct.some(q => q.type === "number")).toBe(true);
    expect(ct.some(q => q.type === "order")).toBe(true);
    expect(
      gradeExercise(
        ct,
        ct.map(q => q.correct)
      ).score
    ).toBe(ct.length);
    const numeric = ct.find(q => q.type === "number")!;
    const retry = exerciseFor(
      "ceu-disinfection-ct",
      "hydraulics",
      "fixture",
      1
    );
    expect(retry.find(q => q.id === numeric.id)?.correct).not.toBe(
      numeric.correct
    );
    const perturbed = ct.map(q => q.correct);
    perturbed[ct.indexOf(numeric)] =
      (numeric.correct as number) + (numeric.tolerance ?? 0) / 2;
    expect(gradeExercise(ct, perturbed).score).toBe(ct.length);
    const multi = exerciseFor(short.key, "sample-design", "fixture").find(
      q => q.type === "multiple"
    )!;
    expect(gradeExercise([multi], [multi.correct]).score).toBe(1);
  });
  it("requires module active time, reshuffles options on retry and allows unlimited attempts", () => {
    let r = newCeuRecord(short, "Example Learner", "90000064", t0);
    const id = short.modules[0].id;
    const first = exerciseFor(short.key, id, r.modules[id].exerciseSeed, 0);
    expect(() =>
      act(short, r, {
        type: "submitExercise",
        moduleId: id,
        attemptId: randomUUID(),
        answers: first.map(q => q.correct),
      })
    ).toThrow("minimum active");
    r.modules[id].activeSeconds = moduleMinimumMinutes(short.modules[0]) * 60;
    const wrong = first.map(q =>
      q.type === "number"
        ? 99999
        : q.type === "single"
          ? ((q.correct as number) + 1) % 3
          : []
    );
    r = act(short, r, {
      type: "submitExercise",
      moduleId: id,
      attemptId: randomUUID(),
      answers: wrong,
    });
    expect(r.modules[id].exerciseAttempts[0].passed).toBe(false);
    const next = exerciseFor(short.key, id, r.modules[id].exerciseSeed, 1);
    expect(next[0].choices).not.toEqual(first[0].choices);
    r = act(short, r, {
      type: "submitExercise",
      moduleId: id,
      attemptId: randomUUID(),
      answers: next.map(q => q.correct),
    });
    expect(r.modules[id].exerciseAttempts[1].passed).toBe(true);
  });
  it("counts only live heartbeat intervals and enforces the Toronto seven-hour day", () => {
    let r = newCeuRecord(short, "Example Learner", "90000064", t0);
    const id = short.modules[0].id;
    r = act(short, r, { type: "heartbeat", moduleId: id, activityAt: t0 }, t0);
    expect(r.modules[id].activeSeconds).toBe(0);
    const next = "2026-09-25T15:00:30.000Z";
    r = act(
      short,
      r,
      { type: "heartbeat", moduleId: id, activityAt: next },
      next
    );
    expect(r.modules[id].activeSeconds).toBe(30);
    expect(r.revision).toBe(0);
    const late = "2026-09-25T15:10:30.000Z";
    expect(() =>
      act(short, r, { type: "heartbeat", moduleId: id, activityAt: t0 }, late)
    ).toThrow("stale");
    r = act(
      short,
      r,
      { type: "heartbeat", moduleId: id, activityAt: late },
      late
    );
    expect(r.modules[id].activeSeconds).toBe(30);
    const date = torontoDate(late);
    r.dailySeconds[date] = 7 * 3600 - 10;
    expect(() =>
      act(
        short,
        r,
        {
          type: "heartbeat",
          moduleId: id,
          activityAt: "2026-09-25T15:11:00.000Z",
        },
        "2026-09-25T15:11:00.000Z"
      )
    ).toThrow("seven-hour");
  });
  it("does not let a learner skip straight to a final module slide", () => {
    const r = newCeuRecord(short, "Example Learner", "90000064", t0);
    expect(() =>
      act(short, r, {
        type: "slideProgress",
        moduleId: short.modules[0].id,
        slideIndex: ceuModuleSlideCount(short.modules[0]) - 2,
      })
    ).toThrow("in order");
  });
  for (const course of [short, flagship]) {
    it(`completes ${course.key} after module slides, without time or case gates`, () => {
      let r = completeModules(course);
      expect(ceuReadiness(course, r).modulesCompleted).toBe(true);
      expect(ceuReadiness(course, r).recordedSeconds).toBe(0);
      r = act(course, r, { type: "beginExam" });
      r = act(course, r, {
        type: "exam",
        attemptId: r.assessmentDraft!.attemptId,
        answers: ceuExamQuestions(course, r.assessmentDraft!.manifest).map(q => q.correctIndex),
      });
      expect(r.completion).toMatchObject({
        name: "Example Learner",
        operatorNumber: "90000064",
        courseId: course.key,
        finalScore: course.finalAssessment.length,
      });
      expect(r.completion?.statement).toContain("No approved CEUs");
      expect(() =>
        act(course, r, { type: "resume", moduleId: course.modules[0].id })
      ).toThrow("immutable");
    });
  }
  it("saves a backward review cursor without erasing the visited frontier", () => {
    let r = completeModules(short);
    const id = short.modules[0].id;
    r = act(short, r, { type: "slideProgress", moduleId: id, slideIndex: 2 });
    expect(r.modules[id].resumeSlideIndex).toBe(2);
    expect(r.modules[id].slideIndex).toBe(ceuModuleSlideCount(short.modules[0]) - 1);
  });
  it("requires a server-issued attempt, resumes it, rejects replaced IDs and preserves legacy drafts", () => {
    let r = completeModules(short);
    expect(() => act(short, r, { type: "exam", attemptId: randomUUID(), answers: short.finalAssessment.map(q => q.correctIndex) })).toThrow("Open your saved");
    r = act(short, r, { type: "beginExam" });
    expect(act(short, r, { type: "beginExam" })).toEqual(r);
    expect(() => act(short, r, { type: "examDraft", attemptId: randomUUID(), answers: r.assessmentDraft!.answers, flaggedQuestionIndexes: [] })).toThrow("Open your saved");
    const legacy = completeModules(short);
    const legacyQuestions = ceuExamQuestions(short);
    legacy.assessmentDraft = { attemptId: randomUUID(), answers: legacyQuestions.map(() => null) };
    const result = act(short, legacy, { type: "exam", attemptId: legacy.assessmentDraft.attemptId, answers: legacyQuestions.map(q => q.correctIndex) });
    expect(result.completion?.finalScore).toBe(legacyQuestions.length);
    const completion = result.completion;
    const rated = act(short, result, { type: "evaluation", rating: 4, useful: "", improve: "" });
    expect(rated.completion).toEqual(completion);
    const viewed = act(short, rated, { type: "certificateViewed" });
    expect(act(short, viewed, { type: "certificateViewed" })).toEqual(viewed);
  });
  it("grades shuffled drafts and retakes against their own manifests", () => {
    let r = act(short, completeModules(short), { type: "beginExam" });
    const firstId = r.assessmentDraft!.attemptId;
    const firstManifest = r.assessmentDraft!.manifest;
    const questions = ceuExamQuestions(short, firstManifest);
    r = act(short, r, { type: "examDraft", attemptId: firstId, answers: questions.map(() => null), flaggedQuestionIndexes: [0] });
    expect(r.assessmentDraft!.manifest).toEqual(firstManifest);
    expect(() => act(short, r, { type: "examDraft", attemptId: firstId, answers: questions.map(() => null), flaggedQuestionIndexes: [100] })).toThrow("Unknown flagged");
    r = act(short, r, { type: "exam", attemptId: firstId, answers: questions.map(q => (q.correctIndex + 1) % 4) });
    expect(r.attempts[0].score).toBe(0);
    expect(r.attempts[0].manifest).toEqual(firstManifest);
    r = act(short, r, { type: "beginExam" });
    expect(r.assessmentDraft!.attemptId).not.toBe(firstId);
    r = act(short, r, { type: "exam", attemptId: r.assessmentDraft!.attemptId, answers: ceuExamQuestions(short, r.assessmentDraft!.manifest).map(q => q.correctIndex) });
    expect(r.completion?.finalScore).toBe(short.finalAssessment.length);
    expect(ceuExamQuestions(short, r.attempts[0].manifest)).toEqual(questions);
  });
  it("does not expose a completion or reviewer action on the learner input schema", () => {
    expect(
      learnerAction.safeParse({ type: "complete", name: "forged" }).success
    ).toBe(false);
    expect(
      learnerAction.safeParse({
        type: "review",
        moduleId: "sample-design",
        passed: true,
      }).success
    ).toBe(false);
  });
});
