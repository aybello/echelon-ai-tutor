import { usWastewaterMock } from "../shared/usWastewaterMock";
import { wpiOutlineDraw } from "./wpiOutlineDraw";
import type { ClassifiedQuestion } from "./mockBlueprint";

// Called only in the ordinary practice branch, after entitlement checks and
// the governed selectors. No user-supplied percentages, IDs or question lists.
export function wastewaterTopicDraw<T extends ClassifiedQuestion>(
  courseKey: string, state: string | undefined, pool: readonly T[], count: number, random = Math.random,
) {
  const profile = usWastewaterMock(courseKey, state);
  if (profile) return wpiOutlineDraw(courseKey, profile, pool, count, random);
}
