#!/usr/bin/env tsx
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { recoverBlogDraft, BLOG_RECOVERY, recoveryJournalPath } from "../server/blogRecovery";
import { writeDurableOitRepairBackup } from "./lib/oitReportedItemBackup.mjs";

export async function main(args = process.argv.slice(2)) {
  const { values } = parseArgs({ args, options: {
    apply: { type: "boolean", default: false }, plan: { type: "boolean", default: false },
    "expected-sha256": { type: "string" }, "journal-file": { type: "string" },
    help: { type: "boolean", default: false },
  } });
  if (values.help) {
    console.log("Usage: node --import tsx scripts/recover-blog-draft.ts [--plan | --apply --expected-sha256 FULL_SHA256 --journal-file /home/ubuntu/private/echelon-authoritative-recovery/blog-draft/NEW.json]\nDefault is read-only: reads the saved response and fresh approved sources; never generates, reviews or publishes. Explicit app environment required; no dotenv loading.");
    return;
  }
  if (values.apply && values.plan) throw new Error("Choose plan or apply");
  if (values.apply && (!/^[a-f0-9]{64}$/.test(values["expected-sha256"] ?? "") || !values["journal-file"]))
    throw new Error("Apply requires full expected SHA256 and exclusive private journal");
  if (!values.apply && (values["expected-sha256"] || values["journal-file"])) throw new Error("SHA256 and journal are apply-only");
  if (values["journal-file"]) recoveryJournalPath(values["journal-file"]);
  const assertWritable = () => {
    if (process.env.DATABASE_CUTOVER_MODE === "freeze") throw new Error("Recovery blocked by maintenance");
  };
  if (values.apply) assertWritable();
  const env = process.env;
  if (env.DATABASE_CUTOVER_USE_EXTERNAL_TARGET !== "true" || env.NODE_TLS_REJECT_UNAUTHORIZED === "0")
    throw new Error("Explicit authoritative external database and verified TLS required");
  // Existing shared selector is authoritative; no DATABASE_URL fallback or new connection parser.
  // @ts-expect-error Existing JS helper has no declaration file.
  const { activeScriptConnection } = await import("./lib/activeScriptConnection.mjs");
  const selected = activeScriptConnection(env);
  if (!selected.external || selected.options.ssl?.rejectUnauthorized !== true
    || selected.options.ssl?.verifyIdentity !== true || !selected.options.ssl?.ca
    || selected.options.database !== env.DATABASE_CUTOVER_TARGET_DATABASE)
    throw new Error("Authoritative certificate-verified connection required");
  const options = { ...selected.options, dateStrings: true, multipleStatements: false };
  const { default: mysql } = await import("mysql2/promise");
  // These modules are loaded only by the operator CLI, never pure recovery tests.
  const { BLOG_TOPICS, fetchOfficialSource, parseModelArticle, validateArticle } = await import("../server/blogAutomation");
  const { retrieveBlogResponse, blogResponseText } = await import("../server/blogModel");
  const connection = await mysql.createConnection(options);
  const independentRead = async () => {
    const check = await mysql.createConnection(options);
    try {
      await check.query("SET time_zone = '+00:00'");
      await check.query("SET SESSION TRANSACTION READ ONLY");
      const [rows] = await check.query("SELECT * FROM blog_automation_runs");
      return rows as Record<string, unknown>[];
    } finally { await check.end().catch(() => {}); }
  };
  try {
    await connection.query("SET time_zone = '+00:00'");
    const [identity] = await connection.query("SELECT DATABASE() AS db");
    if ((identity as Array<{ db: string }>)[0]?.db !== env.DATABASE_CUTOVER_TARGET_DATABASE)
      throw new Error("Connected database differs from explicit target");
    const result = await recoverBlogDraft({ connection, topic: BLOG_TOPICS[0],
      retrieve: retrieveBlogResponse, fetchSource: fetchOfficialSource,
      parseArticle: response => parseModelArticle(blogResponseText(response)), validateArticle,
      now: () => new Date(), assertWritable, independentRead,
      saveJournal: (file, payload) => writeDurableOitRepairBackup({ backupFile: file, payload, backupRoot: BLOG_RECOVERY.journalRoot }),
    }, { apply: values.apply, expectedSha256: values["expected-sha256"], journalFile: values["journal-file"] });
    console.log(JSON.stringify(result, null, 2));
  } finally { await connection.end().catch(() => { /* never mask an uncertain COMMIT */ }); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => {
  console.error(error?.name === "CommitOutcomeAmbiguous" || error?.name === "RecoveryStopped"
    ? error.message : "Recovery blocked; inspect arguments, explicit app environment and private state. No automatic retry.");
  process.exitCode = 1;
});
