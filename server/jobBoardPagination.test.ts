import { createRequire } from "node:module";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql-proxy";
import { expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { jobsRouter } from "./routers/jobsRouter";

vi.mock("./db", () => ({ getDb: vi.fn() }));
// All fixture rows are eligible; keep verified dates separate from legacy postedAt.
vi.mock("./jobBoardState", async importOriginal => ({
  ...(await importOriginal<typeof import("./jobBoardState")>()),
  publicJobVerificationCondition: () => sql`1 = 1`,
  publicJobPostedAt: () => sql<string | null>`fixture_verified_at`,
}));

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");
const destination = (id: number) => `https://employer.echelon.test/careers/postings/${id}?ref=board#apply`;

it("paginates ties deterministically and filters the entire eligible board before paging", async () => {
  const sqlite = new DatabaseSync(":memory:");
  const recent = "2030-04-19T00:00:00.000Z";
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date("2030-04-20T00:00:00Z"));
    sqlite.exec(`CREATE TABLE job_postings (
      id INTEGER PRIMARY KEY, title TEXT DEFAULT 'Operator', company TEXT, location TEXT,
      province TEXT DEFAULT 'ON', salary TEXT, jobType TEXT DEFAULT 'full-time', sourceUrl TEXT,
      sourceName TEXT DEFAULT 'Employer', description TEXT, isFeatured INTEGER, isActive INTEGER DEFAULT 1,
      lastSeenAt TEXT DEFAULT '2030-04-20 00:00:00', postedAt TEXT DEFAULT '2030-04-20 00:00:00',
      fixture_verified_at TEXT)`);
    const add = sqlite.prepare(`INSERT INTO job_postings (id, sourceUrl, isFeatured, fixture_verified_at)
      VALUES (?, ?, ?, ?)`);
    for (let id = 1; id <= 23; id++) {
      add.run(id, destination(id), id === 1 ? 1 : 0, id === 2 ? recent : null);
    }

    const db = drizzle(async (query, params) => ({
      rows: sqlite.prepare(query).all(...params).map(row => Object.values(row)),
    }));
    vi.mocked(getDb).mockResolvedValue(db as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
    const caller = jobsRouter.createCaller({
      user: null, studentEmail: null, req: { headers: {} }, res: {},
    } as TrpcContext);
    const pages = [await caller.listJobs({ page: 1 }), await caller.listJobs({ page: 2 })];
    pages.forEach((p, i) => {
      expect(p).toMatchObject({ page: i + 1, pageSize: 20, total: 23, totalPages: 2 });
      expect(p.jobs).toHaveLength(i === 0 ? 20 : 3);
    });
    const ids = [1, 2, ...Array.from({ length: 21 }, (_, i) => 23 - i)];
    expect(pages.flatMap(p => p.jobs.map(j => [j.id, j.sourceUrl, j.postedAt])))
      .toEqual(ids.map(id => [id, destination(id), id === 2 ? recent : null]));

    // #3 is on the second page before filtering. Count and data must use
    // the same filters and never surface hidden or aged-out postings.
    sqlite.exec(`
      UPDATE job_postings SET company='North District', location='North Bay', title='Plant Operator' WHERE id IN (3, 4, 5, 6);
      UPDATE job_postings SET isActive=0 WHERE id=4;
      UPDATE job_postings SET lastSeenAt='2029-01-01' WHERE id=5;
      UPDATE job_postings SET province='BC', location='North Vancouver' WHERE id=6;
    `);
    const found = await caller.listJobs({ keyword: " dIstrIct ", location: "Bay", province: "ON" });
    expect(found).toMatchObject({ total: 1, page: 1, totalPages: 1, jobs: [{ id: 3 }] });
    expect((await caller.listJobs({ keyword: "plant" })).total).toBe(2);
    expect((await caller.listJobs({ keyword: "plant", location: "north", province: "BC" })).jobs.map(job => job.id)).toEqual([6]);
    expect((await caller.listJobs({ keyword: "%", location: "_" })).total).toBe(0);
    await expect(caller.listJobs({ keyword: "a".repeat(101) })).rejects.toMatchObject({ code: "BAD_REQUEST" });
  } finally {
    vi.mocked(getDb).mockReset();
    vi.useRealTimers();
    sqlite.close();
  }
});
