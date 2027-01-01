/**
 * The reserved 309A mock questions and the written 309A flashcards.
 *
 * The repository is public, so their text is never committed. The release script
 * stores each item as one row of `question_content_snapshots`, and only this file
 * reads those rows. The committed release record holds counts and hashes, no text.
 * It decides exactly which rows this build accepts.
 *
 * Nothing here runs at startup. If the rows cannot be read or do not match the
 * record, only the mock exam or the flashcards are refused.
 */
import { createHash } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import release from "../content/electrician-309a/release.json";
import { questionContentSnapshots } from "../drizzle/schema";
import { getDb } from "./db";

export const ELECTRICIAN_309A_RELEASE = release;
/** Keep these in step with scripts/electrician-309a-release.mjs, which writes the rows. */
export const electrician309aPrivateReleaseKey = (releaseKey: string) => `${releaseKey}-private`;
export const STORED = {
  mock: { bankKey: "electrician-309a-mock", first: 90_001 },
  cards: { bankKey: "electrician-309a-cards", first: 1 },
} as const;

export type Electrician309aPrivateSet = keyof typeof STORED;
export type Electrician309aStoredRow = { questionNum: number; contentHash: string; payload: string };

const RETRY_AFTER_MS = 30_000;
const TIMEOUT_MS = 20_000;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/** Check every row and the whole set before any text is parsed. Errors never include content. */
export function openElectrician309aRows(
  set: Electrician309aPrivateSet, rows: readonly Electrician309aStoredRow[],
  expected: { count: number; rowsSha256: string } = release[set],
): unknown[] {
  if (rows.length !== expected.count) throw new Error(`expected ${expected.count} rows, found ${rows.length}`);
  rows.forEach((row, index) => {
    if (row.questionNum !== STORED[set].first + index) throw new Error(`row ${index + 1} has the wrong number`);
    if (sha256(row.payload) !== row.contentHash) throw new Error(`row ${row.questionNum} does not match its hash`);
  });
  if (sha256(rows.map(row => `${row.questionNum}:${row.contentHash}`).join("\n")) !== expected.rowsSha256) {
    throw new Error("the stored rows are not the set named in the release record");
  }
  return rows.map(row => JSON.parse(row.payload) as unknown);
}

async function readRows(set: Electrician309aPrivateSet): Promise<Electrician309aStoredRow[]> {
  const db = await getDb();
  if (!db) throw new Error("the database is unavailable");
  return db.select({
    questionNum: questionContentSnapshots.questionNum,
    contentHash: questionContentSnapshots.contentHash,
    payload: questionContentSnapshots.payload,
  }).from(questionContentSnapshots)
    .where(and(
      eq(questionContentSnapshots.releaseKey, electrician309aPrivateReleaseKey(release.releaseKey)),
      eq(questionContentSnapshots.bankKey, STORED[set].bankKey),
    ))
    .orderBy(asc(questionContentSnapshots.questionNum));
}

/** A lost connection must not leave every later request waiting on the same load. */
function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("the database did not answer in time")), TIMEOUT_MS);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

/**
 * Returns a function that loads one set on first use. Requests that arrive during
 * a load share it. A valid result is kept in memory. After a failure the answer is
 * null for 30 seconds without touching the database, then the next request retries.
 */
export function electrician309aPrivateSource<T>(
  set: Electrician309aPrivateSet, parse: (items: unknown[]) => T,
): () => Promise<T | null> {
  let loaded: T | null = null;
  let pending: Promise<T | null> | null = null;
  let retryAt = 0;
  const load = async () => {
    try {
      loaded = parse(openElectrician309aRows(set, await withTimeout(readRows(set))));
    } catch (error) {
      retryAt = Date.now() + RETRY_AFTER_MS;
      console.error(`[309A] The stored ${set} set was not loaded: ${error instanceof Error ? error.message : "unknown error"}`);
    } finally {
      pending = null;
    }
    return loaded;
  };
  return async () => {
    if (loaded) return loaded;
    if (pending) return pending;
    if (Date.now() < retryAt) return null;
    return pending = load();
  };
}
