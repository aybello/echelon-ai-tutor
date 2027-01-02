import { expect, it } from "vitest";
import { syllabus } from "../../client/src/powerEngineering/topics";
import type { PracticeGrant } from "./practiceScope";
import { writtenPracticeCatalog } from "./writtenPractice";

const paper = "1A2" as const;
const version = "fixture-revision";
const grant: PracticeGrant = {
  site: "CA",
  owner: "fixture-owner",
  paper,
  version,
  mode: "preview",
};

function fixture() {
  const topics = syllabus[paper];
  const slots = Array.from({ length: 19 }, (_, i) => ({
    slotId: paper + "-P" + String(i + 1).padStart(2, "0"),
    paper,
    pool: "practice" as const,
    form: null,
    position: i + 1,
    mapRow: String(topics[i % topics.length][0]),
    marks: 20,
    compulsory: false,
  }));
  const practice = slots.map(({ slotId }, i) => ({
    id: "PE-W-" + slotId,
    title: "Fixture " + i,
    scenario: "Block " + i,
    privateField: "Exclude",
    parts: ["explanation", "calculation", "sketch"].map((kind, j) => ({
      kind,
      marks: [5, 7, 8][j],
      task: "Part " + j,
      privateField: "Exclude",
    })),
  }));
  // Round-robin topics make the expected selection the first 15 positions.
  const previewIds = practice.slice(0, 15).map(p => p.id);
  return { paper, version, practice, slots, previewIds };
}

it("joins by slot, keeps the same preview and rechecks access on every read", () => {
  const source = fixture();
  const expected = source.practice.map(({ id, title, scenario, parts }, i) => ({
    id,
    topic: source.slots[i].mapRow,
    title,
    scenario,
    parts: parts.map(({ kind, marks, task }) => ({ kind, marks, task })),
  }));
  source.slots.reverse();
  source.practice.push(source.practice.shift()!);
  const catalog = writtenPracticeCatalog(source);
  const first = catalog.list(grant);
  expect(first).toStrictEqual(expected.slice(0, 15));
  const full = catalog.list({ ...grant, mode: "paid" });
  expect(full).toHaveLength(19);
  expect(full).toEqual(expect.arrayContaining(expected));
  const retry = catalog.list(grant);
  expect(retry).toStrictEqual(expected.slice(0, 15));
  expect(retry[0]).not.toBe(first[0]);
  expect(retry[0].parts[0]).not.toBe(first[0].parts[0]);
  expect(retry[0].parts[0]).not.toBe(source.practice.at(-1)!.parts[0]);
  for (const change of [
    { paper: "1A3" },
    { version: "old" },
    { owner: " " },
    { mode: "unknown" },
    { site: "US" },
  ]) {
    expect(() =>
      catalog.list({ ...grant, ...change } as PracticeGrant)
    ).toThrow();
  }
});

it("rejects reordered pins and a replacement from the paid list", () => {
  const source = fixture();
  const ids = source.previewIds;
  for (const previewIds of [
    [...ids].reverse(),
    [...ids.slice(0, 14), source.practice[15].id],
    ids.slice(1),
  ]) {
    expect(() => writtenPracticeCatalog({ ...source, previewIds })).toThrow();
  }
});

it("requires a complete paper, valid practice slots and every syllabus row", () => {
  function reject(change: (source: ReturnType<typeof fixture>) => void) {
    const source = fixture();
    change(source);
    expect(() => writtenPracticeCatalog(source)).toThrow();
  }
  reject(s => s.practice.pop());
  reject(s => s.slots.pop());
  reject(s => {
    s.practice[18].id = s.practice[17].id;
  });
  reject(s => {
    s.slots[18].position = 18;
  });
  reject(s => Object.assign(s.slots[18], { pool: "mock" }));
  reject(s => {
    s.slots[18].marks = 19;
  });
  reject(s => {
    const rows = syllabus[paper].slice(1);
    s.slots.forEach((slot, i) => {
      slot.mapRow = rows[i % rows.length][0];
    });
  });
});

it("checks part fields and individual marks even beyond the preview", () => {
  for (const marks of [
    [5, 7, 7],
    [0, 12, 8],
    [4.5, 7.5, 8],
  ]) {
    const source = fixture();
    source.practice[18].parts.forEach((part, i) => {
      part.marks = marks[i];
    });
    expect(() => writtenPracticeCatalog(source)).toThrow();
  }
  for (const change of [{ kind: "other" }, { task: " " }]) {
    const source = fixture();
    Object.assign(source.practice[18].parts[0], change);
    expect(() => writtenPracticeCatalog(source)).toThrow();
  }
});
