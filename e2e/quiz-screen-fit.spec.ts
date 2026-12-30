import { simulateTabReturn } from "./fixtures/visibility";
import { test, expect, type Page, type Locator } from "@playwright/test";

const explanation = Array.from({ length: 18 }, (_, i) => `Step ${i + 1}: Keep units consistent and verify the calculation.`).join("\n");
const reply = "## Given\nFlow is 120 L/min.\n\n## Formula and why\nMultiply flow by time.\n\n## Substitute\n$120 \\times 60 = 7200$ L.\n\n## Check\n" + "The units and order of magnitude agree.\n\n".repeat(55);

async function mockStudy(page: Page, waitForBank?: () => Promise<void>, paidCourse?: string, receipt?: string, withNotes: boolean | "many" = false) {
  await page.route("https://analytics.example.test/**", route => route.fulfill({ body: "" }));
  await page.route("**/api/trpc/**", async route => {
    const url = new URL(route.request().url());
    const paths = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
    if (paths.includes("quiz.getBankMeta")) await waitForBank?.();
    const input = JSON.parse(url.searchParams.get("input") ?? "null");
    const results = paths.map((path, index) => {
      let value: unknown = { success: true };
      if (path === "auth.me" || path === "dashboardAuth.me") value = path === "dashboardAuth.me" && paidCourse ? { email: "student@example.test" } : null;
      else if (path === "dashboard.bookmarkedQuestions") value = [];
      else if (path === "stripe.checkAccess") value = { hasAccess: true, unlockedExamTypes: ["oit", "wpi-class1-water", ...(paidCourse ? [paidCourse] : [])] };
      else if (path === "quiz.getBankMeta") value = { modules: ["Math & Calculations"], totalQuestions: 20 };
      else if (path === "quiz.getModuleOverviews") value = withNotes ? {
        "Math & Calculations": {
          title: "Math & Calculations", intro: "Convert minutes to hours before comparing flow readings.",
          keyPoints: Array.from({ length: 24 }, (_, i) => ({
            heading: "Reading " + (i + 1),
            body: "Check the flow rate and record the units shown on the meter. Compare the hourly total with the previous reading.",
          })), examTips: ["Verify the units in your final answer."],
        },
        ...(withNotes === "many" ? Object.fromEntries(["Safety", "Pumps", "Distribution", "Sampling", "Hydraulics"].map(title =>
          [title, { title, intro: "Review of " + title, keyPoints: [], examTips: [] }])) : {}),
      } : {};
      else if (path === "quick10.courses") value = { currentCourseKey: paidCourse, courses: [] };
      else if (path === "quick10.answer") value = {
        saved: true, correct: true, correctIndex: 0, explanation: "Check the meter reading.",
      };
      else if (path === "quick10.start") value = {
        courseKey: paidCourse, courseName: "Sample water course", locked: false, attemptToken: "sample",
        questions: Array.from({ length: 10 }, (_, i) => ({
          id: i + 1, question: "Short practice " + (i + 1), module: "Math & Calculations", options: ["A", "B", "C", "D"],
          difficulty: "medium", isCalc: false,
        })),
      };
      else if (path === "quiz.getMissedQuestions") value = { questions: [], total: 0 };
      else if (path === "quiz.getRandomQuestions" || path === "quiz.getQuestions" || path === "electricianReview.get309ABetaPractice") value = {
        questions: Array.from({ length: 20 }, (_, i) => ({ id: i + 1, module: "Math & Calculations", difficulty: "medium", question: "A pump delivers 120 L/min. How much water does it deliver in one hour?", options: ["7200 L", "120 L", "2 L", "1200 L"], correctIndex: 0, correctAnswer: 0, explanation, isCalc: true })), total: 20, hasMore: false, locked: false,
      };
      else if (path === "tutor.chat") value = { reply };
      if (path === "quiz.getRandomQuestions" && paidCourse) {
        const ids: number[] | undefined = (input?.[index] ?? input)?.json?.resumeIds;
        const bank = value as { questions: { id: number; attemptToken?: string }[] };
        if (ids) bank.questions = bank.questions.filter(q => ids.includes(q.id));
        if (receipt) for (const question of bank.questions) question.attemptToken = receipt;
      }
      return { result: { data: { json: value } } };
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(url.searchParams.has("batch") ? results : results[0]) });
  });
}

