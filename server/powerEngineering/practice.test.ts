import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import {
  paperFormat,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import { practiceTopics } from "../../client/src/powerEngineering/practiceTopics";
import { syllabus } from "../../client/src/powerEngineering/topics";
import { practiceCatalog } from "./practice";
import type { PracticeGrant } from "./practiceScope";

function fixture(paper: Paper = "5th") {
  const topics = syllabus[paper];
  const practice = Array.from(
    { length: paperFormat(paper).practiceTarget },
    (_, i) => ({
      id: "PE-" + paper + "-P-" + (9000 + i),
      pool: "practice",
      syllabusLabel: String(topics[i % topics.length][0]),
      stem: "Fixture " + i,
      options: ["Alpha", "Beta", "Gamma", "Delta"],
      diagram: null as string | null,
      privateField: "Exclude",
      steps: ["Exclude"],
    })
  );
  // Fixed expected memberships for these synthetic, interleaved topics.
  const positions =
    paper === "2A2"
      ? [0, 1, 3, 4, 5, 6, 8, 9, 10, 12, 13, 14, 15, 17, 18]
      : paper === "5th"
        ? [0, 1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15]
        : Array.from({ length: 15 }, (_, i) => i);
  const previewIds = positions.map(index => practice[index].id);
  const version = "fixture-revision";
  const grant: PracticeGrant = {
    site: "CA",
    mode: "preview",
    owner: "fixture-owner",
    paper,
    version,
  };
  const source = {
    paper,
    version,
    practice,
    previewIds,
    drawings: [],
    assets: [],
  };
  return { source, grant };
}

it("keeps the pinned preview across source reorder, focus, retry and a grant change", () => {
  const { source, grant } = fixture();
  const fixed = [...source.previewIds];
  const hidden = source.practice[7].id;
  const catalog = practiceCatalog(source);
  const practice = catalog.list(grant).practice;
  expect(practice.map(q => q.id)).toEqual(fixed);
  const filter = practiceTopics("5th", practice);
  expect(filter.options.reduce((n, x) => n + x.count, 0)).toBe(15);
  for (const [code] of syllabus["5th"]) {
    expect([...filter.select(code).practiceFocus]).toEqual(
      practice.filter(q => q.topic === code).map(q => q.id)
    );
  }
  expect(filter.select("missing").practiceFocus.size).toBe(0);
  const paid = { ...grant, mode: "paid" as const };
  expect(catalog.list(paid).practice).toHaveLength(400);
  expect(catalog.forGrading(paid, hidden, 2)).toEqual({
    id: hidden,
    choice: 2,
  });
  expect(() => catalog.forGrading(grant, hidden, 2)).toThrow();
  expect(catalog.forGrading(grant, fixed[0], 0)).toEqual({
    id: fixed[0],
    choice: 0,
  });
  source.practice.reverse();
  expect(
    practiceCatalog(source)
      .list(grant)
      .practice.map(q => q.id)
  ).toEqual(fixed);
  source.previewIds[0] = hidden;
  expect(catalog.list(grant).practice.map(q => q.id)).toEqual(fixed);
  expect(() => catalog.forGrading(grant, hidden, 2)).toThrow();
});

it("projects plain study fields without sharing mutable source options", () => {
  const { source, grant } = fixture();
  const catalog = practiceCatalog(source);
  const row = source.practice[0];
  const expected = {
    id: row.id,
    area: row.syllabusLabel,
    topic: row.syllabusLabel,
    stem: row.stem,
    options: [...row.options],
  };
  row.stem = "Changed";
  row.options[0] = "Changed";
  const book = catalog.list(grant);
  expect(Object.keys(book).sort()).toEqual(["drawings", "practice"]);
  expect(book.drawings).toEqual([]);
  expect(book.practice[0]).toStrictEqual(expected);
  expect(JSON.stringify(book)).not.toContain("Exclude");
  expect(() => catalog.drawing(grant, row.id)).toThrow();
});

it("rejects unresolved, foreign and stale grants for every operation", () => {
  const { source, grant } = fixture();
  const catalog = practiceCatalog(source);
  for (const bad of [
    null,
    undefined,
    { ...grant, site: "US" },
    { ...grant, owner: " " },
    { ...grant, mode: "unknown" },
    { ...grant, mode: undefined },
    { ...grant, version: "stale" },
    { ...grant, paper: "4A" },
  ]) {
    const access = bad as PracticeGrant;
    expect(() => catalog.list(access)).toThrow();
    expect(() => catalog.forGrading(access, source.previewIds[0], 1)).toThrow();
    expect(() => catalog.drawing(access, source.previewIds[0])).toThrow();
  }
  for (const choice of [-1, 1.25, 4, NaN, Infinity])
    expect(() =>
      catalog.forGrading(grant, source.previewIds[0], choice)
    ).toThrow();
  for (const id of ["PE-5th-M-9001", "PE-4A-P-9001", "PE-5th-P-9999", ""])
    expect(() =>
      catalog.forGrading({ ...grant, mode: "paid" }, id, 0)
    ).toThrow();
});

it("will not silently replace an absent or malformed preview member", () => {
  const { source } = fixture();
  const { practice, previewIds } = source;
  for (const ids of [
    previewIds.slice(1),
    [...previewIds, practice[0].id],
    [...previewIds.slice(1), previewIds[2]],
    [...previewIds.slice(1), "PE-5th-P-9999"],
  ]) {
    expect(() => practiceCatalog({ ...source, previewIds: ids })).toThrow();
  }
  expect(() => practiceCatalog({ ...source, version: " " })).toThrow();
  expect(() =>
    practiceCatalog({ ...source, practice: practice.slice(1) })
  ).toThrow();
  expect(() => practiceCatalog(fixture("1A1").source)).toThrow();
  for (const change of [
    { id: practice[1].id },
    { pool: "mock" },
    { id: "PE-5th-M-9000" },
    { syllabusLabel: "missing" },
    { stem: " " },
    { options: ["a", "b", "c"] },
    { options: ["a", "b", "c", " "] },
    { diagram: "" },
    { diagram: undefined },
  ]) {
    const rows = [{ ...practice[0], ...change }, ...practice.slice(1)];
    expect(() =>
      practiceCatalog({ ...source, practice: rows as typeof practice })
    ).toThrow();
  }
  expect(() =>
    practiceCatalog({
      ...source,
      practice: practice.map(q => ({ ...q, syllabusLabel: "A" })),
    })
  ).toThrow();
});

it("preserves the separate boiler illustration without exposing a hidden item's reference", () => {
  const { source, grant } = fixture("4A");
  const diagram = "natural-circulation";
  const drawings = [15, 1, 16].map(i => {
    const q = source.practice[i];
    q.diagram = diagram;
    return { id: q.id, diagram };
  });
  const catalog = practiceCatalog({ ...source, drawings });
  const id = drawings[1].id;
  expect(catalog.list(grant).drawings).toEqual([{ id, kind: "boiler" }]);
  expect(catalog.drawing(grant, id)).toEqual({ kind: "boiler" });
  expect(() => catalog.drawing(grant, drawings[0].id)).toThrow();
  expect(() => catalog.drawing({ ...grant, owner: "" }, id)).toThrow();
  expect(() => catalog.drawing({ ...grant, site: "US" as "CA" }, id)).toThrow();
  expect(() => practiceCatalog(source)).toThrow();
  expect(() =>
    practiceCatalog({ ...source, drawings: [...drawings, drawings[0]] })
  ).toThrow();
  source.practice[1].diagram = null;
  expect(() => practiceCatalog({ ...source, drawings })).toThrow();
});

it("projects one practice figure, refuses orphaned or mismatched diagrams and isolates bytes", () => {
  const { source, grant } = fixture("2A2");
  const image = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64"
  );
  const diagram =
    "pe-2a2-w193-" + createHash("sha256").update(image).digest("hex");
  const drawings = [2, 1].map(i => {
    const q = source.practice[i];
    q.diagram = diagram;
    return { id: q.id, diagram };
  });
  const id = drawings[1].id;
  const record = {
    paper: source.paper,
    pool: "practice",
    id: diagram,
    questionIds: drawings.map(x => x.id),
    description: "Synthetic dot",
  };
  const assets = [{ record, image }];
  const full = { ...source, drawings, assets };
  const catalog = practiceCatalog(full);
  expect(catalog.list(grant).drawings).toEqual([{ id, kind: "figure" }]);
  expect(JSON.stringify(catalog.list(grant))).not.toContain(diagram);
  expect(() => catalog.drawing(grant, drawings[0].id)).toThrow();
  expect(() => catalog.drawing({ ...grant, version: "old" }, id)).toThrow();
  const view = catalog.drawing(grant, id);
  expect(view).toStrictEqual({
    kind: "figure",
    description: record.description,
    image: new Uint8Array(image),
  });
  if (view.kind === "figure") view.image.fill(0);
  expect(catalog.drawing(grant, id)).toStrictEqual({
    kind: "figure",
    description: record.description,
    image: new Uint8Array(image),
  });
  for (const patch of [
    { assets: [] },
    { assets: [...assets, ...assets] },
    { assets: [{ record, image: Buffer.alloc(30) }] },
    { assets: [{ record: { ...record, pool: "mock" }, image }] },
    { assets: [{ record: { ...record, questionIds: [id] }, image }] },
    {
      assets: [
        {
          record: {
            ...record,
            questionIds: [...record.questionIds, source.practice[2].id],
          },
          image,
        },
      ],
    },
    { drawings: drawings.slice(1) },
  ]) {
    expect(() => practiceCatalog({ ...full, ...patch })).toThrow();
  }
});

