import { execFileSync } from "node:child_process";
import { sql, type SQL } from "drizzle-orm";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { describe, expect, it } from "vitest";
import { ELECTRICIAN_309A_PRACTICE_NUMBERS } from "../shared/electrician309aBlueprint";
import { getAllCourses } from "../shared/courseRegistry";
import { TRADES, tradeOf, type TradeId } from "../shared/trades";
import { attemptTradeFilter, tutorTradeFilter } from "./courseActivityScope";

const dialect = new MySqlDialect();
type Row = Record<string, string | number | null>;

/** Runs the compiled application filter over made-up rows in memory, never a live database. */
function idsMatching(table: string, rows: Row[], filter: SQL) {
  const columns = Object.keys(rows[0]);
  const literal = (value: string | number | null) => value === null ? "NULL" : typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`;
  const values = rows.map(row => `SELECT ${columns.map(column => literal(row[column])).join(",")}`).join(" UNION ALL ");
  const compiled = dialect.sqlToQuery(sql`SELECT id FROM ${sql.raw(table)} WHERE ${filter} ORDER BY id`);
  const out = execFileSync("python3", ["-c", "import sqlite3,json,sys; p=json.load(sys.stdin); print(json.dumps([r[0] for r in sqlite3.connect(':memory:').execute(p['sql'],p['params'])]))"],
    { input: JSON.stringify({ sql: `WITH ${table}(${columns.join(",")}) AS (${values}) ${compiled.sql}`, params: compiled.params }), encoding: "utf8" });
  return JSON.parse(out) as number[];
}

const answer = (id: number, examType: string, courseKey: string | null = null, questionId = 5_000, bankKey: string | null = null) => ({ id, courseKey, bankKey, examType, questionId, topic: "Topic" });
const first = ELECTRICIAN_309A_PRACTICE_NUMBERS.first;

describe("one trade's own figures", () => {
  it("gives every saved answer to exactly one trade", () => {
    const rows = [
      answer(1, "oit"), answer(2, "class1-water", "class1-water"), answer(3, "electrician-309a", "electrician-309a", first),
      answer(4, "tx-journeyman-electrician", "tx-journeyman-electrician"),
      // The course on the record wins over an older, broader exam name.
      answer(5, "class1", "electrician-309a", first), answer(6, "class1", "", 9, ""),
      // Names no current course uses are old, and everything that old was about water.
      answer(7, "retired-water-bank"),
    ];
    const water = idsMatching("question_attempts", rows, attemptTradeFilter("water"));
    const electrician = idsMatching("question_attempts", rows, attemptTradeFilter("electrician"));
    expect(water).toEqual([1, 2, 6, 7]);
    expect(electrician).toEqual([3, 4, 5]);
  });

  it("leaves answers to the retired 309A questions out of both trades", () => {
    const rows = [answer(1, "electrician-309a", "electrician-309a", first - 1), answer(2, "electrician-309a", "electrician-309a", first)];
    expect(idsMatching("question_attempts", rows, attemptTradeFilter("electrician"))).toEqual([2]);
    expect(idsMatching("question_attempts", rows, attemptTradeFilter("water"))).toEqual([]);
  });

  it("follows the one list of trades for every course and alias", () => {
    const courses = getAllCourses().flatMap(course => [course.courseKey, ...course.aliases].map(key => ({ key, trade: tradeOf(course) })));
    const rows = courses.map(({ key }, index) => answer(index + 1, key, key, first + 50_000));
    for (const { id } of TRADES) {
      const expected = courses.flatMap(({ trade }, index) => trade === id ? [index + 1] : []);
      if (rows.length && id !== "machinist") expect(idsMatching("question_attempts", rows, attemptTradeFilter(id as TradeId)), id).toEqual(expected);
    }
  });

  it("keeps tutor chats with their trade, and shows a chat without a course in both", () => {
    const rows = [["oit"], ["electrician-309a"], ["general"], [null]].map(([examType], index) => ({ id: index + 1, examType: examType as string | null }));
    expect(idsMatching("ai_chat_sessions", rows, tutorTradeFilter("water"))).toEqual([1, 3, 4]);
    expect(idsMatching("ai_chat_sessions", rows, tutorTradeFilter("electrician"))).toEqual([2, 3, 4]);
  });
});
