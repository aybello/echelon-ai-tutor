// One reviewed state at a time. The default and review modes in
// us-practice-extensions.mjs are offline. This script has no bulk or default write.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { addendaRelease } from "./lib/addendaRelease.mjs";
import { activeScriptConnection } from "./lib/activeScriptConnection.mjs";
import {
  COLUMNS,
  digest,
  mapRow,
  projectStored,
} from "./lib/pennsylvaniaRelease.mjs";
import { buildState, codes } from "./us-practice-extensions.mjs";

const readEdits = path =>
  JSON.parse(
    readFileSync(
      new URL("../content/" + path + ".json", import.meta.url),
      "utf8"
    )
  );
const corrections = ["ny-operator", "us-reference", "nm-water"].flatMap(
  group => {
    const path = group + "-review-2026-12/";
    return [
      ...readEdits(path + "corrections"),
      ...(group === "nm-water" ? [] : readEdits(path + "clarifications")),
    ];
  }
);

// The reviewed December corrections have their own workflow. They must
// already be present in the relevant banks. Never reinsert or undo them.
export function requiredRows(course) {
  const rows = course.baseline.map(mapRow);
  for (const edit of corrections.filter(item => item.bankKey === course.key)) {
    const row = rows[edit.questionNum - 1];
    for (const [field, value] of Object.entries(edit.expected)) {
      const actual =
        ["steps", "options"].includes(field) && row[field] !== null
          ? JSON.parse(row[field])
          : row[field];
      assert.deepEqual(
        actual,
        value,
        course.key +
          " expected correction source changed at " +
          edit.questionNum
      );
    }
    for (const [field, value] of Object.entries(edit.set)) {
      row[field] = Array.isArray(value) ? JSON.stringify(value) : value;
    }
  }
  return rows;
}

function engine(pkg, actor) {
  return addendaRelease({
    state: "US practice " + pkg.releaseKey,
    RELEASE_KEY: pkg.releaseKey,
    ACTOR: actor,
    BANK_COUNT: pkg.banks.length,
  });
}

export function inspect(bundle, snapshot) {
  const { pkg, courses } = bundle;
  const result = engine(pkg).plan(pkg, snapshot);
  const problems = [...result.problems];
  for (const course of courses) {
    const rows = snapshot.questions.filter(row => row.bankKey === course.key);
    const before = requiredRows(course);
    const byNumber = new Map(rows.map(row => [row.questionNum, row]));
    const info = snapshot.meta.filter(row => row.bankKey === course.key);
    if (info.length !== 1 || Number(info[0].totalQuestions) !== rows.length)
      problems.push(course.key + " inventory drift");
    if (
      rows.some(row => !["approved", "unreviewed"].includes(row.reviewStatus))
    )
      problems.push(course.key + " held content");
    for (const expected of before) {
      const row = byNumber.get(expected.questionNum);
      if (!row || digest(projectStored(row)) !== digest(expected)) {
        problems.push(
          course.key +
            " baseline or December correction mismatch at " +
            expected.questionNum
        );
        break;
      }
    }
    if (result.state === "already-published") {
      const receipts = snapshot.receipts.filter(
        row => row.bankKey === course.key
      );
      const index = new Map(receipts.map(item => [item.questionNum, item]));
      if (index.size !== course.added.length)
        problems.push(course.key + " receipt count mismatch");
      for (const [i, item] of course.added.entries()) {
        const proof = index.get(item.questionNum);
        const row = byNumber.get(item.questionNum);
        const payload = proof && JSON.parse(proof.payload);
        if (
          !proof ||
          proof.questionId !== row?.id ||
          digest(payload) !== proof.contentHash ||
          payload.packageSha256 !== pkg.packageSha256 ||
          payload.sourceItemId !== course.provenance[i] ||
          payload.inserted?.id !== row.id ||
          digest(projectStored(payload.inserted)) !== digest(projectStored(row))
        ) {
          problems.push(
            course.key + " receipt mismatch at " + item.questionNum
          );
          break;
        }
      }
    }
  }
  return {
    ...result,
    problems,
    state: problems.length ? "blocked" : result.state,
  };
}

