import React, { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CLASS1_WW_FORMULA_LINKS, CLASS2_WW_FORMULA_LINKS, CLASS3_WW_FORMULA_LINKS } from "@/lib/formulaLinks";

const bank = vi.hoisted(() => ({ totalQuestions: 0 }));
vi.mock("@/hooks/useQuestionBank", () => ({
  useQuestionBank: () => ({ ...bank, questions: [], modules: [] }),
  useMockExamMetadata: () => bank,
}));
vi.mock("@/hooks/useQuizSession", () => ({
  useQuizSession: () => ({ quizSettings: {}, history: [], initialized: true, trialDone: true, trialUnlocked: false }),
}));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: vi.fn() }));
vi.mock("@/components/SiteNav", () => ({ default: () => null }));
vi.mock("@/components/AITutor", () => ({ default: () => null }));
vi.mock("@/components/QuizModeBar", () => ({ default: () => null }));
vi.mock("@/components/QuizSettingsDrawer", () => ({ default: () => null }));
vi.mock("@/components/QuizShell", () => ({
  default: ({ courseSubtitle, gate }: { courseSubtitle: string; gate: ReactNode }) => createElement("section", null, courseSubtitle, gate),
}));
vi.mock("@/components/QuizGate", () => ({
  default: ({ paidFeatures }: { paidFeatures: string[] }) => createElement("p", null, paidFeatures.join(" ")),
}));
vi.mock("@/components/MockExamShell", () => ({
  default: ({ infoLine, examQuestions, examDuration }: { infoLine: string; examQuestions: number; examDuration: number }) =>
    createElement("p", null, infoLine, " ", examQuestions, " questions, ", examDuration / 3600, " hours"),
}));
vi.mock("wouter", () => ({
  Link: ({ children, href }: { children: ReactNode; href: string }) => createElement("a", { href }, children),
}));

import Quiz1 from "./Class1WastewaterQuiz";
import Quiz2 from "./Class2WastewaterQuiz";
import Quiz3 from "./Class3WastewaterQuiz";
import Mock1 from "./Class1WastewaterMockExam";
import Mock2 from "./Class2WastewaterMockExam";
import Mock3 from "./Class3WastewaterMockExam";
import Formula1 from "./FormulasWW1";
import Formula2 from "./FormulasWW2";
import Formula3 from "./FormulasWW3";

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());
const render = (component: React.ComponentType) => renderToStaticMarkup(createElement(component));

describe.each([
  { level: 1, quiz: Quiz1, mock: Mock1, sheet: Formula1, links: CLASS1_WW_FORMULA_LINKS },
  { level: 2, quiz: Quiz2, mock: Mock2, sheet: Formula2, links: CLASS2_WW_FORMULA_LINKS },
  { level: 3, quiz: Quiz3, mock: Mock3, sheet: Formula3, links: CLASS3_WW_FORMULA_LINKS },
])("Ontario Class $level wastewater treatment", ({ level, quiz, mock, sheet, links }) => {
  it("keeps course inventory separate from the timed mock and avoids a false zero", () => {
    for (const total of [783, 0]) {
      bank.totalQuestions = total;
      const inventory = total ? "783 questions" : "Full question bank";
      for (const html of [render(quiz), render(mock)]) {
        expect(html).toContain(`${inventory} · Ontario Class ${level} Wastewater Treatment`);
        expect(html).toContain("100 questions, 3 hours");
        expect(html).not.toMatch(/1,000\+|2 hrs|\b0 questions/);
      }
    }
  });

  it("renders every registered formula destination with routes back to the correct class", () => {
    const html = render(sheet);
    for (const link of new Set(Object.values(links))) {
      const [path, section] = link.split("#");
      expect(path).toBe(`/formulas-ww${level}`);
      expect(html).toContain(`id="${section}"`);
    }
    expect(html).toContain(`href="/class${level}-ww"`);
    expect(html).toContain(`href="/class${level}-ww-mock"`);
    expect(html).toContain('aria-label="Search formulas"');
  });
});

it.each([Formula1, Formula2])("distinguishes US emergency references from Ontario entry requirements", sheet => {
  const html = render(sheet);
  expect(html).toContain("NIOSH IDLH for H₂S = 100 ppm");
  expect(html).toContain("NIOSH IDLH for Cl₂ = 10 ppm");
  expect(html).toContain("Gas readings alone never authorize entry");
  expect(html).toContain("https://www.ontario.ca/laws/regulation/050632");
  expect(html).toContain("https://www.cdc.gov/niosh/npg/npgd0337.html");
  expect(html).toContain("https://www.cdc.gov/niosh/npg/npgd0115.html");
  expect(html).not.toMatch(/50 ppm|Safe Entry:|TLV-C/);
});

it("converts the return ratio to a percentage and exposes all eight Class 2 categories", () => {
  const html = render(Formula2);
  expect(html).toContain("[SV₃₀ ÷ (1000 − SV₃₀)] × 100");
  expect(html).toContain("entries across 8 categories");
  expect(html.match(/aria-expanded="false"/g)).toHaveLength(42);
});

it("warns against incompatible cleaners on the Class 3 membrane sheet", () => {
  const html = render(Formula3);
  expect(html).toContain("Never mix hypochlorite with acid");
  expect(html).toContain("https://www.cdc.gov/mmwr/preview/mmwrhtml/00015111.htm");
  expect(html).not.toContain("citric acid + NaOCl");
});
