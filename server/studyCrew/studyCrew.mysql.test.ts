import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { sql } from "drizzle-orm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getCrewChallenge } from "../../shared/crewChallenge";
import type { TrpcContext } from "../_core/context";
import { getDb } from "../db";
import { studyCrewRouter } from "../routers/studyCrewRouter";

// Only run on a separately provisioned disposable server with the safety
// preload, explicit test database opt-in and ECHELON_CREW_MYSQL=1.
const enabled = process.env.ECHELON_CREW_MYSQL === "1";
function learner() {
  return studyCrewRouter.createCaller({
    user: null, studentEmail: randomUUID() + "@example.test", req: {} as TrpcContext["req"], res: Object.assign({} as TrpcContext["res"], { setHeader: vi.fn() }),
  } as TrpcContext);
}

describe.skipIf(!enabled)("Study crews on disposable InnoDB", () => {
  beforeAll(async () => {
    const safety = createRequire(import.meta.url)("../../scripts/test-safety.cjs");
    safety.assertPreloaded();
    safety.assertUrl(process.env.DATABASE_URL);
    if (process.env.JWT_SECRET !== "test-only-not-for-production") throw new Error("Expected the test signing key.");
    const db = await getDb();
    if (!db) throw new Error("Test database unavailable.");
    const [tables] = await db.execute(sql`SELECT TABLE_NAME FROM information_schema.tables
      WHERE TABLE_SCHEMA = DATABASE() AND ENGINE = 'InnoDB'
      AND TABLE_NAME IN ('study_crews', 'study_crew_members')`);
    expect(tables).toHaveLength(2);
  });

  it("admits one last member under contention and counts simultaneous completions exactly once", async () => {
    const owner = learner();
    const peers = Array.from({ length: 12 }, () => learner());
    await owner.change({ action: "create" });
    const { crewId } = (await owner.status())!;
    const { token } = await owner.change({ action: "issue", crewId });
    const join = { action: "join" as const, token: token! };
    for (const peer of peers.slice(0, 10)) await peer.change(join);
    const last = await Promise.allSettled(peers.slice(-2).map(peer => peer.change(join)));
    expect(last.filter(x => x.status === "fulfilled")).toHaveLength(1);
    expect(last.find(x => x.status === "rejected")).toMatchObject({ reason: { code: "PRECONDITION_FAILED" } });
    expect(await owner.status()).toMatchObject({ members: 12, streak: 0 });

    const items = getCrewChallenge();
    const input = { crewId, questionIds: items.map(q => q.id), answers: items.map(() => 1) };
    const participants = [owner, peers[0], peers[1]];
    const counted = await Promise.all(participants.flatMap(p => [p.complete(input), p.complete(input)]));
    expect(counted.every(row => row.counted)).toBe(true);
    for (const p of participants) expect(await p.status()).toMatchObject({ progress: 2, streak: 1, earned: true, done: true });
  }, 20000);

  it("allows a single membership when two independent crews invite the same learner", async () => {
    const owners = [learner(), learner()];
    const invited = learner();
    const links = [];
    for (const owner of owners) {
      await owner.change({ action: "create" });
      const { crewId } = (await owner.status())!;
      const { token } = await owner.change({ action: "issue", crewId });
      links.push({ action: "join" as const, token: token! });
    }
    const results = await Promise.allSettled(links.map(input => invited.change(input)));
    expect(results.filter(x => x.status === "fulfilled")).toHaveLength(1);
    expect(results.find(x => x.status === "rejected")).toMatchObject({ reason: { code: "CONFLICT" } });
    const counts = await Promise.all(owners.map(async p => (await p.status())!.members));
    expect(counts.sort()).toEqual([1, 2]);
    expect(await invited.status()).toMatchObject({ members: 2, owner: false });
  }, 10000);
});
