/**
 * build-us-game-package.ts
 *
 * Turns a RAW deep-game package (courseKey, version, tasks, missions, sources —
 * no publication block, optional per-task `sourceIds`) into a fully published,
 * schema-valid DeepCoursePackage: computes SHA-256 receipts with the repo's own
 * canonical hasher, validates with the repo's own validator, and writes
 *   content/game-content/<courseKey>/package-1.json
 *   server/deepGames/content/<courseKey>.ts  (thin re-export)
 *
 * Usage (from repo root):  npx tsx scripts/build-us-game-package.ts <raw.json>
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalDeepPayload } from "../shared/deepGames";
import { createHash } from "node:crypto";
import { validateDeepCoursePackage } from "../server/deepGames/schema";
import { DEEP_BUILD_REVIEW_AUTHORITY } from "../server/deepGames/schema";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sha = (v: unknown) => createHash("sha256").update(canonicalDeepPayload(v), "utf8").digest("hex");

const rawPath = process.argv[2];
const courseKeyOverride = process.argv[3]; // optional: reuse one stream template for many banks
if (!rawPath) { console.error("usage: tsx build-us-game-package.ts <raw.json> [courseKeyOverride]"); process.exit(1); }
const raw = JSON.parse(readFileSync(rawPath, "utf8"));
const { version, sources } = raw;
const courseKey = courseKeyOverride ?? raw.courseKey;
// strip sidecar sourceIds off tasks before hashing/validating the task body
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

const validated = validateDeepCoursePackage(pkg, courseKey);
void validated;

const dir = join(root, "content", "game-content", courseKey);
if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "package-1.json"), JSON.stringify(pkg, null, 1) + "\n");

const mod = `// Auto-built US deep-game content for ${courseKey}. Do not edit by hand;\n// rebuild via scripts/build-us-game-package.ts.\nimport package1 from "../../../content/game-content/${courseKey}/package-1.json";\nimport { mergeDeepCoursePackages } from "./merge";\n\nexport default mergeDeepCoursePackages([package1]);\n`;
writeFileSync(join(root, "server", "deepGames", "content", `${courseKey}.ts`), mod);

console.log(JSON.stringify({ courseKey, tasks: tasks.length, missions: missions.length, sources: sources.length, packageSha256: pkg.publication.packageSha256.slice(0, 12) }));
