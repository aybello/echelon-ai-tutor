import { readFileSync } from "node:fs";
import inventory from "../../content/ny-grade-practice/inventory.json";
import type { NYSelection } from "../../shared/nyGradePractice";
import { digest, type GradeBank } from "./contract";
import { nyAssembler } from "./assemble";

const pins: Record<string, { count: number; sha256: string }> = inventory.byGrade;
const loaded = new Map<string, GradeBank>();
export const nyRevision = inventory.revision;
export const nyReleased = () => /^ny-[0-9a-f]{16}$/.test(nyRevision)
  && process.env.NY_GRADE_PRACTICE_RELEASE === nyRevision;

// Production can only open the build's pinned, private files. Development
// uses the same assembler and the same checks without requiring a full build.
export function nyBank(path: NYSelection) {
  const pin = pins[path.id];
  if (!pin || pin.count !== 1000) throw new Error("Missing NY practice inventory");
  const cached = loaded.get(path.id);
  if (cached) return cached;
  const body = process.env.NODE_ENV === "production"
    ? readFileSync(new URL("./ny-grade-practice/" + path.id + ".json", import.meta.url), "utf8")
    : JSON.stringify(nyAssembler()(path));
  if (digest(body) !== pin.sha256) throw new Error("New York practice content differs from the reviewed revision");
  const bank: GradeBank = JSON.parse(body);
  if (bank.id !== path.id || bank.questions.length !== pin.count) throw new Error("Wrong NY grade book");
  loaded.set(path.id, bank);
  return bank;
}
