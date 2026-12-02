import { describe, expect, it, vi } from "vitest";
import { admissibleBlogRecovery, blogRecoveryDigest, BLOG_RECOVERY, normalizeSavedDraftCitations,
  recoverBlogDraft, recoveryJournalPath, type RecoveryDependencies, type RecoveryRow } from "./blogRecovery";
import type { BlogTopic, GeneratedArticle } from "./blogAutomation";

// Pure fixtures only: no runtime imports of app/provider/DB/startup modules.
const topic: BlogTopic = {
  slug: "ontario-operator-exam-results-validity-retake-plan", workingTitle: "How Long Ontario Operator Exam Results Stay Valid",
  audience: "Ontario water and wastewater operators planning an upgrade or rewrite",
  angle: "Explain result validity, class progression, and a practical retake plan without hard-coding fees or schedules.",
  tags: ["Ontario", "Operator Guides", "Exam Prep", "Certification"], sources: [
    { url: "https://www.ontario.ca/page/exam-results-validity", label: "Ontario exam results validity" },
    { url: "https://owwco.ca/preparing-for-your-exam/", label: "OWWCO preparing for your exam" },
  ], internalLinks: [{ href: "/quiz", label: "free operator practice" }, { href: "/blog", label: "operator certification guides" },
    { href: "/pricing", label: "exam preparation options" }],
};
const draft: GeneratedArticle = { title: "Fixture title", excerpt: "Fixture excerpt", metaTitle: "Fixture meta",
  metaDescription: "Fixture description", tags: ["Ontario"], content: '<p>Same factual text. <a href="/quiz">Practice</a> <a href="/blog">Guides</a> <a href="/pricing">Options</a> '
    + topic.sources.map(source => `<a href="${source.url}">${source.label}</a>`).join(" ") + '</p>' };
