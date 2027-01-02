import { renderEchelonEmail } from "../emailDesign";
import { and, eq } from "drizzle-orm";
import { EXAM_FOLLOWUP_INTERVALS, EXAM_FOLLOWUP_MAX_DAYS_AFTER, EXAM_REMINDER_INTERVALS, parseReminderHistory, recordExamReminder } from "../examDateRecords";
import { examOutcomes } from "../../drizzle/schema";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { SITE_ORIGINS } from "../../shared/sitePolicy";
import { courseEmail, courseEmailTagline } from "../courseEmail";
import { localeForCourse } from "../../shared/studyLocale";
import { renderExamFollowupEmail } from "./examFollowupEmail";
import type { Database } from "../stripe/eventLedger";
import { deliverOnce } from "./durableWork";
import { examEmailWorkKey } from "../examFollowupLedger";
/**
 * Exam Date Reminder Job
 * Runs daily at 8:00 AM UTC. Checks all exam_dates rows and sends
 * study reminder emails at 30, 14, 7, and 1 day(s) before the exam.
 * Tracks which reminders have already been sent in the remindersSent column.
 */
import { getDb } from "../db";
import { examDates } from "../../drizzle/schema";
import { ENV } from "../_core/env";
import nodemailer, { type Transporter, type SendMailOptions } from "nodemailer";

const REMINDER_INTERVALS = EXAM_REMINDER_INTERVALS; // days before exam

