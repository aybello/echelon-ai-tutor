import type { SuitePrompt } from "../../../shared/courseSuite";
import { paperFormat, type Paper } from "./papers";
import { syllabus } from "./topics";

export function areaFor(paper: Paper, key: string) {
  if (paperFormat(paper).level === 4 || paper === "5th") return key;
  const section = key.match(/^\d+/)?.[0];
  if (!section) throw new Error("Missing syllabus section");
  return section;
}

export function checkPaperId(
  paper: Paper,
  id: string,
  marker: "P" | "M" | "F"
) {
  const prefix = "PE-" + paper + "-" + marker + "-";
  const suffix = id.slice(prefix.length);
  if (!id.startsWith(prefix) || !/^\d{4}$/.test(suffix) || suffix === "0000")
    throw new Error("Unexpected paper or pool");
}

// The caller supplies only the practice items already allowed in this session.
// A missing topic must never switch a focused round to the full paper.
export function practiceTopics(
  paper: Paper,
  practice: readonly Pick<SuitePrompt, "id" | "area" | "topic">[]
) {
  if (
    !Object.hasOwn(syllabus, paper) ||
    paperFormat(paper).kind !== "multiple-choice"
  )
    throw new Error("Expected a multiple-choice paper");
  const groups = new Map<string, string[]>();
  for (const [code] of syllabus[paper]) groups.set(code, []);
  const seen = new Set<string>();
  for (const { id, area, topic } of practice) {
    checkPaperId(paper, id, "P");
    const group = topic && groups.get(topic);
    if (!group || !topic || areaFor(paper, topic) !== area || seen.has(id))
      throw new Error("Inconsistent practice topic");
    seen.add(id);
    group.push(id);
  }
  const options = syllabus[paper].flatMap(([code, title]) => {
    const count = groups.get(code)!.length;
    return count ? [{ code, title, count }] : [];
  });
  return {
    options,
    select(topic: string) {
      return {
        topic,
        practiceFocus: new Set(groups.get(topic)) as ReadonlySet<string>,
      };
    },
  };
}

// The host supplies an opaque per-account key and a verified access snapshot.
// Remount the whole practice view, including any pending feedback request.
export function practiceKeys(scope: {
  ownerKey: string;
  paper: Paper;
  version: string;
  mode: "paid" | "preview";
}) {
  const { ownerKey, paper, version, mode } = scope;
  if (
    typeof ownerKey !== "string" ||
    !ownerKey.trim() ||
    typeof version !== "string" ||
    !version.trim() ||
    typeof paper !== "string" ||
    !Object.hasOwn(syllabus, paper) ||
    paperFormat(paper).kind !== "multiple-choice" ||
    (mode !== "paid" && mode !== "preview")
  )
    throw new Error("Invalid practice session");
  const identity = JSON.stringify([ownerKey, paper, version, mode]);
  const saved = "pe:practice:" + identity;
  return {
    mount: "pe:round:" + identity,
    saved,
    // useSignedSession discovers active tab drafts under this slot prefix.
    quick10: saved + ":quick10:practice",
  };
}
