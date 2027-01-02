import type { SignedSession } from "../courseSuite/SignedAssessments";
import { practiceKeys, practiceTopics } from "./practiceTopics";

type Selection = Pick<SignedSession, "practiceFocus"> & {
  saved: Pick<SignedSession["saved"], "practiceModule">;
};

export function reviewSelection(
  practice: Parameters<typeof practiceTopics>[1],
  bookmarked: readonly string[],
  session: Selection
) {
  const { practiceFocus, saved } = session;
  const wanted = new Set(bookmarked);
  const selected = new Set<string>();
  for (const { id, area } of practice) {
    const included = practiceFocus
      ? practiceFocus.has(id)
      : saved.practiceModule === "all" || saved.practiceModule === area;
    if (included && wanted.has(id)) selected.add(id);
  }

  return selected;
}

export function bookmarkFilter(session: SignedSession) {
  return JSON.stringify([
    session.saved.practiceModule,
    session.quick10?.topic ?? "",
  ]);
}

// Supply the same verified practice list as the driver and a snapshot of
// bookmarks taken on entry. The host owns the scoped, tab-specific cursor.
export function bookmarkSession(
  scope: Parameters<typeof practiceKeys>[0],
  practice: Parameters<typeof practiceTopics>[1],
  bookmarked: readonly string[],
  session: SignedSession,
  cursor: { id: string; save: (id: string) => boolean }
): SignedSession {
  const keys = practiceKeys(scope);
  practiceTopics(scope.paper, practice);
  const { saved } = session;
  const selected = reviewSelection(practice, bookmarked, session);

  const topic = session.quick10?.topic ?? "";
  const filter = bookmarkFilter(session);
  return {
    ...session,
    practiceFocus: new Set(selected),
    quick10: { key: keys.saved + ":quick10:bookmarks:" + filter, topic },
    saved: { ...saved, pid: selected.has(cursor.id) ? cursor.id : "" },
    save(patch) {
      if (!Object.hasOwn(patch, "pid")) return session.save(patch);
      const { pid, ...progress } = patch;
      if (!pid || !selected.has(pid)) return false;
      if (Object.keys(progress).length && !session.save(progress)) return false;
      return cursor.save(pid);
    },
  };
}
