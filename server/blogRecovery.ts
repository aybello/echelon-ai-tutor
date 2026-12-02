import { createHash } from "node:crypto";
import path from "node:path";
import type { BlogTopic, BlogSource, ExistingBlogPost, GeneratedArticle } from "./blogAutomation";
import type { BlogModelResponse } from "./blogModel";

export const BLOG_RECOVERY = Object.freeze({
  version: "blog-draft-recovery-20261202-v1",
  id: "weekly-echelon-blog",
  runKey: "weekly:2026-11-02",
  journalRoot: "/home/ubuntu/private/echelon-authoritative-recovery/blog-draft",
});
export type RecoveryRow = Record<string, unknown>;
const COLUMNS = ["id", "runKey", "status", "progress", "weeklyTaskUid", "workerTaskUid", "claimToken", "leaseUntil", "attempts", "lastError", "startedAt", "updatedAt"];
const PROGRESS_KEYS = ["phase", "revision", "topic", "research", "responseId"];
function requireThat(condition: unknown): asserts condition {
  if (!condition) throw new Error("Recovery precondition failed; inspect private state. No automatic retry.");
}
function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}
function canonical(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  requireThat(object(value));
  return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
}
/** Includes every raw field, notably progress bytes, error, timestamps and both bindings. */
export function blogRecoveryDigest(row: RecoveryRow): string {
  return createHash("sha256").update(canonical(row)).digest("hex");
}
export function recoveryJournalPath(file: unknown): string {
  requireThat(typeof file === "string" && path.isAbsolute(file) && path.dirname(file) === BLOG_RECOVERY.journalRoot
    && /^[a-z0-9][a-z0-9._-]*\.json$/i.test(path.basename(file)));
  return file;
}
/** Compatibility with the historic validator: only canonical exact official anchors lose markup.
 * No URL normalization, text edits, invented links or removal of internal-link markup. */
