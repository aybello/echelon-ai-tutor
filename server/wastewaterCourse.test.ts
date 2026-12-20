import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { wastewaterPaths } from "../shared/wastewaterPaths";
import { courseSuiteRegistry, prepareCourseStudy } from "../shared/courseSuite";
import { US_STATE_CONFIGS, usCatalogueCourses } from "../shared/usExamRouting";
import { US_COMMERCIAL_RELEASE_KEYS } from "../shared/usCommercialRelease";
import type { TrpcContext } from "./_core/context";
import { banks, VERSION, validateWastewaterGrades } from "./wastewaterCourses/banks";
import { wastewaterCourseRouter } from "./routers/wastewaterCourseRouter";
import { executeTutorTurn } from "./tutorTurn";

vi.mock("./tutorTurn", () => ({ executeTutorTurn: vi.fn(async () => ({ reply: "Teaching example" })) }));

function caller(id = 4, role: "admin" | "user" | null = "admin") {
  const setHeader = vi.fn();
  const ctx = { user: role ? { id, role } : null, res: { setHeader } } as unknown as TrpcContext;
  return { rpc: wastewaterCourseRouter.createCaller(ctx), setHeader };
}
const scope = { owner: "4", key: "us-ww-md-treatment", version: VERSION } as const;
const messages = [{ role: "user" as const, content: "How do I interpret this?" }];
const blank = () => Array<number | null>(100).fill(null);
const other = { ...scope, key: "us-ww-wa-treatment" };

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "synthetic-water-test-key-for-local-validation");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-19T00:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("US independent wastewater courses", () => {
  it("covers the 35 independent editions without registering each as its own product", () => {
    const at = new Date("2026-12-18T12:00:00Z");
    const gaps = Object.values(US_STATE_CONFIGS).flatMap(state =>
      (["wastewater-treatment", "wastewater-collection"] as const)
        .filter(stream => !usCatalogueCourses(state, stream, at).length)
        .map(stream => state.code + ":" + stream));
    expect(gaps).toHaveLength(35);
    expect(wastewaterPaths.map(p => p.code + ":wastewater-" + p.stream).sort()).toEqual(gaps.sort());
    expect(Object.keys(banks).sort()).toEqual(wastewaterPaths.map(p => p.key).sort());
    for (const path of wastewaterPaths) {
      expect(US_COMMERCIAL_RELEASE_KEYS).not.toContain(path.key);
      expect(courseSuiteRegistry.byRoute(path.route).key).toBe(path.key);
    }
  });

  it("opens all real chapters, decks, practice and mocks with no unsolicited keys or reserved items", async () => {
    const { rpc, setHeader } = caller();
    for (const { key } of wastewaterPaths) {
      const input = { ...scope, key };
      const book = await rpc.open(input);
      const course = courseSuiteRegistry.byKey(key);
      const study = prepareCourseStudy(course, book.practice, book.lessons, book.cards);
      expect(book.suite).toMatchObject({ key, version: VERSION, exam: course.exam });
      expect(book.references.map(r => r.area)).toEqual(course.sections);
      expect(book.lessons).toHaveLength(11);
      expect(book.practice).toHaveLength(156);
      expect(study.deck).toHaveLength(86);
      expect(study.rounds.flatMap(round => round.pairs)).toHaveLength(86);
      expect("mock" in book).toBe(false);
      const packet = await rpc.start(input);
      expect(packet.items).toHaveLength(100);
      expect(packet.deadline - packet.issuedAt).toBe(180 * 60000);
      expect(packet.items.filter(q => q.area === "1")).toHaveLength(4);
      expect(new Set(packet.items.map(q => q.area)).size).toBe(11);
      const combined = [...packet.items, ...book.practice];
      expect(new Set(combined.map(q => q.stem)).size).toBe(256);
      expect(combined.every(q => Object.keys(q).sort().join() === "area,id,options,stem,topic")).toBe(true);
      const { mock } = banks[key]!;
      const keys = new Map(mock.map(q => [q.id, q.key]));
      const answers = packet.items.map(q => keys.get(q.id)!);
      expect(await rpc.finish({ ...input, ticket: packet.ticket, answers })).toMatchObject({
        correct: 100, passed: true, total: 100, unanswered: 0,
      });
    }
    expect(setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  }, 20000);

  it("refuses guests, unverified users, owner changes, unknown editions and wrong pool submissions", async () => {
    for (const role of [null, "user"] as const)
      await expect(caller(4, role).rpc.open(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(7).rpc.start(scope)).rejects.toMatchObject({ code: "FORBIDDEN" });
    const { rpc } = caller();
    await expect(rpc.open({ ...scope, key: "constructor" })).rejects.toMatchObject({ code: "NOT_FOUND" });
    const packet = await rpc.start(scope);
    await expect(rpc.practiceAnswer({ ...scope, choice: 0, id: packet.items[0]!.id })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(rpc.resume({ ...other, ticket: packet.ticket })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(5).rpc.resume({ ...scope, owner: "5", ticket: packet.ticket })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(rpc.finish({ ...scope, ticket: packet.ticket, answers: blank().slice(1) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("binds tutor feedback to the server choice, edition, owner and proof lifetime", async () => {
    const { rpc } = caller();
    const { practice } = await rpc.open(scope);
    const id = practice[0]!.id;
    const grade = await rpc.practiceAnswer({ ...scope, id, choice: 2 });
    const reference = { kind: "practice" as const, id, feedback: grade.tutorReceipt };
    await expect(rpc.tutor({ ...scope, reference, messages })).resolves.toMatchObject({ reply: "Teaching example" });
    expect(vi.mocked(executeTutorTurn).mock.calls[0]![0].systemPrompt).toContain("Maryland");
    await expect(rpc.tutor({ ...other, reference: { ...reference, id: banks[other.key]!.practice[0]!.id }, messages })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(caller(9).rpc.tutor({ ...scope, owner: "9", reference, messages })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    vi.advanceTimersByTime(15 * 60_000);
    await expect(rpc.tutor({ ...scope, reference, messages })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(executeTutorTurn).toHaveBeenCalledTimes(1);
  });

  it("locks the first submission, enforces deadlines and restricts mock tutoring to graded rows", async () => {
    const { rpc } = caller();
    const { ticket, items } = await rpc.start(scope);
    const reference = { kind: "review" as const, id: items[0]!.id, receipt: ticket };
    await expect(rpc.tutor({ ...scope, reference, messages })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    const submitted = await rpc.finish({ ...scope, ticket, answers: blank() });
    if (submitted.status !== "submitted") throw new Error("Expected grade");
    expect(submitted.unanswered).toBe(100);
    expect((await rpc.resume({ ...scope, ticket })).status).toBe("sealed");
    await expect(rpc.finish({ ...scope, ticket, answers: blank().fill(1) })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await rpc.review({ ...scope, ticket: submitted.ticket })).toEqual(submitted);
    await expect(rpc.tutor({ ...scope, reference: { ...reference, receipt: submitted.ticket, id: "unknown" }, messages })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await rpc.tutor({ ...scope, reference: { ...reference, receipt: submitted.ticket }, messages });
    expect(executeTutorTurn).toHaveBeenCalledTimes(1);
    const next = await rpc.start(scope);
    vi.setSystemTime(next.deadline);
    expect(await rpc.finish({ ...scope, ticket: next.ticket, answers: blank() })).toEqual({ status: "expired" });
  });

  it("blocks an invalid key and duplicated questions before publication", () => {
    const source = banks[scope.key]!;
    const practice = [...source.practice];
    practice[0] = { ...practice[0]!, key: 4 };
    expect(() => validateWastewaterGrades({ ...source, practice })).toThrow(/Invalid wastewater/);
    practice[0] = { ...source.practice[0]!, stem: source.mock[0]!.stem };
    expect(() => validateWastewaterGrades({ ...source, practice })).toThrow(/Invalid wastewater/);
  });
});
