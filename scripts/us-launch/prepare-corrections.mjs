// Offline only. The existing guarded writer remains a separate operation.
import assert from "node:assert/strict";
import { mkdirSync, realpathSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual, parseArgs } from "node:util";
import safety from "../test-safety.cjs";
import {
  durableJson, loadCorrections, planQuestionCorrections,
} from "../apply-question-corrections.mjs";
import { correctionBatch } from "./plans.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const identity = e => e.bankKey + "#" + e.questionNum;

export function prepareBatch(family, baseline) {
  const forward = correctionBatch(family, baseline);
  const before = new Map(forward.map(e => [identity(e), e.expected]));
  const planned = planQuestionCorrections(before, forward);
  const after = new Map(planned.map(p => [p.key, p.after]));
  assert.equal(after.size, forward.length);
  const undo = forward.map(({ bankKey, questionNum, expected, set }) => ({
    bankKey, questionNum,
    expected: after.get(identity({ bankKey, questionNum })),
    set: Object.fromEntries(Object.keys(set).map(k => [k, expected[k]])),
    reason: "Rollback only. Restore the exact " + baseline + " reviewed baseline.",
  }));
  for (const p of planQuestionCorrections(after, undo)) {
    assert(p.guardSteps && !isDeepStrictEqual(p.after, after.get(p.key)));
    assert(isDeepStrictEqual(p.after, before.get(p.key)));
  }
  return { forward, undo };
}

export function prepareDirectory({ family, baseline, out }) {
  safety.assertPreloaded();
  const batch = prepareBatch(family, baseline);
  const target = resolve(out);
  const parent = relative(realpathSync(root), realpathSync(dirname(target)));
  assert(parent === ".." || parent.startsWith(".." + sep), "Choose a directory outside the checkout");
  mkdirSync(target, { mode: 0o700 });
  // Persist and check the inverse before exposing the forward file.
  for (const name of ["undo", "forward"]) {
    const path = join(target, name + ".json");
    durableJson(path, batch[name]);
    assert(isDeepStrictEqual(loadCorrections(path), batch[name]));
  }
  return batch.forward.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: { family: { type: "string" }, baseline: { type: "string" }, out: { type: "string" } },
  });
  assert(values.out && values.baseline && values.family, "Specify --family, --baseline and --out");
  const count = prepareDirectory(values);
  console.log("Prepared " + count + " guarded changes and exact inverses offline.");
}
