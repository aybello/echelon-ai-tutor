import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { bookmarks, examResults, questionAttempts, questions } from "../drizzle/schema";
import { courseDiscovery } from "../shared/courseDiscovery";
import { buildPricingHref } from "../shared/funnelNavigation";
import { purchasedCourseNavigation } from "../client/src/pages/accountAccess";
import { formatProductPrice, getAllUnlockedExamTypes, getProductByKey } from "../shared/products";
import { getCourseSeoPage } from "../shared/seoCatalog";
import {
  TEXAS_ELECTRICIAN_AREAS, TEXAS_ELECTRICIAN_MOCK_NUMBERS, TEXAS_ELECTRICIAN_MODULE_TARGETS, TEXAS_ELECTRICIAN_PART_KEYS, TEXAS_ELECTRICIAN_PARTS,
  TEXAS_ELECTRICIAN_PRACTICE_NUMBERS, texasElectricianTargets,
} from "../shared/texasElectricianBlueprint";
import { TEXAS_ELECTRICIAN_EXAM_SECTIONS, TEXAS_ELECTRICIAN_FAQ, TEXAS_ELECTRICIAN_FREE_TOOLS, TEXAS_ELECTRICIAN_LIMITS } from "../shared/texasElectricianPage";
import { tradeMenuForPath, US_TRADES } from "../shared/trades";
import { getReleasedUSProduct } from "../shared/usCommercialRelease";
import { buildTutorSystemPrompt } from "./_core/aiTutorPolicy";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { buildDynamicSitemap } from "./blogSsr";
import { getDb } from "./db";
import { electricianTestDb, type FakeDbOptions } from "./electricianDb.fixture";
import { seededRandom } from "./electrician309a.fixture";
import { issuedMockQuestions, mockOwner, scoredMockQuestionNums, verifyMockSession } from "./mockExamSession";
import { gatherNextStepInput } from "./nextStepData";
import { regionalPageMeta, STATIC_PAGE_META } from "./pageSsr";
import { appRouter } from "./routers";
import { isStateMockReserve } from "./stateMockReserve";
import { brandedShell } from "./staticHead";
import { stripe } from "./stripe/stripe";
import { drawTexasElectricianMock, parseTexasElectricianCards, parseTexasElectricianMockPool } from "./texasElectrician";
import { syntheticTexasCards, syntheticTexasMockPool, syntheticTexasPracticeRows, syntheticTexasStoredRows } from "./texasElectrician.fixture";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./tutorLLM", () => ({ invokeTutorLLM: vi.fn() }));
vi.mock("./tutorTurn", async original => ({ ...await original<typeof import("./tutorTurn")>(),
  executeTutorTurn: vi.fn(async (turn: unknown) => ({ turn })) }));
