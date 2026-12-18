import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

function run(...args) {
  return spawnSync(process.execPath, [fileURLToPath(new URL("./us-bank.mjs", import.meta.url)), ...args], { encoding: "utf8" });
}

test("the same bank ID reads the pinned or staged sources only as requested", () => {
  for (const [size, flags] of [[250, []], [500, ["--staged"]]]) {
    const check = run("check", "ny-water-treatment", ...flags);
    assert.equal(check.status, 0, check.stderr);
    assert.equal(JSON.parse(check.stdout).count, size);
  }
});

test("the NY wastewater draft and a staged bank with expansion notes reproduce", () => {
  for (const id of ["ny-wastewater-treatment", "co-wastewater-treatment"]) {
    const check = run("check", id, "--staged");
    assert.equal(check.status, 0, check.stderr);
    assert.equal(JSON.parse(check.stdout).count, 500);
  }
});

test("a misspelled flag or path cannot select a different bank tree", () => {
  for (const args of [["ny-water-treatment", "--stage"], ["../us-banks/ny-water-treatment", "--staged"]]) {
    const check = run("check", ...args);
    assert.equal(check.status, 1);
    assert.match(check.stderr, /Usage/);
  }
});
