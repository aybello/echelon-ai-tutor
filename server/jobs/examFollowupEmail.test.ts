import { describe, expect, it } from "vitest";
import { examResultUrl, renderExamFollowupEmail } from "./examFollowupEmail";
import { parseReminderHistory } from "../examDateRecords";

describe("after-exam follow-up email", () => {
  const base = { courseKey: "class1-water", courseName: "Class 1 Water", examDate: new Date("2026-12-10T12:00:00Z"), isReminder: false, locale: "en" as const };

  it("asks how the exam went with one-tap result links", () => {
    const { subject, html } = renderExamFollowupEmail(base);
    expect(subject).toBe("How did your Class 1 Water exam go?");
    expect(html).toContain(examResultUrl("class1-water", "passed"));
    expect(html).toContain(examResultUrl("class1-water", "failed"));
    expect(examResultUrl("class1-water", "passed")).toBe("https://echeloninstitute.ca/dashboard?course=class1-water&examResult=passed#exam-result");
  });

  it("marks the week-later email as a reminder", () => {
    expect(renderExamFollowupEmail({ ...base, isReminder: true }).subject).toMatch(/^Reminder:/);
  });

  it("writes Quebec courses in French", () => {
    const { subject, html } = renderExamFollowupEmail({ ...base, courseKey: "qc-opa", courseName: "OPA", locale: "fr" });
    expect(subject).toBe("Comment s'est passé votre examen OPA?");
    expect(html).toContain('lang="fr-CA"');
    expect(html).toContain("J'ai réussi");
  });

  it("escapes the course name", () => {
    expect(renderExamFollowupEmail({ ...base, courseName: "<b>x</b>" }).html).not.toContain("<b>x</b>");
  });

  it("records follow-ups in the reminder history", () => {
    expect(parseReminderHistory("[1,-1,-7]")).toEqual([1, -1, -7]);
    expect(() => parseReminderHistory("[-2]")).toThrow();
  });
});
