import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import ExamOutcomesPanel from "./ExamOutcomesPanel";

const { useQuery } = vi.hoisted(() => ({ useQuery: vi.fn() }));
vi.mock("@/lib/trpc", () => ({
  trpc: { orgIntel: { getExamOutcomeSummary: { useQuery } } },
}));

function makeSummary(avgEstimateWhenPassed: number | null, avgEstimateWhenFailed: number | null) {
  const counts = { passed: 18, failed: 12, noShow: 1, sat: 30, passRate: 60, rateIsReliable: true };
  const course = { courseKey: "basic", courseLabel: "Basic Operations" };
  return {
    ...counts,
    recorded: counts.sat + counts.noShow,
    laterResults: 0,
    byCourse: [{ ...counts, ...course }],
    byMonth: [{ ...counts, month: "2026-03" }],
    recent: Array.from({ length: 10 }, (_, i) => ({
      ...course,
      memberEmail: `operator${i + 1}@echelon.test`,
      result: i % 2 === 0 ? "passed" : "failed",
      date: new Date(Date.UTC(2026, 2, 20 - i, 12)),
    })),
    avgEstimateWhenPassed,
    avgEstimateWhenFailed,
  };
}

function renderPanel(query: { data?: ReturnType<typeof makeSummary>; isLoading?: boolean; isError?: boolean }) {
  useQuery.mockReturnValueOnce({ isLoading: false, isError: false, data: undefined, ...query });
  return renderToStaticMarkup(createElement(ExamOutcomesPanel, { orgInput: { orgId: 1 } }));
}

const warning = "For an older exam, this may include study completed after the exam.";

describe("ExamOutcomesPanel", () => {
  beforeAll(() => {
    vi.stubGlobal("React", React);
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it.each([[82, 54], [0, 0]])("labels estimates %i and %i at result recording time", (passed, failed) => {
    const html = renderPanel({ data: makeSummary(passed, failed) });
    expect(html).toContain(`Study estimate when the result was recorded averaged ${passed}% for operators who passed and ${failed}% for those who did not.`);
    expect(html).toContain(warning);
    expect(html).toContain("Study estimates are coaching signals, not predictions.");
    expect(html).not.toContain("just before the exam");
  });

  it.each([[null, 54], [82, null]])("hides the comparison if a group has no estimate (%s, %s)", (passed, failed) => {
    const html = renderPanel({ data: makeSummary(passed, failed) });
    expect(html).toContain('aria-label="Exam results by course"');
    expect(html).not.toContain("Study estimate");
    expect(html).not.toContain(warning);
  });

  it("shows the loading status", () => {
    const html = renderPanel({ isLoading: true });
    expect(html).toContain('role="status"');
    expect(html).toContain("Loading exam results…");
    expect(html).not.toContain("Study estimate");
  });

  it("shows the error alert", () => {
    const html = renderPanel({ isError: true });
    expect(html).toContain('role="alert"');
    expect(html).toContain("Exam results could not load. Reload the page to try again.");
    expect(html).not.toContain("Study estimate");
  });
});
