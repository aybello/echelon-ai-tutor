/**
 * build-all-us-games.ts
 *
 * Builds deep-game packages for every inactive US state bank from the per-stream
 * templates in scripts/game-templates/. Games teach universal process/math (not
 * state rules), so each bank reuses its stream's canonical package, stamped with
 * the bank's own courseKey. Each package is receipt-stamped with the repo's own
 * canonical hasher and validated with validateDeepCoursePackage before writing:
 *   content/game-content/<courseKey>/package-1.json
 *   server/deepGames/content/<courseKey>.ts
 *
 * Usage (from repo root):  npx tsx scripts/build-all-us-games.ts [--advanced] [courseKey ...]
 * Named courses are built even when active. --advanced also adds the tasks and the
 * mission from <stream>-advanced.json, for grades above entry level.
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { canonicalDeepPayload, deepContentCourseKeys } from "../shared/deepGames";
import { validateDeepCoursePackage, DEEP_BUILD_REVIEW_AUTHORITY } from "../server/deepGames/schema";
import { getCourseByKey } from "../shared/courseRegistry";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sha = (v: unknown) => createHash("sha256").update(canonicalDeepPayload(v), "utf8").digest("hex");
const tmplDir = join(root, "scripts", "game-templates");
const banksDir = join(root, "content", "us-banks");

function templateForStream(stream: string): string {
  if (stream.startsWith("water-distribution")) return "water-distribution";
  if (stream.startsWith("wastewater-collection")) return "wastewater-collection";
  if (stream.startsWith("wastewater-treatment")) return "wastewater-treatment";
  return "water-treatment"; // water-treatment, water-treatment-and-distribution (combined supply)
}

const advanced = process.argv.includes("--advanced");
const requested = process.argv.slice(2).filter(arg => !arg.startsWith("--"));
const template = (name: string) => JSON.parse(readFileSync(join(tmplDir, `${name}.json`), "utf8"));

const STATE_RULES: Record<string, { id: string; title: string; locator: string } | undefined> = {
  FL: { id: "fl-62-555", title: "Florida Administrative Code, Rule 62-555.350, operation and maintenance of public water systems", locator: "https://www.law.cornell.edu/regulations/florida/Fla-Admin-Code-Ann-R-62-555-350" },
};

function build(courseKey: string, templateName: string, state: string) {
  const raw = template(templateName);
  if (advanced) {
    const extra = template(`${templateName}-advanced`);
    raw.version = extra.version;
    for (const list of ["sources", "tasks", "missions"]) raw[list] = [...raw[list], ...extra[list]];
    // The two advanced water templates cite California's rule book. Other states cite their own.
    const own = STATE_RULES[state];
    if (own) raw.sources = raw.sources.map((source: any) => source.id === "ca-t22" ? own : source);
    if (own) for (const task of raw.tasks) task.sourceIds = task.sourceIds?.map((id: string) => id === "ca-t22" ? own.id : id);
  }
  const { version, sources } = raw;
  const tasks = raw.tasks.map((t: any) => { const { sourceIds, ...task } = t; return task; });
  const sourceIdsByTask: Record<string, string[]> = {};
  for (const t of raw.tasks) sourceIdsByTask[t.id] = t.sourceIds ?? [sources[0].id];
  const missions = raw.missions ?? [];
  const core = { courseKey, version, tasks, missions };
  const pkg = {
    courseKey, version, tasks, missions, sources,
    publication: {
      published: true as const,
      reviewedBy: DEEP_BUILD_REVIEW_AUTHORITY,
      reviewedAt: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
      packageSha256: sha(core),
      taskReceipts: tasks.map((t: any) => ({ taskId: t.id, revision: t.revision, sha256: sha(t), sourceIds: sourceIdsByTask[t.id] })),
      missionReceipts: missions.map((m: any) => ({ missionId: m.id, revision: m.revision, sha256: sha(m) })),
    },
  };
  validateDeepCoursePackage(pkg, courseKey);
  const dir = join(root, "content", "game-content", courseKey);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "package-1.json"), JSON.stringify(pkg, null, 1) + "\n");
  const mod = `// Auto-built US deep-game content for ${courseKey} (stream template: ${templateName}).\n// Do not edit by hand; rebuild via scripts/build-all-us-games.ts.\nimport package1 from "../../../content/game-content/${courseKey}/package-1.json";\nimport { mergeDeepCoursePackages } from "./merge";\n\nexport default mergeDeepCoursePackages([package1]);\n`;
  writeFileSync(join(root, "server", "deepGames", "content", `${courseKey}.ts`), mod);
}

// collect inactive us-state banks from their config.json (examFamily is in the registry;
// config stream drives the template). We treat every content/us-banks/<key> that has a
// config.json as a US bank and let the enum gate membership.
let built = 0; const perStream: Record<string, number> = {};
for (const courseKey of readdirSync(banksDir)) {
  const cfgPath = join(banksDir, courseKey, "config.json");
  if (!existsSync(cfgPath)) continue;
  if (!deepContentCourseKeys.includes(courseKey as (typeof deepContentCourseKeys)[number])) continue; // only enum-registered keys
  if (requested.length ? !requested.includes(courseKey) : getCourseByKey(courseKey)?.isActive) continue; // a bare run never touches an active course
  const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
  const stream = cfg.stream as string;
  const templateName = templateForStream(stream);
  try {
    build(courseKey, templateName, cfg.state);
    built++; perStream[templateName] = (perStream[templateName] ?? 0) + 1;
  } catch (err) {
    console.error(`FAIL ${courseKey} (${stream}):`, (err as Error).message.split("\n")[0]);
  }
}
console.log(JSON.stringify({ built, perStream }));
