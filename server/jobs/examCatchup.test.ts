import { describe, expect, it, vi } from "vitest";
import type { ExamDate } from "../../drizzle/schema";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { examFollowupWorkKeys } from "../examFollowupLedger";
import type { Database } from "../stripe/eventLedger";
import { workKey } from "./durableWork";
import {
  chooseExamCatchups, deliverReviewedExamCatchups, examCatchupDigest,
  examCatchupWindow, readExamCatchups,
} from "./examCatchup";
import { renderExamCatchupEmail } from "./examCatchupEmail";
import { examResultUrl } from "./examFollowupEmail";
import { deliverCurrentExamReminder } from "./examReminders";

const today = new Date("2026-12-18T20:01:00Z");
const row: ExamDate = {
  id: 1, email: "operator@example.test", productKey: "class3-ww", courseKey: "class3-ww",
  examDate: new Date("2026-11-01T12:00:00Z"), remindersSent: "[30,1]",
  orgId: null, organizationMemberId: null, createdAt: today, updatedAt: today,
};
function select(rows: Partial<ExamDate>[], exclusions: Partial<Parameters<typeof chooseExamCatchups>[2]> = {}) {
  return chooseExamCatchups(rows.map(values => ({ ...row, ...values })), today, {
    recorded: new Set(), attempted: new Set(), optedOut: new Set(), ...exclusions,
  });
}

