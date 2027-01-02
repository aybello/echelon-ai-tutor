import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync as Connection } from "node:sqlite";
import { setImmediate } from "node:timers/promises";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { startWrittenAttempt } from "./writtenAttempt";
import {
  bindWrittenHost,
  type WrittenRecord,
  type WrittenScope,
  type WrittenStore,
} from "./writtenStore";

const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite"
) as typeof import("node:sqlite");

const scope: WrittenScope = {
  owner: "a",
  paper: "1A1",
  version: "v1",
  attemptId: "trial",
};
const resume = { type: "resume", attemptId: scope.attemptId } as const;
const entry = { id: "1", typed: "x", sketch: [[[0, 1]]] } as const;
const save = {
  ...resume,
  ...entry,
  type: "save",
  expectedRevision: 0,
} as const;

const where = "owner=? AND paper=? AND version=? AND attemptId=?";
const key = (s: WrittenScope) => [s.owner, s.paper, s.version, s.attemptId];

function read(db: Connection, s = scope) {
  const row = db
    .prepare(`SELECT * FROM attempts WHERE ${where}`)
    .get(...key(s));
  if (!row) throw new Error("Unavailable attempt");
  const record: WrittenRecord = JSON.parse(String(row.body));
  return { record, writes: row.writes };
}

