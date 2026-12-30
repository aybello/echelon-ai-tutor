import { expect, test } from "@playwright/test";
import { getCourseByKey } from "../shared/courseRegistry";

for (const search of ["?country=US&state=PA", ""] as const) {
  test(`US games study navigation preserves its incoming context: ${search || "none"}`, async ({ page }) => {
    const course = getCourseByKey("pa-class-e-water-distribution")!;
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    // Real route/components, but no external services or production writes.
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== new URL(test.info().project.use.baseURL!).origin) return route.abort();
      if (!url.pathname.startsWith("/api/trpc/")) {
        if (url.pathname.startsWith("/api/") || request.method() !== "GET") return route.fulfill({ json: {} });
        return route.continue();
      }
      const names = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
      const values = names.map(name => {
        const data = name === "auth.me" ? { id: 9001, email: "games@echelon.test", name: "Games Fixture", role: "user" }
          : name === "dashboardAuth.me" ? null
          : name === "stripe.checkAccess" ? { hasAccess: true }
          : name === "quiz.getBankMeta" ? { modules: ["Safety"], totalQuestions: 1 }
          : name === "quiz.getModuleOverviews" ? {}
          : name === "quiz.getQuestions" ? { total: 1, locked: false, questions: [{ id: 941, module: "Safety", question: "Which action protects the operator?", options: ["Wear required PPE", "Skip safety checks", "Ignore alarms", "Disable guards"], correctIndex: 0, explanation: "Use the required protection.", isCalc: false }] }
          : { success: true };
        return { result: { data: { json: data } } };
      });
      return route.fulfill({ json: url.searchParams.has("batch") ? values : values[0] });
    });
    await page.goto(`/us/games/${course.courseKey}${search}`);
    // Games use the shared header, so its course tabs must carry the learner's state.
    const nav = page.getByRole("navigation", { name: /study tools$/ }).filter({ visible: true });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Games", exact: true })).toHaveAttribute("aria-current", "page");
    await expect(nav.getByRole("link", { name: "Practice", exact: true })).toHaveAttribute("href", course.quizPath + search);
    await expect(nav.getByRole("link", { name: "Flashcards", exact: true })).toHaveAttribute("href", course.flashcardPath! + search);
    await expect(nav.getByRole("link", { name: "Mock Exam", exact: true })).toHaveAttribute("href", course.mockExamPath + search);
    expect(errors).toEqual([]);
  });
}

for (const [key, search, practice] of [
  ["class1-water", "?province=ON", "/class1-water?province=ON"],
  ["wpi-class1-water", "?province=BC", undefined],
] as const) {
  test(`published course games use the shared course tabs: ${key}`, async ({ page }) => {
    const course = getCourseByKey(key)!;
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(test.info().project.use.baseURL!).origin || url.pathname.startsWith("/api/")) return route.abort();
      return route.continue();
    });
    await page.goto(`/courses/${key}/interactive${search}`);
    const nav = page.getByRole("navigation", { name: /study tools$/ }).filter({ visible: true });
    await expect(nav.getByRole("link", { name: "Games", exact: true })).toHaveAttribute("aria-current", "page");
    // The learner's province goes with them from games to every other tool.
    for (const [name, path] of [["Practice", practice ?? course.quizPath], ["Mock Exam", course.mockExamPath], ["Flashcards", course.flashcardPath!]]) {
      const href = new URL((await nav.getByRole("link", { name, exact: true }).getAttribute("href"))!, "https://site.test");
      expect(href.pathname, name).toBe(new URL(path, "https://site.test").pathname);
      expect(href.searchParams.get("province"), name).toBe(new URLSearchParams(search).get("province"));
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByText("← Back to course practice")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("the last game answer is saved when a learner taps the Practice tab, without a page reload", async ({ page }) => {
  const saves: any[] = [];
  const example = (n: number) => ({ id: `sw-${n}`, mode: "rapid-swipe", prompt: `Synthetic statement ${n}`, correctAnswer: true, explanation: "Synthetic explanation." });
  await page.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin !== new URL(test.info().project.use.baseURL!).origin) return route.abort();
    if (!url.pathname.startsWith("/api/trpc/")) return url.pathname.startsWith("/api/") ? route.fulfill({ json: {} }) : route.continue();
    const body = request.postDataJSON?.() ?? {};
    const values = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",").map((name, i) => {
      const input = body[i]?.json ?? body.json;
      if (name === "interactive.recordResults") saves.push(input);
      const data = name === "auth.me" ? null
        : name === "dashboardAuth.me" ? { email: "games@echelon.test" }
        : name === "interactive.getCatalog" ? { courseKey: "oit", available: true, locked: false, version: "v1", modes: ["rapid-swipe", "speed-match", "odd-one-out", "cause-effect", "tap-the-flaw", "before-after"].map(mode => ({ mode, totalCount: 2, topics: [], difficulties: [] })) }
        : name === "interactive.startSession" ? { courseKey: "oit", available: true, locked: false, version: "v1", sessionId: "s-1", mode: "rapid-swipe", totalAvailableCount: 2, filters: { topicId: null, difficulty: null, requestedSize: 20 }, examples: [example(1), example(2)] }
        : name === "interactive.getProgress" ? { identityToken: "account-a-binding", stored: true, today: { answered: 0, correct: 0, goal: 20 }, streakDays: 0, dueCount: 0, modes: [] }
        : name === "interactive.recordResults" ? { stored: true, saved: input.results.length, ignored: 0 }
        : name === "deepGames.getCatalog" ? { courseKey: "oit", available: false, version: null, modes: [], authoredTaskCount: 0, missionCount: 0 }
        : name === "quiz.getQuestions" ? { total: 0, locked: false, questions: [] }
        : {};
      return { result: { data: { json: data } } };
    });
    return route.fulfill({ json: url.searchParams.has("batch") ? values : values[0] });
  });
  await page.goto("/courses/oit/interactive?province=ON");
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await page.evaluate(() => { (window as any).__sameDocument = true; });
  // Leave straight away, well inside the four seconds the page waits before saving on its own.
  const nav = page.getByRole("navigation", { name: /study tools$/ }).filter({ visible: true });
  await nav.getByRole("link", { name: "Practice", exact: true }).click();
  await expect(page).toHaveURL(/\/quiz\?province=ON$/);
  await expect.poll(() => saves.length).toBe(1);
  expect(saves[0]).toMatchObject({ courseKey: "oit", expectedIdentity: "account-a-binding", results: [{ itemId: "sw-1", mode: "rapid-swipe", correct: true }] });
  expect(await page.evaluate(() => (window as any).__sameDocument)).toBe(true);
});
