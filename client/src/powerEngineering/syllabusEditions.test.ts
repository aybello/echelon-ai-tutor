import { expect, it } from "vitest";
import inventory from "./review-packages.json";
import pilot from "./pilot-manifest.json";
import { papersByClass, type Paper } from "./papers";
import { resolveSyllabus } from "./syllabusEditions";

async function mapped(paper: Paper, previous: string | null = null) {
  const result = await resolveSyllabus(paper, previous);
  if (result.status !== "mapped")
    throw new Error(`Review the syllabus for ${paper}: ${result.status}`);
  return result;
}

it("links every national paper to its class printing and exact inventory", async () => {
  const printing = ["", "2026-01", "2024-11", "2022-11", "2022-11", "2022-11"];
  const all = Object.values(papersByClass).flat();
  expect(new Set(all).size).toBe(21);
  for (const [level, papers] of Object.entries(papersByClass)) {
    let previous: string | null = null;
    for (const paper of papers) {
      const result = await mapped(paper, previous);
      expect(result.printed).toBe(printing[Number(level)]);
      expect(result.id).toBe(`SOPEEC-${level}-${result.printed}`);
      previous = result.id;
      expect(result.source).toMatch(/^https:\/\/www\.sopeec\.org\//);
      expect(result.hasBank).toBe(true);
      expect(result.packages).toHaveLength(paper === "4A" ? 2 : 1);
      for (const entry of result.packages) {
        const source = inventory.stages[entry.stage];
        expect(entry.packageSha256).toBe(source.packageSha256);
        expect(entry.revision).toBe(source.revision);
        expect(source.papers).toHaveProperty(
          [paper, "practice"],
          entry.practice
        );
        expect(source.papers).toHaveProperty(
          [paper, "reserved"],
          entry.reserved
        );
      }
    }
  }
});

it("counts the Fourth Class pilot once under its original effective date", async () => {
  const fourth = await mapped("4A");
  expect(fourth.effective).toBe("2017-11-01");
  expect(fourth.packages[0]).toMatchObject({
    stage: 0,
    practiceSha256: pilot.bankSha256,
    practice: pilot.items,
    reserved: 0,
  });
  expect(fourth.packages.reduce((n, p) => n + p.practice, 0)).toBe(500);
  expect((await mapped("4B", fourth.id)).packages[0].stage).toBe(1);
});

it("keeps a class edition across formats and refuses silent switches", async () => {
  const written = await mapped("1A1");
  expect((await mapped("1B3", written.id)).id).toBe("SOPEEC-1-2026-01");
  const mismatch = { status: "edition-mismatch" };
  expect(await resolveSyllabus("1B3", "SOPEEC-1-2027-01")).toEqual(mismatch);
  expect(await resolveSyllabus("4B", (await mapped("5th")).id)).toEqual(
    mismatch
  );
  expect(await resolveSyllabus("2A1", "")).toEqual(mismatch);
  await expect(resolveSyllabus("MMF-C4" as Paper, null)).rejects.toThrow();
});

it("holds only the affected class until the revised scope is checked", async () => {
  const update = structuredClone(inventory.stages);
  const held = { status: "needs-verification" };
  update[0].packageSha256 = "a".repeat(64);
  expect(await resolveSyllabus("4B", null, update)).toEqual(held);
  expect((await resolveSyllabus("5th", null, update)).status).toBe("mapped");
  update[6].revision = "future";
  expect(await resolveSyllabus("1B4", null, update)).toEqual(held);
  expect(await resolveSyllabus("4A", null, update.slice(1))).toEqual(held);
  expect(await resolveSyllabus("4A", null, [update[1], update[1]])).toEqual(
    held
  );
});

it("tracks both partial First Class written pools before any full form exists", async () => {
  const draft = await mapped("1B1");
  expect(draft.packages).toHaveLength(1);
  expect(draft.packages[0]).toMatchObject({
    stage: 6,
    practice: 11,
    reserved: 12,
    practiceSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
    reservedSha256: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  expect(draft.packages[0].practiceSha256).not.toEqual(
    draft.packages[0].reservedSha256
  );
});