it("rejects a different set of valid IDs and a reordered set on a fresh bind", () => {
  const { source } = fixture();
  const different = [...source.previewIds];
  different[0] = source.practice.at(-1)!.id;
  expect(() => practiceCatalog({ ...source, previewIds: different })).toThrow();
  expect(() =>
    practiceCatalog({ ...source, previewIds: [...source.previewIds].reverse() })
  ).toThrow();
});

it("rejects malformed drawing collections even on a paper without figures", () => {
  const { source } = fixture();
  expect(() => practiceCatalog({ ...source, drawings: "" as never })).toThrow();
  expect(() => practiceCatalog({ ...source, assets: {} as never })).toThrow();
});

it("binds dashboard numbers to the catalog without exposing unlisted items", () => {
  const { source, grant } = fixture();
  const entries = source.practice.map(({ id }, i) => ({
    id,
    questionId: 60000 - i,
  }));
  const bankKey = "fixture";
  const bookmarks = practiceCatalog(source).bookmarks({
    paper: source.paper,
    version: source.version,
    bankKey,
    entries,
    history: entries.map(e => ({ ...e })),
  });
  const id = source.previewIds[0];
  const q = bookmarks.set(grant, id, true);
  const match = q.questionId;
  entries[0].questionId = -1;
  const rows = [
    { examType: bankKey, questionId: match },
    { examType: bankKey, questionId: entries.at(-1)!.questionId },
  ];
  expect(bookmarks.read(grant, { owner: grant.owner, rows })).toEqual([id]);
  expect(bookmarks.set(grant, id, false)).toEqual({ ...q, bookmarked: false });
});
