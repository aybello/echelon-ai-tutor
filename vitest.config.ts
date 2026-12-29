import { createRequire } from "node:module";
import { defineConfig } from "vitest/config";
import path from "path";
import { recoveryReporter } from "./scripts/recovery/ciRecovery";

const templateRoot = path.resolve(import.meta.dirname);
createRequire(import.meta.url)(path.join(templateRoot, "scripts/test-safety.cjs")).assertPreloaded();

export default defineConfig({
  root: templateRoot,
  resolve: {
    alias: {
      "@": path.resolve(templateRoot, "client", "src"),
      "@shared": path.resolve(templateRoot, "shared"),
      "@assets": path.resolve(templateRoot, "attached_assets"),
    },
  },
  test: {
    environment: "node",
    // The Quality Gate shards all deterministic unit tests. Keep local file
    // filters and the separate database jobs independent of the full matrix.
    ...(process.argv.some(arg => arg.startsWith("--shard=")) &&
      (process.env.GITHUB_JOB === "unit" || process.env.ECHELON_VERIFY_RECOVERY === "1")
      ? { reporters: ["default", recoveryReporter()] } : {}),
    include: ["server/**/*.test.ts", "server/**/*.spec.ts", "shared/**/*.test.ts", "client/**/*.test.ts"],
  },
});
