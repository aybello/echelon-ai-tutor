import { checkPaperId } from "../../client/src/powerEngineering/practiceTopics";
import { paperFormat } from "../../client/src/powerEngineering/papers";
import {
  nonblank,
  type practiceScope,
  type PracticeGrant,
} from "./practiceScope";

type Entry = { id: string; questionId: number };
export type BookmarkMapping = {
  paper: PracticeGrant["paper"];
  version: string;
  bankKey: string;
  entries: readonly Entry[];
  // Independent cumulative index for this bank, including retired numbers.
  history: readonly (Entry & { retired?: boolean })[];
};
type DashboardRead = {
  owner: string;
  rows: readonly { examType: string; questionId: number | null }[];
};

// Offline bridge only. The server host verifies the bank and index, authorizes
// each request and uses the dashboard under the same authenticated identity.
export function practiceBookmarks(
  access: Pick<
    ReturnType<typeof practiceScope>,
    "paper" | "version" | "ids" | "rowIds" | "requireItem"
  >,
  mapping: BookmarkMapping
) {
  const { paper, version, bankKey, entries, history } = mapping;
  if (
    paper !== access.paper ||
    version !== access.version ||
    paperFormat(paper).kind !== "multiple-choice" ||
    !nonblank(bankKey) ||
    bankKey.trim() !== bankKey ||
    bankKey.length > 64 ||
    !Array.isArray(history) ||
    !Array.isArray(entries) ||
    entries.length !== access.ids.length
  )
    throw new Error("Invalid practice bookmark source");
  const numbers = new Set<number>();
  const ledger = new Map<string, number>();
  const available = new Set(access.ids);
  for (const { id, questionId, retired = false } of history) {
    checkPaperId(paper, id, "P");
    if (
      ledger.has(id) ||
      numbers.has(questionId) ||
      !Number.isInteger(questionId) ||
      questionId <= 0 ||
      questionId > 2147483647 ||
      typeof retired !== "boolean" ||
      (retired && available.has(id))
    )
      throw new Error("Conflicting bookmark history");
    ledger.set(id, questionId);
    numbers.add(questionId);
  }
  const current = new Map<string, number>();
  for (const { id, questionId } of entries) {
    if (
      !available.delete(id) ||
      !ledger.has(id) ||
      ledger.get(id) !== questionId
    )
      throw new Error("Bookmark mapping changed");
    current.set(id, questionId);
  }
  if (available.size) throw new Error("Missing bookmark mapping");

  return {
    read(grant: PracticeGrant, result: DashboardRead) {
      const allowed = access.rowIds(grant);
      if (result.owner !== grant.owner || !Array.isArray(result.rows))
        throw new Error("Unavailable bookmarks");
      const saved = new Set<number>();
      for (const { examType, questionId } of result.rows) {
        if (examType === bankKey && questionId !== null) saved.add(questionId);
      }
      return allowed.filter(id => saved.has(current.get(id)!));
    },
    set(grant: PracticeGrant, id: string, bookmarked: boolean) {
      access.requireItem(grant, id);
      if (typeof bookmarked !== "boolean")
        throw new Error("Missing bookmark state");
      return { bankKey, questionId: current.get(id)!, bookmarked };
    },
  };
}
