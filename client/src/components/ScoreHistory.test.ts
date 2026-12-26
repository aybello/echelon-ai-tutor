import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import ScoreHistory from "./ScoreHistory";

beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });

vi.mock("@/lib/trpc", () => ({
  trpc: { exam: { getHistory: { useQuery: () => ({
    data: [
      { id: 2, score: 54, total: 82, passed: "yes", createdAt: "2026-12-26" },
      { id: 1, score: 69, total: 100, passed: "no", createdAt: "2026-12-25" },
    ],
  }) } } },
}));

it("does not present 70% as a single cutoff across Pennsylvania practice formats", () => {
  const html = renderToStaticMarkup(createElement(ScoreHistory, { sessionId: "test", examType: "pa-wastewater-treatment-part1-general" }));
  expect(html).toContain("Pass mark varies by test");
  expect(html).not.toContain("70%");
  expect(html).toContain("54/82 correct");
  expect(html).toContain("69/100 correct");
});

it("keeps the standard threshold on the usual practice history", () => {
  const html = renderToStaticMarkup(createElement(ScoreHistory, { sessionId: "test", examType: "us-texas-class-d-water" }));
  expect(html).toContain("Pass mark: 70%");
});
