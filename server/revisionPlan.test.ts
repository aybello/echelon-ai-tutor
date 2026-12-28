import { expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { drizzle } from "drizzle-orm/mysql2";
import { latestMockFilter, readRevisionPlan } from "./revisionPlan";
const identity = { userId: 7, email: "learner@example.test" };
const sessionId = "synthetic-graded";
const dialect = new MySqlDialect();

it("only the latest non-calculation mock can qualify, never older misses after a perfect score", async () => {
  const queries: string[] = [];
  function fixture(score: number) {
    return { select: () => ({ from: () => ({ where: (where: any) => {
      queries.push(dialect.sqlToQuery(where).sql);
      return { orderBy: (...order: any[]) => {
        expect(order.map(o => dialect.sqlToQuery(o).sql)).toEqual(["`exam_results`.`createdAt` desc", "`exam_results`.`id` desc"]);
        return { limit: async () => [{ score, total: 100, sessionId }] };
      }};
    }})}) } as any;
  }
  const none = dialect.sqlToQuery(await latestMockFilter(fixture(100), identity, "class1-water"));
  expect(none.sql).toBe("0 = 1");
  const matched = dialect.sqlToQuery(await latestMockFilter(fixture(90), identity, "class1-water"));
  expect(matched.sql).toContain("EXISTS");
  expect(matched.params).toEqual(expect.arrayContaining([7, identity.email, "mock", "no", sessionId, "class1-water"]));
  expect(queries[0]).toContain("`calcOnly`");
});

it("ranks the complete course by time and row before joining the live practice pool", async () => {
  const queries: {sql: string; values: unknown[]}[] = [];
  const query = vi.fn(async (config: {sql:string}, values: unknown[]) => {
    queries.push({ sql: config.sql, values });
    return [queries.length === 1 ? [[sessionId, 17, 20]] :
      [["overflow", "Clarifiers", "2026-01-02 12:00:00", "no", 1767355200, 1, "no"],
       ["overflow", "Clarifiers", null, null, null, null, null]]];
  });
  const db = drizzle({ query } as any);
  const result = await readRevisionPlan(db as any, identity, "class1-water");
  expect(queries).toHaveLength(2);
  expect(queries[1].sql).toContain("ROW_NUMBER() OVER");
  expect(queries[1].sql).toContain("reviewStatus");
  expect(queries[1].sql).toContain("JSON_VALID");
  expect(queries[1].values).toEqual(expect.arrayContaining([7, identity.email, sessionId, "class1-water"]));
  expect(result[0]).toMatchObject({ topic: "Clarifiers", concept: "overflow", first: 1, right: 0, mockMisses: 1 });
  expect(JSON.stringify(result)).not.toContain(sessionId);
});

it("only proposes fresh work and mock retries that exist in this learner's regional practice pool", async () => {
  const key = "wpi-class1-wastewater";
  async function plan(usPractice: boolean, unseen: string) {
    let n = 0;
    const db = drizzle({ query: async (config: { sql: string }) => {
      if (++n === 1) return [[[sessionId, 18, 20]]];
      expect(config.sql).toContain("reviewStatus");
      expect(config.sql).toContain("JSON_VALID");
      const item = (number: number, question: string, seen: boolean, topic = "Clarifiers") => [
        "topic", topic, seen ? "2025-01-02 12:00:00" : null, seen ? "no" : null,
        seen ? 1735819200 : null, seen ? 1 : null, seen ? "no" : null,
        ...(usPractice ? [number, question, '["A","B","C","D"]', 1, "Synthetic explanation", null, null, "no", topic] : []),
      ];
      return [[item(990001, "Neutral prior attempt", true), item(990002, unseen, false),
        item(990003, "Ontario reporting rules", true, "Reporting")]];
    }} as any);
    const result = await readRevisionPlan(db as any, identity, key, usPractice);
    expect(n).toBe(2);
    expect(JSON.stringify(result)).not.toMatch(/99000|explanation|Ontario|Neutral|synthetic-graded/);
    return result;
  }
  const filtered = await plan(true, "Ontario requirements");
  expect(filtered).toHaveLength(1);
  expect(filtered[0]).toMatchObject({ topic: "Clarifiers", first: 1, right: 0, mockMisses: 1, due: false, checkAt: null });
  expect((await plan(true, "Neutral unseen item"))[0].due).toBe(true);
  const canadian = await plan(false, "Ontario requirements");
  expect(canadian).toHaveLength(2);
  expect(canadian[0]).toMatchObject({ due: true, first: 1, mockMisses: 1 });
});
