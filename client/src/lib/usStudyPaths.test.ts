import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { municipalSelection } from "@shared/municipalMock";
import { regionalMockState, usMockFormat } from "@shared/usMockFormat";
import { matchedUSCourses, US_STATE_CONFIGS } from "@shared/usExamRouting";
import { loadStudyPaths, pathHref, pathMock, pathPractice, practiceMockHref, readPath, returnToPath, studyBank } from "./usStudyPaths";
import distribution from "./usStudyPaths/distributionCentral";
import collection from "./usStudyPaths/collectionCentral";
import treatment from "./usStudyPaths/waterCentral";
import wastewater from "./usStudyPaths/wastewaterCentral";
import distributionMsVtNd from "./usStudyPaths/distributionMsVtNd";
import collectionMsVtNd from "./usStudyPaths/collectionMsVtNd";
import waterMsVtNd from "./usStudyPaths/waterMsVtNd";
import wastewaterMsVtNd from "./usStudyPaths/wastewaterMsVtNd";
import indiana from "./usStudyPaths/in";
import michigan from "./usStudyPaths/mi";
import wisconsin from "./usStudyPaths/wi";
import waterPaKyLa from "./usStudyPaths/waterPaKyLa";
import wastewaterPaKyLa from "./usStudyPaths/wastewaterPaKyLa";
import collectionPaKyLa from "./usStudyPaths/collectionPaKyLa";
import distributionPa from "./usStudyPaths/distributionPa";
import distributionKyLa from "./usStudyPaths/distributionKyLa";
import waterRemaining from "./usStudyPaths/waterRemaining";
import wastewaterRemaining from "./usStudyPaths/wastewaterRemaining";
import collectionRemaining from "./usStudyPaths/collectionRemaining";
import abcOperations from "./usStudyPaths/abcOperations";
import { waterPracticeRoutes } from "@shared/usWaterPractice";
import waterDeNeWv from "./usStudyPaths/waterDeNeWv";
import wastewaterDeNeWv from "./usStudyPaths/wastewaterDeNeWv";
import distributionDe from "./usStudyPaths/distributionDe";
import distributionNeWv from "./usStudyPaths/distributionNeWv";
import waterNmOkUt from "./usStudyPaths/waterNmOkUt";
import collectionNmOkUt from "./usStudyPaths/collectionNmOkUt";
import wastewaterNmOkUt from "./usStudyPaths/wastewaterNmOkUt";
import distributionNm from "./usStudyPaths/distributionNm";
import distributionOk from "./usStudyPaths/distributionOk";
import distributionUt from "./usStudyPaths/distributionUt";
import ohio from "./usStudyPaths/oh";
import illinois from "./usStudyPaths/il";
import carolina from "./usStudyPaths/nc";

const url = (href: string) => new URL(href, "https://example.test");

it("round trips every lesson against its own original bank, module and state", async () => {
  const courses = { ...ohio, ...illinois, ...carolina, ...indiana, ...michigan, ...wisconsin,
    ...waterRemaining, ...wastewaterRemaining, ...collectionRemaining, ...abcOperations,
    ...waterDeNeWv, ...wastewaterDeNeWv, ...distributionDe, ...distributionNeWv,
    ...waterNmOkUt, ...collectionNmOkUt, ...wastewaterNmOkUt, ...distributionNm, ...distributionOk, ...distributionUt,
    ...waterPaKyLa, ...wastewaterPaKyLa, ...collectionPaKyLa, ...distributionPa, ...distributionKyLa,
    ...distribution, ...collection, ...treatment, ...wastewater,
    ...distributionMsVtNd, ...collectionMsVtNd, ...waterMsVtNd, ...wastewaterMsVtNd };
  const examples = new Set<string>();
  const plans = new Set<string>();
  const mockLinks = new Set<string>();
  expect(Object.keys(courses)).toHaveLength(91);
  for (const [key, data] of Object.entries(courses)) {
    const bank = studyBank(key)!;
    const paths = await loadStudyPaths(key);
    expect(paths).toEqual(data);
    const dir = "content/us-banks/" + key + "/";
    const { file } = JSON.parse(readFileSync(dir + "manifest.json", "utf8"));
    const rows: { module: string }[] = JSON.parse(readFileSync(dir + file, "utf8"));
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
        expect(focus.searchParams.get("state")).toBe(bank.stateCode === "US" ? null : bank.stateCode);
        expect(returnToPath(key, focus.search)).toBe(link);
        expect(practiceMockHref(key, focus.search)).toBe(pathMock(key,path)?.href);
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
      if (bank.stateCode === "WI" || bank.stateCode === "OK") {
        expect(grade).toBeUndefined();
        expect(mock.count).toBe(usMockFormat(key)?.count);
        continue;
      }
      if (grade === "A" || grade === "B") {
        expect(key).toBe("mi-wastewater-treatment");
        expect(grade).toBe(path.id.toUpperCase());
        expect(mock.written).toBe(true);
        expect(mock.count).toBeUndefined();
        continue;
      }
      if (!grade || grade === "invalid" || grade === "T5") throw new Error(mock.href);
      expect(usMockFormat(key, bank.stateCode, undefined, grade)?.count).toBe(mock.count);
    }
  }
  expect(plans.size).toBe(328);
  expect(examples.size).toBe(1061);
  expect(mockLinks.size).toBe(49);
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

it("keeps similarly named study paths on their own mock route", () => {
  expect(pathMock("oh-water-treatment", {id:"distribution-i"})).toBeUndefined();
  expect(pathMock("in-wastewater-treatment", {id:"iv"})?.href).toContain("grade=IN-IV");
  expect(pathMock("in-wastewater-treatment", {id:"i-sp"})?.href).toContain("grade=I-SP");
  expect(pathMock("mi-water-treatment", {id:"d-1"})).toBeUndefined();
  expect(pathMock("wi-water-distribution", {id:"subclass-s"})).toBeUndefined();
  const key = "mi-wastewater-treatment";
  const search = "?country=US&state=MI&module=Safety&fromStudyPath=a&step=1";
  expect(practiceMockHref(key, search)).toBe("/us/mock/" + key + "?country=US&state=MI&grade=A");
  for (const suffix of ["&state=IN", "&grade=B", "&module=Other", "&fromStudyPath=b", "&step=2"]) {
    expect(practiceMockHref(key, search + suffix)).toBeUndefined();
  }
});

it("preserves only catalogue-approved state contexts for shared water chapters", async () => {
  for (const { courseKey: key, state } of waterPracticeRoutes) {
    const paths = await loadStudyPaths(key);
    const path = paths[0];
    const lesson = pathHref(key, path.id, 2, state)!;
    const practice = url(pathPractice(key, path, 1, state)!);
    expect(practice.searchParams.get("state")).toBe(state);
    expect(returnToPath(key, practice.search)).toBe(lesson);
    expect(readPath(key, url(lesson).search, paths)).toEqual({ path, index: 1 });
    for (const invalid of [lesson + "&state=" + state, lesson.replace("state=" + state, "state=CA")]) {
      expect(readPath(key, url(invalid).search, paths)).toBeUndefined();
    }
    expect(returnToPath(key, practice.search + "&state=CA")).toBe(pathHref(key));
  }
  for (const key of ["abc-wastewater-treatment", "abc-wastewater-collection"]) {
    const paths = await loadStudyPaths(key);
    const link = url(pathHref(key, paths[0].id)!).search;
    for (const suffix of ["&state=US", "&state=NH", "&state=", "&province=ON"]) {
      expect(readPath(key, link + suffix, paths)).toBeUndefined();
    }
  }
});
