import './test-safety.cjs';
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync, lstatSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { scanPrivacyPath, scanPrivacyText, scanTrackedTree } from "./privacyGuard.mjs";

const guard = fileURLToPath(new URL("./privacyGuard.mjs", import.meta.url));

test("permits reserved fixtures, narrowly approved public inboxes and public docs", () => {
  const publicDoc = "Contact abello@echeloninstitute.ca. See https://stripe.com/docs. wouter@3.7.1.patch";
  assert.deepEqual(scanPrivacyText(`${publicDoc} Sample Operator sample@example.com learner@training.test sub_fixture_1`, "docs/service.md"), []);
});

test("blocks a synthetic accidental customer record and redacts values from reports", () => {
  const email = ["accidental.customer", "synthetic-mail-provider", "com"].join(".").replace(".synthetic", "@synthetic");
  const record = `{"name":"Sample Customer","email":"${email}"}`;
  const findings = scanPrivacyText(record, "fixtures/customer.json");
  assert.deepEqual(findings, [{ file: "fixtures/customer.json", category: "unexpected-email", count: 1 }]);
  assert.ok(!JSON.stringify(findings).includes(email));
  assert.ok(!JSON.stringify(findings).includes("Sample Customer"));
});

test("blocks account identifiers, provider secrets, private exports and private-key blocks", () => {
  const privateKey = ["-----BEGIN", "PRIVATE KEY-----"].join(" ");
  const databaseUrl = ["mysql://user:secret", "private-db.invalid-host.com/data"].join("@");
  const text = `cus_${"A1".repeat(12)} sk_live_${"aB7".repeat(12)} ${privateKey} ${databaseUrl}`;
  assert.deepEqual(scanPrivacyText(text, "billing-export.csv").map(row => row.category).sort(), ["billing-identifier", "credential-literal", "database-credential-url", "private-export-file"]);
});

