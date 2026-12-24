import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { municipalSelection } from "@shared/municipalMock";
import { regionalMockState, usMockFormat } from "@shared/usMockFormat";
import { matchedUSCourses, US_STATE_CONFIGS } from "@shared/usExamRouting";
import { loadStudyPaths, pathHref, pathMock, pathPractice, readPath, returnToPath, studyBank } from "./usStudyPaths";
import ohio from "./usStudyPaths/oh";
import illinois from "./usStudyPaths/il";
import carolina from "./usStudyPaths/nc";

const url = (href: string) => new URL(href, "https://example.test");

it("round trips every lesson against its own original bank, module and state", async () => {
  const courses = { ...ohio, ...illinois, ...carolina };
  const examples = new Set<string>();
  const plans = new Set<string>();
  const mockLinks = new Set<string>();
  expect(Object.keys(courses)).toHaveLength(11);
  for (const [key, data] of Object.entries(courses)) {
    const bank = studyBank(key)!;
    const paths = await loadStudyPaths(key);
    expect(paths).toEqual(data);
    const rows: { module: string }[] = JSON.parse(readFileSync("content/us-banks/" + key + "/questions/bank-250.json", "utf8"));
    const modules = new Set(rows.map(row => row.module));
    for (const path of paths) {
      expect(path.id).toMatch(/^[a-z0-9-]+$/);
      plans.add(key + "/" + path.id);
      expect(new URL(path.source.url).protocol).toBe("https:");
      expect(path.steps.length).toBeGreaterThanOrEqual(3);
      expect(new Set(path.steps.map(s => s.module)).size).toBe(path.steps.length);
      for (const [index, step] of path.steps.entries()) {
        expect(modules.has(step.module), key + ": " + step.module).toBe(true);
        expect(step.solution.length).toBeGreaterThan(30);
        examples.add(step.example);
        const link = pathHref(key, path.id, index + 1)!;
        expect(readPath(key, url(link).search, paths)).toEqual({ path, index });
        const focus = url(pathPractice(key, path, index)!);
        expect(focus.pathname).toBe("/us/practice/" + key);
        expect(focus.searchParams.get("module")).toBe(step.module);
        expect(focus.searchParams.get("state")).toBe(bank.stateCode);
        expect(returnToPath(key, focus.search)).toBe(link);
      }
      const mock = pathMock(key, path);
      if (!mock) {
        expect(bank.stateCode === "OH" ? path.id.endsWith("-iv") : key !== "nc-water-treatment").toBe(true);
        continue;
      }
      mockLinks.add(mock.href);
      const target = url(mock.href);
      expect(target.pathname).toBe("/us/mock/" + key);
      const grade = municipalSelection(key, target.searchParams);
      if (!grade || grade === "invalid" || grade === "A" || grade === "B") throw new Error(mock.href);
      expect(usMockFormat(key, bank.stateCode, undefined, grade)?.count).toBe(mock.count);
    }
  }
  expect(plans.size).toBe(42);
  expect(examples.size).toBe(135);
  expect(mockLinks.size).toBe(19);
});

it("keeps ambiguous, malformed and cross-state bookmarks outside the lesson", async () => {
  const key = "oh-water-treatment";
  const paths = await loadStudyPaths(key);
  const link = url(pathHref(key, "supply-ii", 2)!).search;
  for (const suffix of ["&country=US", "&state=OH", "&step=2", "&grade=OH-I", "&module=Safety", "&studyPath=supply-i", "&province=ON", "&topic=abc"]) {
    expect(readPath(key, link + suffix, paths)).toBeUndefined();
  }
  for (const value of ["0", "4", "-1", "1.1", "01", "1x", ""]) {
    expect(readPath(key, link.replace("step=2", "step=" + value), paths)).toBeUndefined();
  }
  expect(readPath(key, link.replace("state=OH", "state=IL"), paths)).toBeUndefined();
  expect(readPath(key, link.replace("supply-ii", "distribution-i"), paths)).toBeUndefined();
  expect(returnToPath(key, "?fromStudyPath=//example.test&step=2&country=US&state=OH")).toBe(pathHref(key));
  for (const other of ["fl-water-treatment", "wpi-class2-water", "oit", "unknown"]) {
    expect(pathHref(other)).toBeUndefined();
    expect(await loadStudyPaths(other)).toEqual([]);
  }
});

it("scopes Ohio's shared format to five approved water routes without affecting other contexts", () => {
  const routes = matchedUSCourses(US_STATE_CONFIGS.OH).map(course => course.courseKey);
  const shared = routes.filter(key => regionalMockState(key, "OH"));
  expect(shared.sort()).toEqual(["us-class1-water", "us-class1-water-dist", "wpi-class2-water", "wpi-class2-water-dist", "wpi-class3-water"]);
  for (const key of shared) {
    expect(usMockFormat(key, "OH")).toMatchObject({ count: 110, scoredCount: 100, duration: 10800, pretestState: "OH" });
    expect(usMockFormat(key)).toBeUndefined();
  }
  expect(usMockFormat("oh-water-distribution", "OH", undefined, "OH-A")).toBeUndefined();
  expect(usMockFormat("oh-water-treatment", "IL", undefined, "OH-I")).toBeUndefined();
  expect(usMockFormat("oh-water-treatment", "OH")).toBeUndefined();
});
