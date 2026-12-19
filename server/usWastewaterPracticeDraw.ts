import { selectMappedMockQuestions } from "./mockExamSession";
import { usWastewaterMock } from "../shared/usWastewaterMock";

// Called only in the ordinary practice branch, after entitlement checks and
// the governed selectors. No user-supplied percentages, IDs or question lists.
export function wastewaterTopicDraw<T extends { id: number; module: string }>(
  courseKey: string, state: string | undefined, pool: readonly T[], count: number, random = Math.random,
) {
  const profile = usWastewaterMock(courseKey, state);
  if (!profile) return;
  const available = new Map<string, number>();
  for (const item of pool) {
    const area = profile.topicFor(item);
    if (area) available.set(area, (available.get(area) ?? 0) + 1);
  }
  const missing = Object.entries(profile.targets)
    .filter(([area, target]) => (available.get(area) ?? 0) < target).map(([area]) => area);
  if (missing.length) return { missing, selected: null };
  const selected = selectMappedMockQuestions(pool, profile.targets, count, profile.topicFor, random);
  return { missing, selected };
}