test("blocks the private 309A package by path and by content, and allows its committed record", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-309a-"));
  try {
    execFileSync("git", ["init", "--quiet"], { cwd: root });
    const track = (file, text) => {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
      execFileSync("git", ["add", "--force", file], { cwd: root });
    };
    track("content/electrician-309a/release.json", JSON.stringify({ practice: { file: "practice-500.json", sha256: "0".repeat(64) } }));
    track("content/309a/questions/batch-a.json", '[{"id":"309A-D01","correctIndex":1}]');
    assert.deepEqual(scanTrackedTree(root).findings, []);
    const id = letter => ["309A", letter, "001"].join("-");
    const leaks = {
      "content/electrician-309a-private/release.json": "{}",
      "content/electrician-309a/practice-500.json": "[]",
      "server/private/electrician309aMockPool.json": "{}",
      "server/private/electrician309aCards.json": "[]",
      "electrician-309a-package.zip": "synthetic",
      "docs/renamed-practice.json": JSON.stringify([{ itemId: id("P") }]),
      "docs/renamed-cards.json": JSON.stringify([{ id: id("F") }]),
      "docs/renamed-mock.json": JSON.stringify([{ num: 90000 + 1, options: [], correctIndex: 1 }], null, 1),
    };
    for (const [file, text] of Object.entries(leaks)) track(file, text);
    for (const staged of [false, true]) {
      const { findings } = scanTrackedTree(root, { staged });
      assert.deepEqual(new Set(findings.map(finding => finding.file)), new Set(Object.keys(leaks)));
      assert.ok(findings.every(finding => finding.category === "private-309a-content"));
    }
    assert.equal(spawnSync(process.execPath, [guard], { cwd: root }).status, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("blocks the private Texas electrician package by path and by content, and git ignores it", () => {
  const category = "private-texas-electrician-content";
  for (const file of ["content/tx-journeyman-electrician-private/release.json", "docs/mock-255.json", "docs/cards-180.json", "texas-electrician-package.zip", "tx-journeyman-electrician.tar.gz"]) {
    assert.ok(scanPrivacyPath(file).some(finding => finding.category === category), file);
  }
  const id = letter => ["TXE", letter, "001"].join("-");
  for (const row of [{ itemId: id("P") }, { id: id("F") }]) {
    assert.ok(scanPrivacyText(JSON.stringify([row]), "docs/renamed.json").some(finding => finding.category === category));
  }
  const allowed = ["content/tx-journeyman-electrician/release.json", "scripts/tx-journeyman-electrician-release.mjs", "server/texasElectrician.ts"];
  assert.deepEqual(allowed.flatMap(scanPrivacyPath), []);
  const root = fileURLToPath(new URL("..", import.meta.url));
  const ignored = [
    ...["practice-500.json", "mock-255.json", "cards-180.json", "release.json"].flatMap(name => [`content/tx-journeyman-electrician-private/${name}`, `tx-journeyman-electrician-private/${name}`]),
    "mock-255.json", "content/Texas package/cards-180.json", "texas-electrician-package.zip", "tx-journeyman-electrician-private.zip",
  ];
  assert.deepEqual(execFileSync("git", ["check-ignore", "--no-index", ...ignored], { cwd: root, encoding: "utf8" }).trim().split("\n").map(line => line.replaceAll('"', "")), ignored);
  for (const file of allowed) assert.equal(spawnSync("git", ["check-ignore", "--no-index", "--quiet", file], { cwd: root }).status, 1, file);
});

test("git ignores the private 309A package and this repository tracks none of it", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const names = ["practice-500.json", "mock-300.json", "cards-168.json"];
  const ignored = [
    ...[...names, "release.json"].flatMap(name => [`content/electrician-309a-private/${name}`, `electrician-309a-private/${name}`, `content/electrician-309A-private/${name}`]),
    // Unzipped one level off, or under another folder name.
    ...names.flatMap(name => [name, `content/${name}`, `content/309A package/${name}`]),
    "server/private/electrician309aMockPool.json", "server/private/electrician309aCards.json",
    ...["zip", "7z", "tar", "tgz", "tar.gz"].flatMap(type => [`electrician-309a-private.${type}`, `309A package.${type}`, `content/Electrician-309A-private (1).${type}`]),
  ];
  assert.deepEqual(execFileSync("git", ["check-ignore", "--no-index", ...ignored], { cwd: root, encoding: "utf8" }).trim().split("\n"), ignored);
  // The answer-free record and the code that loads the package must stay committed.
  for (const file of ["content/electrician-309a/release.json", "scripts/electrician-309a-release.mjs", "server/electrician309aPrivate.ts"]) {
    assert.equal(spawnSync("git", ["check-ignore", "--no-index", "--quiet", file], { cwd: root }).status, 1, file);
  }
  // Paths only, to stay quick. The guard itself also reads every tracked file in the same workflow.
  const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).split("\0").filter(Boolean);
  assert.ok(tracked.length > 0);
  assert.deepEqual(tracked.flatMap(scanPrivacyPath).filter(finding => finding.category === "private-309a-content"), []);
});

test("all tracked text is scanned, CLI exits nonzero without echoing an accidental identifier", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-guard-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const email = ["customer", "made-up-provider", "com"].join(".").replace(".made", "@made");
    writeFileSync(join(root, "todo.md"), `Sample Customer: ${email}\n`);
    execFileSync("git", ["add", "todo.md"], { cwd: root });
    assert.equal(scanTrackedTree(root).scanned, 1);
    const result = spawnSync(process.execPath, [guard], { cwd: root, env: { PATH: process.env.PATH }, encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /unexpected-email/);
    assert.ok(!result.stderr.includes(email));
    assert.ok(!result.stderr.includes("Sample Customer"));
    writeFileSync(join(root, "todo.md"), "Sample Learner: learner@example.com\n");
    assert.equal(spawnSync(process.execPath, [guard], { cwd: root, env: { PATH: process.env.PATH } }).status, 0);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("staged mode checks the indexed tree, not a clean but unstaged replacement", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-index-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const email = ["customer", "made-up-provider", "com"].join(".").replace(".made", "@made");
    writeFileSync(join(root, "todo.md"), email);
    execFileSync("git", ["add", "todo.md"], { cwd: root });
    writeFileSync(join(root, "todo.md"), "Synthetic Learner: learner@example.com\n");
    assert.deepEqual(scanTrackedTree(root).findings, []);
    assert.equal(scanTrackedTree(root, { staged: true }).findings[0].category, "unexpected-email");
    const options = { cwd: root, env: { PATH: process.env.PATH }, encoding: "utf8" };
    const blocked = spawnSync(process.execPath, [guard, "--staged"], options);
    assert.equal(blocked.status, 1);
    assert.ok(!blocked.stderr.includes(email));
    execFileSync("git", ["add", "todo.md"], { cwd: root });
    writeFileSync(join(root, "todo.md"), email);
    writeFileSync(join(root, "large.txt"), "Synthetic fixture text.\n".repeat(50_000));
    execFileSync("git", ["add", "large.txt"], { cwd: root });
    const clean = spawnSync(process.execPath, [guard, "--staged"], options);
    assert.equal(clean.status, 0);
    assert.equal(JSON.parse(clean.stdout).source, "staged-index");
    assert.equal(JSON.parse(clean.stdout).scannedTrackedTextFiles, 2);
    assert.equal(scanTrackedTree(root).findings.length, 1);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("blocks the customer-case promotion code without disclosing it, and permits approved public customer names", () => {
  // Founder approval on 2026-11-10: paying municipal customers may be named on public pages.
  const organization = "Utilities Kingston";
  const reverseOrganization = "Kingston Utilities";
  const secondOrganization = "City of Winnipeg";
  const promotion = ["K", "ING", "ST", "ON", "20"].join("");
  assert.deepEqual(scanPrivacyText(`${organization}\n${reverseOrganization}\n${secondOrganization}\n`, "client/src/pages/Landing.tsx"), []);
  const text = `${organization}\n${promotion}\n`;
  const findings = scanPrivacyText(text, "scripts/example.mjs");
  assert.deepEqual(findings, [{ file: "scripts/example.mjs", category: "prohibited-case-identifier", count: 1 }]);
  assert.ok(!JSON.stringify(findings).includes(promotion));
});

test("staged privacy checks fail on prohibited case identifiers without echoing them", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-case-identifier-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const promotion = ["K", "ING", "ST", "ON", "20"].join("");
    writeFileSync(join(root, "script.mjs"), `${promotion}\n`);
    execFileSync("git", ["add", "script.mjs"], { cwd: root });
    const result = spawnSync(process.execPath, [guard, "--staged"], {
      cwd: root,
      env: { PATH: process.env.PATH },
      encoding: "utf8",
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /prohibited-case-identifier/);
    assert.ok(!result.stderr.includes(promotion));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("blocks prohibited case identifiers embedded in tracked filenames", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-case-path-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const stem = ["K", "ING", "ST", "ON", "20"].join("");
    const filename = `${stem}Recovery.mjs`;
    writeFileSync(join(root, filename), "export const fixture = true;\n");
    execFileSync("git", ["add", filename], { cwd: root });
    const findings = scanTrackedTree(root).findings;
    assert.deepEqual(findings, [{ file: "[redacted-path]", category: "prohibited-case-identifier", count: 1 }]);
    const serialized = JSON.stringify(findings);
    assert.ok(!serialized.includes(stem));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("blocks prohibited binary and symlink filenames in worktree and staged scans", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-case-nontext-path-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const stem = ["K", "ING", "ST", "ON", "20"].join("");
    const binaryFilename = `${stem}Archive.bin`;
    const symlinkFilename = `${stem}Shortcut`;
    writeFileSync(join(root, binaryFilename), Buffer.from([0, 1, 2, 3]));
    symlinkSync("safe-target", join(root, symlinkFilename));
    execFileSync("git", ["add", binaryFilename, symlinkFilename], { cwd: root });
    for (const staged of [false, true]) {
      const findings = scanTrackedTree(root, { staged }).findings;
      assert.deepEqual(findings, [
        { file: "[redacted-path]", category: "prohibited-case-identifier", count: 1 },
        { file: "[redacted-path]", category: "prohibited-case-identifier", count: 1 },
      ]);
      assert.ok(!JSON.stringify(findings).includes(stem));
    }
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("redacts every finding from a protected filename with a separate content violation", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-case-content-path-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const stem = ["K", "ING", "ST", "ON", "20"].join("");
    const filename = `${stem}Notes.txt`;
    const email = ["operator", "unapproved-mail-provider", "com"].join(".").replace(".unapproved", "@unapproved");
    writeFileSync(join(root, filename), `${email}\n`);
    execFileSync("git", ["add", filename], { cwd: root });
    for (const staged of [false, true]) {
      const findings = scanTrackedTree(root, { staged }).findings;
      assert.deepEqual(findings.map(row => row.file), ["[redacted-path]", "[redacted-path]"]);
      assert.ok(!JSON.stringify(findings).includes(stem));
      assert.ok(!JSON.stringify(findings).includes(email));
    }
    const direct = scanPrivacyText(email, filename);
    assert.deepEqual(direct.map(row => row.file), ["[redacted-path]", "[redacted-path]"]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("fails closed when an existing tracked path cannot be inspected", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-case-inaccessible-path-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const stem = ["K", "ING", "ST", "ON", "20"].join("");
    const filename = `${stem}Restricted.txt`;
    writeFileSync(join(root, filename), "Synthetic private fixture.\n");
    execFileSync("git", ["add", filename], { cwd: root });
    const deniedPath = join(root, filename);
    const inaccessibleLstat = path => {
      if (path === deniedPath) {
        const error = new Error("Synthetic permission denial");
        error.code = "EACCES";
        throw error;
      }
      return lstatSync(path);
    };
    assert.throws(
      () => scanTrackedTree(root, { lstat: inaccessibleLstat }),
      /Synthetic permission denial/
    );
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("worktree scans skip deleted tracked files while staged scans preserve the commit-bound check", () => {
  const root = mkdtempSync(join(tmpdir(), "privacy-deleted-path-"));
  try {
    execFileSync("git", ["init", "-q"], { cwd: root });
    const marker = ["K", "ING", "ST", "ON", "20"].join("");
    const filename = "retired.mjs";
    writeFileSync(join(root, filename), `${marker}\n`);
    execFileSync("git", ["add", filename], { cwd: root });
    rmSync(join(root, filename));
    assert.deepEqual(scanTrackedTree(root).findings, []);
    assert.deepEqual(scanTrackedTree(root, { staged: true }).findings, [{
      file: filename,
      category: "prohibited-case-identifier",
      count: 1,
    }]);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("demo startup gate rejects unapproved, remote, production-named and malformed targets without I/O", () => {
  for (const file of ["simulate-team-activity.ts"]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    // Evaluate only the real pre-I/O guard, never import/execute a seeder.
    const start = source.indexOf("let DEMO_TARGET");
    const end = source.indexOf(file.endsWith(".mjs") ? "const DB_URL" : "const MANAGER_EMAIL", start);
    assert.ok(start >= 0 && end > start);
    const gate = source.slice(start, end).replace("let DEMO_TARGET: URL;", "let DEMO_TARGET;");
    const check = (url, approval = "ISOLATED_DEMO_FIXTURES") => runInNewContext(gate, {
      URL, process: { env: { DATABASE_URL: url, DEMO_FIXTURE_APPROVED: approval } },
    });
    assert.doesNotThrow(() => check("mysql://root@127.0.0.1:3311/echelon_audit_privacy"));
    assert.doesNotThrow(() => check("mysql://root@localhost/echelon_demo_synthetic"));
    assert.throws(() => check("mysql://root@localhost/echelon"), /disposable/);
    assert.throws(() => check("mysql://root@fixture-db.test/echelon_demo_synthetic"), /loopback/);
    assert.throws(() => check("postgres://root@localhost/echelon_demo_synthetic"), /disposable/);
    assert.throws(() => check("mysql://root@localhost/echelon_demo_synthetic", "NOT_APPROVED"), /approval/);
    assert.throws(() => check("synthetic-malformed-input"), error => {
      assert.ok(!error.message.includes("synthetic-malformed-input"));
      return /valid disposable/.test(error.message);
    });
    if (file.endsWith(".mjs")) assert.doesNotMatch(source, /SignJWT|document\.cookie|dotenv/);
  }
});
