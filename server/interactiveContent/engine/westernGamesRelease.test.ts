import { historicalAuthoringBytes } from "./historicalAuthoringBaseline";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { InteractiveContentEngine } from "./loader";
import { committedOverlayDocuments, compileOverlays, type ContentOverlay } from "./overlay";
import { isExcludedFromMode, committedReleaseExclusions } from "./modeFit";
import { batchSha256, verifyReceipt } from "./reviewReceipt";
import { buildOverlay, validate, type CourseData } from "../../../scripts/game-authoring/build";
import { interactiveModes } from "../../../shared/interactiveSessions";
import rawCounts from "../../../docs/western-games-counts-20261115.json";
// An all-passing release has [], but held-table checks still need the table shape.
const counts = { ...rawCounts, held: rawCounts.held as (typeof rawCounts.passed)[number][] };
const docs = committedOverlayDocuments() as ContentOverlay[];
const ids = counts.passed.map(b => b.id);
const released = docs.filter(d => ids.includes(d.overlayId));
const prior = docs.slice(0, counts.priorOverlayIds.length);
// Historical publication checks bind its exact prefix, not later reviewed waves.
// The current complete registry still passes compileOverlays below and the newer
// content release regressions verify those later additions independently.
const publication = docs.slice(0, counts.priorOverlayIds.length + ids.length);
const engine = new InteractiveContentEngine(undefined, publication);
const before = new InteractiveContentEngine(undefined, prior);
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
// Preserve the byte-equivalent original 129-ID baseline alongside the exact new hold.
const historicalExclusions = { ...committedReleaseExclusions(), groups: committedReleaseExclusions().groups.slice(0, 22) };
const historicalExclusionBytes = Buffer.from(JSON.stringify(historicalExclusions, null, 2) + "\n");
const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const pool = (e: InteractiveContentEngine, course: string) => {
  const view = e as unknown as { pool(c: string, manifest: unknown): { id: string; mode: string; overlay?: { example: any }; stored?: unknown }[]; manifest(c: string): unknown };
  return view.pool(course, view.manifest(course));
};
describe("pinned 77-table Western Claude publication", () => {
  it("appends only individually passing tables after the exact prior registry", () => {
    expect(prior.map(d => d.overlayId)).toEqual(counts.priorOverlayIds);
    expect(publication.slice(prior.length).map(d => d.overlayId)).toEqual(ids);
    expect(released.flatMap(d => d.additions)).toHaveLength(counts.added);
    expect(released.flatMap(d => d.replacements)).toEqual([]);
    expect(counts.passedTables + counts.heldTables).toBe(counts.tables);
    expect(counts.tables).toBe(77);
    expect(counts.courses).toHaveLength(16);
    expect(counts.rows).toHaveLength(96);
    expect(counts.courses.every(c => /^wpi-class[1-4]-/.test(c))).toBe(true);
    for (const c of counts.courses) expect(counts.rows.filter(r => r.course === c).map(r => r.mode).sort()).toEqual([...interactiveModes].sort());
    expect(() => compileOverlays(docs)).not.toThrow();
    for (const held of counts.held) {
      expect(docs.some(d => d.overlayId === held.id)).toBe(false);
      expect(existsSync(held.overlay)).toBe(false);
    }
  });
  it("preserves all protected prior payloads and declarations byte-for-byte", () => {
    for (const [path, hash] of Object.entries(counts.protectedHashes)) expect(sha(historicalAuthoringBytes(path)), path).toBe(hash);
  });
  it.each([...counts.passed, ...counts.held])("preserves exact pinned source for $stem and actual courseKey $course", async b => {
    expect(sha(readFileSync(b.table))).toBe(b.sourceSha256);
    const table = (await import(`../../../scripts/game-authoring/data/${b.stem}.ts`)).default as CourseData;
    expect(table.courseKey).toBe(b.course);
    const built = buildOverlay(table, b.id);
    expect(built.errors).toEqual([]);
    expect(built.doc.additions).toHaveLength(b.count);
    if (!ids.includes(b.id)) {
      expect(existsSync(b.overlay)).toBe(false);
      return;
    }
    const doc = released.find(d => d.overlayId === b.id)!;
    expect(batchSha256(doc)).toBe(batchSha256(built.doc));
    expect(doc.additions.every(a => a.courseKey === table.courseKey)).toBe(true);
    expect(doc.format).toBe("interactive-overlay-v2");
    expect(() => verifyReceipt(doc as Parameters<typeof verifyReceipt>[0])).not.toThrow();
    expect(doc.receipt!.declaration.model).toBe("Claude (owner-provided; exact model unspecified)");
    expect(doc.receipt!.declaration.reviewedAt).toBeNull();
    expect(doc.receipt!.declaration.attestation).toContain(counts.source);
    expect(doc.receipt!.declaration.attestation).toContain(b.sourceSha256);
    expect(doc.receipt!.builderResults.errors).toEqual([]);
    expect(JSON.parse(readFileSync(b.declaration, "utf8"))).toEqual(doc.receipt!.declaration);
  });
  it.each(counts.courses)("%s: checks combined duplicate bank and exact effective IDs, counts, sessions and previews", course => {
    const oldPool = pool(before, course), live = pool(engine, course);
    const added = released.flatMap(d => d.additions).filter(a => a.courseKey === course);
    const oldIds = new Set(oldPool.map(e => e.id));
    expect(live.filter(e => oldIds.has(e.id))).toEqual(oldPool);
    expect(new Set(live.map(e => e.id))).toEqual(new Set([...oldPool.map(e => e.id), ...added.map(a => a.example.id)]));
    expect(live).toHaveLength(oldPool.length + added.length);
    expect(engine.getLegacyContent(course, true).examples).toEqual(before.getLegacyContent(course, true).examples);
    // Re-run the unchanged checker against stored artifacts plus every other accepted
    // addition for this course, including additions accepted later in publication order.
    const privateEngine = before as any;
    const manifest = privateEngine.manifest(course); const stored: any[] = [];
    for (let i = 0; i < manifest.entries.length; i += 50) stored.push(...privateEngine.examples(manifest, manifest.entries.slice(i, i + 50)));
    stored.push(...prior.flatMap(d => d.additions).filter(a => a.courseKey === course).map(a => a.example));
    for (const doc of released.filter(d => d.additions.some(a => a.courseKey === course))) {
      const others = [...stored, ...released.filter(d => d !== doc).flatMap(d => d.additions).filter(a => a.courseKey === course).map(a => a.example)];
      // The unchanged authoring checker accepts draft payloads, not receipt wrappers.
      const { receipt: _receipt, ...draft } = doc;
      const result = validate(draft, others.map(e => ({ prompt: e.prompt, key: norm(JSON.stringify(e.options ?? e.pairs ?? e.correctAnswer)) })));
      expect(result.errors, doc.overlayId).toEqual([]);
    }
    const catalog = engine.getCatalog(course, true);
    for (const mode of interactiveModes) {
      const expected = counts.rows.find(r => r.course === course && r.mode === mode)!;
      expect(before.getCatalog(course, true).modes.find(m => m.mode === mode)!.totalCount).toBe(expected.baseline);
      expect(catalog.modes.find(m => m.mode === mode)!.totalCount).toBe(expected.total);
      expect(live.filter(e => e.mode === mode)).toHaveLength(expected.total);
      const session = engine.startSession({ courseKey: course, mode, sessionSize: 50 }, true);
      expect(session.totalAvailableCount).toBe(expected.total);
      expect(session.version).toBe(catalog.version);
      expect(session.examples).toHaveLength(Math.min(50, expected.total));
      expect(new Set(session.examples.map(e => e.id)).size).toBe(session.examples.length);
      for (const e of session.examples) expect(isExcludedFromMode(course, mode, e.id)).toBe(false);
      expect(engine.startSession({ courseKey: course, mode, sessionSize: 50 }, false).examples).toEqual(before.startSession({ courseKey: course, mode, sessionSize: 50 }, false).examples);
    }
  });
  it("preserves exact original 129 exclusions plus the one explanation hold and rejects 309A", () => {
    expect(sha(historicalExclusionBytes)).toBe("8040a4b366a73d13f44cf29746e9bbedb14eb20304519d1c2e2b6ba04273525b");
    const groups = historicalExclusions.groups;
    expect(groups).toEqual(counts.priorExclusions.groups);
    expect(groups.flatMap(g => g.ids)).toHaveLength(129);
    const current = { ...committedReleaseExclusions(), groups: committedReleaseExclusions().groups.slice(0, 23) };
    expect(sha(Buffer.from(JSON.stringify(current, null, 2) + "\n"))).toBe(counts.exclusions.sha256);
    expect(current.groups.flatMap(g => g.ids)).toHaveLength(130);
    expect(current.groups.slice(22)).toHaveLength(1);
    expect(current.groups[22]).toMatchObject({ courseKey: "oit", mode: "rapid-swipe", ids: ["og-oit-b5-rapid-swipe-0018"] });
    expect(pool(engine, "oit").some(e => e.id === "og-oit-b5-rapid-swipe-0018")).toBe(false);
    for (const group of current.groups) {
      const live = new Set(pool(engine, group.courseKey).map(e => e.id));
      for (const id of group.ids) { expect(isExcludedFromMode(group.courseKey, group.mode, id)).toBe(true); expect(live.has(id)).toBe(false); }
    }
    for (const course of ["oit", "oit-ww"]) expect(pool(engine, course)).toEqual(pool(before, course));
    expect(() => engine.getCatalog("electrician-309a", true)).toThrow();
    expect(() => engine.startSession({ courseKey: "electrician-309a", mode: "rapid-swipe", sessionSize: 5 }, true)).toThrow();
  });
});
