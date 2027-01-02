import { randomUUID } from "node:crypto";
import mysql, { type Pool } from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { examDates, purchases, questionAttempts, studentProfiles, triggerLogs } from "../../drizzle/schema";
import type { Database } from "../stripe/eventLedger";
import { assertAuditIntegrationDatabaseTarget } from "../auditIntegrationGuard";
import { ELECTRICIAN_309A_PRACTICE_NUMBERS } from "../../shared/electrician309aBlueprint";

type Mail = { to: string; subject: string; text: string; html: string };
const state = vi.hoisted(() => ({ db: null as Database | null, sent: [] as Mail[], prompts: [] as string[] }));
vi.mock("../db", () => ({ getDb: async () => state.db }));
vi.mock("../_core/env", async original => {
  const actual = await original<typeof import("../_core/env")>();
  return { ...actual, ENV: { ...actual.ENV, smtpHost: "smtp.example.test", smtpUser: "sender@example.test", smtpPass: "synthetic" } };
});
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: async (mail: Mail) => { state.sent.push(mail); } }) } }));
vi.mock("../_core/llm", () => ({ invokeLLM: async (input: { messages: { content: string }[] }) => {
  state.prompts.push(input.messages.map(message => message.content).join("\n"));
  return { choices: [] };
} }));
const { runTriggerEngine } = await import("./triggerEngine");

const suite = process.env.ECHELON_RUN_ISOLATED_INTEGRATION_TESTS === "true" ? describe : describe.skip;
const day = 86_400_000, ago = (days: number) => new Date(Date.now() - days * day), ahead = (days: number) => new Date(Date.now() + days * day);
let pool: Pool, db: Database, emails: string[] = [];

/** A synthetic learner with a pass and saved answers for each course. */
async function learner(courses: { key: string; answers: number; correct: number; daysAgo: number; examIn?: number }[]) {
  const email = `study-${randomUUID()}@echelon.test`; emails.push(email);
  for (const course of courses) {
    await db.insert(purchases).values({ email, productKey: course.key, productName: "Synthetic pass", amountCAD: 1,
      stripeSessionId: `cs_fixture_${randomUUID()}`, status: "active", accessExpiresAt: ahead(300) });
    if (course.answers) await db.insert(questionAttempts).values(Array.from({ length: course.answers }, (_, index) => ({
      studentEmail: email, examType: course.key, courseKey: course.key, bankKey: course.key, topic: `${course.key} topic`,
      questionId: ELECTRICIAN_309A_PRACTICE_NUMBERS.first + index, correct: index < course.correct ? "yes" as const : "no" as const, createdAt: ago(course.daysAgo),
    })));
    if (course.examIn !== undefined) await db.insert(examDates).values({ email, productKey: course.key, examDate: ahead(course.examIn), remindersSent: "[]" });
  }
  await db.insert(studentProfiles).values({ studentEmail: email, examType: courses[0].key, topicAccuracy: "{}", weakTopics: "[]", strongTopics: "[]",
    totalAttempts: courses.reduce((sum, course) => sum + course.answers, 0), lastActiveDate: ago(Math.min(...courses.map(course => course.daysAgo))).toISOString().slice(0, 10) } as typeof studentProfiles.$inferInsert);
  return email;
}
const mailTo = (email: string) => state.sent.filter(mail => mail.to === email);

suite("study emails on a real database", () => {
  beforeAll(async () => {
    const url = assertAuditIntegrationDatabaseTarget(process.env.DATABASE_URL, target =>
      target.hostname === "127.0.0.1" && target.port === "3306" && /^\/exam_dates_test_[0-9a-f]{32}$/.test(target.pathname));
    pool = mysql.createPool({ uri: url.toString(), timezone: "Z", connectionLimit: 4 });
    db = drizzle(pool) as unknown as Database; state.db = db;
  });
  beforeEach(() => { state.sent = []; state.prompts = []; });
  afterAll(async () => {
    if (emails.length) {
      for (const table of [purchases, examDates] as const) await db.delete(table).where(inArray(table.email, emails));
      for (const table of [questionAttempts, studentProfiles, triggerLogs] as const) await db.delete(table).where(inArray(table.studentEmail, emails));
    }
    await pool?.end();
  });

  it("writes to a struggling Texas electrician about Texas, on the US site, once", async () => {
    const email = await learner([{ key: "tx-journeyman-electrician", answers: 40, correct: 10, daysAgo: 1 }]);
    await runTriggerEngine();
    const [mail, ...extra] = mailTo(email);
    expect(extra).toEqual([]);
    expect(mail.subject).toContain("Texas Journeyman Electrician");
    expect(mail.html).toContain("https://echelonpass.com/dashboard?course=tx-journeyman-electrician");
    expect(mail.text + mail.html).not.toMatch(/Red Seal|Canada&#39;s|Canada's/);
    // A second run, such as a retry after a lost response, sends nothing more.
    await runTriggerEngine();
    expect(mailTo(email)).toHaveLength(1);
  });

  it("keeps two exams apart: the nearest exam's name, date and results only", async () => {
    // Doing well in water, which is next. Struggling in electrical, which is months away.
    const calm = await learner([
      { key: "class2-water", answers: 30, correct: 27, daysAgo: 1, examIn: 20 },
      { key: "electrician-309a", answers: 60, correct: 6, daysAgo: 1, examIn: 200 },
    ]);
    const behind = await learner([
      { key: "class2-water", answers: 30, correct: 6, daysAgo: 1, examIn: 20 },
      { key: "electrician-309a", answers: 60, correct: 60, daysAgo: 1, examIn: 200 },
    ]);
    await runTriggerEngine();
    expect(mailTo(calm)).toEqual([]);
    expect(mailTo(behind)).toHaveLength(1);
    expect(mailTo(behind)[0].subject).toContain("Class 2 Water Treatment");
    const prompt = state.prompts.find(text => text.includes("Class 2 Water Treatment"))!;
    expect(prompt).toContain("30 questions");
    expect(prompt).toContain("20% correct");
    expect(prompt).not.toMatch(/electric/i);
  });

  it("never counts down to an exam that has passed", async () => {
    const email = await learner([{ key: "class2-water", answers: 15, correct: 12, daysAgo: 3, examIn: -2 }]);
    await runTriggerEngine();
    expect(mailTo(email)).toEqual([]);
    await db.update(examDates).set({ examDate: ahead(2) }).where(eq(examDates.email, email));
    await runTriggerEngine();
    expect(mailTo(email).map(mail => mail.subject)).toEqual([expect.stringMatching(/until your Class 2 Water Treatment exam$/)]);
  });
});
