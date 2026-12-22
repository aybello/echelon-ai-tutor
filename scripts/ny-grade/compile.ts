import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { nyGradePaths } from "../../shared/nyGradePractice";
import { usSpelling } from "../../server/nyGrade/usSpelling";
import { nyAssembler } from "../../server/nyGrade/assemble";
import { digest, normalized } from "../../server/nyGrade/contract";
import { banks } from "../../server/wastewaterCourses/banks";
import { nyMockPool } from "../../server/wastewaterCourses/nyMock";
import { nyExamProfile } from "../../shared/nyExamPrep";

const inventory = "content/ny-grade-practice/inventory.json";
export function buildNYPractice(destination?: string, refresh = false) {
  const assemble = nyAssembler();
  const unique = new Set<string>();
  const reserved = new Set<string>();
  const byGrade: Record<string, { sha256: string; count: number; calculations: number; modules: number }> = {};
  const pending = new Map<string, string>();
  for (const p of nyGradePaths) {
    const profile = nyExamProfile(p.stream, p.grade);
    if (!profile) continue;
    const base = banks[p.family === "collection" ? "us-ww-ny-collection" : "us-ww-ny-treatment"]!;
    for (const row of [...base.mock, ...nyMockPool(base, profile)]) reserved.add(normalized(usSpelling(row.stem)));
  }
  for (const p of nyGradePaths) {
    const bank = assemble(p);
    for (const q of bank.questions) {
      const key = normalized(q.question);
      if (reserved.has(key)) throw new Error("NY practice repeats a reserved question at " + p.id + " #" + q.id);
      if (!q.isCalc && p.stream.startsWith("wastewater-")) {
        const lengths = q.options.map(s => s.trim().length).sort((a, b) => b - a);
        if (lengths[0] - lengths[1] >= 20) throw new Error("Review choice lengths at " + p.id + " #" + q.id);
      }
      unique.add(key);
    }
    const content = JSON.stringify(bank);
    pending.set(p.id, content);
    byGrade[p.id] = { sha256: digest(content), count: bank.questions.length,
      calculations: bank.questions.filter(q => q.isCalc).length, modules: new Set(bank.questions.map(q => q.module)).size };
  }
  const manifest = { revision: "ny-" + digest(JSON.stringify(byGrade)).slice(0, 16), unique: unique.size, byGrade };
  const snapshot = JSON.stringify(manifest, null, 2) + "\n";
  if (refresh && !destination) writeFileSync(inventory, snapshot);
  else if (snapshot !== readFileSync(inventory, "utf8")) throw new Error("New York banks differ from their review inventory");
  if (destination) {
    mkdirSync(destination, { recursive: true });
    for (const [id, content] of pending) writeFileSync(resolve(destination, id + ".json"), content);
  }
  return manifest;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const { revision, byGrade, unique } = buildNYPractice(undefined, process.argv[2] === "--refresh");
  console.log({ revision, paths: Object.keys(byGrade).length, unique });
}
