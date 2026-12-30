import { describe, expect, it } from "vitest";
import { generalApiWaitMs, observeGeneralApiWindow, type GeneralApiWindows } from "../e2e/helpers/generalApiBudget";

const start = Date.parse("2026-12-30T04:09:00Z");
const headers = (limit: number, remaining: number, reset: number, time = start) => ({
  "ratelimit-limit": String(limit), "ratelimit-remaining": String(remaining),
  "ratelimit-reset": String(reset), date: new Date(time).toUTCString(),
});
const observe = (windows: GeneralApiWindows, remaining: number, reset: number, now = start) =>
  observeGeneralApiWindow(windows, headers(300, remaining, reset, now), now, now);

describe("real API window pacing with live background activity", () => {
  it("waits before an action leaves too little budget for the observed five-second heartbeats", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 22, 43);
    // The old 15-request threshold admitted this burst, leaving seven for nine
    // live heartbeat ticks. Waiting only afterward cannot avoid those 429s.
    expect(22 >= 15).toBe(true);
    expect(22 - 15 - Math.ceil(43 / 5)).toBeLessThan(0);
    expect(generalApiWaitMs(windows, 15, 0, start)).toBe(44_000);
    let available = 22;
    for (let time = 5000; time <= 43_000; time += 5000) expect(--available).toBeGreaterThanOrEqual(0);
  });

  it("detects the exact six-left, 43-second failed CI wait without manufacturing allowance", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 6, 43);
    expect(generalApiWaitMs(windows, 15, 0, start)).toBe(44_000);
    observe(windows, 5, 39, start + 5000);
    expect(windows.get(300)?.remaining).toBe(5);
  });

  it("reserves requests still awaiting headers in addition to the next action and heartbeat traffic", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 20, 9);
    expect(generalApiWaitMs(windows, 15, 0, start)).toBe(0);
    expect(generalApiWaitMs(windows, 15, 2, start)).toBe(10_000);
  });

  it("never replenishes the learner window with a guest or restricted-policy response", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 22, 43);
    observeGeneralApiWindow(windows, headers(400, 399, 60), start, start);
    observeGeneralApiWindow(windows, headers(60, 59, 60), start, start);
    expect(windows.size).toBe(2);
    expect(windows.get(300)?.remaining).toBe(22);
    expect(generalApiWaitMs(windows, 15, 0, start)).toBe(44_000);
  });

  it("does not increase a same-window balance when responses arrive out of order", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 22, 43);
    observeGeneralApiWindow(windows, headers(300, 25, 43), start + 1000, start);
    expect(windows.get(300)?.remaining).toBe(22);
    expect(windows.get(300)?.endsAt).toBe(start + 44_000);
  });

  it("does not treat delayed handler completion and response-time Date as a fresh window", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 20, 50, start + 10_000);
    // Admission at T+1 captured reset59/remaining250; Node sends Date at T+14.
    observeGeneralApiWindow(windows, headers(300, 250, 59, start + 14_000), start + 14_000, start + 1000);
    expect(windows.get(300)).toEqual({ remaining: 20, endsAt: start + 61_000 });
    expect(generalApiWaitMs(windows, 15, 0, start + 14_000)).toBe(47_000);
  });

  it("accepts normal lower balances after a slow first response overstated the deadline", () => {
    const windows: GeneralApiWindows = new Map();
    observeGeneralApiWindow(windows, headers(300, 250, 59, start + 14_000), start + 14_000, start + 1000);
    expect(windows.get(300)).toEqual({ remaining: 250, endsAt: start + 74_000 });
    observe(windows, 20, 45, start + 15_000);
    expect(windows.get(300)).toEqual({ remaining: 20, endsAt: start + 74_000 });
    expect(generalApiWaitMs(windows, 15, 0, start + 15_000)).toBe(59_000);
  });

  it("does not revive an expired window from a request that began before its deadline", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 20, 50, start + 10_000);
    observeGeneralApiWindow(windows, headers(300, 250, 59, start + 80_000), start + 80_000, start + 1000);
    expect(windows.get(300)).toEqual({ remaining: 20, endsAt: start + 61_000 });
    // An actually fresh request, not the response arrival time, allows rollover.
    observeGeneralApiWindow(windows, headers(300, 298, 40, start + 81_000), start + 81_000, start + 80_000);
    expect(windows.get(300)).toEqual({ remaining: 298, endsAt: start + 122_000, requestsFrom: start + 61_000 });
  });

  it("keeps actual post-reset heartbeat use instead of blindly restoring the full limit", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 22, 43);
    observe(windows, 299, 60, start + 44_000);
    expect(windows.get(300)?.remaining).toBe(299);
    expect(generalApiWaitMs(windows, 15, 0, start + 44_250)).toBe(0);
    // A delayed response from the retired window must not debit the new one.
    observeGeneralApiWindow(windows, headers(300, 1, 1, start + 42_000), start + 44_500, start + 42_000);
    expect(windows.get(300)?.remaining).toBe(299);
  });

  it("does not reset a nearly expired window just because local wall time advanced", () => {
    const windows: GeneralApiWindows = new Map();
    observe(windows, 2, 1);
    expect(generalApiWaitMs(windows, 1, 0, start + 500)).toBe(1500);
    expect(generalApiWaitMs(windows, 1, 0, start + 2000)).toBe(0);
    expect(windows.get(300)?.remaining).toBe(2);
  });

  it("ignores missing and invalid general-policy headers", () => {
    const windows: GeneralApiWindows = new Map();
    for (const value of [{}, headers(300, -1, 60), headers(300, 301, 60), headers(300, 10, 0)]) {
      observeGeneralApiWindow(windows, value, start, start);
    }
    expect(windows.size).toBe(0);
  });

  it("can conservatively account for a response without an HTTP Date header", () => {
    const windows: GeneralApiWindows = new Map();
    observeGeneralApiWindow(windows, { "ratelimit-limit": "300", "ratelimit-remaining": "22", "ratelimit-reset": "43" }, start, start);
    expect(generalApiWaitMs(windows, 15, 0, start)).toBe(44_000);
  });
});
