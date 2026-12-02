import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const rootDir = resolve(import.meta.dirname, "..");
const packageJsonPath = resolve(rootDir, "package.json");
const workspacePath = resolve(rootDir, "pnpm-workspace.yaml");
const lockfilePath = resolve(rootDir, "pnpm-lock.yaml");
const expectedOverrides = {
  "tailwindcss>nanoid": "3.3.7",
  "express>body-parser": "1.20.9",
  "ip-address": "10.7.4",
  lodash: "4.18.0",
  "lodash-es": "4.18.0",
  "mdast-util-to-hast": "13.2.1",
  "path-to-regexp": "0.1.13",
  "proxy-addr": "2.0.8",
  qs: "6.16.1",
  "follow-redirects": "1.16.2",
};
const expectedPatch = {
  "wouter@3.7.1": "patches/wouter@3.7.1.patch",
};

function fail(message) {
  console.error(`[dependency guardrails] ${message}`);
  process.exit(1);
}

function escaped(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function workspaceDeclares(name, value) {
  const workspace = readFileSync(workspacePath, "utf8");
  const pattern = new RegExp(
    `^\\s*["']?${escaped(name)}["']?:\\s*["']?${escaped(value)}["']?\\s*$`,
    "m"
  );
  return pattern.test(workspace);
}

if (!existsSync(workspacePath)) {
  fail("pnpm-workspace.yaml is missing.");
}

const packageJson = JSON.parse(readFileSync(packageJsonPath, "utf8"));
if (packageJson.pnpm !== undefined) {
  fail("deprecated package.json pnpm settings are still present.");
}

for (const [name, version] of Object.entries(expectedOverrides)) {
  if (!workspaceDeclares(name, version)) {
    fail(`workspace override ${name}@${version} is missing.`);
  }
}

for (const [name, patchPath] of Object.entries(expectedPatch)) {
  if (!workspaceDeclares(name, patchPath)) {
    fail(`workspace patch ${name} at ${patchPath} is missing.`);
  }
}

const lockfile = readFileSync(lockfilePath, "utf8");
// GHSA-7cfw-w2rf-f3jc: keep the compatible 5.x line above the security floor.
function requirePatchedXmlParser(version, source) {
  const match = /^5\.(\d+)\.(\d+)$/.exec(version ?? "");
  if (!match || Number(match[1]) < 12 || (Number(match[1]) === 12 && Number(match[2]) < 1)) {
    fail(`${source} must use fast-xml-parser >=5.12.1 on the stable 5.x line (GHSA-7cfw-w2rf-f3jc).`);
  }
}
requirePatchedXmlParser(
  packageJson.dependencies?.["fast-xml-parser"]?.replace(/^\^/, ""),
  "package.json"
);
const xmlVersions = [...lockfile.matchAll(/^  fast-xml-parser@([^:]+):$/gm)].map(match => match[1]);
if (xmlVersions.length === 0) fail("pnpm-lock.yaml does not resolve fast-xml-parser.");
for (const version of xmlVersions) requirePatchedXmlParser(version, "pnpm-lock.yaml");
const installedXmlPath = resolve(rootDir, "node_modules/fast-xml-parser/package.json");
if (!existsSync(installedXmlPath)) fail("fast-xml-parser is not installed in this worktree.");
requirePatchedXmlParser(JSON.parse(readFileSync(installedXmlPath, "utf8")).version, "installed dependency");

for (const [name, version] of Object.entries({
  dompurify: "3.4.17",
  zod: "4.6.6",
  "body-parser": "1.20.9",
  nodemailer: "10.2.1",
  "express-rate-limit": "8.7.1",
  "ip-address": "10.7.4",
  "follow-redirects": "1.16.2",
})) {
  if (!lockfile.includes(`${name}@${version}:`)) {
    fail(`pnpm-lock.yaml does not resolve patched ${name} ${version}.`);
  }
}
if (!lockfile.includes("wouter@3.7.1(patch_hash=")) {
  fail("pnpm-lock.yaml does not record the Wouter patch.");
}
const installedWouterPath = resolve(
  rootDir,
  "node_modules/wouter/esm/index.js"
);
if (
  !existsSync(installedWouterPath) ||
  !readFileSync(installedWouterPath, "utf8").includes("__WOUTER_ROUTES__")
) {
  fail(
    "the installed Wouter artifact does not contain the required route-discovery patch."
  );
}

console.log(
  "Dependency guardrails are active: approved workspace overrides, installed Wouter patch, and patched production dependencies."
);
