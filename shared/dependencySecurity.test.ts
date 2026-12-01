import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = new URL("../", import.meta.url);
const lockfile = readFileSync(new URL("pnpm-lock.yaml", root), "utf8");
const requireFromRoot = createRequire(new URL("package.json", root));

// GHSA-ghv9-86vm-4v8m affects cross-spawn >=7.0.0 <7.1.0. Check the
// production edge as well as the lockfile so a stale install cannot look fixed.
function expectPatchedCrossSpawn(version: string) {
  expect(version, "cross-spawn must be on the patched 7.x line").toMatch(/^7\./);
  const [, minor] = version.split(".").map(Number);
  expect(minor, "GHSA-ghv9-86vm-4v8m requires cross-spawn >=7.1.0").toBeGreaterThanOrEqual(1);
}

describe("production cross-spawn security regression", () => {
  it("does not lock an affected cross-spawn release", () => {
    const versions = [...lockfile.matchAll(/^  cross-spawn@([^:]+):$/gm)].map(match => match[1]);
    expect(versions.length, "production cross-spawn resolution must be present").toBeGreaterThan(0);
    for (const version of versions) expectPatchedCrossSpawn(version);
  });

  it("installs the patched dependency on the drei > cross-env production edge", () => {
    const dreiRequire = createRequire(requireFromRoot.resolve("@react-three/drei"));
    const crossEnvRequire = createRequire(dreiRequire.resolve("cross-env"));
    const packagePath = crossEnvRequire.resolve("cross-spawn/package.json");
    const installed = JSON.parse(readFileSync(packagePath, "utf8")) as { version: string };
    expect(packagePath.startsWith(fileURLToPath(new URL("node_modules/", root))), "resolve only this worktree's own installation").toBe(true);
    expectPatchedCrossSpawn(installed.version);
  });
});
