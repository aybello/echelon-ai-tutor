/** A fake database for electrician course tests. It holds synthetic rows only, and the real access code decides who is entitled. */
import { getTableName, sql, type Table } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { vi } from "vitest";
import { flashcardProgressState, purchases, questionAttempts, questionContentSnapshots, questions } from "../drizzle/schema";

const dialect = new MySqlDialect();
export type StoredRow = { questionNum: number; contentHash: string; payload: string };
export type StoredSet = "mock" | "cards";
type Filter = Parameters<MySqlDialect["sqlToQuery"]>[0];
export const compile = (filter?: Filter) => filter ? dialect.sqlToQuery(filter) : { sql: "", params: [] as unknown[] };
/** Apply only the question-number conditions of a compiled filter. */
function byNumber(where: ReturnType<typeof compile>) {
  const conditions = [...where.sql.matchAll(/`questionNum` (?:(not )?in \(([^)]*)\)|= \?)/g)].map(match => {
    const start = where.sql.slice(0, match.index).split("?").length - 1;
    const size = match[2] ? match[2].split("?").length - 1 : 1;
    return { not: Boolean(match[1]), ids: new Set(where.params.slice(start, start + size)) };
  });
  return (id: number) => conditions.every(({ not, ids }) => ids.has(id) !== not);
}
type Course = { courseKey: string; releaseKey: string; practiceRows: readonly { questionNum: number }[]; storedRows: (set: StoredSet) => StoredRow[] };
export type FakeDbOptions = { pass?: boolean; visible?: number; attempts?: { questionId: number; times: number }[]; knownIds?: string[]; stored?: (set: StoredSet) => StoredRow[] };

export function electricianTestDb({ courseKey: COURSE, releaseKey, practiceRows, storedRows }: Course, options: FakeDbOptions = {}) {
  const inserted: { table: unknown; values: any }[] = [];
  const filters: { table: unknown; sql: string; params: unknown[] }[] = [];
  const answer = (source: unknown, fields: Record<string, unknown> | undefined, where: ReturnType<typeof compile>) => {
    // Compare names: one test reloads the modules, which makes new table objects.
    const table = [purchases, questions, questionAttempts, questionContentSnapshots, flashcardProgressState].find(known => getTableName(known) === getTableName(source as Table));
    if (table === purchases) return options.pass ? [{
      id: 1, email: "learner@example.test", productKey: COURSE, status: "active",
      accessExpiresAt: new Date(Date.now() + 86_400_000), createdAt: new Date(),
    }] : [];
    if (table === questions) {
      if (fields && "questionCount" in fields) return [{ bankKey: COURSE, questionCount: options.visible ?? 500 }];
      const wanted = byNumber(where);
      const rows = practiceRows.slice(0, options.visible ?? 500).filter(row => wanted(row.questionNum));
      return fields && "total" in fields ? [{ total: rows.length }] : rows;
    }
    if (table === questionAttempts && fields && "times" in fields) {
      return (options.attempts ?? []).map(row => ({ questionNum: row.questionId, times: row.times }));
    }
    if (table === questionContentSnapshots) {
      const set = (["mock", "cards"] as const).find(name => where.params.includes(`${COURSE}-${name}`));
      if (!set || !where.params.includes(`${releaseKey}-private`)) return [];
      return (options.stored ?? storedRows)(set);
    }
    if (table === flashcardProgressState && options.knownIds) {
      return [{ id: 1, email: "learner@example.test", examType: COURSE, knownIds: JSON.stringify(options.knownIds), totalCards: 200 }];
    }
    return [];
  };
  const db: any = {
    select: (fields?: Record<string, unknown>) => ({ from: (table: unknown) => {
      let where = compile();
      const chain: any = { then: (resolve: (rows: unknown) => unknown, reject: (error: unknown) => unknown) =>
        Promise.resolve().then(() => answer(table, fields, where)).then(resolve, reject) };
      for (const step of ["innerJoin", "leftJoin", "orderBy", "groupBy", "limit", "for"]) chain[step] = () => chain;
      chain.as = (name: string) => new Proxy({}, { get: (_target, field) => field === "getSQL" ? () => sql.raw(name) : sql.raw(`${name}.${String(field)}`) });
      chain.where = (filter?: Filter) => { where = compile(filter); filters.push({ table, ...where }); return chain; };
      return chain;
    } }),
    insert: (table: unknown) => ({ values: async (values: unknown) => { inserted.push({ table, values }); return [{ insertId: 1 }]; } }),
    transaction: async (work: (tx: unknown) => Promise<unknown>) => work(db),
  };
  return { db, inserted, filters };
}
