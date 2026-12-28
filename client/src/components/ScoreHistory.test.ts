import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import ScoreHistory from "./ScoreHistory";
import { QUEBEC_PRACTICE_BANKS } from "@shared/quebecBanks";

vi.mock("@shared/quebecWastewaterRelease", () => ({ RELEASED_QC_WASTEWATER: ["qc-ow1", "qc-ow2"] }));

beforeAll(() => { vi.stubGlobal("React", React); });
afterAll(() => { vi.unstubAllGlobals(); });

vi.mock("@/lib/trpc", () => ({
  trpc: { exam: { getHistory: { useQuery: ({ examType }: { examType: string }) => ({
    data: examType.startsWith("qc-") ? [
      { id: 2, score: examType === "qc-ow2" ? 24 : 30, total: examType === "qc-ow2" ? 40 : 50, passed: "yes", stream: examType.startsWith("qc-ow") ? "wastewater" : "water", createdAt: "2026-12-26" },
      { id: 1, score: examType === "qc-ow2" ? 22 : 28, total: examType === "qc-ow2" ? 40 : 50, passed: "no", createdAt: "2026-12-25" },
    ] : [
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

it.each([...QUEBEC_PRACTICE_BANKS.map(bank => bank.courseKey), "qc-ow1", "qc-ow2"] as const)(
  "shows the 60% Québec practice threshold and French history for %s", examType => {
    const html = renderToStaticMarkup(createElement(ScoreHistory, { sessionId: "test", examType }));
    expect(html).toContain("Historique des résultats");
    expect(html).toContain("Seuil de réussite de la simulation : 60 %");
    expect(html).toContain(examType.startsWith("qc-ow") ? "Eaux usées" : "Eau potable");
    expect(html).toContain("Progression");
    expect(html).toContain(examType === "qc-ow2" ? "24/40 bonnes réponses" : "30/50 bonnes réponses");
    expect(html).not.toMatch(/70%|Pass mark|Latest|correct|Your Score History|Improving/);
  },
);
