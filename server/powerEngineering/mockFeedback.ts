import type { createSignedMock } from "../signedMock";
import {
  paperFormat,
  type Paper,
} from "../../client/src/powerEngineering/papers";
import {
  areaFor,
  checkPaperId,
} from "../../client/src/powerEngineering/practiceTopics";
import { syllabus } from "../../client/src/powerEngineering/topics";

type ReviewService = Pick<ReturnType<typeof createSignedMock>, "readReview">;
type Score = { correct: number; total: number; unanswered: number };
type TopicScore = Score & { code: string; area: string };
type MockFeedback = {
  paper: Paper;
  areas: (Score & { area: string })[];
  topics: TopicScore[];
  weakestTopic?: string;
};

function emptyScore(): Score {
  return { correct: 0, total: 0, unanswered: 0 };
}

// The host must authorize the owner for this paper and supply the signed
// engine bound to the original version and reserve order on every read.
export async function readMockFeedback(
  paper: Paper,
  service: ReviewService,
  owner: string,
  receipt: string
): Promise<MockFeedback> {
  if (typeof paper !== "string" || !Object.hasOwn(syllabus, paper))
    throw new Error("Unknown Power Engineering paper");
  const format = paperFormat(paper);
  if (format.kind !== "multiple-choice")
    throw new Error("Expected a multiple-choice paper");

  const review = await service.readReview(owner, receipt);
  if (
    review.status !== "submitted" ||
    review.ticket !== receipt ||
    review.total !== format.presented ||
    review.items.length !== review.total
  )
    throw new Error("Inconsistent submitted mock");

  // Build the output from syllabus codes only, independent of shuffled order.
  const areas = new Map<string, Score & { area: string }>();
  const topics = new Map<string, TopicScore>();
  for (const [code] of syllabus[paper]) {
    const area = areaFor(paper, code);
    if (!areas.has(area)) areas.set(area, { area, ...emptyScore() });
    topics.set(code, { code, area, ...emptyScore() });
  }

  const seen = new Set<string>();
  const overall = emptyScore();
  const validChoice = (n: number) =>
    Number.isInteger(n) && n >= 0 && n < format.practiceChoices;
  for (const item of review.items) {
    const { id, area, key, selected } = item;
    const topic = item.topic && topics.get(item.topic);
    if (
      typeof id !== "string" ||
      !topic ||
      topic.area !== area ||
      seen.has(id) ||
      item.unscored !== undefined ||
      !Array.isArray(item.options) ||
      item.options.length !== format.practiceChoices ||
      !validChoice(key) ||
      (selected !== null && !validChoice(selected))
    )
      throw new Error("Inconsistent reserved mock item");
    checkPaperId(paper, id, "M");
    seen.add(id);
    for (const score of [overall, areas.get(area)!, topic]) {
      score.total++;
      if (selected === null) score.unanswered++;
      if (selected === key) score.correct++;
    }
  }

  const passed = overall.correct * 100 >= format.passPercent * overall.total;
  if (
    overall.correct !== review.correct ||
    overall.unanswered !== review.unanswered ||
    review.passed !== passed ||
    review.breakdown.length !== areas.size
  )
    throw new Error("Inconsistent mock totals");
  for (const score of areas.values()) {
    const part = review.breakdown.find(row => row.area === score.area);
    if (part?.correct !== score.correct || part.total !== score.total)
      throw new Error("Inconsistent mock section totals");
  }

  // Compare fractions exactly. A tie keeps the earlier syllabus topic.
  let weakest: TopicScore | undefined;
  for (const topic of topics.values()) {
    if (!topic.total) throw new Error("Incomplete mock topic coverage");
    if (
      topic.correct < topic.total &&
      (!weakest ||
        topic.correct * weakest.total < weakest.correct * topic.total)
    )
      weakest = topic;
  }
  return {
    paper,
    areas: [...areas.values()],
    topics: [...topics.values()],
    ...(weakest ? { weakestTopic: weakest.code } : {}),
  };
}
