import { afterEach, describe, expect, it, vi } from "vitest";
import { CEU_COURSES } from "../shared/ceuCourses";
import { equipmentRoutes } from "../shared/equipmentRegistry";
import { US_EXAM_RESEARCH } from "../shared/usExamResearch";
import { CLIENT_DATA_SLICES, clientDataSlices, HOMEPAGE_CEU_KEYS, routingResearch } from "./clientDataSlices";

const evaluate = async (code: string) => import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const slice = (importer: string, module: string) => CLIENT_DATA_SLICES.find(item => item.importer === importer && item.module === module)!.code();

describe("browser copies of the large records", () => {
  afterEach(() => { vi.doUnmock("../shared/usExamResearch"); vi.resetModules(); });

  it("routes every state program exactly as the full research record does", async () => {
    const full = await import("../shared/usExamRouting");
    const dates = [new Date("2026-12-23T12:00:00Z"), new Date("2027-06-01T12:00:00Z")];
    const describeStates = (routing: typeof full) => Object.values(routing.US_STATE_CONFIGS).map(state => ({
      code: state.code,
      programs: Object.values(state.programs).map(program => dates.map(date => ({
        review: program.formatReviewedAt ? [program.formatReviewedAt, program.note] : undefined,
        coverage: routing.getUSProgramCoverage(program, date),
        shared: routing.isSharedProgram(program, date),
        label: routing.usProgramLabel(program, date),
      }))),
      courses: dates.map(date => routing.matchedUSCourses(state, undefined, date).map(course => [course.courseKey, routing.usLocalExamLabel(state, course, date)])),
      catalogue: routing.usCatalogueCourses(state).map(course => course.courseKey),
    }));
    const expected = describeStates(full);
    vi.resetModules();
    vi.doMock("../shared/usExamResearch", () => ({ US_EXAM_RESEARCH: routingResearch() }));
    const sliced = await import("../shared/usExamRouting");
    expect(describeStates(sliced as typeof full)).toEqual(expected);
  });

  it("carries no citation, maintainer limit or course-need text", () => {
    for (const state of routingResearch()) {
      expect([...state.limits, ...state.dedicatedCourseNeeds]).toEqual([]);
      for (const program of state.streams) {
        expect(program.systemReview).toBeUndefined();
        expect(program.sources.every(source => !source.evidence && !source.title && !source.url)).toBe(true);
        expect(program.note).not.toMatch(/do not advertise|shared routing/i);
      }
    }
    expect(JSON.stringify(routingResearch()).length).toBeLessThan(JSON.stringify(US_EXAM_RESEARCH).length / 3);
  });

  it("keeps every address and course count", async () => {
    const equipment = await evaluate(slice("/shared/appRoutes.ts", "equipmentRegistry"));
    expect(equipment.equipmentRoutes()).toEqual(equipmentRoutes());
    const routes = await evaluate(slice("/shared/appRoutes.ts", "ceuCourses"));
    expect(routes.CEU_COURSES.map((course: { key: string }) => course.key)).toEqual(CEU_COURSES.map(course => course.key));
    const home = await evaluate(slice("/client/src/pages/Landing.tsx", "ceuCourses"));
    expect(home.CEU_COURSES).toHaveLength(CEU_COURSES.length);
    for (const key of HOMEPAGE_CEU_KEYS) {
      expect(home.CEU_COURSES.find((course: { key: string }) => course.key === key).shortTitle)
        .toBe(CEU_COURSES.find(course => course.key === key)!.shortTitle);
    }
  });

  it("replaces a record for its named importers only", () => {
    const resolveId = clientDataSlices().resolveId as (source: string, importer?: string) => string | null;
    expect(resolveId("/repo/shared/usExamResearch", "/repo/shared/usExamRouting.ts")).toBeTruthy();
    expect(resolveId("./usExamResearch", "/repo/shared/usExamRouting.ts")).toBeTruthy();
    expect(resolveId("/repo/shared/usExamResearch", "/repo/client/src/components/USProgramSources.tsx")).toBeNull();
    expect(resolveId("/repo/shared/ceuCourses", "/repo/client/src/pages/ContinuingEducation.tsx")).toBeNull();
  });
});
