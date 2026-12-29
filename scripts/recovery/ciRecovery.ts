import { resolve } from "node:path";
import type { RunnerTask } from "vitest";
import type { Reporter } from "vitest/reporters";
import rows from "./journeys.json";

type Journey = [number, string, string];
type Check = { name: string; passed: boolean };
const journeys = rows as Journey[];

export function checkRecoveryFile(file: string, tests: Check[], registered = journeys) {
  const ids: number[] = [];
  for (const [id, path, title] of registered) {
    if (resolve(file) !== resolve(path)) continue;
    const matches = tests.filter(test => test.name.includes(title));
    if (!matches.length || matches.some(test => !test.passed)) {
      throw new Error("Missing, skipped or failed recovery check " + id + " in " + path);
    }
    ids.push(id);
  }
  return ids;
}

function checks(tasks: RunnerTask[], prefix = ""): Check[] {
  return tasks.flatMap(task => {
    const name = prefix + task.name;
    if (task.type === "suite") return checks(task.tasks, name + " ");
    return [{ name, passed: task.result?.state === "pass" }];
  });
}

// Vitest 2 discovers the whole selection, then partitions it in the worker pool.
// Check discovery globally, and actual results only for this shard. Never write
// full reports (which can contain test payloads) to a CI artifact.
export function recoveryReporter(): Reporter {
  const required = new Set(journeys.map(([, path]) => resolve(path)));
  return {
    onPathsCollected(paths = []) {
      const selected = new Set(paths.map(path => resolve(path)));
      for (const file of required) {
        if (!selected.has(file)) throw new Error("Recovery file excluded before sharding: " + file);
      }
    },
    onFinished(files = []) {
      const verified = files.filter(file => required.has(resolve(file.filepath)))
        .flatMap(file => checkRecoveryFile(file.filepath, checks(file.tasks)));
      console.log("Recovery checks verified in this shard", verified.length);
    },
  };
}
