import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createSignedMock } from "../signedMock";
import {
  paperFormat,
  papersByClass,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import { areaFor } from "../../client/src/powerEngineering/practiceTopics";
import { syllabus } from "../../client/src/powerEngineering/topics";
import { readMockFeedback } from "./mockFeedback";

const owner = "fixture-owner";
beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "local-only-power-feedback-fixture");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

// A single synthetic form with empty text. Put the remainder on the second
// topic so proportions can differ even when the counts are close.
function fixture(paper: Paper, version = "fixture-v1") {
  const format = paperFormat(paper);
  const rows = syllabus[paper];
  const even = format.presented - (format.presented % rows.length);
  const mock = Array.from({ length: format.presented }, (_, i) => {
    const [topic] = rows[i < even ? i % rows.length : 1];
    return {
      id: "PE-" + paper + "-M-" + (9000 + i),
      area: areaFor(paper, topic),
      topic,
      stem: "",
      options: ["", "", "", ""],
      key: i % 4,
      explanation: "",
      steps: [],
    };
  });
  const service = createSignedMock({
    issuer: "power-feedback-" + paper,
    type: "offline",
    version,
    areas: [...new Set(mock.map(row => row.area))].reverse(),
    questions: format.presented,
    seconds: format.minutes * 60,
    passPercent: format.passPercent,
    poolSize: mock.length,
    data: () => ({ mock }),
    prompt: ({ id, area, topic, stem, options }) => ({
      id,
      area,
      topic,
      stem,
      options,
    }),
  });
  return { service, mock };
}

async function submit(
  paper: Paper,
  outcome: (topic: string, n: number) => "right" | "wrong" | "blank" = () =>
    "right"
) {
  const { service, mock } = fixture(paper);
  const start = await service.startMock(owner);
  const counts = new Map<string, number>();
  const picks = start.items.map(({ id, topic }) => {
    const n = (counts.get(topic) ?? 0) + 1;
    counts.set(topic, n);
    const { key } = mock.find(q => q.id === id)!;
    const result = outcome(topic, n);
    if (result === "blank") return null;
    return result === "right" ? key : (key + 1) % 4;
  });
  const review = await service.finishMock(owner, start.ticket, picks);
  if (review.status !== "submitted") throw new Error("Expected a submission");
  return { service, attempt: start.ticket, receipt: review.ticket, review };
}

it("returns only syllabus aggregates and suggests the lowest proportion including blanks", async () => {
  const { service, receipt } = await submit("3A-1", (code, n) => {
    if (code === "1a" && n > 2) return "wrong";
    if (code === "1b" && n > 3) return n === 4 ? "wrong" : "blank";
    return "right";
  });
  const feedback = await readMockFeedback("3A-1", service, owner, receipt);
  expect(feedback).toStrictEqual({
    paper: "3A-1",
    areas: [
      { area: "1", correct: 13, total: 20, unanswered: 4 },
      { area: "2", correct: 32, total: 32, unanswered: 0 },
      { area: "3", correct: 32, total: 32, unanswered: 0 },
      { area: "4", correct: 16, total: 16, unanswered: 0 },
    ],
    topics: syllabus["3A-1"].map(([code]) => ({
      code,
      area: code[0],
      correct: code === "1a" ? 2 : code === "1b" ? 3 : 4,
      total: code === "1b" ? 8 : 4,
      unanswered: code === "1b" ? 4 : 0,
    })),
    weakestTopic: "1b",
  });
  // Reopen on another worker with the same immutable version and order.
  const fresh = fixture("3A-1").service;
  expect(await readMockFeedback("3A-1", fresh, owner, receipt)).toStrictEqual(
    feedback
  );
});

it("keeps the first syllabus topic on a 2/4 and 4/8 tie", async () => {
  const { service, receipt } = await submit("3A-1", (code, n) =>
    (code === "1a" || code === "1b") && n % 2 ? "wrong" : "right"
  );
  const result = await readMockFeedback("3A-1", service, owner, receipt);
  expect(result.weakestTopic).toBe("1a");
});

