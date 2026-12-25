import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { US_STATE_CONFIGS } from "@shared/usExamRouting";
import { mockCourses } from "@/lib/usMockFinder";
import { nextUSExamChange, watchUSExamChange } from "./useUSExamSchedule";

const cutoff = Date.parse("2027-01-01T00:00:00-06:00");

describe("scheduled US exam discovery", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: cutoff - 1 });
    vi.stubGlobal("window", Object.assign(new EventTarget(), { setTimeout, clearTimeout }));
    vi.stubGlobal("document", new EventTarget());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("updates all Missouri streams at midnight Central without replacing local practice", () => {
    const read = () => US_STATE_CONFIGS.MO.programs.map(({ stream }) =>
      mockCourses(US_STATE_CONFIGS.MO, stream));
    const before = read();
    expect(before.every(courses => courses.length === 1)).toBe(true);
    expect(nextUSExamChange("*")).toBe(cutoff);
    expect(nextUSExamChange("MO")).toBe(cutoff);
    expect(nextUSExamChange(undefined)).toBeUndefined();
    let after = before;
    const refresh = vi.fn(() => { after = read(); });
    watchUSExamChange(nextUSExamChange("MO")!, refresh);
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(refresh).toHaveBeenCalledOnce();
    for (const [index, courses] of before.entries()) expect(after[index]).toContainEqual(courses[0]);
    const added = after.flat().filter(course => !course.key.startsWith("mo-"));
    expect(added).toHaveLength(11);
    expect(added.filter(course => course.key.endsWith("-dist")).map(course => course.key)).toEqual([
      "wpi-class2-water-dist", "wpi-class3-water-dist", "wpi-class4-water-dist",
    ]);
    const collection = US_STATE_CONFIGS.MO.programs.findIndex(program => program.stream === "wastewater-collection");
    expect(after[collection]).toEqual(before[collection]);
    expect(added.every(course => course.choices[0].parts[0].questions === 110 &&
      course.choices[0].parts[0].unscored === 10)).toBe(true);
    expect(nextUSExamChange("MO")).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["pageshow", "visibilitychange", "focus"])("catches up just once after %s", event => {
    const refresh = vi.fn();
    watchUSExamChange(cutoff, refresh);
    const target = event === "visibilitychange" ? document : window;
    target.dispatchEvent(new Event(event));
    expect(refresh).not.toHaveBeenCalled();
    vi.setSystemTime(cutoff + 60_000);
    target.dispatchEvent(new Event(event));
    target.dispatchEvent(new Event(event));
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("handles long waits without overflowing browser timers and cleans up on navigation", () => {
    vi.setSystemTime(cutoff - 30 * 86_400_000);
    const refresh = vi.fn();
    const stop = watchUSExamChange(cutoff, refresh);
    vi.advanceTimersByTime(30 * 86_400_000 - 1);
    expect(refresh).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(1);
    stop();
    vi.advanceTimersByTime(1);
    window.dispatchEvent(new Event("pageshow"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
