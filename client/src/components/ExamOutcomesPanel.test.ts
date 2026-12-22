import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import ExamOutcomesPanel from "./ExamOutcomesPanel";

vi.mock("@/lib/trpc", () => ({
  trpc: { orgIntel: { getExamOutcomeSummary: { useQuery: () => ({ data: {
    recorded: 9, passed: 5, failed: 4, noShow: 0, sat: 9, passRate: 56,
    byCourse: [], byMonth: [], recent: [], laterResults: 0,
    avgEstimateWhenPassed: 81, avgEstimateWhenFailed: 53,
  } }) } } },
}));

afterEach(() => { vi.unstubAllGlobals(); });

it("labels the manager comparison as reconstructed and explains which estimates qualify", () => {
  vi.stubGlobal("React", React);
  const html = renderToStaticMarkup(React.createElement(ExamOutcomesPanel, { orgInput: { orgId: 1 } }));
  expect(html).toContain("Reconstructed study estimates averaged 81%");
  expect(html).toContain("53%");
  expect(html).toContain("before the exam date (UTC)");
  expect(html).toContain("older estimates captured at reporting time are excluded");
  expect(html).not.toContain("just before the exam");
});