describe("manual exam follow-up", () => {
  it("covers six calendar months through day 22 inclusive, leaving the daily job its full window", () => {
    const dates = ["2026-06-17T23:59:59Z", "2026-06-18T00:00:00Z", "2026-11-26T23:59:59Z",
      "2026-11-27T00:00:00Z", "2026-12-18T00:00:00Z", "2027-01-05T00:00:00Z"];
    const result = select(dates.map((date, i) => ({ examDate: new Date(date), email: "op" + i + "@example.test" })));
    expect(result.map(r => r.email)).toEqual(["op1@example.test", "op2@example.test"]);
    expect(examCatchupWindow(new Date("2024-08-31")).from.toISOString()).toBe("2024-02-29T00:00:00.000Z");
    expect(examCatchupWindow(new Date("2027-08-31")).from.toISOString()).toBe("2027-02-28T00:00:00.000Z");
  });

  it("takes only the latest date per mailbox, never an older attempt after a new booking", () => {
    const older = { email: " OPERATOR@example.test ", examDate: new Date("2026-10-18"), productKey: "wqa", courseKey: "wqa" };
    expect(select([row, older]).map(c => c.course.courseKey)).toEqual(["class3-ww"]);
    expect(select([older, row, { examDate: new Date("2027-01-15") }])).toEqual([]);
    expect(select([older, { remindersSent: "[-1]" }])).toEqual([]);
    expect(select([older, row, { ...older, examDate: new Date("2026-11-01T04:00:00Z") }])).toEqual([]);
    expect(select([older, older, row])).toHaveLength(1);
  });

  it.each([
    { remindersSent: "[1,-1]" }, { remindersSent: "[-7]" }, { remindersSent: "invalid" },
    { examDate: new Date(NaN) }, { productKey: "unknown" }, { courseKey: "wqa" },
    { email: "no domain" }, { email: "operator@example.test\r\n" }, { email: "name,operator@example.test" },
    { courseKey: null, productKey: "electrician-309a" },
  ])("holds invalid, previously contacted or non-operator records %j", value => {
    expect(select([value])).toEqual([]);
  });

  it("respects suppressions, recorded results, prior delivery attempts and aliases", () => {
    const alias = { email: " OPERATOR@Example.test ", productKey: " CLASS1 ", courseKey: "class1-water" };
    expect(select([alias])[0].course.courseKey).toBe("class1-water");
    expect(select([alias], { optedOut: new Set([row.email]) })).toEqual([]);
    expect(select([alias], { recorded: new Set([JSON.stringify([row.email, "class1-water"])]) })).toEqual([]);
    for (const key of [...examFollowupWorkKeys(row), workKey("exam-six-month-catchup", row.email)]) {
      expect(select([row], { attempted: new Set([key]) })).toEqual([]);
    }
  });

  it("does not treat a collation match as an exact address match", async () => {
    const where = vi.fn().mockResolvedValue([{ ...row, email: "opérator@example.test" }]);
    const db = { select: () => ({ from: () => ({ where }) }) } as unknown as Database;
    expect(await readExamCatchups(db, today, [row.email])).toEqual([]);
    expect(where).toHaveBeenCalledTimes(1);
  });

  it("binds review to the exact email, course, date and message before any database or mail operation", async () => {
    const approved = select([row]);
    const digest = examCatchupDigest(approved);
    const db = { select: vi.fn() } as unknown as Database;
    const send = vi.fn();
    const { message } = approved[0];
    for (const changed of [
      [], select([{ email: "another@example.test" }]), select([{ productKey: "wqa", courseKey: "wqa" }]),
      select([{ examDate: new Date("2026-10-01") }]), [{ ...approved[0], message: { ...message, html: "changed" } }],
    ]) {
      await expect(deliverReviewedExamCatchups(db, changed, digest, send)).rejects.toThrow("Review changed");
    }
    expect(db.select).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it.each([{ email: "new@example.test" }, { productKey: "wqa" }, { courseKey: "wqa" }, { remindersSent: "[-1]" }])(
    "rechecks the scanned recipient and all pending windows before delivery %j", async update => {
      const limit = async () => [{ ...row, ...update }];
      const db = { select: () => ({ from: () => ({ where: () => ({ limit }) }) }) } as unknown as Database;
      const send = vi.fn();
      expect(await deliverCurrentExamReminder(db, row, [-1, -7], send)).toBe(false);
      expect(send).not.toHaveBeenCalled();
    },
  );
});

describe("manual exam result email", () => {
  it.each(["class3-ww", "qc-opa"])("offers two editable choices and a reply in the course language for %s", key => {
    const course = resolveCourseKey(key)!;
    const { subject, text, html } = renderExamCatchupEmail(course);
    expect(subject).toBe(key === "qc-opa" ? "Comment s’est passé votre examen de certification?" : "How did your certification exam go?");
    expect(text).toContain(course.shortName);
    expect(text).toContain(key === "qc-opa" ? "Enregistrer le résultat" : "Save Result");
    expect(text).toContain(key === "qc-opa" ? "répondre directement" : "reply directly");
    expect(html.match(/href="[^"]+examResult=/g)).toHaveLength(2);
    for (const body of [text, html]) {
      expect(body.match(/Ay Bello, EIT, PMP®, CSPO®, LSSBB/g)).toHaveLength(1);
      expect(body.replaceAll("&amp;", "&")).toContain(key === "qc-opa"
        ? "Fondateur et chef de la direction | Echelon Institute Inc."
        : "Founder & CEO | Echelon Institute Inc.");
      expect(body).toContain("289-788-1885");
      expect(body).toContain("abello@echeloninstitute.ca");
      expect(body).toContain("Suite 218, 1291 Gordon Street, Guelph, ON N1L 0M5");
    }
    for (const link of ["tel:+12897881885", "mailto:abello@echeloninstitute.ca", "https://echeloninstitute.ca/"]) {
      expect(html).toContain(`href="${link}"`);
    }
    for (const result of ["passed", "failed"] as const) {
      const url = examResultUrl(key, result);
      expect(text).toContain(url);
      expect(html).toContain(url.replace("&", "&amp;"));
    }
    expect(html + text).not.toMatch(/Google Review|g\.page|operator@example/i);
  });
  it("escapes dynamic course labels", () => {
    const { html } = renderExamCatchupEmail({ ...resolveCourseKey("class3-ww")!, shortName: "<u>Water</u>" });
    expect(html).not.toContain("<u>Water</u>");
  });
});
