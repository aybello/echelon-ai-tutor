import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getAllCourses } from "../shared/courseRegistry";
import { lazyRoutes, pageFiles, preloadTags } from "./routePreloads";

const app = readFileSync("client/src/App.tsx", "utf8");

describe("page file preloads", () => {
  const routes = lazyRoutes(app);

  it("finds the page behind every active course's practice, mock and flashcard address", () => {
    const written = new Set(Array.from(app.matchAll(/<Route path=\{"([^"]+)"\}/g), match => match[1]));
    const missing = getAllCourses().filter(course => course.isActive)
      .flatMap(course => [course.quizPath, course.mockExamPath, course.flashcardPath])
      .filter((path): path is string => Boolean(path) && written.has(path!) && !routes.has(path!));
    expect(missing).toEqual([]);
    expect(routes.size).toBeGreaterThan(150);
  });

  it("keeps separate entries where the US site renders a different page", () => {
    const regional = [...routes.keys()].filter(route => route.startsWith("US "));
    expect(regional.length).toBeGreaterThan(0);
    for (const route of regional) expect(routes.get(route)).not.toBe(routes.get(route.slice(3)));
  });

  it("names files for exact, trailing-slash, queried and parameter addresses", () => {
    const manifest = {
      "/pricing": { js: ["assets/p.js"], css: ["assets/p.css"] },
      "/blog/:slug": { js: ["assets/post.js"], css: [] },
      "US /faq": { js: ["assets/us.js"], css: [] },
      "/faq": { js: ["assets/ca.js"], css: [] },
    };
    for (const url of ["/pricing", "/pricing/", "/pricing?product=oit#top"]) {
      expect(preloadTags(manifest, url)).toBe('<link rel="preload" as="style" crossorigin href="/assets/p.css"><link rel="modulepreload" crossorigin href="/assets/p.js">');
    }
    expect(preloadTags(manifest, "/blog/a-post")).toContain("assets/post.js");
    expect(preloadTags(manifest, "/blog/a/b")).toBe("");
    expect(preloadTags(manifest, "/faq", true)).toContain("assets/us.js");
    expect(preloadTags(manifest, "/faq")).toContain("assets/ca.js");
    expect(preloadTags(manifest, "/pricing", true)).toContain("assets/p.js");
  });
});

it("preloads the lab and US courses even when Rollup omits their facade ID", () => {
  const route = lazyRoutes(app).get("/process-lab");
  expect(route).toBe("pages/ProcessLab");
  const base = { isDynamicEntry: true, facadeModuleId: null, fileName: "lab.js" };
  const files = pageFiles([
    { ...base, moduleIds: ["/src/components/Scene.tsx", "/src/pages/ProcessLab.tsx"] },
    { ...base, fileName: "courses.js", moduleIds: ["/src/pages/USCourses.tsx"] },
    { ...base, fileName: "vendor.js", moduleIds: ["/src/pages/Common.tsx"], isDynamicEntry: false },
    { ...base, fileName: "shared.js", moduleIds: ["/src/pages/A.tsx", "/src/pages/B.tsx"] },
  ]);
  expect(files.get("/src/" + route)).toBe("lab.js");
  expect(files.get("/src/pages/USCourses")).toBe("courses.js");
  expect(files.size).toBe(2);
});
