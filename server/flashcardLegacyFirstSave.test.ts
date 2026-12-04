import { getTableColumns, getTableName, sql, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { expect, it, vi } from "vitest";
import {
  flashcardProgress as Legacy,
  flashcardProgressState as State,
  flashcardProgressOperations as Ops,
} from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { flashcardRouter } from "./routers/flashcardRouter";

vi.mock("./db", () => ({ getDb: vi.fn() })); // ../db from the router

type Table = typeof Legacy | typeof State | typeof Ops;
type Progress = typeof State.$inferSelect;
type Receipt = Omit<typeof Ops.$inferSelect, "createdAt">;
type Store = { legacy: Progress[]; current: Progress[]; receipts: Receipt[] };
const dialect = new MySqlDialect();
let dbTrace: object[] = [];

// Evaluate the real Drizzle predicate and bindings. Only ANDs of column = ?
// are needed here; don't silently accept a different expression or table.
function predicate(table: Table, condition: SQL) {
  const { sql: text, params } = dialect.sqlToQuery(condition);
  const columns = Object.entries(getTableColumns(table));
  const keys = text.replace(/[()]/g, "").split(" and ").map(term => {
    const field = columns.find(([, col]) => dialect.sqlToQuery(sql`${col} = ?`).sql === term);
    if (!field) throw new Error(`Unsupported WHERE on ${getTableName(table)}: ${text}`);
    return field[0];
  });
  if (keys.length !== params.length) throw new Error(`Wrong binding count: ${text}`);
  return (row: object) =>
    keys.every((k, i) => Reflect.has(row, k) && Reflect.get(row, k) === params[i]);
}

function select(d: Store, trace?: string[]) {
  return { from: (t: Table) => ({
    where(condition: SQL) {
      const rows: object[] | undefined =
        t === Legacy ? d.legacy : t === State ? d.current : t === Ops ? d.receipts : undefined;
      if (!rows) throw new Error("Unexpected SELECT");
      const hits = rows.filter(predicate(t, condition)).map(r => ({ ...r }));
      dbTrace.push({ action: "select", table: getTableName(t), ...dialect.sqlToQuery(condition), rows: structuredClone(hits) });
      const limit = (n: number) => {
        const page = Promise.resolve(hits.slice(0, n));
        return Object.assign(page, {
          for(mode: string) {
            if (!trace || mode !== "update") throw new Error(`Unexpected lock: ${mode}`);
            trace.push(`lock ${getTableName(t)}`);
            dbTrace.push({ action: "lock", table: getTableName(t), mode });
            return page;
          },
        });
      };
      return Object.assign(limit(hits.length), { limit });
    },
  }) };
}

function txFor(d: Store, trace: string[]) {
  return {
    select: () => select(d, trace),
    insert(t: Table) {
      if (t === Ops) return { values(v: Receipt) {
        if (d.receipts.some(r => r.operationId === v.operationId)) throw new Error("Duplicate receipt");
        d.receipts.push({ ...v });
        dbTrace.push({ action: "insert receipt", values: { ...v } });
        trace.push("insert receipt");
      } };
      if (t !== State) throw new Error("Unexpected INSERT");
      return { values: (v: Omit<Progress, "id">) => ({
        onDuplicateKeyUpdate({ set }: { set: { id: SQL } }) {
          // Model id = id, not an unconditional ignore of any duplicate update.
          expect(Object.keys(set)).toEqual(["id"]);
          expect(dialect.sqlToQuery(set.id)).toEqual(dialect.sqlToQuery(sql`${State.id}`));
          dbTrace.push({ action: "insert state or id=id on duplicate", values: { ...v } });
          const exists = d.current.some(r => r.email === v.email && r.examType === v.examType);
          trace.push(exists ? "reuse" : `seed ${v.totalCards}`);
          if (!exists) d.current.push({ ...v, id: 1 + Math.max(0, ...d.current.map(r => r.id)) });
        },
      }) };
    },
    update(t: Table) {
      if (t !== State) throw new Error("Unexpected UPDATE");
      return { set: (patch: Partial<Progress>) => ({
        where(condition: SQL) {
          for (const r of d.current.filter(predicate(t, condition))) Object.assign(r, patch);
          trace.push("update state");
          dbTrace.push({ action: "update state", values: { ...patch }, ...dialect.sqlToQuery(condition) });
        },
      }) };
    },
  };
}

// In-memory transaction/uniqueness semantics only: lock requests are observed,
// not acquired. No service connection or real concurrency proof is involved.
function fixture(legacy: Progress[], current: Progress[] = []) {
  dbTrace = [];
  const data: Store = structuredClone({ legacy, current, receipts: [] });
  const traces: string[][] = [];
  const db = {
    select: () => select(data),
    async transaction<T>(run: (tx: ReturnType<typeof txFor>) => Promise<T>) {
      dbTrace.push({ action: "begin transaction", data: structuredClone(data) });
      const draft = structuredClone(data);
      const trace: string[] = [];
      traces.push(trace);
      const result = await run(txFor(draft, trace));
      Object.assign(data, draft); // rejected transactions never publish their writes
      dbTrace.push({ action: "commit transaction", data: structuredClone(data) });
      return result;
    },
  };
  vi.mocked(getDb).mockResolvedValue(db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
  return { data, traces };
}

const email = "cards@example.invalid", other = "other@example.invalid", examType = "class1-water";
const first = "00000000-0000-4000-8000-000000000001", second = "00000000-0000-4000-8000-000000000002";
const caller = (studentEmail: string) => flashcardRouter.createCaller({
  user: null, studentEmail, req: { headers: {} }, res: {},
} as TrpcContext);
const cards = caller(email);
const row = (id: number, ids: (string | number)[], totalCards: number, owner = email, course = examType): Progress =>
  ({ id, email: owner, examType: course, knownIds: JSON.stringify(ids), totalCards });
const rate = (operationId: string, id: number, known: boolean, totalCards: number) =>
  ({ examType, operationId, changes: [{ id, known }], totalCards });

async function views(knownIds: string[], totalCards: number, otherCourses = {}) {
  const progress = await cards.getProgress({ examType });
  dbTrace.push({ action: "handler result", method: "getProgress", result: progress });
  expect.soft(progress).toEqual({ knownIds, totalCards });
  const all = await cards.getAllProgress();
  dbTrace.push({ action: "handler result", method: "getAllProgress", result: all });
  expect.soft(all).toEqual({
    progress: { ...otherCourses, [examType]: { knownCount: knownIds.length, totalCards } },
  });
}

const disjoint = [row(1, [11], 1), row(2, [22], 1)];
const locks = [State, Ops].map(t => `lock ${getTableName(t)}`);
const writes = ["insert receipt", "update state"];

it.each([
  { label: "smaller input", samples: disjoint, input: 1, before: 2, after: 2 },
  { label: "larger input", samples: disjoint, input: 8, before: 2, after: 8 },
  { label: "larger historical total", samples: [row(1, [11], 1), row(2, [22], 17)], input: 3, before: 17, after: 17 },
  { label: "repeated ID", samples: [...disjoint, row(3, ["11"], 1)], input: 1, before: 2, after: 2 },
])("carries the denominator through the first explicit removal: $label", async ({ samples, input, before, after }) => {
  const history = [...samples, row(8, [88], 80, other), row(9, [99], 90, email, "oit")];
  const bystanders = [row(8, ["8"], 8, other), row(9, ["9"], 9, email, "oit")];
  const side = { oit: { knownCount: 1, totalCards: 9 } };
  const { data, traces } = fixture(history, bystanders);

  await views(["11", "22"], before, side);
  expect(data).toEqual({ legacy: history, current: bystanders, receipts: [] });
  expect(traces).toEqual([]);

  const saved = await cards.updateProgress(rate(first, 22, false, input));
  dbTrace.push({ action: "handler result", method: "updateProgress", input: rate(first, 22, false, input), result: saved });
  expect.soft(saved).toEqual({
    success: true, knownIds: ["11"], totalCards: after,
  });
  await views(["11"], after, side);
  if (input === 1 && samples === disjoint) console.log("FIRST_SAVE_DB_TRACE", JSON.stringify(dbTrace, null, 2));
  expect(data.current).toEqual([
    ...bystanders, expect.objectContaining({ email, examType, knownIds: '["11"]', totalCards: after }),
  ]);
  expect(data.receipts).toEqual([{
    operationId: first, email, examType, payloadHash: expect.stringMatching(/^[0-9a-f]{64}$/),
  }]);
  expect(data.legacy).toEqual(history);
  expect(traces).toEqual([[`seed ${after}`, ...locks, ...writes]]);
});

it("does not reseed existing state or replay a receipted edit over a later rating", async () => {
  const history = [row(1, [11, 22, 33], 50)];
  const existing = row(7, ["55"], 1);
  const { data, traces } = fixture(history, [existing]);
  await views(["55"], 1);

  const add = rate(first, 77, true, 1);
  expect(await cards.updateProgress(add)).toEqual({ success: true, knownIds: ["55", "77"], totalCards: 2 });
  const latest = { success: true, knownIds: ["55"], totalCards: 2 };
  expect(await cards.updateProgress(rate(second, 77, false, 1))).toEqual(latest);
  const committed = structuredClone(data);

  expect(await cards.updateProgress(add)).toEqual(latest);
  await expect(cards.updateProgress({ ...add, totalCards: 4 })).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(caller(other).updateProgress(add)).rejects.toMatchObject({ code: "CONFLICT" });

  await views(["55"], 2);
  expect(data).toEqual(committed);
  expect(data.current).toEqual([{ ...existing, totalCards: 2 }]);
  expect(data.receipts.map(r => r.operationId)).toEqual([first, second]);
  expect(data.legacy).toEqual(history);
  expect(traces).toEqual([
    ["reuse", ...locks, ...writes], ["reuse", ...locks, ...writes],
    ["reuse", ...locks], ["reuse", ...locks],
    ["seed 1", ...locks], // other learner's provisional insert rolled back
  ]);
});
