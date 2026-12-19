import { expect, test, type Locator } from "@playwright/test";

test.skip(
  !process.env.VITE_PLANT_FILM_BASE,
  "Requires a film-enabled build and the original and cutaway MP4 fixtures"
);

const gallery = "/plant-tours?edition=cutaway";
const direct = gallery + "&tour=saskatoon-recovery";
const cutaway = /\/cutaway-saskatoon-recovery\.mp4$/;
const original = /\/saskatoon-recovery\.mp4$/;

function mode(dialog: Locator, name: string) {
  return dialog.locator(".pt-modes").getByRole("button", { name, exact: true });
}

async function expectFilm(dialog: Locator, source: RegExp) {
  const video = dialog.locator("video");
  await expect(video).toBeVisible();
  await expect(video).toHaveJSProperty("controls", true);
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentSrc))
    .toMatch(source);
  return video;
}

async function expectPausedAt(media: Locator, seconds: number) {
  // Wait for the native seek to finish, including after an edition loads its own metadata.
  await expect
    .poll(() =>
      media.evaluate((el: HTMLMediaElement) =>
        el.readyState >= el.HAVE_METADATA && !el.seeking ? el.currentTime : -1
      )
    )
    .toBeCloseTo(seconds, 1);
  await expect(media).toHaveJSProperty("paused", true);
}

test("switching editions preserves the paused position within a chapter", async ({
  page,
}) => {
  await page.goto(direct);
  const dialog = page.getByRole("dialog");
  const chapters = dialog.locator(".pt-chapters");
  await expect(mode(dialog, "Cutaway films")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  const video = await expectFilm(dialog, cutaway);
  await expectPausedAt(video, 0);
  await expect(chapters.getByRole("button")).toHaveCount(4);
  await chapters.getByRole("button", { name: /Crystallization/ }).click();
  await expectPausedAt(video, 31.583);

  // A native scrub must carry across editions even when it is not at a chapter boundary.
  const position = 23.5;
  await video.evaluate((el: HTMLVideoElement, time) => {
    el.currentTime = time;
  }, position);
  await expectPausedAt(video, position);
  const current = chapters.locator('[aria-current="step"]');
  await expect(current).toContainText("Solids separation");

  await mode(dialog, "Original films").click();
  await expect(mode(dialog, "Original films")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expectPausedAt(await expectFilm(dialog, original), position);
  await expect(current).toContainText("Solids separation");

  await mode(dialog, "Interactive 3D").click();
  await expect(mode(dialog, "Interactive 3D")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(dialog.locator(".pt-equipment")).toBeVisible();
  await expectPausedAt(dialog.locator("audio"), position);
  await expect(current).toContainText("Solids separation");

  await mode(dialog, "Cutaway films").click();
  await expect(mode(dialog, "Cutaway films")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expectPausedAt(await expectFilm(dialog, cutaway), position);
  await expect(current).toContainText("Solids separation");
});

test("the featured cutaway opens from the keyboard and Escape returns focus to the gallery", async ({
  page,
}) => {
  await page.goto(gallery);
  await expect(page.locator(".pt-card")).toHaveCount(22);
  const featured = page.locator("button.pt-feature-visual");
  const body = page.locator("body");
  const overflow = await body.evaluate(el => el.style.overflow);
  await featured.press("Enter");
  const dialog = page.getByRole("dialog");
  await expectFilm(dialog, cutaway);
  await expect(body).toHaveCSS("overflow", "hidden");
  await expect
    .poll(() => dialog.evaluate(el => el.contains(document.activeElement)))
    .toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(featured).toBeFocused();
  await expect
    .poll(() => body.evaluate(el => el.style.overflow))
    .toBe(overflow);
  await expect(page).toHaveURL(
    url =>
      url.searchParams.get("edition") === "cutaway" &&
      !url.searchParams.has("tour")
  );
});

test("French edition controls and chapters fit a narrow mobile screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 810 });
  await page.addInitScript(() =>
    localStorage.setItem("echelon-site-language", "fr")
  );
  await page.goto(direct);
  const dialog = page.getByRole("dialog");
  await expect(mode(dialog, "Films en coupe")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(mode(dialog, "3D interactive")).toBeVisible();
  await expectFilm(dialog, cutaway);
  await mode(dialog, "Films originaux").click();
  await expect(mode(dialog, "Films originaux")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  const video = await expectFilm(dialog, original);
  await dialog
    .locator(".pt-chapters")
    .getByRole("button", { name: /Fertilizer/ })
    .click();
  await expectPausedAt(video, 47.167);
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(
    true
  );
  await dialog.getByRole("button", { name: "Fermer la visite" }).click();
  await expect(dialog).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  ).toBe(true);
});

test("an unavailable cutaway still lets the visitor use interactive chapters", async ({
  page,
}) => {
  await page.route(cutaway, route =>
    route.fulfill({ status: 503, body: "Film unavailable" })
  );
  await page.goto(direct);
  const dialog = page.getByRole("dialog");
  const warning = dialog.locator('[role="status"], [role="alert"]');
  await expect(warning).toBeVisible();
  await mode(dialog, "Interactive 3D").click();
  await expect(warning).toHaveCount(0);
  await expect(dialog.locator(".pt-equipment")).toBeVisible();
  await dialog
    .locator(".pt-chapters")
    .getByRole("button", { name: /Crystallization/ })
    .click();
  await expectPausedAt(dialog.locator("audio"), 31.583);
  await expect(dialog.locator(".pt-caption")).toContainText(
    "Thickening separates"
  );
});

test("the gallery defaults to cutaways and carries playback into the original film", async ({
  page,
}) => {
  await page.goto("/plant-tours");
  const gallery = page.locator(".pt-mode-row");
  await expect(mode(gallery, "Cutaway films")).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(page.locator(".pt-feature img")).toHaveAttribute(
    "src",
    /cutaways\/saskatoon-recovery.webp$/
  );
  await page.getByRole("button", { name: "Play cutaway film" }).click();
  const dialog = page.getByRole("dialog");
  const video = await expectFilm(dialog, cutaway);
  await expect(video).toHaveJSProperty("paused", false);
  await dialog.locator(".pt-chapters button").nth(2).click();
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime))
    .toBeGreaterThan(31.6);
  await mode(dialog, "Original films").click();
  const switched = await expectFilm(dialog, original);
  await expect(switched).toHaveJSProperty("paused", false);
  await expect
    .poll(() => switched.evaluate((el: HTMLVideoElement) => el.currentTime))
    .toBeGreaterThan(32);
  await expect(page).toHaveURL(/edition=original/);
});
