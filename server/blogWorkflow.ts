import {
  AUTOMATED_ARTICLE_TAG, BLOG_TOPICS, BlogArticleLinkError, buildGovernance, buildGenerationRequest,
  buildReviewRequest, buildTopicRequest, parseEditorialReview, parseModelArticle,
  parsePlannedTopic, validateArticle,
  type BlogPostInsert, type BlogSource, type BlogTopic, type ExistingBlogPost, type GeneratedArticle,
} from "./blogAutomation";
import { BlogProviderError, blogResponseText, isBlogProviderFailureKind, type BlogModelRequest, type BlogModelResponse } from "./blogModel";
import { OutboundError } from "./_core/outboundHttp";
import { blogPublicationPeriodStart, publishedAutomatedPost } from "./blogPublicationPeriod";

export type BlogPhase = "topic" | "plan-submit" | "plan-poll" | "research" | "draft-submit" | "draft-poll" | "review-submit" | "review-poll" | "publish";
export type BlogProgress = {
  phase: BlogPhase;
  topic?: BlogTopic;
  research?: Array<{ source: BlogSource; text: string }>;
  article?: GeneratedArticle;
  issues?: string[];
  responseId?: string;
  revision: number;
  providerReceipts?: Array<{ id: string; phase: BlogPhase; status: BlogModelResponse["status"]; model: string | null; effort: string | null }>;
  approved?: boolean;
  submissionPending?: boolean;
  /** Diagnostic only. Never authorizes a retry or clears submissionPending. */
  submissionNotSent?: true;
};
export type BlogRun = { runKey: string; startedAt: Date; progress: BlogProgress };
export interface BlogClaim {
  run: BlogRun;
  checkpoint(progress: BlogProgress): Promise<void>;
  save(progress: BlogProgress): Promise<void>;
  complete(reason: string): Promise<void>;
  fail(reason: string, progress?: BlogProgress): Promise<void>;
  retry(progress?: BlogProgress): Promise<void>;
  publish(post: BlogPostInsert): Promise<"published" | "already_published" | "recent_article">;
}
export type BlogWorkflowDependencies = {
  claim(): Promise<BlogClaim | null>;
  listPosts(): Promise<ExistingBlogPost[]>;
  fetchSource(source: BlogSource, signal: AbortSignal): Promise<string>;
  submit(request: BlogModelRequest, signal: AbortSignal): Promise<BlogModelResponse>;
  retrieve(id: string, signal: AbortSignal): Promise<BlogModelResponse>;
  now(): Date;
  notify?(title: string, content: string): Promise<boolean>;
};
function retainProviderReceipt(progress: BlogProgress, response: BlogModelResponse) {
  const previous = progress.providerReceipts ?? [];
  const known = previous.find(receipt => receipt.id === response.id);
  progress.providerReceipts = [...previous.filter(receipt => receipt.id !== response.id), {
    id: response.id, phase: known?.phase ?? progress.phase, status: response.status,
    model: response.model ?? known?.model ?? null,
    effort: response.reasoning?.effort ?? known?.effort ?? null,
  }].slice(-6);
}
function assertObservedRoute(response: BlogModelResponse) {
  if ((response.status === "completed" && (response.model !== "gpt-6.2-astra" || response.reasoning?.effort !== "max"))
    || (response.model !== undefined && response.model !== "gpt-6.2-astra")
    || (response.reasoning?.effort != null && response.reasoning.effort !== "max"))
    throw new BlogProviderError("routing_mismatch");
}
const CALLBACK_BUDGET_MS = 23_000;
const RUN_MAX_AGE_MS = 30 * 60_000;
const failurePhases: readonly BlogPhase[] = ["topic", "plan-submit", "plan-poll", "research", "draft-submit", "draft-poll", "review-submit", "review-poll", "publish"];
const failureServices = ["forge", "anthropic", "openai", "google", "maps", "notification", "storage", "image", "transcription", "audio", "data", "heartbeat", "editorial-source"] as const;
const outboundFailureKinds: readonly OutboundError["kind"][] = ["timeout", "cancelled", "network", "too_large", "http", "invalid_json"];
/** Never serialize an error, its message, Zod issues, request data or arbitrary properties. */
function safeBlogFailure(error: unknown, phase: BlogPhase, submissionUncertain: boolean) {
  let service: OutboundError["service"] | "workflow" | "unknown" = "workflow";
  let kind: OutboundError["kind"] | BlogProviderError["kind"] | "unexpected" | "submission_uncertain" = "unexpected";
  let status: number | undefined;
  if (error instanceof BlogProviderError) {
    service = "openai";
    if (isBlogProviderFailureKind(error.kind)) kind = error.kind;
    status = error.status;
  } else if (error instanceof OutboundError) {
    service = failureServices.includes(error.service) ? error.service : "unknown";
    if (outboundFailureKinds.includes(error.kind)) kind = error.kind;
    status = error.status;
  } else if (submissionUncertain) kind = "submission_uncertain";
  return {
    phase: failurePhases.includes(phase) ? phase : "unknown",
    service,
    kind,
    ...(typeof status === "number" && Number.isInteger(status) && status >= 100 && status <= 599 ? { status } : {}),
  };
}
export function recentAutomatedPost(posts: ExistingBlogPost[], now: Date) {
  return publishedAutomatedPost(posts, now);
}
export function blogRunKey(now: Date): string {
  return `weekly:${blogPublicationPeriodStart(now).toISOString().slice(0, 10)}`;
}
export function buildPublication(progress: BlogProgress, posts: ExistingBlogPost[], now: Date): BlogPostInsert {
  if (!progress.approved || !progress.topic || !progress.article || !progress.research?.length)
    throw new Error("Blog article is not source-checked and approved");
  const article = validateArticle(progress.article, progress.topic, posts.map(post => post.title));
  const content = `${article.content}\n${buildGovernance(progress.topic, now)}`;
  return { ...article, slug: progress.topic.slug, content,
    tags: [...new Set([...progress.topic.tags, ...article.tags, AUTOMATED_ARTICLE_TAG])].join(","),
    readingTimeMinutes: Math.max(4, Math.ceil(content.replace(/<[^>]+>/g, " ").split(/\s+/).length / 220)),
    published: 1, publishedAt: now };
}
/** No detached work: each Heartbeat performs one bounded step and persists before returning. */
export async function advanceBlogWorkflow(deps: BlogWorkflowDependencies) {
  const controller = new AbortController();
  const deadline = setTimeout(() => controller.abort(), CALLBACK_BUDGET_MS);
  const claim = await deps.claim().catch(error => { clearTimeout(deadline); throw error; });
  if (!claim) { clearTimeout(deadline); return { ok: true, action: "idle" }; }
  const { run } = claim;
  const p = structuredClone(run.progress);
  const safeReadPhase = p.phase === "research" || p.phase.endsWith("-poll");
  let submissionAttempted = false;
  let providerObserved = false;
  let receivedResponseProgress: BlogProgress | undefined;
  const notifyBlocked = async () => {
    if (!deps.notify) return;
    // Only fixed labels and a validated period. Never include a draft, response ID or raw error.
    const period = /^weekly:\d{4}-\d{2}-\d{2}$/.test(run.runKey) ? run.runKey : "unknown period";
    const phase = failurePhases.includes(p.phase) ? p.phase : "unknown phase";
    try {
      await deps.notify("Weekly Echelon blog failed", `Run ${period}, phase ${phase}. This run failed. Inspect its saved state before attempting a manual recovery.`);
    } catch { console.warn("[blog-workflow] failure notification unavailable"); }
  };
  try {
    if (p.submissionPending) throw new Error("Previous blog submission is uncertain; inspect before retrying");
    if (deps.now().getTime() - run.startedAt.getTime() > RUN_MAX_AGE_MS) {
      await claim.fail("Blog run exceeded its thirty-minute budget");
      await notifyBlocked();
      return { ok: false, action: "failed", phase: p.phase };
    }
    const posts = await deps.listPosts();
    if (recentAutomatedPost(posts, deps.now())) {
      await claim.complete("skipped_recent_article");
      return { ok: true, action: "skipped_recent_article" };
    }
    if (p.phase === "topic") {
      p.topic = BLOG_TOPICS.find(topic => !posts.some(post => post.slug === topic.slug));
      p.phase = p.topic ? "research" : "plan-submit";
    } else if (p.phase.endsWith("-submit")) {
      let request: BlogModelRequest;
      if (p.phase === "plan-submit") request = buildTopicRequest({ existingSlugs: posts.map(post => post.slug), existingTitles: posts.map(post => post.title) });
      else {
        if (!p.topic || !p.research) throw new Error("Missing blog research state");
        request = p.phase === "draft-submit" ? buildGenerationRequest({ topic: p.topic, research: p.research,
          existingTitles: posts.map(post => post.title),
          revision: p.revision ? { previousArticle: p.article!, issues: p.issues! } : undefined })
          : buildReviewRequest({ topic: p.topic, research: p.research, article: p.article! });
      }
      delete p.submissionNotSent;
      p.submissionPending = true;
      await claim.checkpoint(structuredClone(p));
      submissionAttempted = true;
      const response = await deps.submit(request, controller.signal);
      retainProviderReceipt(p, response);
      providerObserved = true;
      p.responseId = response.id;
      p.phase = p.phase.replace("-submit", "-poll") as BlogPhase;
      delete p.submissionPending;
      // The provider returned an ID. Persist it before any deadline/error path;
      // recovery can then poll the same response rather than lose or rebill it.
      receivedResponseProgress = structuredClone(p);
      assertObservedRoute(response);
      await claim.checkpoint(receivedResponseProgress);
    } else if (p.phase.endsWith("-poll")) {
      if (!p.responseId) throw new Error("Missing pending blog response");
      const response = await deps.retrieve(p.responseId, controller.signal);
      if (response.id !== p.responseId) throw new BlogProviderError("invalid_response_id");
      retainProviderReceipt(p, response);
      providerObserved = true;
      assertObservedRoute(response);
      if (response.status === "queued" || response.status === "in_progress") {
        await claim.save(p);
        return { ok: true, action: "waiting_for_model", phase: p.phase };
      }
      const content = blogResponseText(response); // Fails closed on incomplete/failed/cancelled/refusal.
      if (p.phase === "plan-poll") {
        p.topic = parsePlannedTopic(content, { existingSlugs: posts.map(post => post.slug), existingTitles: posts.map(post => post.title) });
        p.phase = "research";
      } else if (p.phase === "draft-poll") {
        const draft = parseModelArticle(content);
        try {
          p.article = validateArticle(draft, p.topic!, posts.map(post => post.title));
          p.phase = "review-submit";
        } catch (error) {
          // A completed first draft with invalid links is a revision input, not
          // a publication candidate. Consume the same single revision allowed
          // for editorial rejection; malformed/unsafe output remains terminal.
          if (!(error instanceof BlogArticleLinkError) || p.revision !== 0) throw error;
          p.article = draft;
          p.issues = [error.message];
          p.revision = 1;
          delete p.approved;
          p.phase = "draft-submit";
        }
      } else {
        const review = parseEditorialReview(content);
        if (review.approved) { p.approved = true; p.phase = "publish"; }
        else if (p.revision === 0) { p.revision = 1; p.issues = review.issues; p.phase = "draft-submit"; }
        else throw new Error("Editorial review rejected revised article");
      }
      delete p.responseId;
    } else if (p.phase === "research") {
      if (!p.topic) throw new Error("Missing selected blog topic");
      p.research = await Promise.all(p.topic.sources.map(async source => ({ source, text: await deps.fetchSource(source, controller.signal) })));
      p.phase = "draft-submit";
    } else if (p.phase === "publish") {
      const result = await claim.publish(buildPublication(p, posts, deps.now()));
      if (result === "published" && deps.notify) {
        // Publication is already committed. Notification failure must never republish.
        try { await deps.notify("Weekly Echelon article published", `The reviewed article is live at https://echeloninstitute.ca/blog/${p.topic!.slug}.`); }
        catch { console.warn("[blog-workflow] publication notification unavailable"); }
      }
      return { ok: true, action: result === "published" ? "article_published" : result, slug: p.topic!.slug };
    } else throw new Error("Unknown blog workflow phase");
    if (controller.signal.aborted) throw new OutboundError("editorial-source", "cancelled");
    await claim.save(p);
    return { ok: true, action: "progress_saved", phase: p.phase };
  } catch (error) {
    // Submission uncertainty must never start another paid response blindly.
    // Polling and source reads are safe to retry; failed submissions require inspection.
    const terminalProviderFailure = error instanceof BlogProviderError;
    const retryable = !terminalProviderFailure && (Boolean(receivedResponseProgress) || (safeReadPhase &&
      error instanceof OutboundError &&
      ["timeout", "cancelled", "network", "http"].includes(error.kind) &&
      (!error.status || [429, 500, 502, 503, 504].includes(error.status))));
    const failure = safeBlogFailure(error, p.phase, Boolean(run.progress.submissionPending) && !submissionAttempted);
    // Only this live pre-transport credential failure proves no request was sent.
    // Keep the uncertain marker and terminal failure; recovery policy is unchanged.
    const submissionNotSent = submissionAttempted && !receivedResponseProgress &&
      error instanceof BlogProviderError && error.kind === "missing_credential";
    if (submissionNotSent) p.submissionNotSent = true;
    if (retryable) await claim.retry(receivedResponseProgress ?? (providerObserved ? p : undefined));
    else {
      await claim.fail(`Blog step failed: ${JSON.stringify(failure)}`, submissionNotSent ? p : receivedResponseProgress ?? (providerObserved ? p : undefined));
      await notifyBlocked();
    }
    console.warn("[blog-workflow]", { ...failure, retryable });
    return { ok: false, action: retryable ? "retry_pending" : "failed", phase: p.phase };
  } finally { clearTimeout(deadline); }
}