function getDaysUntil(examDate: Date): number {
  const now = new Date();
  now.setUTCHours(0, 0, 0, 0);
  const exam = new Date(examDate);
  exam.setUTCHours(0, 0, 0, 0);
  return Math.ceil((exam.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function createTransporter(): Transporter {
  if (ENV.smtpHost && ENV.smtpUser && ENV.smtpPass) {
    return nodemailer.createTransport({
      host: ENV.smtpHost,
      port: Number(ENV.smtpPort ?? 587),
      secure: Number(ENV.smtpPort ?? 587) === 465,
      connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000,
      auth: { user: ENV.smtpUser, pass: ENV.smtpPass },
    });
  }
  throw new Error("SMTP not configured");
}

function getReminderSubject(days: number, productLabel: string): string {
  if (days === 1) return `⏰ Your ${productLabel} exam is TOMORROW — final review time!`;
  if (days === 7) return `📅 7 days until your ${productLabel} exam — stay on track`;
  if (days === 14) return `📚 2 weeks to your ${productLabel} exam — keep the momentum`;
  return `🎯 ${days} days until your ${productLabel} exam — great time to start`;
}

function getReminderHtml(
  email: string,
  productLabel: string,
  productKey: string,
  days: number,
  examDateStr: string
): string {
  const about = courseEmail(productKey);
  const accountUrl = `${about?.origin ?? SITE_ORIGINS.CA}/account`;
  const examDateFormatted = new Date(examDateStr).toLocaleDateString(about?.region === "US" ? "en-US" : "en-CA", {
    weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  });

  const urgencyColor = days <= 1 ? "#EF4444" : days <= 7 ? "#F59E0B" : days <= 14 ? "#3B82F6" : "#22C55E";
  const urgencyBg = days <= 1 ? "#FEF2F2" : days <= 7 ? "#FFFBEB" : days <= 14 ? "#EFF6FF" : "#F0FDF4";
  const urgencyBorder = days <= 1 ? "#FECACA" : days <= 7 ? "#FDE68A" : days <= 14 ? "#BFDBFE" : "#BBF7D0";

  const tips: string[] = days <= 1
    ? ["Review your formula sheet one more time", "Get a good night's sleep", "Eat a proper breakfast before the exam", "Arrive early and stay calm — you've prepared for this"]
    : days <= 7
    ? ["Take a full mock exam today to gauge readiness", "Review your weakest modules", "Focus on calculation questions — they're worth the most", "Use the AI Tutor for any concepts that aren't clicking"]
    : days <= 14
    ? ["Complete at least one practice session per day", "Target modules where your score is below 70%", "Review the formula sheet and work through examples", "Take a mock exam this weekend to benchmark yourself"]
    : ["Build a consistent daily study habit now", "Start with the modules you find most challenging", "Use flashcards to reinforce key terms and concepts", "Set a goal: complete one module per week"];

  return renderEchelonEmail({
      headingHtml: `
              ${days === 1 ? "Exam Tomorrow!" : days === 0 ? "Exam Day!" : `${days} Days to Go`}
`,
      beforeHeadingHtml: `
<div style="margin-bottom:12px;background-color:#0F172A;color:#FFFFFF;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${days <= 1 ? "⏰" : days <= 7 ? "🔥" : "📚"}</div>
`,
      bodyHtml: `
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${productLabel}</p>

<!-- Countdown badge -->
<div style="padding:18px 22px;margin-bottom:24px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;border:1px solid #E2E8F0;border-radius:6px;">
<p style="margin:0 0 4px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">
                ${days <= 1 ? "Final Countdown" : "Exam Countdown"}
              </p>
<p style="margin:0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">${days === 0 ? "Today" : days === 1 ? "1 Day" : `${days} Days`}</p>
<p style="margin:4px 0 0;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${examDateFormatted}</p>
</div>
<!-- Study tips -->
<p style="margin:0 0 12px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;font-weight:700;">
              ${days <= 1 ? "Last-minute tips:" : days <= 7 ? "This week, focus on:" : "Study tips for this stage:"}
            </p>
<ul style="margin:0 0 24px;padding-left:20px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
              ${tips.map(tip => `<li style="margin-bottom:8px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">${tip}</li>`).join("")}
            </ul>
<!-- CTA -->
<div style="margin-bottom:28px;background-color:#FFFFFF;color:#1E293B;font-family:Arial,Helvetica,sans-serif;font-size:17px;line-height:1.65;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
<a href="${accountUrl}" style="display:inline-block;vertical-align:middle;box-sizing:border-box;max-width:100%;min-height:50px;padding:13px 24px;background-color:#0F172A;color:#FFFFFF;border-radius:6px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                ${days <= 1 ? "📝 Review Your Notes →" : "📝 Study Now →"}
              </a>
</div>
<!-- Footer -->
`,
      footerHtml: `
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                You're receiving this because you set an exam date for ${productLabel} on Echelon Institute.
              </p>
<p style="margin:0 0 6px;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">
                To remove your exam date, visit your <a href="${accountUrl}" style="background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;text-decoration:underline;">Account page</a>.
              </p>
<p style="margin:12px 0 0;background-color:#F8FAFC;color:#475569;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:24px;overflow-wrap:anywhere;word-wrap:break-word;word-break:break-word;">Echelon Institute · ${(about ? courseEmailTagline(about) : "Canada's AI-powered exam prep for water & wastewater operators").replace("&", "&amp;")}</p>

`,
      titleHtml: `Echelon Institute`,
      lang: about?.englishLang,
    });
}

// Map productKey to a human-readable label (mirrors EXAM_META in Account.tsx)
const PRODUCT_LABELS: Record<string, string> = {
  "electrician-309a": "Red Seal Construction Electrician",
  "tx-journeyman-electrician": "Texas Journeyman Electrician",
  oit: "OIT Practice Pass",
  "oit-ww": "OIT Wastewater Practice Pass",
  "class1-water": "Class 1 Water Treatment Pass",
  "class1-ww": "Class 1 Wastewater Treatment Pass",
  wqa: "Water Quality Analyst Pass",
  "class2-water": "Class 2 Water Treatment Pass",
  "class3-water": "Class 3 Water Treatment Pass",
  "class4-water": "Class 4 Water Treatment Pass",
  "class2-ww": "Class 2 Wastewater Treatment Pass",
  "class3-ww": "Class 3 Wastewater Treatment Pass",
  "class4-ww": "Class 4 Wastewater Treatment Pass",
  "wpi-class1-water": "WPI Class I Water Treatment Pass",
  "wpi-class2-water": "WPI Class II Water Treatment Pass",
  "wpi-class3-water": "WPI Class III Water Treatment Pass",
  "wpi-class4-water": "WPI Class IV Water Treatment Pass",
  "wpi-class1-wastewater": "WPI Class I Wastewater Treatment Pass",
  "wpi-class2-wastewater": "WPI Class II Wastewater Treatment Pass",
  "wpi-class3-wastewater": "WPI Class III Wastewater Treatment Pass",
  "wpi-class4-wastewater": "WPI Class IV Wastewater Treatment Pass",
};

export async function runExamReminders(assertOwned: () => Promise<void> = async () => {}): Promise<{ sent: number; errors: string[] }> {
  const db = await getDb();
  if (!db) return { sent: 0, errors: ["Database unavailable"] };

  const allRows = await db.select().from(examDates);
  let sent = 0;
  const errors: string[] = [];

  let transporter: Transporter | null = null;
  try {
    transporter = createTransporter();
  } catch (err) {
    return { sent: 0, errors: ["SMTP not configured — skipping exam reminders"] };
  }

  for (const row of allRows) {
    await assertOwned();
    const days = getDaysUntil(row.examDate);

    // Exam day itself gets nothing: the last reminder is the 1-day message,
    // and the "how did it go?" follow-up waits until the day after.
    if (days === 0) continue;
    if (days < 0 && days < -EXAM_FOLLOWUP_MAX_DAYS_AFTER) continue;

    let alreadySent: number[];
    try { alreadySent = parseReminderHistory(row.remindersSent); }
    catch { errors.push(`Invalid reminder history for exam date ${row.id}`); continue; }

    if (days < 0) {
      const pending = EXAM_FOLLOWUP_INTERVALS.filter(interval => days <= interval && !alreadySent.includes(interval));
      if (pending.length === 0) continue;
      const course = resolveCourseKey(row.productKey);
      if (!course) continue;
      try {
        await assertOwned();
        // A recorded result (by the learner or their manager) ends the follow-ups.
        const [outcome] = await db.select({ id: examOutcomes.id }).from(examOutcomes)
          .where(and(eq(examOutcomes.memberEmail, row.email.trim().toLowerCase()), eq(examOutcomes.courseKey, course.courseKey)))
          .limit(1);
        if (outcome) continue;
        const email = renderExamFollowupEmail({
          courseKey: course.courseKey,
          courseName: course.shortName,
          examDate: row.examDate,
          isReminder: !pending.includes(-1) || alreadySent.includes(-1),
          locale: localeForCourse(course),
        });
        const delivered = await deliverCurrentExamReminder(db, row, [...pending], () => transporter!.sendMail({
          from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
          to: row.email,
          subject: email.subject,
          html: email.html,
        }));
        if (delivered) sent++;
      } catch (err) {
        const msg = `Failed to send exam follow-up for exam date ${row.id}: ${(err as Error).message}`;
        errors.push(msg);
        console.error(`[ExamReminder] ${msg}`);
      }
      continue;
    }

    // A reminder window is due once days-until reaches the interval. Catch-up:
    // if a run was missed (scheduler outage, exam date added mid-window), send
    // the most urgent pending reminder instead of silently skipping it, and
    // retire the larger missed windows so the learner never receives two
    // reminders for the same stretch.
    const due = REMINDER_INTERVALS.filter(
      (interval) => days <= interval && !alreadySent.includes(interval)
    );
    if (due.length > 0) {
      const interval = Math.min(...due);

      const productLabel = PRODUCT_LABELS[row.productKey] ?? courseEmail(row.productKey)?.name ?? row.productKey;

      try {
        await assertOwned();
        const delivered = await deliverCurrentExamReminder(db, row, due, () => transporter!.sendMail({
          from: `"Echelon Institute" <${ENV.smtpUser || "no-reply@echeloninstitute.ca"}>`,
          to: row.email,
          subject: getReminderSubject(days, productLabel),
          html: getReminderHtml(row.email, productLabel, row.productKey, days, row.examDate.toISOString()),
        }));

        if (delivered) sent++;
        if (delivered) console.log(`[ExamReminder] Sent ${interval}-day reminder to ${row.email.replace(/(^.{3}).+@/, '$1***@')} for ${row.productKey}`);
      } catch (err) {
        const msg = `Failed to send ${interval}-day reminder to ${row.email}: ${(err as Error).message}`;
        errors.push(msg);
        console.error(`[ExamReminder] ${msg}`);
      }
    }
  }

  return { sent, errors };
}

/**
 * Recheck a scanned date before SMTP and fence its acknowledgement after
 * delivery. `intervals` holds every pending window for this exam date (most
 * urgent first after sorting); exactly one email is sent, keyed to the most
 * urgent window, and every pending window is recorded afterwards so a
 * caught-up learner is never mailed twice for the same stretch.
 */
export async function deliverCurrentExamReminder(
  db: Database, scanned: typeof examDates.$inferSelect, intervals: number[],
  send: () => Promise<unknown>,
) {
  const interval = Math.min(...intervals);
  const [current] = await db.select().from(examDates)
    .where(and(eq(examDates.id, scanned.id), eq(examDates.examDate, scanned.examDate))).limit(1);
  if (!current || current.email !== scanned.email || current.productKey !== scanned.productKey ||
      current.courseKey !== scanned.courseKey) return false;
  const history = parseReminderHistory(current.remindersSent);
  if (intervals.some(pending => history.includes(pending))) return false;
  const key = examEmailWorkKey(current.email, current.productKey, current.examDate, interval);
  const delivered = await deliverOnce(db, key, send);
  for (const pending of intervals) await recordExamReminder(db, current, pending);
  return delivered;
}

export { getReminderHtml };