export function normalizeSavedDraftCitations(article: GeneratedArticle, topic: BlogTopic): GeneratedArticle {
  const exact = new Set(topic.sources.map(source => source.url.replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#39;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")));
  return { ...article, content: article.content.replace(/<a href="([^"]+)">([^<>]*)<\/a>/g,
    (anchor, href: string, label: string) => exact.has(href) ? label : anchor) };
}
function timestamp(value: unknown): number {
  requireThat(typeof value === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value));
  const time = Date.parse(`${value.replace(" ", "T")}Z`);
  requireThat(Number.isFinite(time) && new Date(time).toISOString().slice(0, 19).replace("T", " ") === value);
  return time;
}
export function admissibleBlogRecovery(rows: RecoveryRow[], topic: BlogTopic) {
  requireThat(Array.isArray(rows) && rows.length === 1);
  const row = rows[0];
  requireThat(object(row) && canonical(Object.keys(row).sort()) === canonical([...COLUMNS].sort()));
  requireThat(row.id === BLOG_RECOVERY.id && row.runKey === BLOG_RECOVERY.runKey && row.status === "failed"
    && row.claimToken === null && row.leaseUntil === null && Number.isSafeInteger(row.attempts) && Number(row.attempts) >= 0
    && typeof row.lastError === "string" && row.lastError.length > 0);
  requireThat(typeof row.weeklyTaskUid === "string" && /^[A-Za-z0-9_-]{1,65}$/.test(row.weeklyTaskUid)
    && typeof row.workerTaskUid === "string" && /^[A-Za-z0-9_-]{1,65}$/.test(row.workerTaskUid)
    && row.weeklyTaskUid !== row.workerTaskUid);
  timestamp(row.startedAt); timestamp(row.updatedAt);
  requireThat(typeof row.progress === "string");
  let progress: unknown;
  try { progress = JSON.parse(row.progress); } catch { requireThat(false); }
  requireThat(object(progress) && canonical(Object.keys(progress).sort()) === canonical([...PROGRESS_KEYS].sort()));
  requireThat(progress.phase === "draft-poll" && progress.revision === 0
    && typeof progress.responseId === "string" && /^resp_[A-Za-z0-9_-]+$/.test(progress.responseId)
    && canonical(progress.topic) === canonical(topic));
  requireThat(Array.isArray(progress.research) && progress.research.length === topic.sources.length && topic.sources.length === 2);
  progress.research.forEach((entry, index) => {
    requireThat(object(entry) && canonical(Object.keys(entry).sort()) === canonical(["source", "text"])
      && canonical(entry.source) === canonical(topic.sources[index]) && typeof entry.text === "string" && entry.text.trim().length > 0);
  });
  return { row, responseId: progress.responseId };
}
export interface RecoveryConnection {
  query(sql: string, values?: any[]): Promise<[any, ...any[]]>;
  execute(sql: string, values?: any[]): Promise<[any, ...any[]]>;
  beginTransaction(): Promise<unknown>;
  rollback(): Promise<unknown>;
  commit(): Promise<unknown>;
}
export type RecoveryDependencies = {
  connection: RecoveryConnection;
  topic: BlogTopic; // The CLI supplies the current BLOG_TOPICS[0], never operator input.
  retrieve(id: string, signal: AbortSignal): Promise<BlogModelResponse>;
  fetchSource(source: BlogSource, signal: AbortSignal): Promise<string>;
  parseArticle(response: BlogModelResponse): GeneratedArticle;
  validateArticle(article: GeneratedArticle, topic: BlogTopic, titles: string[]): GeneratedArticle;
  assertWritable(): void;
  now(): Date;
  saveJournal(file: string, payload: unknown): Promise<unknown>;
  independentRead(): Promise<RecoveryRow[]>;
};
function checkPosts(posts: ExistingBlogPost[], topic: BlogTopic, now: Date) {
  requireThat(Array.isArray(posts));
  for (const post of posts) {
    requireThat(typeof post.slug === "string" && typeof post.title === "string"
      && (post.tags === null || typeof post.tags === "string"));
    const created = typeof post.createdAt === "string" && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(post.createdAt)
      ? timestamp(post.createdAt) : new Date(post.createdAt).getTime();
    requireThat(Number.isFinite(created) && post.slug !== topic.slug);
    requireThat(!(post.tags?.split(",").map(tag => tag.trim()).includes("Automated Article")
      && now.getTime() - created < 6 * 24 * 60 * 60_000));
  }
}
function verifyPostimage(before: RecoveryRow, after: RecoveryRow, changes: RecoveryRow) {
  requireThat(object(after) && canonical(Object.keys(after).sort()) === canonical(Object.keys(before).sort()));
  timestamp(after.updatedAt);
  requireThat(canonical({ ...before, ...changes, updatedAt: after.updatedAt }) === canonical(after));
}
function requireHistoricLinkCompatibility(article: GeneratedArticle, topic: BlogTopic) {
  const allowed = new Set(topic.internalLinks.map(link => link.href));
  requireThat([...article.content.matchAll(/href="([^"]+)"/g)].every(match => allowed.has(match[1])));
}
/** No generation, review, publication, scheduler calls, credentials or application startup imports. */
export async function recoverBlogDraft(deps: RecoveryDependencies, options: {
  apply?: boolean; expectedSha256?: string; journalFile?: string;
} = {}) {
  const apply = options.apply === true;
  if (apply) {
    requireThat(typeof options.expectedSha256 === "string" && /^[a-f0-9]{64}$/.test(options.expectedSha256));
    recoveryJournalPath(options.journalFile);
    deps.assertWritable();
  }
  const connection = deps.connection;
  let transaction = false, commitAttempted = false;
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), 60_000);
  try {
    await connection.query("SET TRANSACTION READ ONLY");
    await connection.beginTransaction(); transaction = true;
    const [rows] = await connection.query("SELECT * FROM blog_automation_runs");
    const { row, responseId } = admissibleBlogRecovery(rows, deps.topic);
    const before = structuredClone(row);
    const digest = blogRecoveryDigest(before);
    if (apply) requireThat(digest === options.expectedSha256);
    const [posts] = await connection.query("SELECT slug, title, tags, createdAt FROM blog_posts");
    checkPosts(posts, deps.topic, deps.now());
    await connection.rollback(); transaction = false;

    // GET only, using the original saved identifier. Never create another response.
    const response = await deps.retrieve(responseId, controller.signal);
    requireThat(response.id === responseId && response.status === "completed");
    const originalArticle = deps.parseArticle(response);
    const article = normalizeSavedDraftCitations(originalArticle, deps.topic);
    const research = await Promise.all(deps.topic.sources.map(async source => {
      const text = await deps.fetchSource(source, controller.signal);
      requireThat(typeof text === "string" && text.length >= 500 && text.length <= 9000);
      return { source: structuredClone(source), text };
    }));
    let validated = deps.validateArticle(article, deps.topic, posts.map((post: ExistingBlogPost) => post.title));
    requireHistoricLinkCompatibility(validated, deps.topic);
    requireThat(!controller.signal.aborted);
    if (!apply) return { outcome: "read-only-plan", changed: false, expectedSha256: digest,
      rowId: BLOG_RECOVERY.id, runKey: BLOG_RECOVERY.runKey, changedFields: ["status", "progress", "startedAt"],
      nextPhase: "review-submit", revision: 0, approved: false, recoveryBudgetMinutes: 30 };

    deps.assertWritable();
    await connection.query("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE");
    await connection.beginTransaction(); transaction = true;
    const [locked] = await connection.query("SELECT * FROM blog_automation_runs FOR UPDATE");
    admissibleBlogRecovery(locked, deps.topic);
    requireThat(blogRecoveryDigest(locked[0]) === options.expectedSha256);
    const [currentPosts] = await connection.query("SELECT slug, title, tags, createdAt FROM blog_posts FOR UPDATE");
    const now = deps.now();
    requireThat(Number.isFinite(now.getTime()) && now.getTime() > timestamp(before.startedAt));
    checkPosts(currentPosts, deps.topic, now);
    validated = deps.validateArticle(article, deps.topic, currentPosts.map((post: ExistingBlogPost) => post.title));
    requireHistoricLinkCompatibility(validated, deps.topic);
    const changes = { status: "pending", progress: JSON.stringify({ phase: "review-submit", topic: deps.topic,
      research, article: validated, revision: 0 }), startedAt: now.toISOString().slice(0, 19).replace("T", " ") };
    requireThat(!controller.signal.aborted);
    // Exclusive 0600 file creation + file fsync + directory fsync must finish before any UPDATE.
    await deps.saveJournal(options.journalFile!, { version: BLOG_RECOVERY.version, phase: "prepared",
      recordedAt: now.toISOString(), expectedSha256: digest, before, response, freshResearch: research,
      originalArticle, normalizedArticle: article, validatedArticle: validated, changes, recoveryBudgetMinutes: 30 });
    deps.assertWritable();
    requireThat(!controller.signal.aborted);
    const cas = COLUMNS.map(column => `BINARY \`${column}\` <=> BINARY ?`).join(" AND ");
    const [result] = await connection.execute(`UPDATE blog_automation_runs SET status = ?, progress = ?, startedAt = ? WHERE ${cas}`,
      [changes.status, changes.progress, changes.startedAt, ...COLUMNS.map(column => before[column])]);
    requireThat(result.affectedRows === 1);
    const [after] = await connection.query("SELECT * FROM blog_automation_runs FOR UPDATE");
    requireThat(after.length === 1); verifyPostimage(before, after[0], changes);
    deps.assertWritable();
    requireThat(!controller.signal.aborted);
    commitAttempted = true;
    await connection.commit(); transaction = false;
    const verified = await deps.independentRead();
    requireThat(verified.length === 1); verifyPostimage(before, verified[0], changes);
    return { outcome: "committed-independently-verified", changed: true, journalFile: options.journalFile,
      rowId: BLOG_RECOVERY.id, runKey: BLOG_RECOVERY.runKey, nextPhase: "review-submit" };
  } catch {
    let rollbackConfirmed = !transaction;
    if (transaction) { try { await connection.rollback(); rollbackConfirmed = true; } catch { /* do not imply certainty */ } }
    const error = new Error(commitAttempted
      ? "COMMIT attempted: outcome may be committed. STOP; inspect the private journal and independently read state. No automatic retry or reverse UPDATE."
      : `Recovery stopped before COMMIT; rollback ${rollbackConfirmed ? "acknowledged" : "unconfirmed"}. Inspect private state/journal before any explicit retry.`);
    error.name = commitAttempted ? "CommitOutcomeAmbiguous" : "RecoveryStopped";
    throw error; // Never expose raw errors, response IDs, article text or driver/credential details.
  } finally { clearTimeout(deadline); }
}
