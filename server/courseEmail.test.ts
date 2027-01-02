import { describe, expect, it, vi } from "vitest";
import { getAllCourses } from "../shared/courseRegistry";
import { courseEmail, courseEmailTagline } from "./courseEmail";

const llm = vi.hoisted(() => ({ invokeLLM: vi.fn() }));
vi.mock("./_core/llm", () => llm);

import { renderExamFollowupEmail } from "./jobs/examFollowupEmail";
import { getReminderHtml } from "./jobs/examReminders";
import { evaluateTriggers, generateEmailBody, nextSitting, wrapEmailHtml } from "./jobs/triggerEngine";

const US = "https://echelonpass.com", CA = "https://echeloninstitute.ca";
const followup = (courseKey: string) => renderExamFollowupEmail({
  courseKey, courseName: courseEmail(courseKey)!.name, examDate: new Date("2027-03-01T12:00:00Z"), isReminder: false, locale: courseEmail(courseKey)!.locale,
}).html;
const pageLinks = (html: string) => Array.from(html.matchAll(/href="(https:[^"]+)"/g), match => match[1]);

describe("one course decides the whole email", () => {
  it("gives every course a name, a site, a language and a trade", () => {
    for (const course of getAllCourses()) {
      const email = courseEmail(course.courseKey)!;
      const us = course.examFamily === "us-state" || course.examFamily === "us-wpi";
      expect(email.origin, course.courseKey).toBe(us ? US : CA);
      expect(email.name.length, course.courseKey).toBeGreaterThan(2);
      expect(courseEmailTagline(email).includes("Canada"), course.courseKey).toBe(!us);
    }
    expect(courseEmail("not-a-course")).toBeUndefined();
  });

  it.each([
    ["tx-journeyman-electrician", US, "skilled trades"], ["tx-water-c-distribution", US, "water &amp; wastewater operators"],
    ["electrician-309a", CA, "skilled trades"], ["class2-water", CA, "water &amp; wastewater operators"],
  ])("sends %s learners only to %s", (key, site, audience) => {
    const about = courseEmail(key)!;
    const study = wrapEmailHtml("Keep going.", "Study note", about);
    expect(study).toContain(`${site}/dashboard?course=${about.course.courseKey}`);
    expect(study).toContain(audience);
    for (const html of [study, followup(key)]) {
      expect(pageLinks(html).length).toBeGreaterThan(0);
      for (const link of pageLinks(html)) expect(link, key).toMatch(new RegExp(`^${site}/`));
    }
  });

  it("says French only when the email is written in French", () => {
    const tag = (html: string) => html.match(/<html lang="([^"]+)"/)?.[1];
    const reminder = (key: string) => getReminderHtml("learner@example.test", courseEmail(key)!.name, key, 7, "2027-03-01T12:00:00Z");
    const study = (key: string) => wrapEmailHtml("Keep going.", "Study note", courseEmail(key));
    // Quebec reminders and study notes are still written in English, so they must not claim to be French.
    for (const render of [reminder, study]) expect([tag(render("qc-opa")), tag(render("class2-water")), tag(render("tx-water-c-distribution"))]).toEqual(["en-CA", "en-CA", "en-US"]);
    expect(tag(followup("qc-opa"))).toBe("fr-CA");
    expect(pageLinks(reminder("tx-water-c-distribution")).every(link => link.startsWith(`${US}/`))).toBe(true);
  });

  it("never calls a Texas electrician a Red Seal student in Canada", async () => {
    llm.invokeLLM.mockResolvedValue({ choices: [] });
    const trigger = { type: "milestone" as const, subject: "100 questions", context: "Synthetic", cooldownDays: 30 };
    const body = await generateEmailBody(trigger, "Sam", courseEmail("tx-journeyman-electrician"));
    const prompt = llm.invokeLLM.mock.calls[0][0].messages[0].content as string;
    expect(prompt).toContain("a Texas Journeyman Electrician exam student in the United States");
    expect(prompt).not.toMatch(/Red Seal|Canada|echeloninstitute\.ca/);
    expect(body).toContain(`${US}/dashboard?course=tx-journeyman-electrician`);
  });
});

describe("a learner with two exams", () => {
  const rows = [{ productKey: "class2-water", examDate: "2027-02-01" }, { productKey: "electrician-309a", examDate: "2027-06-01" }];
  it("takes the date of the course the email is about", () => {
    expect(nextSitting(rows, "class2-water")?.examDate).toBe("2027-02-01");
    expect(nextSitting(rows, "electrician-309a")?.examDate).toBe("2027-06-01");
    expect(nextSitting(rows, "oit")).toBeUndefined();
    expect(nextSitting(rows, undefined)).toBeUndefined();
  });

  it("names a US state course instead of showing its internal key or 'your exam'", () => {
    const result = evaluateTriggers({
      userId: null, studentEmail: "learner@example.test", email: "learner@example.test", name: "Sam", examDate: null, examProductKey: null,
      recentAttempts: 0, recentCorrectRate: null, previousCorrectRate: null,
      profile: { examType: "tx-water-c-distribution", weakTopics: [], strongTopics: [], totalAttempts: 100, totalSessions: 4, currentStreak: 1, longestStreak: 2,
        lastActiveDate: new Date().toISOString().slice(0, 10), topicAccuracy: {} },
    });
    expect(result?.subject).toContain("Texas Class C Water Distribution");
  });
});
