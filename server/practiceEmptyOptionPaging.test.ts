import { execFileSync } from "node:child_process";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { questions } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { resolveAccessForRequest } from "./_core/accessService";
import { issueAssessmentActivity } from "./assessmentActivity";
import { issuePracticeReceipt } from "./practiceQuestionReceipt";
import { quizRouter } from "./routers/quizRouter";
import { PracticeQueue } from "../client/src/lib/practiceQueue";
import { resolveCourseKey } from "../shared/courseRegistry";

vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./_core/accessService", async original => ({ ...await original<typeof import("./_core/accessService")>(), resolveAccessForRequest: vi.fn() }));
vi.mock("./assessmentActivity", () => ({ issueAssessmentActivity: vi.fn(async () => ({ tracking: false })) }));
vi.mock("./practiceQuestionReceipt", async original => ({ ...await original<typeof import("./practiceQuestionReceipt")>(), issuePracticeReceipt: vi.fn(async () => "fixture-receipt") }));
vi.mock("./teams/attemptAttribution", () => ({ resolveAttemptAttribution: vi.fn(async () => ({ orgId: null, organizationMemberId: null, flexLicenceId: null })) }));

const ctx = { user: null, studentEmail: null, req: { headers: {} }, res: {} } as TrpcContext;
const caller = quizRouter.createCaller(ctx);
const dialect = new MySqlDialect();
const choices = ["Original B", "Original A", "Third", "Fourth"];
const question = (questionNum: number, overrides: Record<string, unknown> = {}) => ({
  id: questionNum + 9000, questionNum, bankKey: "class1-water", module: "Safety", topic: null,
  difficulty: "easy", question: `Synthetic ${questionNum}`, options: JSON.stringify(choices),
  correctIndex: 1, explanation: "Synthetic explanation", steps: null, tip: null, isCalc: "no",
  cognitiveLevel: "recall", reviewStatus: "approved", ...overrides,
});
type Row = ReturnType<typeof question>;
type Query = { sql: string; params: unknown[]; limit?: number; rows: number };
let queries: Query[];

// The router's real Drizzle projection/predicate/order/limit runs against only
// fixture CTEs, in a query-only in-memory SQLite connection. MySQL JSON scalar
// functions are emulated; this is not a live MySQL/TiDB compatibility test.
const executeFixture = `import sqlite3,json,sys,re
p=json.load(sys.stdin)
c=sqlite3.connect(':memory:')
c.execute('PRAGMA query_only=ON')
c.row_factory=sqlite3.Row
def parse(v): return json.loads(v)
def valid(v):
 try: parse(v); return 1
 except: return 0
def extract(v,path):
 value=parse(v)
 match=re.fullmatch(r'\\$\\[(\\d+)\\]',path)
 if not match or not isinstance(value,list) or int(match[1])>=len(value): return None
 return json.dumps(value[int(match[1])],ensure_ascii=False)
def kind(v):
 if v is None: return None
 x=parse(v)
 return 'NULL' if x is None else 'BOOLEAN' if isinstance(x,bool) else 'ARRAY' if isinstance(x,list) else 'OBJECT' if isinstance(x,dict) else 'STRING' if isinstance(x,str) else 'INTEGER' if isinstance(x,int) else 'DOUBLE'
def unquote(v):
 if v is None: return None
 x=parse(v)
 return x if isinstance(x,str) else v
c.create_function('JSON_VALID',1,valid)
c.create_function('JSON_TYPE',1,kind)
c.create_function('JSON_LENGTH',1,lambda v: len(parse(v)) if isinstance(parse(v),(list,dict)) else 1)
c.create_function('JSON_EXTRACT',2,extract)
c.create_function('JSON_UNQUOTE',1,unquote)
c.create_function('CHAR_LENGTH',1,lambda v: len(v) if v is not None else None)
c.create_function('OCTET_LENGTH',1,lambda v: len(v.encode('utf-8',errors='surrogatepass')) if isinstance(v,str) else len(v) if v is not None else None)
c.create_function('UTF16',1,lambda v: v.encode('utf-16-le',errors='surrogatepass') if v is not None else None)
c.create_function('RAND',0,lambda: 0)
query=re.sub(r'CONVERT\\(JSON_UNQUOTE\\((JSON_EXTRACT\\([^)]*\\))\\) USING utf16\\)',r'UTF16(JSON_UNQUOTE(\\1))',p['sql'])
print(json.dumps([dict(r) for r in c.execute(query,p['params'])]))
`;

