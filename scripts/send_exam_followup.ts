/**
 * One-time six-month results request. No cron registration or automatic send.
 * See docs/exam-followup-review.md for private preview and approval steps.
 */
import { realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import { getDb } from "../server/db";
import { deliverReviewedExamCatchups, examCatchupDigest, readExamCatchups } from "../server/jobs/examCatchup";
import { loadPrivateRecipients, readPrivateRecipientList } from "./lib/privateRecipients.mjs";

const repoRoot = realpathSync(fileURLToPath(new URL("..", import.meta.url)));
const env = process.env;

async function main() {
  const args = process.argv.slice(2);
  const mode = args[0] ?? "--preview";
  if (args.length > 1 || !["--preview", "--send-approved"].includes(mode)) {
    throw new Error("Unknown mode");
  }
  const input = { path: env.PRIVATE_RECIPIENTS_FILE, repoRoot };
  const sending = mode === "--send-approved";
  const approved: string[] | undefined = sending
    ? loadPrivateRecipients({ ...input, approval: env.OUTREACH_APPROVAL })
    : input.path ? readPrivateRecipientList(input) : undefined;
  if (sending && (!approved?.length || !env.EXAM_FOLLOWUP_REVIEW_SHA256 || !env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS)) {
    throw new Error("Missing reviewed list, digest or SMTP configuration");
  }
  const db = await getDb();
  if (!db) throw new Error("The exam database is unavailable");
  const candidates = await readExamCatchups(db, new Date(), approved);
  if (!sending) {
    if (env.EXAM_FOLLOWUP_REVIEW_FILE) {
      const path = resolve(env.EXAM_FOLLOWUP_REVIEW_FILE);
      const directory = realpathSync(dirname(path));
      if (directory === repoRoot || directory.startsWith(repoRoot + "/")) throw new Error("Use a private location");
      const review = candidates.map(({ email, course, row, message }) => ({
        email, course: course.courseKey, examDate: row.examDate.toISOString().slice(0, 10),
        subject: message.subject, text: message.text,
      }));
      writeFileSync(join(directory, basename(path)), JSON.stringify(review, null, 2), { mode: 0o600, flag: "wx" });
    }
    console.log(JSON.stringify({
      mode: "preview", candidates: candidates.length, sent: 0,
      reviewedDigest: approved && approved.length === candidates.length ? examCatchupDigest(candidates) : null,
    }));
    return;
  }
  if (candidates.length !== approved!.length) throw new Error("Recipients changed since review");
  const port = Number(env.SMTP_PORT ?? 587);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST, port, secure: port === 465,
    requireTLS: !["127.0.0.1", "::1", "localhost"].includes(env.SMTP_HOST!),
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 30_000,
  });
  const results = await deliverReviewedExamCatchups(db, candidates, env.EXAM_FOLLOWUP_REVIEW_SHA256!, (to, message) =>
    transport.sendMail({
      ...message, to, from: { name: "Ay Bello — Echelon Institute", address: env.SMTP_USER! },
      replyTo: "abello@echeloninstitute.ca",
    }));
  console.log(JSON.stringify(results));
}

// Never put names, recipient addresses or SMTP errors in a shared terminal log.
main().then(() => process.exit(0), () => {
  console.error("Follow-up stopped. Check private input, approval, database and delivery records before retrying.");
  process.exit(1);
});
