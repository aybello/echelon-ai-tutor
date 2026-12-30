export type GeneralApiWindow = { remaining: number; endsAt: number; requestsFrom?: number };
export type GeneralApiWindows = Map<number, GeneralApiWindow>;

/** Test-only accounting. The signed-in learner and signed-out address have
 * separate real windows; neither one can replenish the other. */
export function observeGeneralApiWindow(
  windows: GeneralApiWindows,
  headers: Record<string, string>,
  now: number,
  requestStartedAt: number,
) {
  const limit = Number(headers["ratelimit-limit"]);
  const remaining = Number(headers["ratelimit-remaining"]);
  const resetSeconds = Number(headers["ratelimit-reset"]);
  if ((limit !== 300 && limit !== 400) || !Number.isFinite(remaining) ||
      remaining < 0 || remaining > limit || !Number.isFinite(resetSeconds) || resetSeconds <= 0) return;
  // Date is generated on response, but the limiter captures reset on admission.
  // Their sum is a conservative deadline, not proof of a new window. Add one
  // second for header rounding and never move an observed deadline later.
  const serverTime = Date.parse(headers.date);
  const endsAt = (Number.isFinite(serverTime) ? serverTime : now) + resetSeconds * 1000 + 1000;
  const previous = windows.get(limit);
  // Only a request that began after our conservative deadline can establish
  // a fresh allowance. A slow old request cannot revive an expired window.
  if (!previous || requestStartedAt >= previous.endsAt) {
    windows.set(limit, previous ? { remaining, endsAt, requestsFrom: previous.endsAt } : { remaining, endsAt });
  } else if (now < previous.endsAt && (previous.requestsFrom === undefined || requestStartedAt >= previous.requestsFrom)) {
    // A slow first response can overstate its deadline. Later lower balances
    // still count, even when their normal response Date implies an earlier end.
    // Only requests predating the last proven rollover are retired.
    windows.set(limit, { ...previous, remaining: Math.min(previous.remaining, remaining) });
  }
}

export function generalApiWaitMs(windows: GeneralApiWindows, headroom: number, inFlight: number, now: number) {
  let wait = 0;
  for (const { remaining, endsAt } of windows.values()) {
    const duration = Math.max(0, endsAt - now);
    if (!duration) continue;
    // Training stays live while automation waits. Allow two real flush/drain
    // requests per five-second tick, plus every request whose headers are pending.
    const backgroundReserve = 2 * Math.ceil(duration / 5000);
    if (remaining < headroom + inFlight + backgroundReserve) wait = Math.max(wait, duration);
  }
  return wait;
}