function useBank(rows: Row[], savedAttempts: Record<string, unknown>[] = [], savedBookmarks: Record<string, unknown>[] = []) {
  const columns = Object.keys(question(1));
  const cells = rows.length ? rows.map(row => `SELECT ${columns.map(() => "?").join(",")}`).join(" UNION ALL ")
    : `SELECT ${columns.map(() => "NULL").join(",")} WHERE 0`;
  const cte = (name: string, keys: string[], rows: Record<string, unknown>[]) =>
    `${name}(${keys.map(key => `\`${key}\``).join(",")}) AS (${rows.length ? rows.map(row =>
      `SELECT ${keys.map(key => row[key] == null ? "NULL" : typeof row[key] === "number" ? row[key] : `'${String(row[key]).replaceAll("'", "''")}'`).join(",")}`).join(" UNION ALL ")
      : `SELECT ${keys.map(() => "NULL").join(",")} WHERE 0`})`;
  const prefix = `WITH questions(${columns.map(c => `\`${c}\``).join(",")}) AS (${cells}), ` +
    cte("question_attempts", ["id", "userId", "studentEmail", "courseKey", "examType", "bankKey", "topic", "questionId", "correct", "confidence", "createdAt"], savedAttempts) + ", " +
    cte("bookmarks", ["userId", "studentEmail", "bankKey", "questionId"], savedBookmarks) + " ";
  const fixtureParams = rows.flatMap(row => columns.map(key => (row as Record<string, unknown>)[key]));
  vi.mocked(getDb).mockResolvedValue({ select: (fields: Record<string, unknown>) => ({ from: (table: unknown) => {
    if (table !== questions) throw new Error("Unexpected table in isolated fixture");
    let filter: any;
    let order: any[] = [];
    let limit: number | undefined;
    const builder = {
      where(value: unknown) { filter = value; return builder; },
      orderBy(...value: unknown[]) { order = value; return builder; },
      limit(value: number) { limit = value; return builder; },
      then(resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) {
        try {
          const projection = sql.join(Object.entries(fields).map(([key, value]) => sql`${value as any} AS ${sql.identifier(key)}`), sql`, `);
          const compiled = dialect.sqlToQuery(sql`SELECT ${projection} FROM ${questions} WHERE ${filter}${order.length ? sql` ORDER BY ${sql.join(order, sql`, `)}` : sql``}${limit === undefined ? sql`` : sql` LIMIT ${limit}`}`);
          const result = JSON.parse(execFileSync("python3", ["-c", executeFixture], {
            input: JSON.stringify({ sql: prefix + compiled.sql, params: [...fixtureParams, ...compiled.params] }), encoding: "utf8",
          }));
          queries.push({ ...compiled, limit, rows: result.length });
          return resolve(result);
        } catch (error) { return reject(error); }
      },
    };
    return builder;
  } }) } as never);
}

beforeEach(() => { vi.clearAllMocks(); queries = []; vi.mocked(resolveAccessForRequest).mockResolvedValue(true); });

function expectBoundedPages(limit: number) {
  const pages = queries.filter(q => q.sql.includes(" AS `options`"));
  expect(pages.length).toBeGreaterThan(0);
  expect(pages.every(q => q.limit !== undefined && q.limit <= limit + 1 && q.rows <= limit + 1)).toBe(true);
}

describe("practice eligible paging through the real router", () => {
  it("reports no eligible inventory or continuation for the one empty-option row", async () => {
    useBank([question(41, { options: '["A","","C","D"]' })]);
    const result = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 1 });
    expect(result.questions).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.hasMore).toBe(false);
    expectBoundedPages(1);
  });

  it("pages past bad rows, counts eligible questions before exclusions, and stops on the exact boundary", async () => {
    useBank([question(41, { options: '["A","","C","D"]' }), question(42, { options: '["","B","C","D"]' }), question(201), question(202)]);
    const first = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 1 });
    expect(first.questions.map(q => q.id)).toEqual([201]);
    expect(first).toMatchObject({ total: 2, hasMore: true, locked: false });
    const second = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 1, excludeIds: [201] });
    expect(second.questions.map(q => q.id)).toEqual([202]);
    expect(second).toMatchObject({ total: 2, hasMore: false });
    expect(second.questions[0]).toMatchObject({ options: choices, correctIndex: 1, attemptToken: "fixture-receipt" });
    expect(issuePracticeReceipt).toHaveBeenLastCalledWith("class1-water", [202], expect.any(String), false, expect.any(Object));
    const last = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 1, excludeIds: [201, 202] });
    expect(last).toMatchObject({ questions: [], total: 2, hasMore: false });
    expectBoundedPages(1);
  });

  it("the actual Next queue reaches both eligible IDs and does not request an empty continuation", async () => {
    useBank([question(41, { options: '["A","","C","D"]' }), question(201), question(202)]);
    const fetch = vi.fn(excludeIds => caller.getRandomQuestions({ bankKey: "class1-water", limit: 1, excludeIds }));
    const queue = new PracticeQueue(fetch);
    expect((await queue.take(pool => pool[0] ?? null))?.id).toBe(201);
    expect((await queue.take(pool => pool[0] ?? null))?.id).toBe(202);
    expect(await queue.take(pool => pool[0] ?? null)).toBeNull();
    expect(queue.total).toBe(2);
    expect(queue.exhausted).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("matches the shared U.S. total to paid practice and omits malformed or regional rows", async () => {
    const bankKey = "wpi-class2-water";
    useBank([
      question(91, { bankKey, options: '["A","B","C"]' }),
      question(92, { bankKey, steps: "invalid" }),
      question(93, { bankKey, correctIndex: -1 }),
      question(94, { bankKey, explanation: "Ontario permit" }),
      question(95, { bankKey }),
      question(96, { bankKey, isCalc: "yes" }),
    ]);
    const input = { bankKey, usPractice: true } as const;
    const page = await caller.getRandomQuestions(input);
    expect(page).toMatchObject({ total: 2, locked: false, hasMore: false });
    const full = await caller.getQuestions(input);
    expect(full.questions.map(q => q.id)).toEqual([95, 96]);
    expect(full.total).toBe(page.total);
    expect((await caller.getQuestions({ bankKey })).questions.map(q => q.id)).toEqual([94, 95, 96]);
  });

  it("rejects exactly parser-invalid options/steps without trimming or rewriting choices", async () => {
    const bad = ["broken", '[]', '["A","B","C"]', '["A","B","C","D","E"]', '["A",null,"C","D"]', '["A",7,"C","D"]', JSON.stringify(["A", "x".repeat(20001), "C", "D"])];
    useBank([...bad.map((options, i) => question(i + 1, { options })), question(20, { correctIndex: 4 }), question(21, { correctIndex: -1 }), question(22, { steps: "broken" }),
      question(201, { options: JSON.stringify([" ", "B", "C", "D"]), steps: "" }), question(202, { options: JSON.stringify(["x".repeat(20000), "B", "C", "D"]), steps: "null" })]);
    const result = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 2 });
    expect(result.questions.map(q => q.id)).toEqual([201, 202]);
    expect(result).toMatchObject({ total: 2, hasMore: false });
    expect(result.questions[0].options[0]).toBe(" ");
    expect(result.questions[1].options[0]).toHaveLength(20000);
    expectBoundedPages(2);
  });

  it.each(["class1-water", "wpi-class1-water", "us-class1-water"])("preserves course/region bank resolution and slice/governance filters for %s", async bankKey => {
    useBank([question(41, { options: '["A","","C","D"]', topic: "Pumps", difficulty: "hard", isCalc: "yes" }),
      question(201, { topic: "Pumps", difficulty: "hard", isCalc: "yes" }), question(202),
      question(203, { bankKey: "class1-wastewater", topic: "Pumps", difficulty: "hard", isCalc: "yes" }),
      question(204, { reviewStatus: "rejected", topic: "Pumps", difficulty: "hard", isCalc: "yes" })].map(row =>
        row.bankKey === "class1-water" ? { ...row, bankKey: resolveCourseKey(bankKey)!.questionBankKey } : row));
    const result = await caller.getRandomQuestions({ bankKey, module: "Safety", topic: "Pumps", calcOnly: true, difficulty: "hard", limit: 1 });
    expect(result.questions.map(q => q.id)).toEqual([201]);
    expect(result).toMatchObject({ total: 1, hasMore: false, topicUnavailable: false });
    expectBoundedPages(1);
  });

  it("retains identity/course/latest-attempt isolation for missed, low-confidence and bookmarked pages", async () => {
    const attempt = { id: 1, userId: null, studentEmail: "owner@example.test", courseKey: "class1-water", examType: "class1-water", bankKey: "class1-water", questionId: 201, correct: "no", confidence: "low", createdAt: "2026-12-04 10:00:00" };
    useBank([question(41, { options: '["A","","C","D"]' }), question(201), question(202), question(203), question(204)],
      [attempt, { ...attempt, id: 2, questionId: 41 }, { ...attempt, id: 3, questionId: 202 },
        { ...attempt, id: 4, questionId: 202, correct: "yes", confidence: "high", createdAt: "2026-12-04 11:00:00" },
        { ...attempt, id: 5, questionId: 203, studentEmail: "other@example.test" },
        { ...attempt, id: 6, questionId: 204, courseKey: "class1-wastewater" }],
      [{ studentEmail: "owner@example.test", bankKey: "class1-water", questionId: 41 },
        { studentEmail: "owner@example.test", bankKey: "class1-water", questionId: 201 },
        { studentEmail: "other@example.test", bankKey: "class1-water", questionId: 203 },
        { studentEmail: "owner@example.test", bankKey: "class1-wastewater", questionId: 204 }]);
    const learner = quizRouter.createCaller({ ...ctx, studentEmail: "owner@example.test" });
    for (const reviewMode of ["missed", "low-confidence", "bookmarked"] as const) {
      const result = await learner.getRandomQuestions({ bankKey: "class1-water", reviewMode, limit: 1 });
      expect(result.questions.map(q => q.id)).toEqual([201]);
      expect(result).toMatchObject({ total: 1, hasMore: false });
    }
    await expect(caller.getRandomQuestions({ bankKey: "class1-water", reviewMode: "missed" })).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expectBoundedPages(1);
  });

  it("does not declare an invalid-only existing topic absent from the learner-visible bank", async () => {
    useBank([question(41, { topic: "Existing", options: '["A","","C","D"]' })]);
    const existing = await caller.getRandomQuestions({ bankKey: "class1-water", topic: "Existing", limit: 1 });
    expect(existing).toMatchObject({ questions: [], total: 0, hasMore: false, topicUnavailable: false });
    const absent = await caller.getRandomQuestions({ bankKey: "class1-water", topic: "Absent", limit: 1 });
    expect(absent).toMatchObject({ questions: [], total: 0, hasMore: false, topicUnavailable: true });
  });

  it("keeps the public preview fixed before eligibility, filters and exclusions without refilling it", async () => {
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    useBank([question(1, { options: '["A","","C","D"]' }), ...Array.from({ length: 20 }, (_, i) => question(i + 2))]);
    const first = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 50 });
    expect(first.questions.map(q => q.id)).toEqual(Array.from({ length: 14 }, (_, i) => i + 2));
    expect(first).toMatchObject({ total: 14, hasMore: false, locked: true });
    const exhausted = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 50, excludeIds: first.questions.map(q => q.id) });
    expect(exhausted).toMatchObject({ questions: [], total: 14, hasMore: false, locked: true });
    expect(issueAssessmentActivity).toHaveBeenCalledTimes(2);
    const pages = queries.filter(q => q.sql.includes(" AS `options`") && q.limit !== undefined);
    expect(pages.every(q => q.limit! <= 51)).toBe(true);
  });

  it("keeps mapped OIT wastewater out of fixed preview pages without changing full access", async () => {
    useBank([question(1600, { bankKey: "oit", module: "Secondary & Biological Treatment" }),
      question(1611, { bankKey: "oit", module: "Secondary & Biological Treatment" }),
      question(1700, { bankKey: "oit", module: "Math & Calculations" }),
      question(1701, { bankKey: "oit", module: "Hydraulics" })]);
    vi.mocked(resolveAccessForRequest).mockResolvedValue(false);
    const preview = await caller.getRandomQuestions({ bankKey: "oit", limit: 50 });
    expect(preview.questions.map(q => q.id)).toEqual([1600, 1701]);
    expect(preview).toMatchObject({ locked: true, total: 2, hasMore: false });
    const exhausted = await caller.getRandomQuestions({ bankKey: "oit", limit: 50, excludeIds: [1600, 1701] });
    expect(exhausted).toMatchObject({ locked: true, questions: [], total: 2, hasMore: false });
    vi.mocked(resolveAccessForRequest).mockResolvedValue(true);
    const full = await caller.getRandomQuestions({ bankKey: "oit", limit: 50 });
    expect(full.questions.map(q => q.id)).toEqual([1600, 1611, 1700, 1701]);
    expect(full).toMatchObject({ locked: false, total: 4 });
  });

  it("preserves the 50-question request cap with only one lookahead row", async () => {
    useBank(Array.from({ length: 52 }, (_, i) => question(i + 1)));
    const result = await caller.getRandomQuestions({ bankKey: "class1-water", limit: 50 });
    expect(result.questions).toHaveLength(50);
    expect(result).toMatchObject({ total: 52, hasMore: true });
    expectBoundedPages(50);
    await expect(caller.getRandomQuestions({ bankKey: "class1-water", limit: 51 })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
