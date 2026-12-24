/**
 * Guards the US state bank deep-game packages: every us-state bank that
 * has a game package must (a) validate against the strict DeepCoursePackage schema
 * with its own courseKey, and (b) cover all five game modes (the four task modes
 * plus an exam-escape-room mission).
 */
import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { getAllCourses } from "../../shared/courseRegistry";
import { deepContentCourseKeys } from "../../shared/deepGames";
import { validateDeepCoursePackage } from "./schema";

const root = process.cwd();
const usGameBanks = getAllCourses()
  .filter(c => c.examFamily === "us-state"
    && (deepContentCourseKeys as readonly string[]).includes(c.courseKey)
    && existsSync(join(root, "content", "game-content", c.courseKey, "package-1.json")))
  .map(c => c.courseKey);

describe("US deep-game packages", () => {
  it("has game packages for the US bank fleet", () => {
    expect(usGameBanks.length).toBe(139); // every US state bank, including the December 24 California grades and Florida classes
  });

  it.each(usGameBanks)("%s validates and covers all 5 modes", (courseKey) => {
    const pkg = JSON.parse(readFileSync(join(root, "content", "game-content", courseKey, "package-1.json"), "utf8"));
    expect(pkg.courseKey).toBe(courseKey);
    const validated = validateDeepCoursePackage(pkg, courseKey);
    const taskModes = new Set(validated.tasks.map((t: any) => t.mode));
    expect(taskModes.has("calculation-ladder")).toBe(true);
    expect(taskModes.has("build-process")).toBe(true);
    expect(taskModes.has("find-calculation-error")).toBe(true);
    expect(taskModes.has("evidence-detective")).toBe(true);
    expect(validated.missions.length).toBeGreaterThanOrEqual(1);
    expect(validated.missions.every((m: any) => m.mode === "exam-escape-room")).toBe(true);
    expect(validated.tasks.every((t: any) => t.level === "class1")).toBe(true);
  });
});
