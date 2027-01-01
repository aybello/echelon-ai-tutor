/** Finds private course text in files that would be committed to this public repository. Used by every electrician package check. */
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

type QuestionRow = { question: string; explanation: string; questionNum?: number; num?: number };

/**
 * Names every file that quotes the start of a question, an explanation or a card side.
 * Six words are enough, or four with a number in them. Shorter openings are everyday
 * phrases that other courses share. Option text is left out for the same reason.
 */
export function findQuotedPrivateText(files: { practice: unknown; mock: unknown; cards: unknown }, sources: Iterable<{ file: string; text: string }>) {
  const rows = [...files.practice as QuestionRow[], ...(files.mock as { questions: QuestionRow[] }).questions];
  const openings = new Map<string, string | number>();
  const add = (name: string | number, item: string) => {
    for (const { index } of item.matchAll(/\W|$/g)) {
      const opening = item.slice(0, index);
      const words = opening.split(/\s+/).length;
      if (words >= 6 || (words >= 4 && /\d/.test(opening))) openings.set(opening, name);
    }
  };
  for (const row of rows) for (const item of [row.question, row.explanation]) add(row.num ?? row.questionNum!, item);
  for (const card of files.cards as { id: string; front: string; back: string }[]) for (const item of [card.front, card.back]) add(card.id, item);
  const longest = Math.max(...[...openings.keys()].map(opening => opening.length));
  const found = new Map<string, Set<string | number>>();
  for (const { file, text } of sources) {
    for (const { index, 0: mark } of text.matchAll(/["'`]/g)) {
      const end = text.indexOf(mark, index + 1);
      if (end < 0 || end - index > longest + 1) continue;
      const name = openings.get(text.slice(index + 1, end));
      if (name !== undefined) found.set(file, (found.get(file) ?? new Set()).add(name));
    }
  }
  return [...found].map(([file, names]) => `${file} (${[...names].join(", ")})`);
}

/** Every text file that `git add -A` would put in the public repository. */
export function* committableFiles(root: string) {
  const list = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  for (const file of new Set(list.split("\0").filter(Boolean))) {
    const path = resolve(root, file);
    if (!lstatSync(path, { throwIfNoEntry: false })?.isFile()) continue;
    const bytes = readFileSync(path);
    if (!bytes.includes(0)) yield { file, text: bytes.toString("utf8") };
  }
}
