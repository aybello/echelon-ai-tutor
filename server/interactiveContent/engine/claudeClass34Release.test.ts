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
import rawCounts from "../../../docs/claude-class34-counts-20261115.json";
// An all-passing release has [], but held-table checks still need the table shape.
const counts = { ...rawCounts, held: rawCounts.held as (typeof rawCounts.passed)[number][] };
// Pin this historical 26-table regression; the Western release has its own full-bank regression.
const historicalIds = new Set([...counts.priorOverlayIds, ...counts.passed.map(b => b.id)]);
const docs = (committedOverlayDocuments() as ContentOverlay[]).filter(d => historicalIds.has(d.overlayId));
const ids = counts.passed.map(b => b.id);
const released = docs.filter(d => ids.includes(d.overlayId));
const prior = docs.slice(0, counts.priorOverlayIds.length);
const engine = new InteractiveContentEngine(undefined, docs);
const before = new InteractiveContentEngine(undefined, prior);
const sha = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
// The later exact-ID explanation hold is separately covered by westernGamesRelease.test.ts.
// Preserve the complete, byte-equivalent original 129-ID exclusion baseline here.
const historicalExclusions = { ...committedReleaseExclusions(), groups: committedReleaseExclusions().groups.slice(0, 22) };
const historicalExclusionBytes = Buffer.from(JSON.stringify(historicalExclusions, null, 2) + "\n");
const norm = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const pool = (e: InteractiveContentEngine, course: string) => {
  const view = e as unknown as { pool(c: string, manifest: unknown): { id: string; mode: string; overlay?: { example: any }; stored?: unknown }[]; manifest(c: string): unknown };
  return view.pool(course, view.manifest(course));
};
describe("pinned Class 3–4 Claude publication", () => {
  it("appends only individually passing tables after the exact prior registry", () => {
    expect(prior.map(d => d.overlayId)).toEqual(counts.priorOverlayIds);
    expect(docs.slice(prior.length).map(d => d.overlayId)).toEqual(ids);
    expect(released.flatMap(d => d.additions)).toHaveLength(counts.added);
    expect(released.flatMap(d => d.replacements)).toEqual([]);
    expect(counts.passedTables + counts.heldTables).toBe(counts.tables);
    expect(counts.tables).toBe(26);
    expect(() => compileOverlays(docs)).not.toThrow();
    for (const held of counts.held) {
      expect(docs.some(d => d.overlayId === held.id)).toBe(false);
      expect(existsSync(held.overlay)).toBe(false);
    }
  });
  it("preserves all protected prior payloads, declarations and exclusions byte-for-byte", () => {
    // PRs #247 and #251 authorize presentation-only stylesheet revisions, not content changes.
    // PR #265 adds optional CEU worked-solution and source-context presentation styles.
    // PR #267 adds the authorized trust strip and compact Quinte West proof line;
    // Landing.css changes only the customer-name separator from "and " to "· ".
    // PR #297 keeps the offline prototype compact after the full revenue-scope disclosure was added, changing desktop card whitespace only, not content.
    // PR #335 keeps the same visible disclosure compact beside separate USD totals; only its paragraph typography and spacing change, not course content.
    // Commit 8c099ae1 aligns US discovery with the approved Echelon presentation.
    // PR #339 moves Canada-only finder overrides into shared discovery styles so both country selectors match. No protected course content changes.
    // PR #340 restyles the US stream tiles and footer to match the home page; presentation only, no protected course content changes.
    // PR #375 adds admin sub-view, period-select, grouped-metric and table-scroll styles; admin presentation only, no protected course content changes.
    // PR #376 enlarges homepage section labels (font size only); presentation only, no protected course content changes.
    // 4d962c1b1 made the landing and admin brand marks home links. Only the link styles changed.
    // PR #444 lets a long course name shorten with an ellipsis in the phone course bar; presentation only, no protected course content changes.
    // PR #500 raises small text to 12px, adds a skip link, keeps phone tap targets at the size a page asks for,
    // and removes colours that made headings unreadable. Presentation only, no protected course content changes.
    // Keep the original publication fixture and every other protected hash unchanged.
    const protectedHashes = {
      ...counts.protectedHashes,
      "client/src/components/USPageLayout.css": "213a0b1b78abd48e2cd7b271e36a64437a059a7dcb63b7308ffd2e877c43f06c",
      // Responsive study navigation in c648b2fc8 changes presentation only; retain the original protected content pins.
      "client/src/index.css": "3d5f57c13562888716a459d439e8933d5ef166e6c92b48d3f3af2d2700fc604c",
      // Course finder single-level field (US one-course results), added 2026-12-15.
      "client/src/components/StudyWorkspace.css": "3737c725b151bfd699a70a6121fedcb118fda265d7e8e7d19b19e102b7ac247f",
      "client/src/pages/admin.css": "f8ce88e0513852addffaca22e5eb24100297bb1e40a6b698c45d996cdb220fb9",
      // Historical CEU projection preserves the original approved presentation bytes.
      "client/src/pages/ContinuingEducationCourse.css": "3c791788f370ec2f7fda4b2c87d0d89162dad5a76d717accacbcef1f4803ae87",
      // The academy replaces the static lesson sample with a three-stage shift scenario.
      "client/src/pages/CeuOperatorLessonDemo.css": "99af84e4dee63a53967b4d15ade7eb86569f5c9f3c8314c585d8ce688fbfc0e6",
      // PR #381 changes the homepage, shared controls and course page presentation.
      "client/src/pages/Landing.css": "8821626f2b2e08f1815ef37a44de214b0672d570122b86fd8f8bdef1b84ae25b",
      // Responsive study navigation in c648b2fc8 replaced course-bar styling only.
      "client/src/styles/FullSiteRedesign.css": "ec3b32571d3dd42161e2915b7c0f132b9ef6aa9cc68c6a99d69a5932ad806c32",
      "client/src/styles/PublicRedesign.css": "99f1ef924dfe75a01c68be2cb9f0bd264b603f583641993a097b85d7ace7f568",
      // PR #500 readable headings and labels on learner screens. Presentation only.
      "client/src/styles/LearnerRedesign.css": "2660193d9d533bff570636fdece33d1532efc6ec74f514c83f2b143830eaddc9",
      "client/src/styles/LearningRedesign.css": "3e20d088ebe1dc2361655f99a6fa626932f4af65f35457764e51f18aaac72f95",
      // The exam clock stays on screen in one slim row on phones. Presentation only.
      "client/src/components/MockExamShell.css": "eacd67138c73369aec5f8d4149df56a8e97e25bb272ad86e9475941fb2f4f03e",
      // Headings that only receive programmatic focus no longer draw a focus ring.
      "client/src/components/PracticeWorkspace.css": "05e21ddd39fb88e0902a98158add0ee9a41d5d9865c5044466fc2056e0d3fe7a",
      "prototypes/ui-ux-preview/preview.css": "6fed1c4753629ffb3fcd84583a73fcfb4cdb5e63be022edb787249257f92cc85",
    };
    for (const [path, hash] of Object.entries(protectedHashes)) expect(sha(path === "server/interactiveContent/engine/releaseExclusions.json" ? historicalExclusionBytes : historicalAuthoringBytes(path)), path).toBe(hash);
  });
  it.each([...counts.passed, ...counts.held])("preserves exact pinned source for $stem and actual courseKey $course", async b => {
    expect(sha(readFileSync(b.table))).toBe(b.sourceSha256);
    const table = (await import(`../../../scripts/game-authoring/data/${b.stem}.ts`)).default as CourseData;
    expect(table.courseKey).toBe(b.course);
    const built = buildOverlay(table, b.id);
    expect(built.errors).toEqual([]);
    expect(built.doc.additions).toHaveLength(b.count);
    if (!ids.includes(b.id)) return;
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
    // Re-run the unchanged checker against stored artifacts plus every other accepted addition for this course, including additions accepted later in publication order.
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
  it("preserves 129 exclusions and 309A rejection, including unaffected OIT pools", () => {
    expect(sha(historicalExclusionBytes)).toBe("8040a4b366a73d13f44cf29746e9bbedb14eb20304519d1c2e2b6ba04273525b");
    const groups = historicalExclusions.groups;
    expect(groups.flatMap(g => g.ids)).toHaveLength(129);
    for (const group of groups) {
      const live = new Set(pool(engine, group.courseKey).map(e => e.id));
      for (const id of group.ids) { expect(isExcludedFromMode(group.courseKey, group.mode, id)).toBe(true); expect(live.has(id)).toBe(false); }
    }
    for (const course of ["oit", "oit-ww"]) expect(pool(engine, course)).toEqual(pool(before, course));
    expect(() => engine.getCatalog("electrician-309a", true)).toThrow();
    expect(() => engine.startSession({ courseKey: "electrician-309a", mode: "rapid-swipe", sessionSize: 5 }, true)).toThrow();
  });
});
