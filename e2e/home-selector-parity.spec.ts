import { expect, test } from "@playwright/test";
import { getCourseByKey } from "../shared/courseRegistry";

for (const width of [390, 1440]) {
  for (const selection of [
    { entry: "/", country: "Canada", region: "on", track: "water-treatment", courseKey: "class1-water", search: "?province=ON" },
    { entry: "/", country: "United States", region: "CA", track: "water-treatment", courseKey: "ca-water-treatment-t1", search: "?country=US&state=CA" },
    { entry: "/", country: "United States", region: "TX", track: "water-treatment", courseKey: "tx-water-c", search: "?country=US&state=TX" },
    { entry: "/us", country: "United States", region: "CA", track: "water-treatment", courseKey: "ca-water-treatment-t1", search: "?country=US&state=CA" },
    { entry: "/us", country: "United States", region: "DE", track: "water-treatment", courseKey: "de-water-treatment", search: "?country=US&state=DE" },
  ]) {
    test(`${selection.country} (${selection.region}) from ${selection.entry} uses the same homepage-to-quiz flow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1000 });
      const course = getCourseByKey(selection.courseKey)!;
      const banks: string[] = [];
      const errors: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== new URL(test.info().project.use.baseURL!).origin) return route.abort();
        if (!url.pathname.startsWith("/api/trpc/")) {
          if (url.pathname.startsWith("/api/") || request.method() !== "GET") return route.fulfill({ json: {} });
          return route.continue();
        }
        const names = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
        const inputs = JSON.parse(url.searchParams.get("input") || "{}");
        const values = names.map((name, index) => {
          if (["quiz.getQuestions", "quiz.getRandomQuestions"].includes(name)) {
            banks.push((inputs[index]?.json ?? inputs.json)?.bankKey ?? "");
          }
          const data = name === "auth.me" || name === "dashboardAuth.me" ? null
            : name === "stripe.checkAccess" ? { hasAccess: false }
            : name === "blog.listPosts" ? []
            : name === "quiz.getBankMeta" ? { modules: ["Safety"], totalQuestions: 2 }
            : name === "quiz.getModuleOverviews" ? {}
            : ["quiz.getQuestions", "quiz.getRandomQuestions"].includes(name) ? { total: 2, locked: false, questions: [
              { id: 941, module: "Safety", question: "Which action protects the operator?", options: ["Wear required PPE", "Skip safety checks", "Ignore alarms", "Disable guards"], correctIndex: 0, explanation: "Use the required protection.", isCalc: false },
              { id: 942, module: "Safety", question: "What should be checked before work?", options: ["Site hazards", "Nothing", "Only the time", "Only the weather"], correctIndex: 0, explanation: "Check hazards before starting.", isCalc: false },
            ] }
            : { success: true };
          return { result: { data: { json: data } } };
        });
        return route.fulfill({ json: url.searchParams.has("batch") ? values : values[0] });
      });
      await page.goto(selection.entry);
      const finder = page.locator(".homepage-course-discovery");
      await finder.getByRole("tab", { name: selection.country, exact: true }).click();
      await finder.getByLabel(selection.country === "Canada" ? "1. Province" : "1. State").selectOption(selection.region);
      await finder.getByLabel("2. System").selectOption(selection.track);
      // Delaware auto-selects its only course. California must offer T1–T5.
      const fixedLevel = selection.region === "DE";
      const level = finder.getByLabel("3. Level");
      if (!fixedLevel) await level.selectOption(selection.courseKey);
      const expectSelectedLevel = async () => {
        await expect(finder.getByRole("combobox")).toHaveCount(fixedLevel ? 2 : 3);
        if (selection.region === "CA") {
          const grades = ["t1", "t2", "t3", "t4", "t5"].map(grade => `ca-water-treatment-${grade}`);
          await expect(level.locator("option")).toHaveCount(grades.length + 1);
          for (const key of grades) {
            await expect(level.locator(`option[value="${key}"]`)).toHaveText(getCourseByKey(key)!.displayName);
          }
        }
        if (fixedLevel) {
          await expect(finder.locator("[data-finder-single-level]")).toHaveText(course.displayName);
        } else {
          await expect(level).toHaveValue(selection.courseKey);
        }
      };
      await expectSelectedLevel();
      const start = finder.getByRole("link", { name: "Try this course", exact: true });
      await expect(start).toHaveAttribute("href", course.quizPath + selection.search);
      await finder.screenshot({ path: `${test.info().outputDir}/selected-finder.png` });
      await start.click();
      await page.waitForURL(url => url.pathname === course.quizPath && url.search === selection.search);
      await expect(page.getByTestId("practice-question")).toBeVisible();
      await expect(page.getByRole("button", { name: /Wear required PPE|Site hazards/ }).first()).toBeVisible();
      expect(banks).toContain(course.questionBankKey);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
      expect(errors).toEqual([]);
      await page.goBack();
      await expect(finder.getByRole("tab", { name: selection.country, exact: true })).toHaveAttribute("aria-selected", "true");
      await expectSelectedLevel();
      await page.reload();
      await expect(finder.getByRole("tab", { name: selection.country, exact: true })).toHaveAttribute("aria-selected", "true");
      await expectSelectedLevel();
    });
  }
}