vi.mock("./analytics", async original => ({ ...await original<typeof import("./analytics")>(), trackEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock("./stripe/stripe", () => ({ stripe: { checkout: { sessions: { create: vi.fn() } } } }));
vi.mock("./stripe/paymentSchemaReadiness", () => ({ assertIndividualPaymentSchemaReady: vi.fn() }));
// Every test reads synthetic stored rows through the real loader, against a synthetic release record.
vi.mock("../content/tx-journeyman-electrician/release.json", async () =>
  ({ default: (await import("./texasElectrician.fixture")).syntheticTexasPackage().record }));

const COURSE = "tx-journeyman-electrician";
const poolFile = syntheticTexasMockPool();
const areaOf = new Map(poolFile.questions.map(row => [row.num, row]));
const reserved = (id: number) => id >= TEXAS_ELECTRICIAN_MOCK_NUMBERS.first && id <= TEXAS_ELECTRICIAN_MOCK_NUMBERS.last;
const isPractice = (id: number) => id >= TEXAS_ELECTRICIAN_PRACTICE_NUMBERS.first && id <= TEXAS_ELECTRICIAN_PRACTICE_NUMBERS.last;
const practiceRows = syntheticTexasPracticeRows();

function useDb(options: FakeDbOptions = {}) {
  const { db, ...log } = electricianTestDb({ courseKey: COURSE, releaseKey: "tx-journeyman-electrician-20270101", practiceRows, storedRows: syntheticTexasStoredRows }, options);
  vi.mocked(getDb).mockResolvedValue(db);
  return log;
}
const context = (learner: boolean, host = "echelonpass.com") => ({
  user: null, studentEmail: learner ? "learner@example.test" : null,
  req: { headers: { host, origin: `https://${host}` }, protocol: "https", get: () => undefined, ip: "127.0.0.1" },
  res: { setHeader: vi.fn(), cookie: vi.fn() },
}) as unknown as TrpcContext;
const visitor = () => appRouter.createCaller(context(false));
const learner = () => appRouter.createCaller(context(true));
const owner = () => mockOwner({ userId: null, studentEmail: "learner@example.test" });
const start = (grade: "TX-NEC" | "TX-CALC", caller = learner()) =>
  caller.exam.startMock({ courseKey: COURSE, usCountry: "US", usState: "TX", municipalGrade: grade } as never);

beforeEach(() => {
  vi.clearAllMocks();
  ENV.cookieSecret = "unit-test-secret-not-production";
});
afterEach(() => vi.mocked(Math.random).mockRestore?.());

describe("Pricing before the app loads", () => {
  const pricing = (host: string) => regionalPageMeta(STATIC_PAGE_META.find(page => page.path === "/pricing")!, host).bodyHtml ?? "";

  it("lists the Texas electrician pass on the US site only", () => {
    const us = pricing("echelonpass.com");
    expect(us).toContain('<a href="/courses/tx-journeyman-electrician">Texas Journeyman Electrician</a>: US$99 for 12 months');
    expect(us).not.toContain("CA$");
    expect(pricing("echeloninstitute.ca")).not.toContain("Texas Journeyman");
    // The operator catalogue itself stays about water and wastewater.
    expect(regionalPageMeta(STATIC_PAGE_META.find(page => page.path === "/us/courses")!, "echelonpass.com").bodyHtml).not.toContain("Texas Journeyman");
  });
});

describe("Texas electrician score history", () => {
  const history = (input: object) => learner().exam.getHistory({ sessionId: "test", examType: COURSE, ...input } as never);

  it.each([["TX-NEC", 56], ["TX-CALC", 24]] as const)("reads the last results of one part only: %s", async (municipalGrade, scored) => {
    const { filters } = useDb();
    await history({ municipalGrade });
    const [read] = filters.filter(filter => filter.table === examResults);
    expect(read.sql).toContain("`total` = ?");
    expect(read.params).toContain(scored);
  });

  it("leaves every other course's history unfiltered by length", async () => {
    const { filters } = useDb();
    await learner().exam.getHistory({ sessionId: "test", examType: "oit", municipalGrade: "TX-CALC" } as never);
    expect(filters.filter(filter => filter.table === examResults)[0].sql).not.toContain("`total` = ?");
  });
});

describe("Texas electrician outline", () => {
  it("matches the December 2026 bulletin", () => {
    expect(TEXAS_ELECTRICIAN_PARTS).toEqual({
      knowledge: { grade: "TX-NEC", name: "NEC Knowledge", questions: 59, scored: 56, minutes: 130 },
      calculations: { grade: "TX-CALC", name: "Calculations", questions: 26, scored: 24, minutes: 110 },
    });
    expect(TEXAS_ELECTRICIAN_AREAS.map(area => [area.code, area.knowledge, area.calculations])).toEqual([
      ["theory", 3, 2], ["services", 6, 4], ["feeders", 3, 3], ["branch", 10, 4], ["wiring", 10, 2],
      ["equipment", 10, 2], ["motors", 5, 2], ["controls", 1, 1], ["special", 6, 3], ["renewable", 2, 1],
    ]);
  });

  it("adds up to each part's scored and on-screen length", () => {
    const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
    for (const part of TEXAS_ELECTRICIAN_PART_KEYS) {
      expect(sum(TEXAS_ELECTRICIAN_AREAS.map(area => area[part]))).toBe(TEXAS_ELECTRICIAN_PARTS[part].scored);
      expect(sum(Object.values(texasElectricianTargets(part)))).toBe(TEXAS_ELECTRICIAN_PARTS[part].questions);
    }
    expect(sum(Object.values(TEXAS_ELECTRICIAN_MODULE_TARGETS))).toBe(80);
  });
});

describe("Texas electrician mock exams", () => {
  it.each(TEXAS_ELECTRICIAN_PART_KEYS)("starts 150 seeded %s mocks, each with the published count for every topic and no practice question", async part => {
    useDb({ pass: true });
    vi.spyOn(Math, "random").mockImplementation(seededRandom(20270101));
    const spec = TEXAS_ELECTRICIAN_PARTS[part];
    const caller = learner();
    const [pair] = poolFile.neverTogether;
    let largest = 0;
    for (let draw = 0; draw < 150; draw++) {
      const mock = await start(spec.grade, caller);
      const ids = mock.questions.map(question => question.id);
      expect(new Set(ids).size).toBe(spec.questions);
      expect(ids.every(id => reserved(id) && areaOf.get(id)!.part === part)).toBe(true);
      expect(pair.every(id => ids.includes(id))).toBe(false);
      const counts: Record<string, number> = {};
      for (const id of ids) counts[areaOf.get(id)!.module] = (counts[areaOf.get(id)!.module] ?? 0) + 1;
      expect(counts).toEqual(texasElectricianTargets(part));
      expect(mock).toMatchObject({ duration: spec.minutes * 60, examType: COURSE, municipalGrade: spec.grade, preview: false });
      largest = Math.max(largest, mock.token.length);
    }
    expect(largest).toBeLessThan(64_000);
  }, 120_000);

  it("has no general exam: a learner chooses a part", async () => {
    useDb({ pass: true });
    await expect(learner().exam.startMock({ courseKey: COURSE })).rejects.toMatchObject({ code: "BAD_REQUEST", message: "Choose which part of the exam to practice." });
  });

  it("sends no answer, explanation, working or scoring flag while the mock is open", async () => {
    useDb({ pass: true });
    for (const grade of ["TX-NEC", "TX-CALC"] as const) {
      const mock = await start(grade);
      expect(JSON.stringify(mock.questions)).not.toMatch(/PRIVATE|correctIndex|explanation|steps|scored|"part"/);
    }
  });

  it("repeats no scored question in a learner's first three mocks of a part", () => {
    const pool = parseTexasElectricianMockPool(syntheticTexasMockPool());
    for (const part of TEXAS_ELECTRICIAN_PART_KEYS) {
      const times = new Map<number, number>();
      const random = seededRandom(7);
      for (let form = 1; form <= 3; form++) {
        const { scored, unscored } = drawTexasElectricianMock(pool, part, times, random);
        expect(scored).toHaveLength(TEXAS_ELECTRICIAN_PARTS[part].scored);
        expect(unscored).toHaveLength(TEXAS_ELECTRICIAN_PARTS[part].questions - TEXAS_ELECTRICIAN_PARTS[part].scored);
        for (const question of scored) times.set(question.id, (times.get(question.id) ?? 0) + 1);
        expect(Math.max(...times.values())).toBe(1);
      }
    }
  });

  it("refuses a short pool and never fills the gap", () => {
    const pool = parseTexasElectricianMockPool(syntheticTexasMockPool());
    const feeders = TEXAS_ELECTRICIAN_AREAS.find(area => area.code === "feeders")!.name;
    expect(() => drawTexasElectricianMock({ ...pool, questions: pool.questions.filter(row => row.module !== feeders) }, "knowledge")).toThrow("feeders");
  });

  it("needs a pass", async () => {
    useDb();
    for (const caller of [visitor(), learner()]) await expect(start("TX-NEC", caller)).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("does not start while the stored questions are missing, and says what still works", async () => {
    vi.resetModules();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const db = await import("./db");
    const { db: empty } = electricianTestDb({ courseKey: COURSE, releaseKey: "tx-journeyman-electrician-20270101", practiceRows, storedRows: () => [] }, { pass: true });
    vi.mocked(db.getDb).mockResolvedValue(empty);
    (await import("./_core/env")).ENV.cookieSecret = "unit-test-secret-not-production";
    const { appRouter: fresh } = await import("./routers");
    await expect(start("TX-NEC", fresh.createCaller(context(true)) as never)).rejects.toMatchObject({
      code: "PRECONDITION_FAILED", message: expect.stringContaining("Practice questions, flashcards and notes remain available"),
    });
    vi.mocked(console.error).mockRestore();
  }, 60_000);

  it.each([["TX-NEC", 40, 56, true], ["TX-NEC", 39, 56, false], ["TX-CALC", 17, 24, true], ["TX-CALC", 16, 24, false]] as const)(
    "%s with %i of %i right: passed is %s, and unscored answers change nothing", async (grade, right, total, passed) => {
    const { inserted } = useDb({ pass: true });
    const caller = learner();
    const mock = await start(grade, caller);
    const manifest = verifyMockSession(mock.token, owner());
    const issued = issuedMockQuestions(manifest)!;
    const key = new Map(issued.map(question => [question.questionNum, question.correctIndex]));
    const scored = new Set(scoredMockQuestionNums(manifest));
    const unscored = new Set(mock.questions.map(question => question.id).filter(id => !scored.has(id)));
    expect(unscored.size).toBe(mock.questions.length - total);
    let left: number = right;
    const answers = mock.questions.map(question => {
      // Every unscored answer is right, so counting one by mistake would change the score.
      const correct = unscored.has(question.id) || left-- > 0;
      return { questionNum: question.id, selectedIndex: correct ? key.get(question.id)! : (key.get(question.id)! + 1) % 4 };
    });
    const submission = { sessionToken: mock.token, sessionId: mock.sessionId, examType: COURSE, bankKey: COURSE, answers } as const;
    const result = await caller.exam.submitMock(submission);
    expect(result).toMatchObject({ score: right, total, passed, persisted: true, unavailableCount: 0 });
    expect(result.review).toHaveLength(mock.questions.length);
    expect(result.review.filter(item => !item.scored).map(item => item.questionNum).sort()).toEqual([...unscored].sort());
    expect(result.review.every(item => item.correctIndex === key.get(item.questionNum) && item.explanation?.startsWith("PRIVATE"))).toBe(true);
    // Calculations show their working once the exam is over.
    expect(result.review.every(item => ("steps" in item && item.steps?.length === 3) === (grade === "TX-CALC"))).toBe(true);
    const part = grade === "TX-NEC" ? "knowledge" : "calculations";
    expect(Object.fromEntries(Object.entries(result.moduleBreakdown).map(([name, value]) => [name, value.total])))
      .toEqual(Object.fromEntries(TEXAS_ELECTRICIAN_AREAS.map(area => [area.name, area[part]])));
    expect(inserted.filter(row => row.table === examResults)).toHaveLength(1);
    expect(inserted.find(row => row.table === examResults)!.values).toMatchObject({ examType: COURSE, courseKey: COURSE, score: right, total, passed: passed ? "yes" : "no", stream: null });
    expect(inserted.find(row => row.table === questionAttempts)!.values).toHaveLength(total);

    const review = { examType: COURSE, messages: [{ role: "user" as const, content: "Why?" }], mockSessionToken: mock.token, mockReviewToken: result.reviewToken };
    const reply = await caller.tutor.chat({ ...review, questionNum: answers[0].questionNum }) as unknown as { turn: { systemPrompt: string } };
    expect(reply.turn.systemPrompt).toContain("PRIVATE explanation.");
    const other = poolFile.questions.find(row => !key.has(row.num))!;
    await expect(caller.tutor.chat({ ...review, questionNum: other.num })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("never lets the tutor open a reserved question outside a finished mock", async () => {
    useDb({ pass: true });
    await expect(learner().tutor.chat({ examType: COURSE, questionNum: poolFile.questions[0].num, messages: [{ role: "user", content: "Explain it" }] }))
      .rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});

describe("Texas electrician private files", () => {
  it.each<[string, (file: ReturnType<typeof syntheticTexasMockPool>) => void]>([
    ["a missing question", file => { file.questions.pop(); }],
    ["a repeated number", file => { file.questions[1].num = file.questions[0].num; }],
    ["a repeated question", file => { file.questions[1].question = file.questions[0].question; }],
    ["an unknown topic", file => { file.questions[0].module = "Plumbing"; }],
    ["a question moved to another topic", file => { file.questions[0].module = TEXAS_ELECTRICIAN_AREAS[1].name; }],
    ["a practice number", file => { file.questions[0].num = 1001; }],
    ["a calculation without steps", file => { file.questions.at(-1)!.steps = null; }],
    ["steps on a knowledge question", file => { file.questions[0].steps = [{ l: "Step", c: "Work" }]; }],
    ["two options alike", file => { file.questions[0].options[1] = file.questions[0].options[0].toUpperCase(); }],
    ["a pair that is not in the pool", file => { file.neverTogether = [[90001, 90900]]; }],
  ])("rejects a mock file with %s", (_name, change) => {
    const file = syntheticTexasMockPool();
    change(file);
    expect(() => parseTexasElectricianMockPool(file)).toThrow();
  });

  it.each<[string, (cards: ReturnType<typeof syntheticTexasCards>) => void]>([
    ["a card from another deck", cards => { cards[0].id = "309A-F-001"; }],
    ["a repeated ID", cards => { cards[1].id = cards[0].id; }],
    ["a blank side", cards => { cards[0].back = " "; }],
    ["an unknown topic", cards => { cards[0].module = "Plumbing"; }],
  ])("rejects a card file with %s", (_name, change) => {
    const cards = syntheticTexasCards();
    change(cards);
    expect(() => parseTexasElectricianCards(cards)).toThrow();
  });

  it("keeps the private content out of client, shared and build code, and the record free of text", () => {
    const walk = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? walk(`${directory}/${entry.name}`) : /\.(?:ts|tsx)$/.test(entry.name) ? [`${directory}/${entry.name}`] : []);
    for (const file of [...walk("client/src"), ...walk("shared"), "scripts/buildServer.ts"]) {
      const source = readFileSync(file, "utf8");
      expect(source, file).not.toContain("tx-journeyman-electrician-private");
      expect(source, file).not.toMatch(/(?:from|import\()\s*["'`][^"'`]*server\/texasElectrician/);
    }
    const record = JSON.parse(readFileSync("content/tx-journeyman-electrician/release.json", "utf8"));
    expect(Object.keys(record)).toEqual(["releaseKey", "reviewAttribution", "moduleTargets", "practice", "mock", "cards", "packageSha256"]);
    expect(JSON.stringify(record)).not.toMatch(/question|option|explanation|front|back/i);
    expect(record.moduleTargets).toEqual(TEXAS_ELECTRICIAN_MODULE_TARGETS);
    expect([record.practice.count, record.mock.count, record.cards.count]).toEqual([500, 255, 180]);
  });
});

describe("Texas electrician access", () => {
  it("gives a visitor the same 15 practice questions and nothing that needs a pass", async () => {
    useDb();
    const preview = await visitor().quiz.getQuestions({ bankKey: COURSE });
    expect(preview).toMatchObject({ locked: true, total: 500, trialLimit: 15 });
    expect(preview.questions.map(question => question.id).sort((a, b) => a - b)).toEqual(Array.from({ length: 15 }, (_, i) => 1001 + i));
    for (const filter of [{}, { calcOnly: true }, { module: TEXAS_ELECTRICIAN_AREAS[0].name }, { excludeIds: [1001, 1002] }, { resumeIds: [1400, 1401] }]) {
      const page = await visitor().quiz.getRandomQuestions({ bankKey: COURSE, ...filter });
      expect(page.locked).toBe(true);
      expect(page.questions.length).toBeLessThanOrEqual(15);
      expect(page.questions.every(question => question.id <= 1015)).toBe(true);
    }
    expect(await visitor().flashcard.getWrittenCards({ courseKey: COURSE })).toEqual({ available: true, locked: true, total: 180, cards: [] });
    await expect(visitor().tutor.chat({ examType: COURSE, questionNum: 1400, messages: [{ role: "user", content: "Explain it" }] })).rejects.toMatchObject({ code: "FORBIDDEN" });
    const quick = await visitor().quick10.start({ courseKey: COURSE });
    expect(quick.questions.every(question => question.id <= 1015)).toBe(true);
  });

  it("gives a pass holder practice, both mocks, the cards and the tutor, and never a reserved question in practice", async () => {
    useDb({ pass: true });
    const caller = learner();
    const practice = await caller.quiz.getQuestions({ bankKey: COURSE });
    expect(practice).toMatchObject({ locked: false, total: 500 });
    const seen = [...practice.questions, ...(await caller.quiz.getRandomQuestions({ bankKey: COURSE, resumeIds: [90001, 1002] })).questions];
    expect(seen.every(question => isPractice(question.id))).toBe(true);
    expect((await caller.flashcard.getWrittenCards({ courseKey: COURSE })).cards).toEqual(syntheticTexasCards());
    expect((await caller.access.auditMyEntitlements()).unlockedExamTypes).toEqual([COURSE]);
    await expect(caller.quiz.getInteractiveQuestions({ bankKey: COURSE })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(isStateMockReserve(COURSE, 90001)).toBe(true);
    expect(isStateMockReserve(COURSE, 1001)).toBe(false);
  });

  it("does not open the Canadian electrician course, and the Canadian pass does not open this one", async () => {
    expect(getAllUnlockedExamTypes([COURSE])).toEqual([COURSE]);
    expect(getAllUnlockedExamTypes(["electrician-309a"])).toEqual(["electrician-309a"]);
    expect(getAllUnlockedExamTypes(["bundle-all-access"])).not.toContain(COURSE);
    useDb({ pass: true });
    expect((await learner().flashcard.getWrittenCards({ courseKey: "electrician-309a" })).cards).toEqual([]);
  });

  it("counts only this deck's cards", async () => {
    useDb({ pass: true, knownIds: ["12", "309A-F-002", "TXE-F-002"] });
    expect(await learner().flashcard.getProgress({ examType: COURSE })).toEqual({ knownIds: ["TXE-F-002"], totalCards: 180 });
    expect((await learner().flashcard.getAllProgress()).progress[COURSE]).toEqual({ knownCount: 1, totalCards: 180 });
  });

  it("reads every saved list for this course without error", async () => {
    const { filters } = useDb({ pass: true });
    const caller = learner();
    await caller.quiz.getMissedQuestions({ examType: COURSE });
    await caller.dashboard.studyPlan({ examType: COURSE });
    await caller.dashboard.revisionPlan({ courseKey: COURSE });
    expect(filters.some(row => row.table === bookmarks)).toBe(true);
    expect(filters.some(row => row.table === questions && row.params.includes(COURSE))).toBe(true);
    const next = await gatherNextStepInput(await getDb() as never, { userId: null, email: "learner@example.test" }, COURSE);
    expect(next.modules).toEqual([]);
  });
});

describe("Texas electrician sale", () => {
  const buy = (host?: string) => appRouter.createCaller(context(false, host)).stripe.createCheckoutSession({ productKey: COURSE, email: "buyer@example.test", usState: "TX" } as never);

  it("refuses checkout until 100 practice questions are visible, then charges US$99 once", async () => {
    vi.mocked(stripe.checkout.sessions.create).mockResolvedValue({ url: "https://checkout.example.test/session" } as never);
    for (const visible of [0, 99]) {
      useDb({ visible });
      await expect(buy()).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    }
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    useDb({ visible: 100 });
    await buy();
    const session = vi.mocked(stripe.checkout.sessions.create).mock.lastCall![0]!;
    expect(session.mode).toBe("payment");
    expect(session.line_items).toHaveLength(1);
    expect(session.line_items![0]).toMatchObject({ quantity: 1, price_data: {
      currency: "usd", unit_amount: 9900, product_data: { name: "Texas Journeyman Electrician Pass" },
    } });
    expect(session.metadata).toMatchObject({ product_key: COURSE });
  });

  it("sends a buyer to practice and the mock exams of this course", () => {
    expect(purchasedCourseNavigation(COURSE, "echelonpass.com")?.links.map(link => link.path))
      .toEqual(expect.arrayContaining(["/us/texas-electrician", "/us/texas-electrician-mock"]));
  });

  it("is never sold in Canadian dollars or from the Canadian site", async () => {
    useDb({ visible: 500 });
    await expect(buy("echeloninstitute.ca")).rejects.toBeTruthy();
    expect(stripe.checkout.sessions.create).not.toHaveBeenCalled();
    expect(getReleasedUSProduct(COURSE)).toBe(getProductByKey(COURSE));
    expect(formatProductPrice(getProductByKey(COURSE)!)).toBe("US$99");
    expect(buildPricingHref(COURSE, null, "")).toBe(`/courses/${COURSE}#exam-pass`);
  });
});

describe("Texas electrician public pages", () => {
  const page = getCourseSeoPage(COURSE)!;
  const html = STATIC_PAGE_META.find(meta => meta.path === page.path)!.bodyHtml!.replace(/&#39;/g, "'");

  it("states the exam, the free tools, the limits and the price, as the app does", () => {
    for (const section of TEXAS_ELECTRICIAN_EXAM_SECTIONS) expect(html).toContain(`${section.name}: ${section.questions} scored questions`);
    for (const item of TEXAS_ELECTRICIAN_FAQ) { expect(html).toContain(item.question); expect(html).toContain(item.answer); }
    for (const tool of TEXAS_ELECTRICIAN_FREE_TOOLS) expect(html).toContain(tool.label);
    for (const text of ["US$99", "59 questions, 130 min", "26 questions, 110 min", TEXAS_ELECTRICIAN_LIMITS]) expect(html).toContain(text);
    expect(courseDiscovery(page, true).guidance.href).toContain("tdlr.texas.gov");
  });

  it("never claims approval, a comparison with the code book, or real exam questions", () => {
    const pages = STATIC_PAGE_META.filter(meta => meta.path.startsWith("/us/texas-electrician") || meta.path === page.path);
    expect(pages.map(meta => meta.path).sort()).toEqual([page.path, ...["", "-flashcards", "-formulas", "-mock"].map(tool => `/us/texas-electrician${tool}`)].sort());
    for (const meta of pages) {
      const copy = [meta.title, meta.description, meta.bodyHtml].join(" ");
      expect(copy, meta.path).not.toMatch(/approved by|endorsed|official questions|checked against|guarantee|water|operator|\u2014/i);
      expect(meta.usOnly, meta.path).toBe(true);
    }
  });

  it("appears in the US sitemap only", async () => {
    vi.mocked(getDb).mockResolvedValue(null as never);
    const us = await buildDynamicSitemap("echelonpass.com"), canada = await buildDynamicSitemap("echeloninstitute.ca");
    expect(us).toContain(`<loc>https://echelonpass.com/courses/${COURSE}</loc>`);
    for (const tool of ["mock", "flashcards", "formulas"]) expect(us).toContain(`<loc>https://echelonpass.com/us/texas-electrician-${tool}</loc>`);
    expect(canada).not.toContain("texas-electrician");
    expect(canada).not.toContain(COURSE);
  });

  it("gives each electrician course the menu of its own country", () => {
    const texas = US_TRADES.find(trade => trade.id === "electrician")!;
    for (const path of ["/us/texas-electrician", "/us/texas-electrician-mock?grade=TX-NEC", "/us/texas-electrician-games", `/courses/${COURSE}`]) {
      expect(tradeMenuForPath(path), path).toEqual({ trade: texas, us: true });
    }
    expect(tradeMenuForPath("/electrician-309a")?.us).toBe(false);
    expect(tradeMenuForPath("/us-texas-class-d-water")).toBeUndefined();
    const shell = brandedShell("", "echelonpass.com", `/courses/${COURSE}`);
    expect(shell).not.toMatch(/water|operator|309A/i);
    for (const link of texas.links) expect(shell).toContain(`href="${link.href}"`);
  });
});

describe("Texas electrician tutor", () => {
  const base = { courseName: "Course", question: null, selectedIndex: null, patternMode: false, recentPerformance: [], subject: "construction_electrician" as const };
  it("follows the 2026 US code without reciting it, and leaves the Canadian course unchanged", () => {
    const texas = buildTutorSystemPrompt({ ...base, courseKey: COURSE, examFamily: "us-state" });
    for (const rule of ["2026 National Electrical Code", "1.732 for root 3", "only when it appears in the REFERENCE DATA", "Never quote or reproduce code text", "Never give steps for working on energized equipment", "TDLR"]) {
      expect(texas).toContain(rule);
    }
    expect(texas).not.toMatch(/Red Seal|Skilled Trades Ontario|US gallons|mg\/L/);
    const canadian = buildTutorSystemPrompt({ ...base, courseKey: "electrician-309a", examFamily: "ontario" });
    expect(canadian).toContain("Use 1.73 for root 3, as on the exam's own formula sheet.");
    expect(canadian).not.toMatch(/TDLR|National Electrical Code/);
  });
});
