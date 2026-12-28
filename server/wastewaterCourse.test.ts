import { nyExamProfile, nyMockVersion } from "../shared/nyExamPrep";
import { nyMockPool, selectNYMock } from "./wastewaterCourses/nyMock";
import { createHash } from "node:crypto";
import originalMocks from "./wastewaterCourses/mockCompatibility.fixture.json";
import { getCommercialAvailability } from "./commercialAvailability";
import { decodeJwt } from "jose";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { wastewaterPaths, wastewaterVersion } from "../shared/wastewaterPaths";
import { courseSuiteRegistry, prepareCourseStudy } from "../shared/courseSuite";
import { US_STATE_CONFIGS, usCatalogueCourses } from "../shared/usExamRouting";
import { US_COMMERCIAL_RELEASE_KEYS } from "../shared/usCommercialRelease";
import type { TrpcContext } from "./_core/context";
import { banks, prompt, VERSION, PRACTICE_CONTENT_REVISION, validateWastewaterGrades } from "./wastewaterCourses/banks";
import * as access from "./wastewaterCourses/access";
import { createSignedMock } from "./signedMock";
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
const nyGrades = [
  ...["1","2","3","4","1A","2A","3A","4A"].map(grade => ({ stream: "treatment", grade })),
  ...["1","2","3","4"].map(grade => ({ stream: "collection", grade })),
];

async function paidNYTreatment() {
  const studentEmail = "operator@example.test";
  const pass = vi.spyOn(access, "hasWastewaterPass").mockImplementation(async (identity, product) =>
    identity?.type === "otp" && identity.email === studentEmail && product === "us-ww-treatment");
  onTestFinished(() => { pass.mockRestore(); });
  const rpc = wastewaterCourseRouter.createCaller({
    user: null, studentEmail, res: { setHeader: vi.fn() },
  } as unknown as TrpcContext);
  const input = { ...await rpc.identity(), key: "us-ww-ny-treatment", version: VERSION,
    nyMock: { grade: "3A", version: nyMockVersion } } as const;
  return { rpc, input };
}

