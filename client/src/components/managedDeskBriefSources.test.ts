import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { DeskBrief, DeskBriefSources } from "@shared/managedDesk";
import { BriefSourceRecords } from "./managedDeskBriefSources";

const capturedAt = "2026-10-31T12:30:00.000Z";
const now = new Date("2026-11-29T00:00:00.000Z");
const planId = "11111111-1111-4111-8111-111111111111";
const otherPlanId = "22222222-2222-4222-8222-222222222222";
const taskId = "33333333-3333-4333-8333-333333333333";
const otherTaskId = "44444444-4444-4444-8444-444444444444";

function snapshot(): DeskBriefSources {
  return {
    generatedAt: capturedAt,
    plans: [
      { id: planId, memberId: 12, courseKey: "oit", status: "needs_support", nextReviewAt: "2026-11-05T00:00:00.000Z", version: 7 },
      { id: otherPlanId, memberId: 24, courseKey: "oit", status: "needs_support", nextReviewAt: "2026-11-05T00:00:00.000Z", version: 7 },
    ],
    tasks: [
      { id: taskId, title: "Frozen follow-up", ownerEmail: "frozen-owner@example.test", dueAt: "2026-11-07T00:00:00.000Z", status: "in_progress", version: 9, sourceType: "plan", sourceId: otherPlanId },
      { id: otherTaskId, title: "Frozen follow-up", ownerEmail: "frozen-owner@example.test", dueAt: "2026-11-07T00:00:00.000Z", status: "in_progress", version: 9, sourceType: "certificate", sourceId: "7654322" },
    ],
    certificates: [
      { id: 7654321, certificateType: "Frozen water treatment", expiresAt: "2027-01-08T00:00:00.000Z", followUpStatus: "needs_review", version: 10 },
      { id: 7654322, certificateType: "Frozen water treatment", expiresAt: "2027-01-08T00:00:00.000Z", followUpStatus: "needs_review", version: 10 },
    ],
  };
}

function render(sourceSnapshot = snapshot()): string {
  const brief: DeskBrief = {
    id: "frozen-brief", orgId: 7, period: "2026-10", body: "Saved narrative", sourceSnapshot,
    generatedAt: now, status: "published", version: 4, publishedAt: now,
    approvedByEmail: "reviewer@example.test", createdAt: now, updatedAt: now,
  };
  return renderToStaticMarkup(createElement(BriefSourceRecords, { brief }));
}

const references = (html: string, kind: "P" | "T" | "L") =>
  [...new Set(html.match(new RegExp(`${kind}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{5}`, "g")) ?? [])];

function linkedRecord(html: string, label: string) {
  const link = [...html.matchAll(/<a[^>]*href="#([^"]+)"[^>]*>([^<]+)<\/a>/g)]
    .find(match => match[2].startsWith(label));
  expect(link, `Expected source link for ${label}`).toBeDefined();
  const target = [...html.matchAll(/<div id="([^"]+)"[^>]*>([\s\S]*?)<\/div>/g)]
    .find(match => match[1] === link![1]);
  expect(target, `Expected captured record target for ${label}`).toBeDefined();
  expect(target![2]).toContain(link![2]);
  return { link: link![2], target: target![2] };
}

