import { afterEach, expect, it, vi } from "vitest";
import { auditUSMockGrades } from "../scripts/audit-us-mock-grades";

afterEach(() => vi.useRealTimers());

it.each([
  ["2026-12-24T12:00:00Z", 310, 4],
  ["2027-01-01T06:00:00Z", 321, 15],
] as const)("audits all US subjects, defaults and selectable forms as of %s", (date, routes, missouri) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(date));
  const forms = auditUSMockGrades();
  expect(new Set(forms.map(f => f.state)).size).toBe(50);
  expect(new Set(forms.map(f => f.state + "/" + f.subject)).size).toBe(200);
  expect(new Set(forms.map(f => f.route)).size).toBe(routes);
  expect(new Set(forms.filter(f => f.state === "MO").map(f => f.route)).size).toBe(missouri);
  expect(new Set(forms.map(f => f.path)).size).toBe(routes + 195);
  expect(forms).toHaveLength(routes + 207);
  expect(forms.filter(f => f.variant === "grade")).toHaveLength(100);
  expect(forms.filter(f => f.variant === "extended")).toHaveLength(73);
  expect(forms.filter(f => f.variant === "mixed")).toHaveLength(18); // Class D appears under two streams.
  expect(forms.filter(f => f.variant === "oral")).toMatchObject([
    { state: "CA", key: "ca-water-treatment-t5", questions: 6, minutes: 30, target: "Self-assessment" },
  ]);
  expect(forms.filter(f => f.variant === "section" && f.state === "PA" && f.minutes === 240)).toHaveLength(5);
  expect(forms.filter(f => f.state === "NY" && f.variant === "grade")).toHaveLength(12);
  expect(new Set(forms.filter(f => f.observed).map(f => f.route)).size).toBe(179);
  for (const f of forms) {
    if (f.variant === "extended") expect(f).toMatchObject({ questions: 110, unscored: 10 });
    if (!f.observed) continue;
    const { items, scored, minutes, threshold } = f.observed;
    if (items !== null) expect(f.questions, f.route).toBe(items);
    if (scored !== null) expect(f.questions - f.unscored, f.route).toBe(scored);
    if (minutes !== null) expect(f.minutes, f.route).toBe(minutes);
    if (threshold && /^\d+(\.\d+)?%$/.test(threshold)) {
      const total = f.questions - f.unscored;
      // Maryland's 69.5% and 70% have the same first passing whole score at 100.
      expect(Math.ceil(parseFloat(f.target) * total / 100), f.route)
        .toBe(Math.ceil(parseFloat(threshold) * total / 100));
    }
  }
}, 30000);