function row(): RecoveryRow {
  return { id: BLOG_RECOVERY.id, runKey: BLOG_RECOVERY.runKey, status: "failed", progress: JSON.stringify({
    phase: "draft-poll", revision: 0, responseId: "resp_fixture", topic,
    research: topic.sources.map(source => ({ source, text: "Old official research" })),
  }), weeklyTaskUid: "weekly_fixture", workerTaskUid: "worker_fixture", claimToken: null, leaseUntil: null,
  attempts: 7, lastError: 'Blog step failed: {"phase":"draft-poll","service":"workflow","kind":"unexpected"}',
  startedAt: "2026-11-02 14:00:00", updatedAt: "2026-11-02 14:02:00" };
}
function harness() {
  const state = { row: row(), events: [] as string[], journal: undefined as any, posts: [] as any[],
    transaction: false, snapshot: undefined as RecoveryRow | undefined };
  const connection = {
    query: vi.fn(async (sql: string): Promise<[any]> => {
      state.events.push(sql);
      if (sql.startsWith("SELECT *")) return [[structuredClone(state.row)]];
      if (sql.startsWith("SELECT slug")) return [structuredClone(state.posts)];
      return [[]];
    }),
    execute: vi.fn(async (sql: string, values?: unknown[]): Promise<[any]> => {
      state.events.push("update");
      state.row = { ...state.row, status: values![0], progress: values![1], startedAt: values![2], updatedAt: "2026-12-02 18:00:00" };
      return [{ affectedRows: 1 }];
    }),
    beginTransaction: vi.fn(async () => { state.events.push("begin"); state.transaction = true; state.snapshot = structuredClone(state.row); }),
    rollback: vi.fn(async () => { state.events.push("rollback"); if (state.transaction) state.row = state.snapshot!; state.transaction = false; }),
    commit: vi.fn(async () => { state.events.push("commit"); state.transaction = false; }),
  };
  const deps: RecoveryDependencies = { connection, topic, now: () => new Date("2026-12-02T18:00:00Z"),
    assertWritable: vi.fn(),
    retrieve: vi.fn(async () => { state.events.push("retrieve"); return { id: "resp_fixture", status: "completed" as const, output: [] }; }),
    fetchSource: vi.fn(async () => "Fresh authoritative source text. ".repeat(24)),
    parseArticle: vi.fn(() => structuredClone(draft)),
    validateArticle: vi.fn((article, _topic, titles) => { if (titles.includes(article.title)) throw new Error("duplicate"); return article; }),
    saveJournal: vi.fn(async (_file, payload) => { state.events.push("journal-fsynced"); state.journal = structuredClone(payload); }),
    independentRead: vi.fn(async () => { state.events.push("independent"); return [structuredClone(state.row)]; }),
  };
  const options = { apply: true, expectedSha256: blogRecoveryDigest(state.row), journalFile: `${BLOG_RECOVERY.journalRoot}/fixture.json` };
  return { state, deps, connection, options };
}
function mutateProgress(before: RecoveryRow, mutate: (progress: any) => void) {
  const p = JSON.parse(before.progress as string); mutate(p); before.progress = JSON.stringify(p);
}
describe("exact historical recovery admissibility", () => {
  it("accepts only the evidenced failed first draft", () => expect(admissibleBlogRecovery([row()], topic).responseId).toBe("resp_fixture"));
  it.each([
    ["other identity", (r: RecoveryRow) => { r.id = "other"; }],
    ["other run", (r: RecoveryRow) => { r.runKey = "weekly:2026-11-09"; }],
    ["pending", (r: RecoveryRow) => { r.status = "pending"; }],
    ["claim", (r: RecoveryRow) => { r.claimToken = "expired"; }],
    ["lease", (r: RecoveryRow) => { r.leaseUntil = "2020-01-01 00:00:00"; }],
    ["missing binding", (r: RecoveryRow) => { r.workerTaskUid = null; }],
    ["invalid date", (r: RecoveryRow) => { r.startedAt = "2026-02-30 00:00:00"; }],
    ["missing column", (r: RecoveryRow) => { delete r.updatedAt; }],
    ["new unknown column", (r: RecoveryRow) => { r.uncertainty = true; }],
    ["bad JSON", (r: RecoveryRow) => { r.progress = "{"; }],
    ["array", (r: RecoveryRow) => { r.progress = "[]"; }],
    ...["submissionPending", "submissionNotSent", "approved", "article", "issues", "unknown"].map(key =>
      [key, (r: RecoveryRow) => mutateProgress(r, p => { p[key] = false; })] as const),
    ["revised", (r: RecoveryRow) => mutateProgress(r, p => { p.revision = 1; })],
    ["wrong phase", (r: RecoveryRow) => mutateProgress(r, p => { p.phase = "review-poll"; })],
    ["missing response", (r: RecoveryRow) => mutateProgress(r, p => { delete p.responseId; })],
    ["unsafe response", (r: RecoveryRow) => mutateProgress(r, p => { p.responseId = "../other"; })],
    ["near topic", (r: RecoveryRow) => mutateProgress(r, p => { p.topic.angle += " "; })],
    ["near official URL", (r: RecoveryRow) => mutateProgress(r, p => { p.research[0].source.url += "?x=1"; })],
    ["empty research", (r: RecoveryRow) => mutateProgress(r, p => { p.research = []; })],
  ] as const)("rejects %s", (_name, change) => { const before = row(); change(before); expect(() => admissibleBlogRecovery([before], topic)).toThrow(); });
  it("rejects non-singleton state", () => {
    expect(() => admissibleBlogRecovery([], topic)).toThrow();
    expect(() => admissibleBlogRecovery([row(), row()], topic)).toThrow();
  });
  it("digests every field and raw progress bytes, stable across object key order", () => {
    const before = row(), digest = blogRecoveryDigest(before);
    expect(blogRecoveryDigest(Object.fromEntries(Object.entries(before).reverse()))).toBe(digest);
    for (const key of Object.keys(before)) expect(blogRecoveryDigest({ ...before, [key]: `${before[key]}x` })).not.toBe(digest);
  });
});
describe("citation normalization", () => {
  it("unwraps only exact official anchors, preserving every word and all three internal links", () => {
    const normalized = normalizeSavedDraftCitations(draft, topic);
    expect(normalized.content.replace(/<[^>]+>/g, "")).toBe(draft.content.replace(/<[^>]+>/g, ""));
    for (const { href } of topic.internalLinks) expect(normalized.content).toContain(`href="${href}"`);
    for (const source of topic.sources) expect(normalized.content).not.toContain(`href="${source.url}"`);
    expect(draft.content).toContain(topic.sources[0].url);
    expect(normalizeSavedDraftCitations(normalized, topic)).toEqual(normalized);
  });
  it("leaves near matches, unapproved URLs, extra attributes, and unsafe/nested markup for validator rejection", () => {
    for (const html of [`<a href="${topic.sources[0].url}/">label</a>`, `<a href="${topic.sources[0].url}?x=1">label</a>`,
      '<a href="https://evil.test/">label</a>', `<a href="${topic.sources[0].url}" onclick="bad()">label</a>`,
      `<a href="${topic.sources[0].url}"><script>bad()</script></a>`]) {
      expect(normalizeSavedDraftCitations({ ...draft, content: html }, topic).content).toBe(html);
    }
  });
});
describe("journal-first bounded recovery", () => {
  it("defaults to read-only and returns only a safe complete digest/plan", async () => {
    const h = harness(), original = structuredClone(h.state.row);
    const result = await recoverBlogDraft(h.deps);
    expect(result).toMatchObject({ changed: false, expectedSha256: h.options.expectedSha256, nextPhase: "review-submit" });
    expect(JSON.stringify(result)).not.toContain("resp_fixture");
    expect(h.state.row).toEqual(original); expect(h.connection.execute).not.toHaveBeenCalled();
    expect(h.deps.saveJournal).not.toHaveBeenCalled(); expect(h.deps.retrieve).toHaveBeenCalledWith("resp_fixture", expect.any(AbortSignal));
  });
  it("fsyncs the complete original evidence before CAS, preserves attempts/error/bindings, and independently verifies", async () => {
    const h = harness(), before = structuredClone(h.state.row);
    await expect(recoverBlogDraft(h.deps, h.options)).resolves.toMatchObject({ changed: true });
    expect(h.state.events.indexOf("journal-fsynced")).toBeLessThan(h.state.events.indexOf("update"));
    expect(h.state.events.indexOf("commit")).toBeLessThan(h.state.events.indexOf("independent"));
    expect(h.state.journal.before).toEqual(before); expect(h.state.journal.originalArticle).toEqual(draft);
    expect(h.state.journal.response.id).toBe("resp_fixture"); expect(h.state.journal.freshResearch).toHaveLength(2);
    expect(h.state.row).toMatchObject({ status: "pending", attempts: before.attempts, lastError: before.lastError,
      weeklyTaskUid: before.weeklyTaskUid, workerTaskUid: before.workerTaskUid, startedAt: "2026-12-02 18:00:00" });
    const progress = JSON.parse(h.state.row.progress as string);
    expect(progress).toMatchObject({ phase: "review-submit", revision: 0, topic });
    for (const key of ["approved", "responseId", "submissionPending", "issues"]) expect(progress).not.toHaveProperty(key);
    const [sql, values] = h.connection.execute.mock.calls[0];
    for (const key of Object.keys(before)) expect(sql).toContain(`BINARY \`${key}\` <=> BINARY ?`);
    expect(values).toContain(before.startedAt); expect(values).toContain(before.progress);
  });
  it("rejects repeated apply without resetting time, spending again or overwriting journal", async () => {
    const h = harness(); await recoverBlogDraft(h.deps, h.options);
    const applied = structuredClone(h.state.row);
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toMatchObject({ name: "RecoveryStopped" });
    expect(h.state.row).toEqual(applied); expect(h.connection.execute).toHaveBeenCalledTimes(1);
    expect(h.deps.retrieve).toHaveBeenCalledTimes(1); expect(h.deps.saveJournal).toHaveBeenCalledTimes(1);
  });
  it.each(["missing hash", "short hash", "missing journal", "outside journal", "maintenance", "stale digest"])("blocks %s", async defect => {
    const h = harness();
    if (defect === "missing hash") h.options.expectedSha256 = "";
    if (defect === "short hash") h.options.expectedSha256 = "123";
    if (defect === "missing journal") h.options.journalFile = "";
    if (defect === "outside journal") h.options.journalFile = "/tmp/fixture.json";
    if (defect === "maintenance") h.deps.assertWritable = () => { throw new Error("freeze"); };
    if (defect === "stale digest") h.state.row.lastError = "changed";
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow();
    expect(h.connection.execute).not.toHaveBeenCalled(); expect(h.deps.retrieve).not.toHaveBeenCalled();
  });
  it("detects row/binding races under lock before journal/write", async () => {
    const h = harness(); h.deps.retrieve = vi.fn(async () => {
      h.state.row.workerTaskUid = "changed_worker"; return { id: "resp_fixture", status: "completed" as const };
    });
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toMatchObject({ name: "RecoveryStopped" });
    expect(h.deps.saveJournal).not.toHaveBeenCalled(); expect(h.connection.execute).not.toHaveBeenCalled();
  });
  it.each(["duplicate slug", "duplicate title", "recent automated"])("rechecks %s under transaction lock", async defect => {
    const h = harness(); h.deps.retrieve = vi.fn(async () => {
      h.state.posts = [{ slug: defect === "duplicate slug" ? topic.slug : "other", title: defect === "duplicate title" ? draft.title : "Other",
        tags: defect === "recent automated" ? "Automated Article" : null, createdAt: "2026-12-01T00:00:00Z" }];
      return { id: "resp_fixture", status: "completed" as const };
    });
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow();
    expect(h.connection.execute).not.toHaveBeenCalled(); expect(h.deps.saveJournal).not.toHaveBeenCalled();
  });
  it("journal failure prevents write and rolls back", async () => {
    const h = harness(), original = structuredClone(h.state.row);
    h.deps.saveJournal = vi.fn(async () => { throw new Error("secret filesystem error"); });
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow("rollback acknowledged");
    expect(h.connection.execute).not.toHaveBeenCalled(); expect(h.state.row).toEqual(original);
  });
  it.each(["Asia/Tokyo", "America/Toronto"])("uses UTC SQL timestamps at the six-day boundary under %s", async zone => {
    vi.stubEnv("TZ", zone);
    try {
      const recent = harness();
      recent.state.posts = [{ slug: "other", title: "Other", tags: "Automated Article", createdAt: "2026-11-26 18:01:00" }];
      await expect(recoverBlogDraft(recent.deps)).rejects.toThrow();
      expect(recent.connection.execute).not.toHaveBeenCalled();
      const older = harness();
      older.state.posts = [{ slug: "other", title: "Other", tags: "Automated Article", createdAt: "2026-11-26 17:59:00" }];
      await expect(recoverBlogDraft(older.deps)).resolves.toMatchObject({ changed: false });
    } finally { vi.unstubAllEnvs(); }
  });
  it("rolls back CAS failure with durable backup retained", async () => {
    const h = harness(), original = structuredClone(h.state.row);
    h.connection.execute.mockImplementationOnce(async () => [{ affectedRows: 0 }]);
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow("rollback acknowledged");
    expect(h.state.row).toEqual(original); expect(h.state.journal.before).toEqual(original);
    expect(h.connection.commit).not.toHaveBeenCalled();
  });
  it("does not claim certainty when rollback fails", async () => {
    const h = harness(); h.connection.execute.mockRejectedValueOnce(new Error("raw secret"));
    h.connection.rollback.mockImplementation(async () => { if (h.state.journal) throw new Error("raw secret"); h.state.transaction = false; });
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow("rollback unconfirmed");
  });
  it.each(["commit", "verification"])("reports %s uncertainty without auto-retry", async defect => {
    const h = harness();
    if (defect === "commit") h.connection.commit.mockRejectedValueOnce(new Error("raw secret"));
    else h.deps.independentRead = async () => { throw new Error("raw secret"); };
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toMatchObject({ name: "CommitOutcomeAmbiguous" });
    expect(h.connection.execute).toHaveBeenCalledTimes(1); expect(h.state.journal).toBeDefined();
  });
  it.each(["queued", "incomplete", "wrong id", "source failure"])("never changes state after %s", async defect => {
    const h = harness();
    if (defect === "source failure") h.deps.fetchSource = async () => { throw new Error("source unavailable"); };
    else h.deps.retrieve = async () => ({ id: defect === "wrong id" ? "resp_other" : "resp_fixture",
      status: defect === "wrong id" ? "completed" : defect === "queued" ? "queued" : "incomplete" });
    await expect(recoverBlogDraft(h.deps, h.options)).rejects.toThrow();
    expect(h.connection.execute).not.toHaveBeenCalled(); expect(h.deps.saveJournal).not.toHaveBeenCalled();
  });
  it("requires direct private journal filenames", () => {
    for (const file of ["relative.json", `${BLOG_RECOVERY.journalRoot}/../bad.json`, `${BLOG_RECOVERY.journalRoot}/nested/bad.json`, `${BLOG_RECOVERY.journalRoot}/.hidden.json`])
      expect(() => recoveryJournalPath(file)).toThrow();
  });
});