async function read(connection, bundle, lock = false) {
  const { pkg } = bundle;
  const keys = pkg.banks.map(b => b.key);
  const filter =
    " WHERE bankKey IN (" +
    keys.map(() => "?").join(",") +
    ") ORDER BY bankKey";
  const suffix = lock ? " FOR UPDATE" : "";
  const columns = COLUMNS.map(name => "`" + name + "`").join(",");
  const [questions] = await connection.execute(
    "SELECT id," +
      columns +
      ",reviewStatus FROM questions" +
      filter +
      ",questionNum" +
      suffix,
    keys
  );
  const [meta] = await connection.execute(
    "SELECT * FROM question_bank_meta" + filter + suffix,
    keys
  );
  const [receipts] = await connection.execute(
    "SELECT questionId,bankKey,questionNum,contentHash,payload FROM question_content_snapshots WHERE releaseKey=? ORDER BY bankKey,questionNum" +
      suffix,
    [pkg.releaseKey]
  );
  return inspect(bundle, { questions, meta, receipts });
}

export function approval({ pkg }, targetSha256, env) {
  assert(
    env.CONFIRM_REVIEWED_US_PACKAGE === pkg.packageSha256 &&
      env.CONFIRM_US_TARGET === targetSha256,
    "Missing reviewed package or target confirmation"
  );
  const actor = env.US_REVIEWER_ID;
  assert(
    /^[a-z0-9][a-z0-9._-]{1,47}$/i.test(actor ?? ""),
    "Provide the actual reviewer ID"
  );
  return "reviewed:" + actor;
}

// Reuse the same transaction, receipts, ID-preservation and unrelated-bank
// checks as the other US additions. Run stricter state checks under those
// locks and verify the proof of each newly inserted question before commit.
export async function publish(connection, bundle, targetSha256, env) {
  const actor = approval(bundle, targetSha256, env);
  const { pkg } = bundle;
  const guarded = {
    execute: connection.execute.bind(connection),
    rollback: connection.rollback.bind(connection),
    async beginTransaction() {
      await connection.beginTransaction();
      try {
        const check = await read(connection, bundle, true);
        assert(
          check.state !== "blocked",
          check.problems.slice(0, 5).join(", ")
        );
      } catch (e) {
        await connection.rollback();
        throw e;
      }
    },
    async commit() {
      const check = await read(connection, bundle, true);
      assert.equal(
        check.state,
        "already-published",
        "Receipt or content check failed before commit"
      );
      await connection.commit();
    },
  };
  return engine(pkg, actor).publish(guarded, pkg);
}

async function main(args) {
  const [code, mode] = args;
  assert(
    args.length === 2 &&
      codes.includes(code) &&
      ["preflight", "verify", "publish"].includes(mode),
    "Expected a single group code and preflight, verify or publish"
  );
  const bundle = buildState(code),
    { pkg } = bundle;
  const target = activeScriptConnection();
  assert(
    target.external &&
      target.options.ssl?.rejectUnauthorized === true &&
      target.options.ssl.verifyIdentity === true,
    "Verified external TLS required"
  );
  const { host, port, database } = target.options;
  const targetSha256 = digest({ host, port, database });
  if (mode === "publish") approval(bundle, targetSha256, process.env);
  const { default: mysql } = await import("mysql2/promise");
  const connection = await mysql.createConnection({
    ...target.options,
    timezone: "Z",
    multipleStatements: false,
  });
  try {
    const summary = {
      code,
      mode,
      targetSha256,
      packageSha256: pkg.packageSha256,
    };
    if (mode === "publish") {
      console.log(
        JSON.stringify(
          {
            ...summary,
            ...(await publish(connection, bundle, targetSha256, process.env)),
          },
          null,
          2
        )
      );
      return;
    }
    await connection.query(
      "START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY"
    );
    const report = await read(connection, bundle);
    await connection.rollback();
    console.log(JSON.stringify({ ...summary, ...report }, null, 2));
    if (report.state !== (mode === "verify" ? "already-published" : "ready"))
      process.exitCode = 1;
  } finally {
    await connection.end();
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  main(process.argv.slice(2)).catch(error => {
    console.error("State release stopped", error.code ?? error.name);
    process.exitCode = 1;
  });
