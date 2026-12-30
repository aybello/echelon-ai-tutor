/**
 * The most missed questions the server counts for the practice screen
 * (useQuizSession asks for this limit). At the limit there may be more, and
 * the retry draws from all of them in no set order, so the wording says
 * "50 or more" and promises neither a total nor which ones come up.
 */
export const MISSED_RETRY_LIMIT = 50;

export const retryMistakeKey = (count: number) =>
  count >= MISSED_RETRY_LIMIT ? "practice.retryMistakeAtLeast" : count === 1 ? "practice.retryMistakeOne" : "practice.retryMistakeMany";

export const railMissedKey = (count: number) =>
  count >= MISSED_RETRY_LIMIT ? "rail.missedAtLeast" : count === 1 ? "rail.missedOne" : "rail.missedMany";