describe("frozen brief source evidence", () => {
  beforeAll(() => vi.stubGlobal("React", React));
  afterAll(() => vi.unstubAllGlobals());

  it("renders an empty captured snapshot without inventing records or links", () => {
    const html = render({ generatedAt: capturedAt, plans: [], tasks: [], certificates: [] });
    expect(html).toContain("No study plans captured.");
    expect(html).toContain("No tasks captured for this reporting period.");
    expect(html).toContain("No licence records captured.");
    expect(html).not.toContain("<a ");
    expect(references(html, "P")).toEqual([]);
    expect(references(html, "T")).toEqual([]);
    expect(references(html, "L")).toEqual([]);
  });

  it("distinguishes every saved record and its operator without raw opaque IDs or workspace lookup", () => {
    const source = snapshot();
    const before = structuredClone(source);
    const html = render(source);
    expect(html).toContain("Operator 12");
    expect(html).toContain("Operator 24");
    expect(html).toContain("Operator names were not captured");
    expect(references(html, "P")).toHaveLength(2);
    expect(references(html, "T")).toHaveLength(2);
    expect(references(html, "L")).toHaveLength(2);
    for (const id of [planId, otherPlanId, taskId, otherTaskId, "7654321", "7654322"]) {
      expect(html).not.toContain(id);
    }
    expect(source).toEqual(before);
  });

  it("links each task to its exact captured plan or licence record, even when record details match", () => {
    const html = render();
    const plan = linkedRecord(html, "Plan 2");
    expect(plan.target).toContain("Operator 24");
    expect(plan.target).not.toContain("Operator 12");
    expect(plan.link).toContain(references(html, "P")[1]);
    const certificate = linkedRecord(html, "Licence record 2");
    expect(certificate.target).toContain("Frozen water treatment");
    expect(certificate.link).toContain(references(html, "L")[0]);
    expect(html.match(/<a /g)).toHaveLength(2);
  });

  it("changes readable references when an underlying record identity changes, not merely when row ordinals change", () => {
    const source = snapshot();
    source.plans = source.plans.slice(0, 1);
    source.tasks = [{ ...source.tasks[0], sourceType: "general", sourceId: null }];
    source.certificates = source.certificates.slice(0, 1);
    const original = render(source);
    const changed = structuredClone(source);
    changed.plans[0].id = otherPlanId;
    changed.tasks[0].id = otherTaskId;
    changed.certificates[0].id += 1;
    const updated = render(changed);
    for (const kind of ["P", "T", "L"] as const) {
      expect(references(original, kind)).toHaveLength(1);
      expect(references(updated, kind)).toHaveLength(1);
      expect(references(original, kind)).not.toEqual(references(updated, kind));
    }
    const changedOperator = structuredClone(source);
    changedOperator.plans[0].memberId = 88;
    expect(render(changedOperator)).toContain("Operator 88");
    expect(render(changedOperator)).not.toContain("Operator 12");
  });

  it("keeps identity references stable across repeated renders and snapshot array reorderings", () => {
    const source = snapshot();
    const original = render(source);
    expect(render(source)).toBe(original);
    const reordered = structuredClone(source);
    reordered.plans.reverse();
    reordered.tasks.reverse();
    reordered.certificates.reverse();
    const updated = render(reordered);
    for (const kind of ["P", "T", "L"] as const) {
      expect(references(updated, kind).sort()).toEqual(references(original, kind).sort());
    }
    const originalPlan = linkedRecord(original, "Plan 2");
    const movedPlan = linkedRecord(updated, "Plan 1");
    expect(references(movedPlan.link, "P")).toEqual(references(originalPlan.link, "P"));
    expect(movedPlan.target).toContain("Operator 24");
    expect(references(linkedRecord(updated, "Licence record 1").link, "L"))
      .toEqual(references(linkedRecord(original, "Licence record 2").link, "L"));
  });

  it("marks absent targets as not captured and retains their reference without substituting another record", () => {
    const source = snapshot();
    const original = render(source);
    const planReference = references(linkedRecord(original, "Plan 2").link, "P")[0];
    const licenceReference = references(linkedRecord(original, "Licence record 2").link, "L")[0];
    source.plans.pop();
    source.certificates.pop();
    const html = render(source);
    expect(html).toContain(`Saved study plan unavailable · Target not captured in this snapshot (reference ${planReference})`);
    expect(html).toContain(`Saved licence record unavailable · Target not captured in this snapshot (reference ${licenceReference})`);
    expect(html).not.toContain("<a ");
    expect(html).toContain("Operator 12");
    expect(html).toContain("Frozen water treatment");
  });

  it("distinguishes missing source references, unlinked general work and unrecognised captured source types", () => {
    const source = snapshot();
    source.tasks = [
      { ...source.tasks[0], sourceId: null },
      { ...source.tasks[1], sourceId: null },
      { ...source.tasks[0], id: "general-task", sourceType: "general", sourceId: null },
      { ...source.tasks[0], id: "unknown-task", sourceType: "historical_source", sourceId: "historical-record" },
    ];
    const html = render(source);
    expect(html).toContain("Saved study plan unavailable · Source reference not captured");
    expect(html).toContain("Saved licence record unavailable · Source reference not captured");
    expect(html).toContain("General work · No linked source");
    expect(html).toContain("Source unavailable · Unrecognised captured source type: historical_source");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("historical-record");
  });

  it("retains captured timestamps, record evidence, and safe escaping without inventing names", () => {
    const source = snapshot();
    source.tasks[0].title = "Frozen <script>follow-up</script>";
    source.certificates[1].certificateType = "Frozen <b>water treatment</b>";
    const html = render(source);
    for (const value of [capturedAt, "Oct 31, 2026", "Needs support", "OIT · Water Treatment", "Nov 5, 2026", "Saved version 7", "In progress", "Nov 7, 2026", "Saved version 9", "frozen-owner@example.test", "Needs review", "Jan 8, 2027", "Saved version 10"]) {
      expect(html).toContain(value);
    }
    expect(html).not.toContain("Nov 29, 2026");
    expect(html).toContain("Frozen &lt;script&gt;follow-up&lt;/script&gt;");
    expect(html).toContain("Frozen &lt;b&gt;water treatment&lt;/b&gt;");
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>");
  });
});
