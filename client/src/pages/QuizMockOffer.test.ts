import React, { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { US_STATE_CONFIGS } from "@shared/usExamRouting";
import { buildAuthoritativeOfferFeatures } from "@/lib/courseOfferFeatures";
import { mockSpecification } from "../../../server/mockExamSession";

const capture = vi.hoisted(() => ({
  gate: vi.fn((_props: { productKey: string; paidFeatures: string[] }) => null),
  mock: vi.fn((_props: { productKey: string; examQuestions: number; examDuration: number; metaDescription: string }) => null),
  meta: vi.fn(),
}));
vi.mock("@/hooks/useQuestionBank", () => ({
  useQuestionBank: () => ({ totalQuestions: 783, questions: [], modules: [] }),
  useMockExamMetadata: () => ({ totalQuestions: 783 }),
}));
vi.mock("@/hooks/useQuizSession", () => ({
  useQuizSession: () => ({ quizSettings: {}, history: [], initialized: true, trialDone: true, trialUnlocked: false }),
}));
vi.mock("@/hooks/usePageMeta", () => ({ usePageMeta: capture.meta }));
vi.mock("@/components/AITutor", () => ({ default: () => null }));
vi.mock("@/components/QuizModeBar", () => ({ default: () => null }));
vi.mock("@/components/QuizSettingsDrawer", () => ({ default: () => null }));
vi.mock("@/components/QuizShell", () => ({ default: ({ gate }: { gate: ReactNode }) => gate }));
vi.mock("@/components/QuizGate", () => ({ default: capture.gate }));
vi.mock("@/components/MockExamShell", () => ({ default: capture.mock }));

beforeAll(() => vi.stubGlobal("React", React));
afterAll(() => vi.unstubAllGlobals());

it.each([
  ["Class1Water", "class1-water"],
  ["Class2Water", "class2-water"],
  ["Class3Water", "class3-water"],
  ["Class4Water", "class4-water"],
  ["Class1WaterDist", "class1-water-dist"],
  ["Class2WaterDist", "class2-water-dist"],
  ["Class4WaterDist", "class4-water-dist"],
  ["Class1WastewaterColl", "class1-wastewater-coll"],
  ["Class2WastewaterColl", "class2-wastewater-coll"],
  ["Class3WastewaterColl", "class3-wastewater-coll"],
  ["Class4WastewaterColl", "class4-wastewater-coll"],
  ["Class4Wastewater", "class4-ww"],
  ["WQA", "wqa"],
  ["LimitedSurfaceWater", "limited-surface-water"],
  ["WpiClass1Water", "wpi-class1-water"],
  ["WpiClass1WaterDist", "wpi-class1-water-dist"],
  ["WpiClass1Wastewater", "wpi-class1-wastewater"],
  ["WpiClass2Wastewater", "wpi-class2-wastewater"],
  ["WpiClass3Wastewater", "wpi-class3-wastewater"],
])("%s quiz offer agrees with the mock page and signed format", async (page, productKey) => {
  const Quiz = (await import(`./${page}Quiz.tsx`)).default;
  const Mock = (await import(`./${page}MockExam.tsx`)).default;
  vi.clearAllMocks();
  renderToStaticMarkup(createElement(Quiz));
  renderToStaticMarkup(createElement(Mock));
  const { count, scoredCount, duration } = mockSpecification(productKey);
  expect(capture.mock.mock.lastCall?.[0]).toMatchObject({ productKey, examQuestions: count, examDuration: duration });
  const gate = capture.gate.mock.lastCall![0];
  expect(gate.productKey).toBe(productKey);
  const offer = buildAuthoritativeOfferFeatures({ courseLabel: page, totalQuestions: 783, suppliedFeatures: gate.paidFeatures });
  if (productKey.startsWith("wpi-") && productKey.endsWith("-wastewater")) {
    // The default, a four-hour Mississippi form and an optional longer Alaska form share this gate.
    expect(mockSpecification(productKey, "MS")).toMatchObject({ scoredCount, duration: 4 * 3600 });
    expect(mockSpecification(productKey, "AK", undefined, undefined, true)).toMatchObject({ scoredCount, count: 110 });
    expect(offer).toContain(`Timed mock exam with ${scoredCount} scored questions`);
    expect(capture.meta.mock.calls[0][0].description).toContain(`timed mock exam with ${scoredCount} scored questions`);
    const description = capture.mock.mock.lastCall![0].metaDescription;
    expect(description).toContain(`${scoredCount} scored questions`);
    expect(description).not.toMatch(/three.hour|3.hours?/i);
    expect(capture.meta.mock.calls[1][0].description).toEqual(description);
  } else {
    // Fixed-format pages must not present a conflicting total or timer in any state context.
    for (const state of Object.keys(US_STATE_CONFIGS)) {
      expect(mockSpecification(productKey, state)).toMatchObject({ count, duration });
    }
    expect(offer).toContain(`Timed mock exam (${count} questions, ${duration / 3600} hours)`);
  }
});
