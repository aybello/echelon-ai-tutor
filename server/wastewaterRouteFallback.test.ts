import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classifyAppRoute } from "../shared/appRoutes";
import { wastewaterPaths, wastewaterReviewRoot, wastewaterStudyHref } from "../shared/wastewaterPaths";
import { prepareAppFallback } from "./staticHead";

const template = readFileSync("client/index.html", "utf8");
const routes = [wastewaterReviewRoot, ...wastewaterPaths.map(path => path.route)];

describe("private wastewater direct-route delivery", () => {
  it("covers only the directory and the existing 35 edition paths", () => {
    expect(wastewaterPaths).toHaveLength(35);
    expect(new Set(routes).size).toBe(36);
  });
  it.each(routes)("serves a private noindex app shell, never a false 404, for %s", path => {
    for (const url of [path, path + "/", path + "?next=%2Fdashboard&fixture=synthetic"]) {
      expect(classifyAppRoute(url)).toEqual({ kind: "private", path });
      const response = prepareAppFallback(template, url, "www.echeloninstitute.ca");
      expect(response.status).toBe(200);
      expect(response.html).toContain('content="noindex, nofollow"');
      expect(response.html).not.toContain('rel="canonical"');
      expect(response.html).not.toContain("Page Not Found");
      expect(response.html).not.toContain("fixture=synthetic");
      expect(response.html).toContain('class="app-loading" role="status"');
      expect(response.html).toContain('<script type="module" src="/src/main.tsx"');
    }
  });
  it.each(["treatment", "collection"] as const)("delivers only the private shell to the %s state picker and every learner link", stream => {
    const picker = wastewaterStudyHref(stream);
    const editions = wastewaterPaths.filter(p => p.stream === stream);
    for (const url of [picker, picker + "/", ...editions.map(p => wastewaterStudyHref(stream, p.code))]) {
      expect(classifyAppRoute(url)).toEqual({ kind: "private", path: picker });
      const response = prepareAppFallback(template, url, "www.echelonpass.com");
      expect(response.status).toBe(200);
      expect(response.html).toContain('content="noindex, nofollow"');
      expect(response.html).toContain('class="app-loading" role="status"');
      expect(response.html).not.toContain('rel="canonical"');
      expect(response.html).not.toContain("course-review");
      expect(response.html).not.toContain("?state=");
    }
  });
  it.each([
    "/us/wastewater",
    "/us/wastewater/treatment/NY",
    "/us/wastewater/us-ww-ny-treatment",
    "/us/wastewater/%63ollection",
    wastewaterReviewRoot + "/unknown-course",
    wastewaterReviewRoot + "/us-ww-ca-treatment",
    wastewaterReviewRoot + "/us-ww-md-treatment/extra",
    wastewaterReviewRoot + "/%75s-ww-md-treatment",
    wastewaterReviewRoot + "/us-ww-MD-treatment",
    wastewaterReviewRoot + "-extra",
  ])("keeps unregistered or disguised edition routes missing and noindex: %s", path => {
    expect(classifyAppRoute(path).kind).toBe("not-found");
    const response = prepareAppFallback(template, path);
    expect(response.status).toBe(404);
    expect(response.html).toContain('content="noindex, nofollow"');
    expect(response.html).not.toContain('rel="canonical"');
  });
});
