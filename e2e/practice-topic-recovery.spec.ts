import { expect, test } from "@playwright/test";

for (const scenario of ["retired", "canonical", "empty-valid"] as const) {
  test(`practice topic recovery: ${scenario}`, async ({ page }) => {
    const requestedTopics: Array<string | undefined> = [];
    const topic = scenario === "retired" ? "Retired topic" : "Canonical diagnostic topic";
    await page.route("**/api/trpc/**", async route => {
      const url = new URL(route.request().url());
      const paths = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
      const input = JSON.parse(url.searchParams.get("input") ?? "{}");
      const results = paths.map((path, index) => {
        let value: unknown = { success: true };
        if (path === "auth.me" || path === "dashboardAuth.me") value = null;
        else if (path === "stripe.checkAccess") value = { hasAccess: true };
        else if (path === "quiz.getBankMeta") value = { modules: ["Current chapter"], totalQuestions: 1 };
        else if (path === "quiz.getModuleOverviews") value = {};
        else if (path === "quiz.getMissedQuestions") value = { questions: [], total: 0 };
        else if (path === "quiz.getRandomQuestions") {
          const selection = (url.searchParams.has("batch") ? input[index]?.json : input.json) ?? {};
          requestedTopics.push(selection.topic ?? undefined);
          const unavailable = selection.topic === "Retired topic";
          const empty = unavailable || scenario === "empty-valid";
          value = { questions: empty ? [] : [{ id: 991, module: "Current chapter", topic: "Canonical diagnostic topic", difficulty: "medium", question: "Canonical topic practice question", options: ["A", "B", "C", "D"], correctIndex: 0, explanation: "Reviewed answer", isCalc: false }], total: empty ? 0 : 1, hasMore: false, locked: false, topicUnavailable: unavailable };
        }
        return { result: { data: { json: value } } };
      });
      await route.fulfill({ contentType: "application/json", body: JSON.stringify(url.searchParams.has("batch") ? results : results[0]) });
    });
    await page.goto(`/class3-water-dist?topic=${encodeURIComponent(topic)}${scenario === "empty-valid" ? "&calcOnly=true" : ""}`);
    if (scenario === "empty-valid") {
      await expect(page.getByRole("status").filter({ hasText: "No questions are available" })).toBeVisible();
      expect(requestedTopics).toEqual([topic]);
    } else {
      await expect(page.getByTestId("practice-question")).toHaveAttribute("data-question-id", "991");
      expect(requestedTopics).toEqual(scenario === "retired" ? [topic, undefined] : [topic]);
    }
  });
}

// These two pages hide their content while they check the account. The header
// used to start another check each time it came back, so the page never settled.
for (const path of ["/quiz", "/wpi-class2-water"]) {
  for (const scenario of ["no matching questions", "questions fail to load", "free limit reached", "finished session"] as const) {
    test(`account check settles on ${path}: ${scenario}`, async ({ page }) => {
      let checks = 0;
      const member = scenario !== "free limit reached";
      const only = { id: 991, module: "Current chapter", topic: "Topic", difficulty: "medium", question: "Synthetic question", options: ["A", "B", "C", "D"], correctIndex: 1, explanation: "Synthetic explanation", steps: [], isCalc: false, attemptToken: "test", activityTracking: { tracking: false } };
      await page.route("**/api/trpc/**", async route => {
        const url = new URL(route.request().url());
        const paths = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
        const input = JSON.parse(url.searchParams.get("input") ?? "{}");
        const results = paths.map((name, index) => {
          let value: unknown = { success: true };
          if (name === "auth.me") { checks += 1; value = member ? { id: 7, name: "Jordan Mercer", email: "jordan@example.test", role: "user", openId: "test", phone: "555-0100" } : null; }
          else if (name === "dashboardAuth.me") value = null;
          else if (name === "stripe.checkAccess") value = { hasAccess: member, unlockedExamTypes: [] };
          else if (name === "stripe.getCommercialAvailability") value = { products: [] };
          else if (name === "quiz.getBankMeta") value = { modules: ["Current chapter"], totalQuestions: 1 };
          else if (name === "quiz.getModuleOverviews") value = null;
          else if (name === "quiz.getMissedQuestions") value = { questions: [], total: 0 };
          else if (name === "dashboard.bookmarkedQuestions") value = [];
          else if (name === "dashboard.nextStep") value = null;
          else if (name === "quiz.getRandomQuestions") {
            if (scenario === "questions fail to load") return { error: { json: { message: "Synthetic failure", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } };
            const selection = (url.searchParams.has("batch") ? input[index]?.json : input.json) ?? {};
            const questions = scenario === "no matching questions" || selection.excludeIds?.includes(991) ? [] : [only];
            value = { questions, activityTracking: { tracking: false }, locked: !member, total: 1, hasMore: false, topicUnavailable: false };
          }
          return { result: { data: { json: value } } };
        });
        await new Promise(done => setTimeout(done, 60));
        await route.fulfill({ contentType: "application/json", body: JSON.stringify(url.searchParams.has("batch") ? results : results[0]) });
      });
      await page.goto(path);
      const settled = scenario === "no matching questions" ? page.getByText("No questions are available", { exact: false })
        : scenario === "questions fail to load" ? page.getByRole("button", { name: "Retry loading questions" })
        : page.getByTestId("practice-question");
      await expect(settled).toBeVisible();
      if (scenario === "free limit reached" || scenario === "finished session") {
        await page.locator(".qs-question-card button[aria-pressed]").first().click();
        await page.getByRole("button", { name: "Confirm Answer", exact: true }).click();
        await page.getByRole("button", { name: /^(Next|See results|View results|Finish|Continue)/ }).first().click();
        await expect(page.getByTestId("practice-question")).toHaveCount(0);
      }
      await page.waitForTimeout(1_000);
      const before = checks;
      await page.waitForTimeout(1_500);
      expect(checks - before, "account checks while nothing is happening").toBe(0);
      await expect(page.getByText("Your practice is paused", { exact: false })).toHaveCount(0);
      if (scenario === "no matching questions" || scenario === "questions fail to load") await expect(settled).toBeVisible();
    });
  }
}