// A second worker has the same signing configuration and its own submission lock.
function treatmentWorker(version: string, unscored: number) {
  const key = "us-ww-ny-treatment";
  const bank = banks[key]!;
  const exam = bank.metadata.exam;
  const profile = nyExamProfile("wastewater-treatment", "3A")!;
  const pool = nyMockPool(bank, profile);
  return createSignedMock({
    version: VERSION, issuer: "echelon:private:" + key + ":" + version + ":3A", type: "echelon-wastewater+jwt",
    questions: 100 + unscored, unscored, poolSize: pool.length,
    seconds: exam.durationMinutes * 60, passPercent: exam.passPercent,
    areas: profile.topics.map(t => t.area), data: () => ({ mock: pool }), prompt,
    selectFromShuffled: order => selectNYMock(profile, pool, order),
    portablePractice: owner => owner.startsWith("ww-"),
  });
}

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
  it("preserves the IDs, choices, keys and explanations of every revision 4 practice question", () => {
    // Digest of the full practice arrays on revision 4, in sorted edition order.
    const prior = createHash("sha256");
    for (const key of Object.keys(banks).sort()) {
      const { practice } = banks[key]!;
      // Keep all six local questions and omit each technical chapter's 25 additions.
      const previous = banks[key]!.lessons.flatMap(({ area }) => {
        const chapter = practice.filter(q => q.area === area);
        return area === "1" ? chapter : chapter.slice(0, -25);
      });
      expect(previous, key).toHaveLength(250);
      prior.update(JSON.stringify([key, previous]));
    }
    expect(prior.digest("hex")).toBe("91ebd9413a2ba56ef5f2fee69bc99a5f2b41782a68fbdf8d609014131a326bb0");
  });

  it("expands practice without changing any published mock bytes or the approved sales gate", async () => {
    expect(VERSION).toBe(originalMocks.version);
    expect(wastewaterVersion).toBe("ww-2026-12-v3");
    expect(PRACTICE_CONTENT_REVISION).toBe("ww-2026-12-v5");
    expect(Object.keys(banks).sort()).toEqual(Object.keys(originalMocks.hashes).sort());
    for (const [key, expected] of Object.entries(originalMocks.hashes)) {
      expect(createHash("sha256").update(JSON.stringify(banks[key]!.mock)).digest("hex"), key).toBe(expected);
      expect(banks[key]!.practice).toHaveLength(500);
    }
    vi.stubEnv("US_WASTEWATER_RELEASE", "ww-2026-12-v3");
    const select = vi.fn(() => { throw new Error("File-backed sales must not read a SQL bank"); });
    expect(await getCommercialAvailability({ select }, [{ key: "us-ww-treatment" }, { key: "us-ww-collection" }]))
      .toEqual([{ key: "us-ww-treatment", questionCount: 572 }, { key: "us-ww-collection", questionCount: 617 }]);
    expect(select).not.toHaveBeenCalled();
  });

  it("resumes a real v3 attempt and restores its submitted review after the original deadline", async () => {
    const bank = banks[scope.key]!;
    const { rpc, input } = await paidNYTreatment();
    const portableScope = { owner: input.owner, key: scope.key, version: "ww-2026-12-v3" } as const;
    const legacy = createSignedMock({
      version: "ww-2026-12-v3", issuer: "echelon:private:" + scope.key, type: "echelon-wastewater+jwt",
      questions: 100, poolSize: bank.mock.length, guaranteed: 4, seconds: 180 * 60, passPercent: 70,
      areas: bank.lessons.map(lesson => lesson.area), data: () => ({ mock: bank.mock }), prompt,
      portablePractice: owner => owner.startsWith("ww-"),
    });
    const original = await legacy.startMock(portableScope.owner);
    expect(await rpc.resume({ ...portableScope, ticket: original.ticket }))
      .toMatchObject({ items: original.items, deadline: original.deadline });
    const keys = new Map(bank.mock.map(row => [row.id, row.key]));
    const answers = original.items.map(row => keys.get(row.id)!);
    const submitted = await legacy.finishMock(portableScope.owner, original.ticket, answers);
    if (submitted.status !== "submitted") throw new Error("The original in-time submission must issue a receipt");
    expect(submitted).toMatchObject({ status: "submitted", correct: 100, passed: true });
    vi.setSystemTime(new Date(original.deadline + 60_000));
    expect(await rpc.review({ ...portableScope, ticket: submitted.ticket })).toEqual(submitted);
    await expect(caller(5).rpc.review({ ...scope, owner: "5", ticket: submitted.ticket }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(rpc.review({ ...portableScope, key: other.key, ticket: submitted.ticket }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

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
      expect(book.practice).toHaveLength(500);
      expect(study.deck).toHaveLength(86);
      expect(study.rounds.flatMap(round => round.pairs)).toHaveLength(86);
      expect("mock" in book).toBe(false);
      const packet = await rpc.start(input);
      expect(packet.items).toHaveLength(100);
      expect(packet.deadline - packet.issuedAt).toBe(180 * 60000);
      expect(packet.items.filter(q => q.area === "1")).toHaveLength(4);
      expect(new Set(packet.items.map(q => q.area)).size).toBe(11);
      const combined = [...packet.items, ...book.practice];
      expect(new Set(combined.map(q => q.stem)).size).toBe(600);
      expect(packet.items.every(q => Object.keys(q).sort().join() === "area,id,options,stem,topic")).toBe(true);
      expect(book.practice.every(q => Object.keys(q).sort().join() === "area,difficulty,id,isCalculation,options,stem,topic")).toBe(true);
      expect(book.practice.map(q => [q.id, q.difficulty, q.isCalculation])).toEqual(
        banks[key]!.practice.map(q => [q.id, ({ e: "easy", m: "medium", h: "hard" })[q.difficulty], Boolean(q.calculation)])
      );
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

  it("adds clock, interval and comparison working only to authorized feedback", async () => {
    const { rpc } = caller();
    const ny = { ...scope, key: "us-ww-ny-collection" };
    const book = await rpc.open(ny);
    for (const [suffix, result] of [["wetweather", "09:45"], ["inspection", "215 ft"]] as const) {
      const id = ny.key + "." + suffix + ".practice.19";
      expect(book.nyPractice?.collection?.find(q => q.id === id)?.math).toBe(true);
      expect(book.practice.find(q => q.id === id)).not.toHaveProperty("steps");
      const feedback = await rpc.practiceAnswer({ ...ny, id, choice: 0 });
      expect(feedback.steps.join(" ")).toContain(result);
    }
    const id = scope.key + ".local.practice.6";
    const feedback = await rpc.practiceAnswer({ ...scope, id, choice: 0 });
    expect(feedback.steps.at(-1)).toContain("200 lb more in B");
    const exam = await rpc.start(scope);
    const mockId = scope.key + ".local.mock.4";
    expect(exam.items.find(q => q.id === mockId)).not.toHaveProperty("steps");
    const report = await rpc.finish({ ...scope, ticket: exam.ticket, answers: blank(), workedReview: true });
    if (report.status !== "submitted") throw new Error("Expected a submitted review");
    expect(report.items.find(q => q.id === mockId)?.steps.at(-1)).toContain("10,000 lb/day");
    expect(await rpc.review({ ...scope, ticket: report.ticket, workedReview: true })).toEqual(report);
    const legacy = await rpc.review({ ...scope, ticket: report.ticket });
    expect(legacy.items.find(q => q.id === mockId)?.steps).toEqual([]);
    expect(legacy.correct).toBe(report.correct);
    expect(legacy.items.map(q => q.id)).toEqual(report.items.map(q => q.id));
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

  it("binds New York mock starts, submissions, reviews and tutoring to one authorized grade", async () => {
    const { rpc } = caller();
    const ny = { ...scope, key: "us-ww-ny-treatment" };
    const graded = { ...ny, nyMock: { grade: "3A", version: nyMockVersion } } as const;
    const nonA = { ...ny, nyMock: { ...graded.nyMock, grade: "3" } };
    const collection = { ...nonA, key: "us-ww-ny-collection" };
    expect((await rpc.open(ny)).nyMockVersion).toBe(nyMockVersion);
    expect((await rpc.open(scope)).nyMockVersion).toBeUndefined();
    await expect(caller(4, null).rpc.start(graded)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(caller(6).rpc.start(graded)).rejects.toMatchObject({ code: "FORBIDDEN" });
    for (const key of [scope.key, collection.key]) {
      await expect(rpc.start({ ...graded, key })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    const form = await rpc.start(graded);
    expect(form.items.every(q => Object.keys(q).sort().join() === "area,id,options,stem,topic")).toBe(true);
    expect((await rpc.resume({ ...graded, ticket: form.ticket }))).toMatchObject({ items: form.items });
    for (const input of [ny, nonA, collection]) {
      await expect(rpc.resume({ ...input, ticket: form.ticket })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(rpc.finish({ ...input, ticket: form.ticket, answers: blank() })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    const profile = nyExamProfile("wastewater-treatment", "3A")!;
    const pool = nyMockPool(banks[ny.key]!, profile);
    const answers = form.items.map(q => pool.find(row => row.id === q.id)!.key);
    const gradedForm = await rpc.finish({ ...graded, ticket: form.ticket, answers });
    if (gradedForm.status !== "submitted") throw new Error("Expected submission");
    expect(gradedForm.correct).toBe(100);
    const ticket = gradedForm.ticket;
    const reference = { kind: "review" as const, id: form.items[0]!.id, receipt: ticket };
    expect(await rpc.review({ ...graded, ticket })).toEqual(gradedForm);
    await expect(rpc.tutor({ ...graded, reference, messages })).resolves.toMatchObject({ reply: "Teaching example" });
    for (const input of [ny, nonA, collection]) {
      await expect(rpc.review({ ...input, ticket })).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(rpc.tutor({ ...input, reference, messages })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
    await expect(caller(6).rpc.review({ ...graded, owner: "6", ticket })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect((await rpc.start(collection)).items).toHaveLength(110);
  });

  it.each(nyGrades)("hides pretest positions and scores the $stream $grade outline on 100", async ({ stream, grade }) => {
    const { rpc } = caller();
    const input = { ...scope, key: "us-ww-ny-" + stream, nyMock: { grade, version: nyMockVersion } } as const;
    const profile = nyExamProfile("wastewater-" + stream, grade)!;
    const pool = nyMockPool(banks[input.key]!, profile);
    const rows = new Map(pool.map(q => [q.id, q]));
    const form = await rpc.start(input);
    const { items, ticket } = form;
    expect(items).toHaveLength(profile.questions);
    expect(new Set(items.map(q => q.id)).size).toBe(profile.questions);
    expect(new Set(items.map(q => q.stem)).size).toBe(profile.questions);
    expect(items.every(q => Object.keys(q).sort().join() === "area,id,options,stem,topic")).toBe(true);
    expect(Object.keys(form).sort()).toEqual(["deadline", "issuedAt", "items", "serverNow", "status", "ticket"]);
    // The signed payload is readable by the browser; it must not identify pretest rows.
    const claims = decodeJwt(ticket);
    expect(Object.keys(claims).sort()).toEqual(["aud", "deadline", "exp", "iat", "iss", "jti", "order", "sub", "v"]);
    expect(claims.order).toEqual(items.map(q => pool.indexOf(rows.get(q.id)!)));
    expect(form.deadline - form.issuedAt).toBe(180 * 60_000);
    vi.advanceTimersByTime(60_000);
    expect(await rpc.resume({ ...input, ticket })).toEqual({ ...form, serverNow: Date.now() });
    await expect(rpc.finish({ ...input, ticket, answers: Array(profile.unscored ? 100 : 110).fill(null) }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
    const answers = items.map(({ id }, i) => {
      const key = rows.get(id)!.key;
      return i % 3 === 0 ? null : i % 3 === 1 ? key : (key + 1) % 4;
    });
    const report = await rpc.finish({ ...input, ticket, answers });
    if (report.status !== "submitted") throw new Error("Expected submission");
    expect(report.items.map(q => q.id)).toEqual(items.map(q => q.id));
    expect(report.items.map(q => q.selected)).toEqual(answers);
    expect(report.items.every(q => q.key === rows.get(q.id)!.key && q.explanation)).toBe(true);
    const scored = report.items.filter(q => !("unscored" in q));
    expect(scored).toHaveLength(100);
    expect(report.items.filter(q => q.unscored === true)).toHaveLength(profile.unscored);
    expect(report.total).toBe(100);
    expect(report.correct).toBe(scored.filter(q => q.key === q.selected).length);
    expect(report.unanswered).toBe(scored.filter(q => q.selected === null).length);
    expect(report.breakdown).toEqual(profile.topics.map(({ area, count }) => ({
      area, total: count, correct: scored.filter(q => q.area === area && q.key === q.selected).length,
    })));
    expect(profile.topics.map(({ area }) => scored.filter(q => q.area === area && rows.get(q.id)!.calculation).length))
      .toEqual(profile.topics.map(t => t.math));
    expect(await rpc.resume({ ...input, ticket })).toEqual({ status: "sealed" });
    expect(await rpc.review({ ...input, ticket: report.ticket })).toEqual(report);
  });

  it("passes 70 with all pretests wrong and fails 69 with all pretests right across workers", async () => {
    const { rpc, input } = await paidNYTreatment();
    const worker = treatmentWorker(nyMockVersion, 10);
    const masks = new Set<string>();
    for (const target of [70, 69]) {
      const form = await rpc.start(input);
      expect(await worker.resumeMock(input.owner, form.ticket)).toEqual(form);
      // Submit a blank copy on the independent worker to build an exact fixture
      // using only a completed review. Active responses stay blind.
      const fixture = await worker.finishMock(input.owner, form.ticket, Array(110).fill(null));
      if (fixture.status !== "submitted") throw new Error("Expected blank review");
      expect(fixture).toMatchObject({ correct: 0, total: 100, unanswered: 100, passed: false });
      const positions = fixture.items.flatMap((q, i) => q.unscored ? [i] : []);
      expect(positions).toHaveLength(10);
      masks.add(positions.join());
      let scored = 0;
      const answers = fixture.items.map(q => {
        const right = q.unscored ? target === 69 : scored++ < target;
        return right ? q.key : (q.key + 1) % 4;
      });
      const report = await rpc.finish({ ...input, ticket: form.ticket, answers });
      if (report.status !== "submitted") throw new Error("Expected grade");
      expect(report).toMatchObject({ correct: target, total: 100, unanswered: 0, passed: target === 70 });
      expect(report.items.flatMap((q, i) => q.unscored ? [i] : [])).toEqual(positions);
      expect(report.items.filter(q => q.unscored && q.key === q.selected)).toHaveLength(target === 69 ? 10 : 0);
      expect(await worker.readReview(input.owner, report.ticket)).toEqual(report);
    }
    expect(masks.size).toBe(2);
  });

  it("honors a signed 100-item v1 draft and receipt without allowing new legacy starts", async () => {
    const { rpc, input } = await paidNYTreatment();
    const legacy = { ...input, nyMock: { grade: "3A", version: "ny-outline-2026-12-v1" } } as const;
    const worker = treatmentWorker(legacy.nyMock.version, 0);
    const form = await worker.startMock(input.owner);
    expect(form.items).toHaveLength(100);
    await expect(rpc.start(legacy)).rejects.toMatchObject({ code: "BAD_REQUEST" });
    await expect(rpc.resume({ ...input, ticket: form.ticket })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(await rpc.resume({ ...legacy, ticket: form.ticket })).toEqual(form);
    const report = await rpc.finish({ ...legacy, ticket: form.ticket, answers: blank() });
    if (report.status !== "submitted") throw new Error("Expected legacy submission");
    expect(report).toMatchObject({ correct: 0, total: 100, unanswered: 100, passed: false });
    expect(report.items.every(q => !("unscored" in q))).toBe(true);
    expect(await rpc.review({ ...legacy, ticket: report.ticket })).toEqual(report);
    await expect(rpc.review({ ...input, ticket: report.ticket })).rejects.toMatchObject({ code: "BAD_REQUEST" });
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
