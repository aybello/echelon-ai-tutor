/**
 * Course text that is sold and therefore never committed to this public repository.
 *
 * A release script stores each reserved mock question and written flashcard as one
 * row of `question_content_snapshots`, and only this file reads those rows. The
 * committed release record holds counts and hashes, no text. It decides exactly
 * which rows this build accepts.
 *
 * Nothing here runs at startup. If the rows cannot be read or do not match the
 * record, only that course's mock exam or flashcards are refused.
 */
import { createHash } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { questionContentSnapshots } from "../drizzle/schema";
import { getDb } from "./db";

export type PrivateSet = "mock" | "cards";
export type StoredRow = { questionNum: number; contentHash: string; payload: string };
type SetRecord = { count: number; rowsSha256: string };
export type PrivateCourse = {
  /** Name used in log lines. */
  label: string;
  release: { releaseKey: string } & Record<PrivateSet, SetRecord>;
  /** Keep these in step with the course's release script, which writes the rows. */
  stored: Record<PrivateSet, { bankKey: string; first: number }>;
};

const RETRY_AFTER_MS = 30_000;
const TIMEOUT_MS = 20_000;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const privateReleaseKey = (releaseKey: string) => `${releaseKey}-private`;

/** A lost connection must not leave every later request waiting on the same load. */
function withTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("the database did not answer in time")), TIMEOUT_MS);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}

export function privateCourseContent({ label, release, stored }: PrivateCourse) {
  /** Check every row and the whole set before any text is parsed. Errors never include content. */
  function openRows(set: PrivateSet, rows: readonly StoredRow[], expected: SetRecord = release[set]): unknown[] {
    if (rows.length !== expected.count) throw new Error(`expected ${expected.count} rows, found ${rows.length}`);
    rows.forEach((row, index) => {
      if (row.questionNum !== stored[set].first + index) throw new Error(`row ${index + 1} has the wrong number`);
      if (sha256(row.payload) !== row.contentHash) throw new Error(`row ${row.questionNum} does not match its hash`);
    });
    if (sha256(rows.map(row => `${row.questionNum}:${row.contentHash}`).join("\n")) !== expected.rowsSha256) {
      throw new Error("the stored rows are not the set named in the release record");
    }
    return rows.map(row => JSON.parse(row.payload) as unknown);
  }

  async function readRows(set: PrivateSet): Promise<StoredRow[]> {
    const db = await getDb();
    if (!db) throw new Error("the database is unavailable");
    return db.select({
      questionNum: questionContentSnapshots.questionNum,
      contentHash: questionContentSnapshots.contentHash,
      payload: questionContentSnapshots.payload,
    }).from(questionContentSnapshots)
      .where(and(
        eq(questionContentSnapshots.releaseKey, privateReleaseKey(release.releaseKey)),
        eq(questionContentSnapshots.bankKey, stored[set].bankKey),
      ))
      .orderBy(asc(questionContentSnapshots.questionNum));
  }

  /**
   * Returns a function that loads one set on first use. Requests that arrive during
   * a load share it. A valid result is kept in memory. After a failure the answer is
   * null for 30 seconds without touching the database, then the next request retries.
   */
  function source<T>(set: PrivateSet, parse: (items: unknown[]) => T): () => Promise<T | null> {
    let loaded: T | null = null;
    let pending: Promise<T | null> | null = null;
    let retryAt = 0;
    const load = async () => {
      try {
        loaded = parse(openRows(set, await withTimeout(readRows(set))));
      } catch (error) {
        retryAt = Date.now() + RETRY_AFTER_MS;
        console.error(`[${label}] The stored ${set} set was not loaded: ${error instanceof Error ? error.message : "unknown error"}`);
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

  return { openRows, source };
}