async function inScreen(page: Page, locator: Locator) {
  const viewport = page.viewportSize()!;
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
}
async function fits(page: Page) {
  const naturalFlow = page.viewportSize()!.width <= 900;
  if (naturalFlow) await page.getByRole("complementary", { name: "AI Tutor" }).scrollIntoViewIfNeeded();
  else await inScreen(page, page.locator(".practice-screen"));
  await inScreen(page, page.getByRole("complementary", { name: "AI Tutor" }));
  await inScreen(page, page.getByRole("button", { name: "Close AI Tutor" }));
  await inScreen(page, page.getByRole("textbox", { name: "Ask the AI Tutor" }));
  await inScreen(page, page.getByRole("button", { name: "Send", exact: true }));
  const overflow = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight }));
  expect(overflow.x).toBeLessThanOrEqual(1);
  if (!naturalFlow) expect(overflow.y).toBeLessThanOrEqual(1);
}

for (const [name, width, height, path] of [
  ["laptop OIT", 1440, 900, "/quiz"],
  ["short laptop WPI", 1280, 720, "/wpi-class1-water"],
  ["tablet", 820, 1180, "/class1-water"],
  ["phone", 390, 844, "/quiz"],
  ["short phone", 375, 667, "/oit-ww"],
] as const) {
  test(`${name}: quiz and tutor stay in the viewport`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height });
    await mockStudy(page);
    await page.goto(`${path}?panel=tutor&province=ON`);
    await expect(page.getByTestId("practice-question")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toBeVisible();
    await fits(page);
    const prompts = page.locator(".ai-tutor-prompts button");
    await expect(prompts).toHaveCount(4);
    await expect(page.locator("details.ai-tutor-prompts")).toHaveCount(0);
    for (const prompt of await prompts.all()) {
      await expect(prompt).toBeVisible();
      await prompt.click({ trial: true });
    }
    await page.mouse.move(20, height - 30);
    await page.mouse.wheel(0, 500);
    if (width > 900) expect(await page.evaluate(() => scrollY)).toBe(0);
    else await fits(page);
    if (width > 900) {
      await inScreen(page, page.getByTestId("practice-question"));
      await inScreen(page, page.getByRole("button", { name: "Choose an answer", exact: true }));
      const quiz = await page.locator(".practice-screen-main").boundingBox();
      const tutor = await page.locator(".practice-tutor-slot").boundingBox();
      expect(quiz!.x + quiz!.width).toBeLessThanOrEqual(tutor!.x + 1);
    }
    if (width === 1440) await page.screenshot({ path: testInfo.outputPath("laptop-screen-fit.png") });
    await page.getByRole("textbox", { name: "Ask the AI Tutor" }).fill("Explain the calculation");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(page.locator(".ai-tutor-messages")).toContainText("Formula and why");
    await fits(page);
    expect(await page.locator(".ai-tutor-messages").evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    await page.getByRole("button", { name: "Close AI Tutor" }).click();
    await expect(page.locator(".ai-tutor-panel")).toHaveCount(0);
    expect(new URL(page.url()).searchParams.has("panel")).toBe(false);
    await page.locator('.qs-question-card button[aria-pressed]').first().click();
    if (width > 900) await inScreen(page, page.getByRole("button", { name: "Confirm Answer", exact: true }));
    await page.getByRole("button", { name: "Confirm Answer", exact: true }).click();
    await expect(page.locator(".practice-explanation")).toContainText("Keep units consistent");
    const content = page.locator(".practice-content");
    if (width > 900) expect(await content.evaluate(el => el.scrollHeight > el.clientHeight)).toBe(true);
    else {
      expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      const explanation = page.locator(".practice-explanation");
      expect(await explanation.evaluate(el => el.getBoundingClientRect().bottom)).toBeGreaterThan(height);
      const start = await page.evaluate(() => document.scrollingElement!.scrollTop);
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, 10000);
      await expect.poll(() => page.evaluate(() => document.scrollingElement!.scrollTop)).toBeGreaterThan(start);
      await expect.poll(() => explanation.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(height);
      expect(await explanation.evaluate(el => el.getBoundingClientRect().bottom)).toBeGreaterThan(0);
      await page.getByRole("button", { name: "Ask the Tutor about this question", exact: true }).scrollIntoViewIfNeeded();
    }
    await page.getByRole("button", { name: "Ask the Tutor about this question", exact: true }).click();
    await fits(page);
    await page.getByRole("textbox", { name: "Ask the AI Tutor" }).press("Escape");
    await expect(page.locator(".ai-tutor-panel")).toHaveCount(0);
  });
}

