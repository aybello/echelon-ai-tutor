/**
 * A retry of missed questions holds at most this many (useQuizSession asks the
 * server for that limit). Once a learner has that many, the number on screen
 * is the size of the retry and not their total, so the wording says "latest".
 */
export const MISSED_RETRY_LIMIT = 50;

export const retryMistakeKey = (count: number) =>
  count >= MISSED_RETRY_LIMIT ? "practice.retryMistakeLatest" : count === 1 ? "practice.retryMistakeOne" : "practice.retryMistakeMany";

export const railMissedKey = (count: number) =>
  count >= MISSED_RETRY_LIMIT ? "rail.missedLatest" : count === 1 ? "rail.missedOne" : "rail.missedMany";