// One private file per test. Only the fixture knows about SQLite.
function fixture() {
  const dir = mkdtempSync(join(tmpdir(), "written-"));
  const open = new Set<Connection>();
  onTestFinished(() => {
    for (const db of open) db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const clock = { now: 10 };
  const guide = vi.fn((id: string) => id);

  function connect() {
    const db = new DatabaseSync(join(dir, "attempts.sqlite"));
    open.add(db);
    db.exec("PRAGMA busy_timeout=0");
    const control = { rollback: false, loseReply: false, waits: 0 };
    const store: WrittenStore = {
      async transact(s, change) {
        try {
          db.exec("BEGIN IMMEDIATE");
        } catch (error) {
          if (!(
            error instanceof Error && error.message === "database is locked"
          ))
            throw error;
          control.waits++;
          await setImmediate();
          db.exec("BEGIN IMMEDIATE");
        }
        let after: WrittenRecord;
        try {
          const { record } = read(db, s);
          after = change(record);
          if (after !== record) {
            db.prepare(
              `UPDATE attempts SET body=?, writes=writes+1 WHERE ${where}`
            ).run(JSON.stringify(after), ...key(s));
            // Hold the write lock while a second connection tries to save.
            await Promise.resolve();
            if (control.rollback) throw new Error("Before commit");
          }
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
        if (control.loseReply) throw new Error("After commit");
        return after;
      },
    };
    const bind = (s: WrittenScope) =>
      bindWrittenHost(s, store, () => clock.now, { prompt: id => id, guide });
    return {
      db,
      control,
      bind,
      host: bind(scope),
      close() {
        db.close();
        open.delete(db);
      },
    };
  }

  const first = connect();
  const prompts = Array.from({ length: 7 }, (_, i) => ({ id: String(i + 1) }));
  const initial: WrittenRecord = {
    state: startWrittenAttempt(scope.attemptId, prompts, clock.now),
    entries: prompts.map(({ id }) => ({ id, typed: "", sketch: [] })),
  };
  first.db.exec(`CREATE TABLE attempts (
    owner TEXT, paper TEXT, version TEXT, attemptId TEXT, body TEXT, writes INTEGER,
    PRIMARY KEY (owner, paper, version, attemptId))`);
  first.db
    .prepare("INSERT INTO attempts VALUES (?, ?, ?, ?, ?, 0)")
    .run(...key(scope), JSON.stringify(initial));
  return { first, connect, initial, clock, guide };
}

describe("written host with a disposable transaction store", () => {
  it("rolls back both media and recovers a lost save reply after reopening", async () => {
    const { first, connect, initial } = fixture();
    first.control.rollback = true;
    await expect(first.host(save)).rejects.toThrow("Before commit");
    expect(read(first.db)).toEqual({ record: initial, writes: 0 });
    first.control.rollback = false;
    first.control.loseReply = true;
    await expect(first.host(save)).rejects.toThrow("After commit");
    first.close();

    const second = connect();
    const { snapshot } = await second.host(resume);
    expect(snapshot.state).toMatchObject({
      attemptId: scope.attemptId,
      deadlineMs: initial.state.deadlineMs,
      revision: 2,
    });
    expect(snapshot.entries[0]).toEqual(entry);
    expect(await second.host(save)).toEqual({ snapshot, conflict: true });
    expect(read(second.db).writes).toBe(1);
  });

  it("serializes competing saves on two connections to one complete revision", async () => {
    const { first, connect } = fixture();
    const second = connect();
    const [winner, loser] = await Promise.all([
      first.host(save),
      second.host({ ...save, typed: "y", sketch: [[[1, 0]]] }),
    ]);
    expect(second.control.waits).toBe(1);
    expect(winner.conflict).toBe(false);
    expect(loser).toEqual({ snapshot: winner.snapshot, conflict: true });
    expect(winner.snapshot.entries[0]).toEqual(entry);
    expect(read(second.db)).toEqual({
      record: {
        state: winner.snapshot.state,
        entries: winner.snapshot.entries,
      },
      writes: 1,
    });
  });

  it("detaches both media before a queued save acquires the lock", async () => {
    const { first, connect } = fixture();
    const second = connect();
    const sketch: [number, number][][] = [[[0, 1]]];
    const draft = { ...save, typed: "x", sketch };
    first.db.exec("BEGIN IMMEDIATE");
    const pending = second.host(draft);
    draft.typed = "y";
    sketch[0][0][1] = 0;
    first.db.exec("ROLLBACK");
    await pending;
    expect(second.control.waits).toBe(1);
    expect(read(first.db).record.entries[0]).toEqual(entry);
  });

  it("isolates the same attempt ID by owner, paper and version", async () => {
    const { first, guide } = fixture();
    await first.host(save);
    for (const other of [
      { owner: "b" },
      { paper: "1A2" },
      { version: "v2" },
    ] as const) {
      const host = first.bind({ ...scope, ...other });
      await expect(host(resume)).rejects.toThrow("Unavailable attempt");
      await expect(
        host({ ...save, expectedRevision: 2, typed: "y" })
      ).rejects.toThrow("Unavailable attempt");
    }
    expect(read(first.db).writes).toBe(1);
    expect(guide).not.toHaveBeenCalled();
  });

  it("withholds guides on failed close and recovers one committed submission", async () => {
    const { first, connect, guide } = fixture();
    const ids = ["4", "2", "5", "1", "3"];
    for (const [expectedRevision, id] of ids.entries()) {
      await first.host({ ...resume, type: "attempt", id, expectedRevision });
    }
    const submit = { ...resume, type: "submit", expectedRevision: 5 } as const;
    first.control.rollback = true;
    await expect(first.host(submit)).rejects.toThrow("Before commit");
    expect(read(first.db).record.state.submission).toBeNull();
    expect(guide).not.toHaveBeenCalled();
    first.control.rollback = false;
    first.control.loseReply = true;
    await expect(first.host(submit)).rejects.toThrow("After commit");
    expect(guide).not.toHaveBeenCalled();
    first.close();

    const second = connect();
    const { snapshot } = await second.host(resume);
    expect(snapshot.state.submission).toEqual({ reason: "manual", atMs: 10 });
    expect(snapshot.guides).toEqual(ids.map(id => ({ id, text: id })));
    expect(await second.host(submit)).toEqual({ snapshot, conflict: true });
    expect(read(second.db).writes).toBe(6);
  });

  it("checks the deadline after waiting for a lock and freezes the prior work", async () => {
    const { first, connect, clock, guide } = fixture();
    const { snapshot: saved } = await first.host(save);
    const second = connect();
    const deadline = saved.state.deadlineMs;
    clock.now = deadline - 1;
    first.db.exec("BEGIN IMMEDIATE");
    const pending = second.host({
      ...save,
      expectedRevision: 2,
      typed: "y",
      sketch: [],
    });
    clock.now = deadline + 1;
    first.db.exec("ROLLBACK");
    guide.mockImplementation(id => {
      expect(read(first.db).record.state.submission).toEqual({
        reason: "deadline",
        atMs: deadline,
      });
      return id;
    });
    const { snapshot } = await pending;
    expect(second.control.waits).toBe(1);
    expect(snapshot.nowMs).toBe(deadline + 1);
    expect(snapshot.entries).toEqual(saved.entries);
    expect(snapshot.guides).toEqual([{ id: "1", text: "1" }]);
    expect(read(first.db).writes).toBe(2);
  });
});