test("mobile resize keeps the tutor composer in the smaller viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockStudy(page);
  await page.goto("/quiz?panel=tutor");
  await expect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 500 });
  await fits(page);
  await page.getByRole("textbox", { name: "Ask the AI Tutor" }).fill("Still visible");
  await inScreen(page, page.getByRole("button", { name: "Send", exact: true }));
});

test("slow quiz startup never flashes a separate study-workspace page", async ({ page }) => {
  let releaseBoot!: () => void;
  let releaseQuiz!: () => void;
  let releaseBank!: () => void;
  let markQuizRequested!: () => void;
  const boot = new Promise<void>(resolve => { releaseBoot = resolve; });
  const quiz = new Promise<void>(resolve => { releaseQuiz = resolve; });
  const bank = new Promise<void>(resolve => { releaseBank = resolve; });
  const quizRequested = new Promise<void>(resolve => { markQuizRequested = resolve; });
  await mockStudy(page, () => bank);
  await page.addInitScript(() => {
    (window as any).__sawStudyInterstitial = false;
    new MutationObserver(() => {
      const text = document.body?.innerText ?? "";
      if (/Prepare for your operator exam|Your operator study workspace|Course links and resources are available below/.test(text)) {
        (window as any).__sawStudyInterstitial = true;
      }
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await page.route("**/*", async route => {
    const path = new URL(route.request().url()).pathname;
    if (/\/(?:src\/main\.tsx|assets\/index-[^/]+\.js)$/.test(path)) await boot;
    if (/\/(?:src\/pages\/Home\.tsx|assets\/Home-[^/]+\.js)$/.test(path)) {
      markQuizRequested();
      await quiz;
    }
    await route.fallback();
  });
  try {
    await page.goto("/quiz?panel=tutor", { waitUntil: "commit" });
    await expect(page.getByRole("status", { name: "Loading page" })).toBeVisible();
    await expect(page.locator(".ssr-content, .ssr-nav")).toHaveCount(0);
    releaseBoot();
    await quizRequested;
    await expect(page.getByRole("status", { name: "Loading page" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Loading page navigation" })).toHaveCount(0);
    releaseQuiz();
    await expect(page.getByText("Loading questions…", { exact: true })).toBeVisible();
    releaseBank();
    await expect(page.getByTestId("practice-question")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Ask the AI Tutor" })).toBeVisible();
    expect(await page.evaluate(() => (window as any).__sawStudyInterstitial)).toBe(false);
  } finally {
    releaseBoot();
    releaseQuiz();
    releaseBank();
  }
});

for (const [width, course, region] of [
  [390, "class1-water", "province=ON"],
  [1280, "us-texas-class-d-water", "country=US&state=TX"],
] as const) {
  test(`practice recovery resumes after reload without replaying attempts on ${course}`, async ({ page }) => {
    let attempts = 0;
    page.on("request", request => {
      const path = decodeURIComponent(new URL(request.url()).pathname);
      attempts += path.split("/api/trpc/")[1]?.split(",").filter(p => p === "quiz.logAttempt").length ?? 0;
    });
    await page.setViewportSize({ width, height: 844 });
    await mockStudy(page, undefined, course);
    await page.goto("/" + course + "?" + region);
    const stats = page.locator(".practice-session-stats");
    const question = page.getByTestId("practice-question");
    await expect(question).toBeVisible();
    const first = await stats.innerText();
    for (let i = 0; i < 2; i++) {
      await page.locator(".qs-question-card button[aria-pressed]").first().click();
      await page.getByRole("button", { name: "Confirm Answer", exact: true }).click();
      await expect(page.locator(".practice-explanation")).toContainText("Keep units consistent");
      await page.getByRole("button", { name: /next question/i }).click();
    }
    await expect.poll(() => attempts).toBe(2);
    const third = await stats.innerText();
    const id = await question.getAttribute("data-question-id");
    expect(id).toBeTruthy();
    expect(third).not.toBe(first);
    await page.reload();
    await expect(question).toBeVisible();
    await expect(question).toHaveAttribute("data-question-id", id!);
    await expect.poll(() => stats.innerText()).toBe(third);
    expect(attempts).toBe(2);
  });
}

test("paid practice recovery keeps a pending answer and offline selection through Back and Forward", async ({ page, context }) => {
  // Only the synthetic RPC peer receives this fixture receipt. The real client
  // still checks its expiry, course, learner and original operation ID.
  const expiry = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  const receipt = `e30.${expiry}.fixture`;
  await mockStudy(page, undefined, "class1-water", receipt);
  const attempts: Record<string, unknown>[] = [];
  const reissued: number[][] = [];
  await page.route("**/api/trpc/**", async route => {
    const request = route.request(), url = new URL(request.url());
    const paths = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
    if (paths.includes("quiz.logAttempt")) {
      const body = request.postDataJSON();
      const firstSend = !attempts.length;
      paths.forEach((path, i) => { if (path === "quiz.logAttempt") attempts.push((body[i] ?? body).json); });
      if (firstSend) return route.abort("connectionreset");
    }
    const index = paths.indexOf("quiz.getRandomQuestions");
    if (index >= 0) {
      const input = JSON.parse(url.searchParams.get("input")!);
      const ids = (input[index] ?? input).json.resumeIds;
      if (ids) reissued.push(ids);
    }
    return route.fallback();
  });
  await page.route("**/__study-break", route => route.fulfill({ contentType: "text/html", body: "<p>Study break</p>" }));
  await page.goto("/__study-break");
  await page.goto("/class1-water?province=ON");
  const question = page.getByTestId("practice-question");
  const next = page.getByRole("button", { name: /next question/i });
  const retry = page.getByRole("button", { name: "Retry pending answer" });
  await expect(question).toBeVisible();
  const first = await question.getAttribute("data-question-id");
  await page.locator(".qs-option").filter({ hasText: "7200 L" }).click();
  await page.getByRole("button", { name: "Confirm Answer", exact: true }).click();
  await expect(retry).toBeEnabled();
  expect(attempts[0]).toMatchObject({ questionId: Number(first), selectedIndex: 0, attemptToken: receipt });

  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await next.click();
  await expect(question).not.toHaveAttribute("data-question-id", first!);
  const second = await question.getAttribute("data-question-id");
  const selection = page.locator(".qs-option").filter({ hasText: "1200 L" });
  await selection.click();
  await simulateTabReturn(page);
  await expect(selection).toHaveAttribute("aria-pressed", "true");
  await expect(question).toHaveAttribute("data-question-id", second!);
  await page.getByRole("button", { name: /Back to previous answer/i }).click();
  await expect(question).toHaveAttribute("data-question-id", first!);
  await context.setOffline(false);
  await page.waitForFunction(() => navigator.onLine);
  await expect(retry).toBeEnabled();

  // Leave the document with the second answer on the quiz's forward stack.
  await page.goBack();
  await expect(page.getByText("Study break")).toBeVisible();
  let release!: () => void, checking = false;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/api/trpc/**stripe.checkAccess**", async route => {
    checking = true;
    await gate;
    return route.fallback();
  });
  try {
    await page.goForward({ waitUntil: "domcontentloaded" });
    await expect.poll(() => checking).toBe(true);
    await expect(question).toHaveCount(0);
    expect(reissued).toEqual([]);
  } finally { release(); }
  await expect(question).toHaveAttribute("data-question-id", first!);
  await expect(page.locator(".practice-explanation")).toHaveAttribute("data-correct", "true");
  expect(reissued).toContainEqual([Number(first), Number(second)]);
  await next.click();
  await expect(question).toHaveAttribute("data-question-id", second!);
  await expect(selection).toHaveAttribute("aria-pressed", "true");
  await expect(retry).toBeEnabled();
  expect(attempts).toHaveLength(1);
  await retry.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await expect(page.getByText("Answer confirmed saved to your course history.", { exact: true })).toBeVisible();
  await expect(retry).toHaveCount(0);
  // SuperJSON transports the first undefined grant as null with metadata.
  // Replays must never persist or reuse a grant from the original request.
  expect(attempts).toHaveLength(2);
  const { accessToken, ...original } = attempts[0];
  expect(accessToken).toBeNull();
  expect(attempts[1]).not.toHaveProperty("accessToken");
  expect(attempts[1]).toEqual(original);
});

for (const [path, course, width] of [
  ["/quiz?province=ON", "oit", 360],
  ["/oit-ww", "oit-ww", 390],
  ["/us-texas-class-d-water?country=US&state=TX", "us-texas-class-d-water", 1280],
] as const) {
  test(`topic notes keep the question, answer and navigation history on ${course}`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 360 ? 640 : 844 });
    let attempts = 0;
    page.on("request", request => {
      const path = decodeURIComponent(new URL(request.url()).pathname);
      attempts += path.split("/api/trpc/")[1]?.split(",").filter(p => p === "quiz.logAttempt").length ?? 0;
    });
    await mockStudy(page, undefined, course, undefined, true);
    await page.goto("/oit");
    await page.goto(path);
    const quizUrl = page.url();
    const question = page.getByTestId("practice-question");
    const choice = page.locator(".qs-question-card button[aria-pressed]").first();
    const confirm = page.getByRole("button", { name: "Confirm Answer", exact: true });
    const feedback = page.locator(".practice-explanation");
    const reader = page.getByRole("dialog", { name: "Study notes" });
    const back = reader.getByRole("button", { name: "Back to question 2" });
    const read = page.getByRole("button", { name: "Read topic notes", exact: true });
    const stats = page.locator(".practice-session-stats");
    await choice.click();
    await confirm.click();
    await expect(feedback).toContainText("Keep units consistent");
    await page.getByRole("button", { name: /next question/i }).click();
    await choice.click();
    const id = await question.getAttribute("data-question-id");
    expect(id).toBeTruthy();
    // Even before confirming, the main course menu should open notes in place.
    if (width < 600) {
      await page.getByRole("button", { name: "More study tools" }).click();
      await page.locator('.echelon-mobile-tools-menu a[data-tool="notes"]').click();
    } else {
      await page.locator('.echelon-course-tabs-desktop a[data-tool="notes"]').click();
    }
    await expect(back).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(reader).toHaveCount(0);
    await expect(question).toHaveAttribute("data-question-id", id!);
    await expect(choice).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(quizUrl);
    await confirm.click();
    await expect(feedback).toContainText("Keep units consistent");
    await expect.poll(() => attempts).toBe(2);
    const score = await stats.innerText();
    await read.click();
    await expect(back).toBeVisible();
    const body = reader.locator(".quiz-notes-body");
    await expect(body).toContainText("Reading 24");
    await body.evaluate(element => { element.scrollTop = element.scrollHeight; });
    expect(await body.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
    await inScreen(page, back);
    await page.goBack();
    await expect(reader).toHaveCount(0);
    await expect(read).toBeFocused();
    await expect(question).toHaveAttribute("data-question-id", id!);
    await page.goForward();
    await expect(back).toBeVisible();
    await back.click();
    await expect(reader).toHaveCount(0);
    await expect(read).toBeFocused();
    await expect(page).toHaveURL(quizUrl);
    await expect(feedback).toContainText("Keep units consistent");
    await expect(question).toHaveAttribute("data-question-id", id!);
    expect(await stats.innerText()).toBe(score);
    expect(attempts).toBe(2);
  });
}

test("closing a direct notes link keeps the course and province without going back a page", async ({ page }) => {
  await mockStudy(page, undefined, "oit", undefined, true);
  await page.goto("/oit");
  await page.goto("/quiz?province=ON&panel=notes#study");
  await page.getByRole("button", { name: "Back to question 1" }).click();
  await expect(page.getByRole("dialog", { name: "Study notes" })).toHaveCount(0);
  await expect(page).toHaveURL(/\/quiz\?province=ON#study$/);
  await expect(page.getByTestId("practice-question")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/oit$/);
});

for (const [path, course] of [
  ["/quiz", "oit"], ["/oit-ww", "oit-ww"],
  ["/us-texas-class-d-water?country=US&state=TX", "us-texas-class-d-water"],
] as const) {
  test(`both Quick 10 entrances use the same course round on ${course}`, async ({ page }) => {
    await mockStudy(page, undefined, course);
    await page.goto(path);
    await expect(page.getByTestId("practice-question")).toBeVisible();
    const shortcut = page.locator('.practice-quick-links a[href*="/quick-10"]').first();
    const href = await shortcut.getAttribute("href");
    expect(href).toContain("/quick-10?course=" + course);
    await page.locator(".practice-options summary").click();
    await page.locator(".qs-mode-card").filter({ hasText: "Quick 10" }).click();
    await expect(page).toHaveURL(href!);
    await expect(page.getByText("Short practice 1", { exact: true })).toBeVisible();
  });
}

test("309A keeps its own Quick 10 including a selected answer through reload", async ({ page }) => {
  await mockStudy(page, undefined, "electrician-309a");
  await page.goto("/electrician-309a");
  await page.locator(".practice-options summary").click();
  await page.locator(".qs-mode-card").filter({ hasText: "Quick 10" }).click();
  await expect(page).toHaveURL(/\/electrician-309a\?mode=quick10$/);
  const question = page.getByTestId("practice-question");
  const choice = page.locator(".qs-question-card button[aria-pressed]").first();
  await choice.click();
  await page.getByRole("button", { name: "Confirm Answer", exact: true }).click();
  await page.getByRole("button", { name: /next question/i }).click();
  await choice.click();
  const id = await question.getAttribute("data-question-id");
  const stats = page.locator(".practice-session-stats");
  const before = await stats.innerText();
  await page.reload();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect(question).toHaveAttribute("data-question-id", id!);
  expect(await stats.innerText()).toBe(before);
});

test("Quick 10 keeps its own question when reading from the course menu and answer", async ({ page }) => {
  await page.setViewportSize({ width: 374, height: 768 });
  const calls: string[] = [];
  page.on("request", request => {
    const paths = decodeURIComponent(new URL(request.url()).pathname).split("/api/trpc/")[1];
    if (paths) calls.push(...paths.split(",").filter(p => p === "quick10.answer" || p === "quick10.start"));
  });
  await mockStudy(page, undefined, "oit-ww", undefined, true);
  await page.goto("/quick-10?course=oit-ww");
  const q = page.getByTestId("practice-question");
  await expect(q).toHaveText("Short practice 1");
  const back = page.getByRole("button", { name: "Back to question 1" });
  await page.getByRole("button", { name: "More study tools" }).click();
  await page.locator('.echelon-mobile-tools-menu a[data-tool="notes"]').click();
  await expect(back).toBeVisible();
  await expect(page.locator(".quiz-notes-body")).toContainText("Reading 24");
  await page.goBack();
  await expect(back).toHaveCount(0);
  await expect(q).toBeFocused();
  await page.locator(".qs-question-card button[aria-pressed]").first().click();
  const trigger = page.getByRole("button", { name: "Read topic notes" });
  await trigger.click();
  await expect(back).toBeVisible();
  await inScreen(page, back);
  await back.click();
  await expect(trigger).toBeFocused();
  await expect(page).toHaveURL(/quick-10\?course=oit-ww$/);
  await expect(q).toHaveText("Short practice 1");
  await expect(page.locator(".practice-explanation")).toContainText("Check the meter reading.");
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(q).toHaveText("Short practice 2");
  expect(calls).toEqual(["quick10.start", "quick10.answer"]);
});

test("the relevant note comes first on a small phone and switching topics takes one Back step", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockStudy(page, undefined, "oit", undefined, "many");
  await page.goto("/quiz");
  await page.locator(".qs-question-card button[aria-pressed]").first().click();
  await page.getByRole("button", { name: "Confirm Answer", exact: true }).click();
  const read = page.getByRole("button", { name: "Read topic notes" });
  await read.click();
  const reader = page.getByRole("dialog", { name: "Study notes" });
  const back = reader.getByRole("button", { name: "Back to question 1" });
  await expect(reader.getByText("Convert minutes to hours", { exact: false })).toBeInViewport();
  const picker = reader.getByText("Browse all 6 topics");
  await picker.click();
  await reader.getByRole("button", { name: "Hydraulics", exact: true }).click();
  await expect(reader.getByText("Review of Hydraulics")).toBeInViewport();
  await expect(reader.locator(".quiz-notes-selection")).toBeFocused();
  await expect(reader.locator("details")).not.toHaveAttribute("open", "");
  await inScreen(page, back);
  await page.goBack();
  await expect(reader).toHaveCount(0);
  await expect(read).toBeFocused();
  await expect(page).toHaveURL(/\/quiz$/);
});