it("counts every blank against its own area and topic on every MC paper", async () => {
  for (const paper of Object.values(papersByClass).flat()) {
    if (paperFormat(paper).kind !== "multiple-choice") continue;
    const { service, receipt } = await submit(paper, () => "blank");
    const result = await readMockFeedback(paper, service, owner, receipt);
    expect(result.weakestTopic).toBe(syllabus[paper][0][0]);
    expect(result.topics.map(t => t.code)).toEqual(
      syllabus[paper].map(([code]) => code)
    );
    for (const row of [...result.areas, ...result.topics]) {
      expect(row.correct).toBe(0);
      expect(row.unanswered).toBe(row.total);
    }
  }
});

it("omits a practice suggestion for a perfect submission", async () => {
  const { service, receipt } = await submit("1B3");
  const result = await readMockFeedback("1B3", service, owner, receipt);
  expect(result).not.toHaveProperty("weakestTopic");
  expect(result.areas).toStrictEqual([
    { area: "7", total: 100, correct: 100, unanswered: 0 },
  ]);
  expect(result.topics.map(t => t.code)).toContain("7g and 7h");
});

it("requires a receipt for this owner, paper and version on each read", async () => {
  vi.useFakeTimers();
  const { service, attempt, receipt } = await submit("4B");
  for (const [reader, subject, ticket] of [
    [service, owner, attempt],
    [service, "other-owner", receipt],
    [fixture("4B", "fixture-v2").service, owner, receipt],
    [fixture("4A").service, owner, receipt],
  ] as const) {
    await expect(
      readMockFeedback("4B", reader, subject, ticket)
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  }
  await expect(
    readMockFeedback("4A", service, owner, receipt)
  ).rejects.toThrow();
  await expect(
    readMockFeedback("1A1", service, owner, receipt)
  ).rejects.toThrow();
  await readMockFeedback("4B", service, owner, receipt);
  vi.setSystemTime(Date.now() + 31 * 86400_000);
  await expect(
    readMockFeedback("4B", service, owner, receipt)
  ).rejects.toMatchObject({ code: "BAD_REQUEST" });
});

it("rejects invalid members, choices, missing subtopics and inconsistent scores", async () => {
  const { receipt, review } = await submit("3A-1");
  type Reader = Parameters<typeof readMockFeedback>[1];
  type Review = Awaited<ReturnType<Reader["readReview"]>>;
  const run = (patch: Partial<Review>) =>
    readMockFeedback(
      "3A-1",
      { readReview: async () => ({ ...review, ...patch }) },
      owner,
      receipt
    );
  const [first, ...rest] = review.items;
  for (const patch of [
    { id: "PE-3A-1-P-9999" },
    { id: "PE-3A-2-M-9999" },
    { id: rest[0].id },
    { area: "other" },
    { topic: undefined },
    { topic: "unknown" },
    { unscored: true as const },
    { selected: -1 },
    { key: 4, selected: 4 },
    { options: first.options.slice(1) },
  ]) {
    await expect(
      run({ items: [{ ...first, ...patch }, ...rest] })
    ).rejects.toThrow();
  }
  const items = review.items.map(row =>
    row.topic === "1a" ? { ...row, topic: "1b" } : row
  );
  await expect(run({ items })).rejects.toThrow(/coverage/);
  const [part, ...others] = review.breakdown;
  for (const patch of [
    { items: rest },
    { total: 99 },
    { correct: 99 },
    { unanswered: 1 },
    { passed: false },
    { breakdown: others },
    { breakdown: [others[0], ...others] },
    { breakdown: [{ ...part, correct: 0 }, ...others] },
    { breakdown: [{ ...part, total: 0 }, ...others] },
  ])
    await expect(run(patch)).rejects.toThrow();
});
