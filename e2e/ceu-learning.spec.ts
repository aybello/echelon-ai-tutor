import { CEU_COURSES } from "../shared/ceuCourses";
import { expect, test, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { SignJWT } from "jose";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import type { RowDataPacket } from "mysql2/promise";
import { readFileSync } from "node:fs";
import type { CeuCurriculum } from "../shared/ceuLearning";
import { ceuModuleSlideCount } from "../shared/ceuSlides";

const short = JSON.parse(
  readFileSync(
    new URL("../server/ceu/courses/ceu-sampling-data-quality.json", import.meta.url),
    "utf8"
  )
) as CeuCurriculum;

const firstSlideCount = ceuModuleSlideCount(short.modules[0]);
// Use the same local origin as Playwright for every learner, including a
// fresh context. A hardcoded port can send the second learner to another app.
function localOrigin(baseURL: string | undefined): string {
  if (!baseURL || !/^http:\/\/(?:127\.0\.0\.1|localhost):[1-9]\d{0,4}$/.test(baseURL)) {
    throw Error("CEU browser fixtures are restricted to a disposable loopback server.");
  }
  return new URL(baseURL).origin;
}
const prefix = `ceu-browser-${randomUUID()}`;
const emails = [`${prefix}-learner@example.test`, `${prefix}-other@example.test`];

async function loginFixture(context: BrowserContext, email: string, base: string) {
  if (!process.env.JWT_SECRET) throw Error("Explicit test JWT_SECRET required.");
  const token = await new SignJWT({ email, type: "dashboard" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(new TextEncoder().encode(process.env.JWT_SECRET));
  await context.addCookies([
    {
      name: "echelon_dashboard_session",
      value: token,
      url: localOrigin(base),
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

async function connection(base: string) {
  localOrigin(base);
  if (!process.env.DATABASE_URL) {
    throw Error("Disposable database and local server required for CEU fixtures.");
  }
  // Keep mysql2 on the preloaded test-safety CommonJS hook. Playwright's
  // ESM loader otherwise constructs an unvalidated connection on Node 22.
  const mysql = createRequire(import.meta.url)("mysql2/promise") as typeof import("mysql2/promise");
  return mysql.createConnection(process.env.DATABASE_URL);
}

/** Internal fixture setup only. The learner journey itself completes module one through the UI. */
async function markRemainingModulesComplete(email: string, course: CeuCurriculum, base: string) {
  const db = await connection(base);
  try {
    const [rows] = await db.execute<RowDataPacket[]>(
      "SELECT stateJson FROM ceu_learning_records WHERE studentEmail=? AND courseKey=?",
      [email, course.key]
    );
    const record = JSON.parse(rows[0].stateJson);
    const at = new Date().toISOString();
    for (const module of course.modules.slice(1)) {
      record.modules[module.id].slideIndex = ceuModuleSlideCount(module) - 1;
      record.modules[module.id].completedAt = at;
    }
    record.currentModule = course.modules.at(-1)!.id;
    await db.execute(
      "UPDATE ceu_learning_records SET stateJson=? WHERE studentEmail=? AND courseKey=?",
      [JSON.stringify(record), email, course.key]
    );
  } finally {
    await db.end();
  }
}

async function saveClick(page: Page, control: Locator) {
  await Promise.all([
    page.waitForResponse(
      response => response.url().includes("ceu.save") && response.request().method() === "POST"
    ),
    control.click(),
  ]);
}

test.afterAll(async ({ baseURL }) => {
  const base = localOrigin(baseURL);
  if (!process.env.DATABASE_URL) return;
  const db = await connection(base);
  try {
    await db.execute("DELETE FROM ceu_learning_daily_time WHERE studentEmail IN (?,?)", emails);
    await db.execute("DELETE FROM ceu_learning_records WHERE studentEmail IN (?,?)", emails);
  } catch (error) {
    // The local preview database may intentionally be behind the approved
    // CEU migration. CI uses a fully migrated disposable database, while the
    // anonymous visual-preview journey remains useful locally.
    if ((error as { code?: string }).code !== "ER_NO_SUCH_TABLE") throw error;
  } finally {
    await db.end();
  }
});

test("public CEU courses offer lessons and separate sample questions", async ({ page }, testInfo) => {
  await page.goto("/continuing-education");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.locator(".academy-card")).toHaveCount(6);
  await page.getByRole("button", {name:"Show all 28 courses"}).click();
  await expect(page.locator(".academy-card a")).toHaveCount(CEU_COURSES.length);
  await expect(page.getByRole("heading", { name: "Lessons, final exam, certificate.", exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Outline · Basic Safety/ }).first().click();
  await expect(page.locator(".ceu-completion")).toContainText("Score at least 80% on the final exam");
  await expect(page.locator(".ceu-completion")).toContainText("optional quick checks");

  await page.goto(`/continuing-education/${short.key}`);
  await expect(page.getByRole("navigation", { name: "Global navigation" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Echelon Institute home" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Course workspace navigation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: short.title, exact: true })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Open all lessons", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Preview sample questions", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Preview sample questions", exact: true }).click();
  await expect(page.getByText("Read-only inspection", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: short.modules[0].checks[0].prompt, exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit exam", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Course overview", exact: true }).click();

  await page.getByRole("button", { name: "Open all lessons", exact: true }).click();
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByText(`Slide 1 of ${firstSlideCount}`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText(`Slide 2 of ${firstSlideCount}`, { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator("body").evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(390);
  await testInfo.attach("ceu-mobile-lesson-player", {
    body: await page.screenshot({ fullPage: true }),
    contentType: "image/png",
  });
});

test("signed-in learner completes a lesson, passes the protected final and receives a pilot certificate", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const base = localOrigin(baseURL);
  await loginFixture(context, emails[0], base);
  await page.goto(`/continuing-education/${short.key}`);
  await page.getByLabel("Your full name").fill("Example Learner");
  await page.getByLabel("Operator ID").fill("90000064");
  await Promise.all([
    page.waitForResponse(response => response.url().includes("ceu.start") && response.request().method() === "POST"),
    page.getByRole("button", { name: "Start and save my learning" }).click(),
  ]);

  await expect(page.getByText(`Slide 1 of ${firstSlideCount}`, { exact: true })).toBeVisible();
  await expect(page.locator(".ceu-sidebar-module ol button").nth(6)).toBeDisabled();
  await page.route("**/api/trpc/ceu.save**", route => route.abort("failed"), { times: 1 });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("could not save");
  await expect(page.getByText(`Slide 1 of ${firstSlideCount}`, { exact: true })).toBeVisible();
  await saveClick(page, page.getByRole("button", { name: "Next", exact: true }));
  await expect(page.getByText(`Slide 2 of ${firstSlideCount}`, { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Continue learning", exact: true }).click();
  await expect(page.getByText(`Slide 2 of ${firstSlideCount}`, { exact: true })).toBeVisible();
  await page.goto("/continuing-education?view=learning");
  await expect(page.locator(".academy-record")).toContainText("Slide 2");
  await page.getByRole("link", { name: "Continue learning", exact: true }).click();
  await expect(page.getByText(`Slide 2 of ${firstSlideCount}`, { exact: true })).toBeVisible();
  for (let index = 3; index <= firstSlideCount; index++) {
    await saveClick(page, page.getByRole("button", { name: "Next", exact: true }));
    await expect(page.getByText(`Slide ${index} of ${firstSlideCount}`, { exact: true })).toBeVisible();
  }
  await saveClick(page, page.getByRole("button", { name: "Complete module" }));
  await expect(page.getByRole("heading", { name: short.modules[1].title, exact: true })).toBeVisible();

  await markRemainingModulesComplete(emails[0], short, base);
  await page.reload();
  await page.getByRole("navigation", { name: "Course workspace navigation" }).getByRole("button", { name: "Final exam", exact: true }).click();
  await expect(page.locator(".ceu-exam-question-card h1")).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);

  // Order is issued by the server. Select by the rendered prompt and answer text,
  // not an assumed item/option index.
  for (let index = 0; index < short.finalAssessment.length; index++) {
    const prompt = await page.locator(".ceu-exam-question-card h1").innerText();
    const question = [...short.finalAssessment, ...(short.alternateFinalAssessment ?? [])].find(q => q.prompt === prompt)!;
    expect(question).toBeTruthy();
    const group = page.getByRole("group", { name: prompt, exact: true });
    if (index === 0) {
      await page.route("**/api/trpc/ceu.save**", route => route.abort("failed"), { times: 1 });
      await group.getByRole("radio", { name: question.choices[question.correctIndex], exact: true }).click();
      await expect(page.getByRole("alert")).toContainText("has not saved");
      await saveClick(page, page.getByRole("button", { name: "Retry save", exact: true }));
      await expect(page.getByRole("alert")).toHaveCount(0);
      await page.reload();
      await page.getByRole("navigation", { name: "Course workspace navigation" }).getByRole("button", { name: "Final exam", exact: true }).click();
      await expect(page.locator(".ceu-exam-question-card h1")).toHaveText(prompt);
      await expect(page.getByRole("radio", { name: question.choices[question.correctIndex], exact: true })).toBeChecked();
      await page.goto("/continuing-education?view=learning");
      await page.getByRole("link", { name: "Resume exam" }).click();
      await expect(page.locator(".ceu-exam-status")).toContainText(`Question 2 of ${short.finalAssessment.length}`);
      await expect(page.getByRole("button", { name: "Question 2", exact: true })).toHaveAttribute("aria-current", "step");
      await page.getByRole("button", { name: "Question 1, answered", exact: true }).click();
      await expect(page.locator(".ceu-exam-question-card h1")).toHaveText(prompt);
      await expect(page.getByRole("radio", { name: question.choices[question.correctIndex], exact: true })).toBeChecked();
    } else {
      await saveClick(page, group.getByRole("radio", { name: question.choices[question.correctIndex], exact: true }));
    }
    if (index < short.finalAssessment.length - 1)
      await page.getByRole("button", { name: "Next question", exact: true }).click();
  }
  page.once("dialog", dialog => dialog.accept());
  await saveClick(page, page.getByRole("button", { name: "Submit exam", exact: true }));
  await expect(page.getByRole("heading", { name: "You have completed the course.", exact: true })).toBeVisible();
  await expect(page.getByRole("main")).toHaveCount(1);
  await page.getByRole("button", { name: "View certificate", exact: true }).click();
  await expect(page.locator("#ceu-certificate")).toContainText("90000064");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.locator("#ceu-certificate")).toContainText("Example Learner");
  await expect(page.locator("#ceu-certificate")).toContainText(short.title);
  await expect(page.locator("#ceu-certificate")).toContainText("100%");
  await expect(page.locator("#ceu-certificate")).not.toContainText(/contact hours|recorded minutes|0 minutes/i);
  await expect(page.locator("#ceu-certificate")).toContainText("No approved CEUs, operator qualification or regulatory recognition awarded.");

  await page.goto("/continuing-education?view=learning");
  await page.getByRole("link", {name:"View certificate"}).click();
  await expect(page.locator("#ceu-certificate")).toContainText("Example Learner");
  const other = await browser.newContext({ baseURL: base });
  try {
    await loginFixture(other, emails[1], base);
    const otherPage = await other.newPage();
    await otherPage.goto(`/continuing-education/${short.key}`);
    await expect(otherPage.getByLabel("Your full name")).toBeVisible();
  } finally {
    await other.close();
  }
});

test("a learner can compare CT rules, read the jar screen and identify print references", async ({ page }) => {
  async function visit(key: string, module: number, slide: number) {
    await page.goto("/continuing-education/ceu-" + key);
    await page.getByRole("button", { name: "Open all lessons", exact: true }).click();
    if (module > 1) await page.locator(".ceu-sidebar-module > button").nth(module - 1).press("Enter");
    for (let i = 1; i < slide; i++)
      await page.getByRole("button", { name: "Next", exact: true }).press("Enter");
  }

  await visit("disinfection-ct", 2, 6);
  const example = page.getByRole("figure", { name: "Read between adjacent pH entries" });
  await expect(example).toContainText("80 ÷ 105 ≈ 0.76");
  await page.setViewportSize({ width: 390, height: 844 });
  const interpolate = example.getByRole("button", { name: "Interpolate" });
  await interpolate.press("Space");
  await expect(interpolate).toHaveAttribute("aria-pressed", "true");
  await expect(example).toContainText("80 ÷ 91.4 ≈ 0.88");
  await expect(page.getByLabel("Ontario applicability")).toBeVisible();
  expect(await example.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);

  await visit("coagulation-filtration", 1, 5);
  const chart = page.getByRole("img", { name: /Jar 4 has the lowest eligible mean/ });
  await expect(chart).toBeVisible();
  await expect(chart.locator("text").filter({ hasText: "Low pH" })).toHaveCount(2);

  await visit("sludge-thickening", 1, 1);
  const sources = page.locator(".ceu-source-strip");
  await expect(sources.locator(".ceu-print-reference").first()).toContainText("Print reference");
  await expect(sources.locator("a:not([href]), a[href='']")).toHaveCount(0);
});
