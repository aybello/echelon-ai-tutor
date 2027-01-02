import { describe, expect, it } from "vitest";
import { createWrittenFixture } from "./writtenFixture.test-support";

const resume = { type: "resume", attemptId: "trial" } as const;
const start = 10;
const deadline = start + 210 * 60_000;

function save(expectedRevision = 0) {
  const sketch: [number, number][][] = [[[0, 1]]];
  return {
    ...resume,
    type: "save",
    expectedRevision,
    id: "p3",
    typed: "x",
    sketch,
  } as const;
}

describe("written host fixture", () => {
  it("isolates each owner and only exposes the requested attempt", async () => {
    const host = createWrittenFixture(() => start);
    await expect(host({ ...resume, attemptId: "other" })).rejects.toThrow(
      "Wrong attempt"
    );
    await host(save());
    const { snapshot } = await createWrittenFixture(() => start)(resume);
    expect(snapshot).not.toHaveProperty("guides");
    expect(snapshot.state.work).toEqual([]);
    expect(
      snapshot.state.prompts.filter(p => p.compulsory).map(p => p.id)
    ).toEqual(["p7"]);
    expect(snapshot.prompts).toEqual(
      Array.from({ length: 7 }, (_, i) => ({
        id: "p" + (i + 1),
        text: "Sample area " + (i + 1),
      }))
    );
    expect(snapshot.entries).toEqual(
      snapshot.prompts.map(({ id }) => ({ id, typed: "", sketch: [] }))
    );
  });

  it("snapshots both media together and detaches input and output references", async () => {
    const host = createWrittenFixture(() => start);
    const request = save();
    const { snapshot } = await host(request);
    expect(snapshot.state.revision).toBe(2);
    expect(snapshot.state.work).toEqual([
      {
        id: "p3",
        typedRevisionId: expect.any(String),
        sketchRevisionId: expect.any(String),
      },
    ]);
    expect(snapshot).not.toHaveProperty("guides");
    const expected = structuredClone(snapshot);
    request.sketch[0][0][1] = 0;
    Object.assign(snapshot.state.work[0], { id: "p7" });
    Object.assign(snapshot.state, { revision: 22 });
    snapshot.entries[2].typed = "";
    Object.assign(snapshot.entries[2].sketch[0][0], { 0: 1 });
    snapshot.prompts[0].text = "";
    expect(await host(resume)).toEqual({ snapshot: expected, conflict: false });
  });

  it("only revises changed media and retains a cleared slot", async () => {
    const host = createWrittenFixture(() => start);
    const blank = { ...save(), typed: "", sketch: [] };
    expect((await host(blank)).snapshot.state.work).toEqual([]);
    const initial = (await host(save())).snapshot;
    expect((await host(save(2))).snapshot).toEqual(initial);
    const cleared = (await host({ ...save(2), typed: "" })).snapshot;
    expect(cleared.state.revision).toBe(3);
    expect(cleared.state.work[0].typedRevisionId).not.toEqual(
      initial.state.work[0].typedRevisionId
    );
    expect(cleared.state.work[0].sketchRevisionId).toEqual(
      initial.state.work[0].sketchRevisionId
    );
    const empty = (await host({ ...blank, expectedRevision: 3 })).snapshot;
    expect(empty.entries[2]).toEqual({ id: "p3", typed: "", sketch: [] });
    expect(empty.state.work).toHaveLength(1);
    expect(empty.state.work[0].sketchRevisionId).not.toEqual(
      initial.state.work[0].sketchRevisionId
    );
  });

  it("validates the entire save before consuming a slot", async () => {
    const host = createWrittenFixture(() => start);
    const text = "x".repeat(20_000);
    await expect(host({ ...save(), typed: text + "x" })).rejects.toThrow(
      "typed"
    );
    await expect(host({ ...save(), sketch: [[[0, 2]]] })).rejects.toThrow(
      "sketch"
    );
    await expect(host({ ...save(), id: "other" })).rejects.toThrow("prompt");
    expect((await host(resume)).snapshot.state.revision).toBe(0);
    expect(
      (await host({ ...save(), typed: text })).snapshot.entries[2].typed
    ).toBe(text);
  });

  it("resolves racing saves with the entire winning revision", async () => {
    const host = createWrittenFixture(() => start);
    const [first, second] = await Promise.all([
      host(save()),
      host({ ...save(), typed: "y", sketch: [] }),
    ]);
    expect(first.conflict).toBe(false);
    expect(second).toEqual({ snapshot: first.snapshot, conflict: true });
    expect((await host(resume)).snapshot).toEqual(first.snapshot);
  });

  it("keeps the compulsory place and returns guides in attempt order only after submission", async () => {
    const host = createWrittenFixture(() => start);
    const ids = ["p5", "p2", "p1", "p6", "p7"];
    const attempt = (id: string, expectedRevision: number) =>
      host({ ...resume, type: "attempt", id, expectedRevision });
    for (const [i, id] of ids.slice(0, 4).entries()) await attempt(id, i);
    await expect(host({ ...save(4) })).rejects.toThrow("compulsory");
    await expect(
      host({ ...resume, type: "submit", expectedRevision: 4 })
    ).rejects.toThrow("Five");
    const fifth = await attempt("p7", 4);
    expect(fifth.snapshot).not.toHaveProperty("guides");
    expect(fifth.snapshot.entries[2].typed).toBe("");
    const submit = { ...resume, type: "submit", expectedRevision: 5 } as const;
    const { snapshot } = await host(submit);
    expect(snapshot.state.submission).toEqual({
      atMs: start,
      reason: "manual",
    });
    expect(snapshot.guides).toEqual(
      ids.map(id => ({ id, text: "Guide " + id.slice(1) }))
    );
    expect(await host(submit)).toEqual({ snapshot, conflict: true });
    await expect(host(save(6))).rejects.toThrow("submitted");
    expect((await host(resume)).snapshot).toEqual(snapshot);
  });

  it.each([0, 2])(
    "freezes the saved work when revision %i arrives at expiry",
    async expectedRevision => {
      let now = start;
      const host = createWrittenFixture(() => now);
      now = deadline - 1;
      const saved = await host(save());
      now = deadline;
      const { snapshot, conflict } = await host({
        ...save(expectedRevision),
        typed: "y",
        sketch: [],
      });
      expect(conflict).toBe(expectedRevision === 0);
      expect(snapshot.nowMs).toBe(deadline);
      expect(snapshot.state.submission).toEqual({
        atMs: deadline,
        reason: "deadline",
      });
      expect(snapshot.state.revision).toBe(3);
      expect(snapshot.entries).toEqual(saved.snapshot.entries);
      expect(snapshot.guides).toEqual([{ id: "p3", text: "Guide 3" }]);
      now++;
      expect((await host(resume)).snapshot).toEqual({
        ...snapshot,
        nowMs: now,
      });
    }
  );

  it("projects section codes only for attempted work on the bound paper", async () => {
    let now = start;
    const reads: string[] = [];
    const host = createWrittenFixture(
      () => now,
      id => {
        reads.push(id);
        return id === "p3" ? "1a" : "2a";
      }
    );
    const initial = await host(save());
    const other = await host({
      ...resume,
      type: "attempt",
      id: "p4",
      expectedRevision: initial.snapshot.state.revision,
    });
    expect(other.snapshot.guides).toBeUndefined();
    expect(reads).toEqual([]);
    now = deadline;
    const { snapshot } = await host(resume);
    expect(reads).toEqual(["p3", "p4"]);
    expect(snapshot.guides).toEqual([
      { id: "p3", text: "Guide 3", section: "1a" },
      { id: "p4", text: "Guide 4" },
    ]);
  });

  it("retains committed guides when optional section lookup fails", async () => {
    const host = createWrittenFixture(
      () => start,
      id => {
        if (id === "p2") throw new Error("Section unavailable");
        return "1a";
      }
    );
    const ids = ["p1", "p2", "p3", "p4", "p7"];
    for (const [i, id] of ids.entries())
      await host({ ...resume, type: "attempt", id, expectedRevision: i });
    const { snapshot } = await host({
      ...resume,
      type: "submit",
      expectedRevision: 5,
    });
    expect(snapshot.guides).toEqual(
      ids.map(id => ({ id, text: "Guide " + id.slice(1) }))
    );
    expect((await host(resume)).snapshot).toEqual(snapshot);
  });

  it("finalizes an empty attempt on late resume without unlocking any guides", async () => {
    let now = start;
    const host = createWrittenFixture(() => now);
    now = deadline + 50;
    const { snapshot } = await host(resume);
    expect(snapshot.nowMs).toBe(now);
    expect(snapshot.state.submission).toEqual({
      atMs: deadline,
      reason: "deadline",
    });
    expect(snapshot.guides).toEqual([]);
  });
});
