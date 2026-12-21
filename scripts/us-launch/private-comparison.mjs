// The active reader passes only the two reviewed result sets on a private pipe.
// Load the existing offline comparator in a credential-free, guarded process.
import safety from "../test-safety.cjs";
import { readFileSync } from "node:fs";
import { compareExports } from "./content.mjs";

safety.assertPreloaded();
try {
  const [questions, notes] = JSON.parse(readFileSync(0, "utf8"));
  const report = compareExports(questions, notes);
  console.log(JSON.stringify(report));
} catch {
  // Never forward parse errors or the source rows.
  process.exitCode = 2;
}
