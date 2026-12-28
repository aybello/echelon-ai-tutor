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
    const nav = page.getByRole("navigation", { name: /study tools$/ });
    await expect(page.getByRole("navigation", { name: "Global navigation" })).toBeVisible();
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Practice", exact: true })).toHaveAttribute("href", course.quizPath + search);
    await expect(page.getByRole("link", { name: "← Practice questions", exact: true })).toHaveAttribute("href", course.quizPath + search);
    await expect(nav.getByRole("link", { name: "Flashcards", exact: true })).toHaveAttribute("href", course.flashcardPath! + search);
    await expect(nav.getByRole("link", { name: "Mock Exam", exact: true })).toHaveAttribute("href", course.mockExamPath + search);
    const more = nav.getByRole("button", { name: "More study tools" });
    if (await more.isVisible()) await more.click();
    const games = nav.getByRole("link", { name: "Games", exact: true });
    await expect(games).toHaveAttribute("href", `/us/games/${course.courseKey}${search}`);
    await expect(games).toHaveAttribute("aria-current", "page");
    expect(errors).toEqual([]);
  });
}
