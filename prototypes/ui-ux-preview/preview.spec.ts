import type { Page } from "@playwright/test";
import { expect, test } from "./mediaFixture";
import { course } from "./fixtures";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

test("homepage managed and public organization logos all load offline on phone, tablet and desktop", async ({page}) => {
  const organizations = JSON.parse(await readFile(new URL("../../client/src/lib/trustedOrganizations.json", import.meta.url), "utf8"));
  const organizationCount = organizations.length;
  // Direct HTTP requests bypass the managed-storage Playwright fixture.
  for (const organization of organizations) {
    if (!organization.runtimeUrl.startsWith("/organizations/")) continue;
    const response = await page.request.get(organization.runtimeUrl);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    expect(createHash("sha256").update(await response.body()).digest("hex")).toBe(organization.sha256);
  }
  for (const width of [320, 390, 820, 1440]) {
    await page.setViewportSize({width, height:844});
    await page.goto("/#/homepage");
    const originals = page.locator('.trusted-organizations-list:not([aria-hidden])');
    const clone = page.locator('.trusted-organizations-list[aria-hidden="true"]');
    await expect(originals.locator("li")).toHaveCount(organizationCount);
    await expect(originals.locator("img")).toHaveCount(organizationCount);
    await expect(page.locator(".trusted-organizations").getByRole("img")).toHaveCount(organizationCount);
    await expect(clone).toHaveAttribute("role", "presentation");
    await expect(clone.locator("li")).toHaveCount(organizationCount);
    await expect(clone.locator("a, button, [tabindex]")).toHaveCount(0);
    await expect(clone).toBeHidden();
    for (const organization of organizations) {
      expect(organization.logoDisplayAllowed).toBe(true);
      const image = page.getByRole("img", {name:`${organization.name} logo`, exact:true});
      await expect(image).toHaveAttribute("src", organization.runtimeUrl);
      await expect(image).toBeVisible();
      await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});

test("customer logo motion runs, pauses on hover and resumes without a pause button", async ({page}) => {
  test.setTimeout(60000);
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.setViewportSize({width:1440, height:844});
  await page.goto("/#/homepage");
  const customers = page.locator(".trusted-organizations-customers");
  const original = page.locator('.trusted-organizations-list:not([aria-hidden])');
  const clone = page.locator('.trusted-organizations-list[aria-hidden="true"]');
  const pause = page.getByRole("button", {name:"Pause logo animation", exact:true});
  const organizationCount = JSON.parse(await readFile(new URL("../../client/src/lib/trustedOrganizations.json", import.meta.url), "utf8")).length;
  await expect(pause).toHaveCount(0);
  await expect(page.locator(".trusted-organizations img")).toHaveCount(organizationCount * 2);
  await expect(page.locator(".trusted-organizations").getByRole("img")).toHaveCount(organizationCount);
  await expect(page.locator(".trusted-organizations-supporter")).toHaveCount(0);
  await expect(page.locator('.trusted-organizations img[alt*="Black Entrepreneurship Alliance"], .trusted-organizations img[src*="bea_560997bf"]')).toHaveCount(0);
  await expect(clone).toHaveAttribute("role", "presentation");
  await expect(clone.locator("a, button, [tabindex]")).toHaveCount(0);
  await page.mouse.move(0, 0);
  const position = () => original.evaluateAll(elements => {
    if (elements.length !== 1) {
      throw new Error(`Expected one original customer group, found ${elements.length}`);
    }
    return elements[0].getBoundingClientRect().left;
  });
  const initial = await position();
  // A live sample can start just before the 24-second wrap on a busy runner.
  // The per-viewport geometry tests separately prove linear leftward travel.
  await expect.poll(async () => Math.abs((await position()) - initial)).toBeGreaterThan(1);

  await customers.hover();
  await expect(original).toHaveCSS("animation-play-state", "paused");
  await page.mouse.move(0, 0);
  await expect(original).toHaveCSS("animation-play-state", "running");
  const resumed = await position();
  // The marquee may wrap from its last frame to the first while CI is busy.
  // Movement in either direction across that boundary still proves it resumed.
  await expect.poll(async () => Math.abs((await position()) - resumed)).toBeGreaterThan(1);
});

// Fresh pages keep repeated WebGL renders and viewport changes from consuming
// one shared deadline. Each size retains all original geometry assertions.
for (const width of [320, 390, 820, 1440]) {
  test(`customer logo motion is seamless at ${width}px`, async ({page}) => {
    test.setTimeout(60000);
    await page.emulateMedia({reducedMotion:"no-preference"});
    await page.setViewportSize({width, height:844});
    await page.goto("/#/homepage");
    const customers = page.locator(".trusted-organizations-customers");
    await expect(customers).toBeVisible();
    // Sample from one live document. A route remount between the visibility
    // assertion and locator.evaluate must wait for the section, not hang on
    // the old element while the browser's test deadline expires.
    const geometryHandle = await page.waitForFunction(() => {
      const element = document.querySelector(".trusted-organizations-customers");
      if (!element) return false;
      const viewport = element.querySelector(".trusted-organizations-viewport")!.getBoundingClientRect();
      const groups = [...element.querySelectorAll(".trusted-organizations-list")];
      const animations = groups.map(group => group.getAnimations()[0]);
      if (animations.some(animation => !animation)) throw new Error("Both customer groups must animate");
      const samples = [0, 6000, 12000, 18000, 23999, 24000].map(time => {
        animations.forEach(animation => { animation.currentTime = time; });
        const [first, second] = groups.map(group => group.getBoundingClientRect());
        const firstTile = groups[0].firstElementChild!.getBoundingClientRect();
        const cloneTile = groups[1].firstElementChild!.getBoundingClientRect();
        return {time, firstLeft:first.left, firstWidth:first.width, secondWidth:second.width,
          seam:second.left - first.right, leftCoverage:viewport.left - first.left,
          rightCoverage:second.right - viewport.right, firstTile:firstTile.left, cloneTile:cloneTile.left};
      });
      return {viewportWidth:viewport.width, samples, timings:animations.map(animation => animation.effect!.getTiming())};
    });
    const geometry = await geometryHandle.jsonValue();
    if (!geometry) throw new Error("Customer organization geometry was unavailable");
    for (const timing of geometry.timings) {
      expect(timing.duration).toBe(24000);
      expect(timing.easing).toBe("linear");
      expect(timing.iterations).toBe(Infinity);
    }
    for (const sample of geometry.samples) {
      expect(sample.firstWidth).toBeGreaterThanOrEqual(geometry.viewportWidth);
      expect(sample.secondWidth).toBeCloseTo(sample.firstWidth, 2);
      expect(Math.abs(sample.seam)).toBeLessThan(0.1);
      expect(sample.leftCoverage).toBeGreaterThanOrEqual(-0.1);
      expect(sample.rightCoverage).toBeGreaterThanOrEqual(-0.1);
    }
    expect(geometry.samples[1].firstLeft).toBeLessThan(geometry.samples[0].firstLeft);
    expect(Math.abs(geometry.samples[4].cloneTile - geometry.samples[0].firstTile)).toBeLessThan(1);
    expect(geometry.samples[5].firstTile).toBeCloseTo(geometry.samples[0].firstTile, 2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test(`customer logos are static for reduced motion at ${width}px`, async ({page}) => {
    test.setTimeout(60000);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.setViewportSize({width, height:844});
    await page.goto("/#/homepage");
    const customers = page.locator(".trusted-organizations-customers");
    const original = page.locator('.trusted-organizations-list:not([aria-hidden])');
    const clone = page.locator('.trusted-organizations-list[aria-hidden="true"]');
    const organizationCount = JSON.parse(await readFile(new URL("../../client/src/lib/trustedOrganizations.json", import.meta.url), "utf8")).length;
    await expect(customers).toBeVisible();
    await expect(clone).toBeHidden();
    await expect(page.locator(".trusted-organizations-pause")).toBeHidden();
    await expect(original).toHaveCSS("animation-name", "none");
    await expect(original).toHaveCSS("transform", "none");
    expect(await original.evaluate(element => {
      const viewport = element.closest(".trusted-organizations-viewport")!.getBoundingClientRect();
      return [...element.children].every(child => {
        const rect = child.getBoundingClientRect();
        return rect.left >= viewport.left - 0.1 && rect.right <= viewport.right + 0.1;
      });
    })).toBe(true);
    await expect(page.locator(".trusted-organizations").getByRole("img")).toHaveCount(organizationCount);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
}

test("offline preview embeds and loads the approved Echelon font families without remote font URLs", async ({page}) => {
  const fonts = await readFile(new URL("./restoration-fonts.css", import.meta.url), "utf8");
  expect(fonts).toContain('font-family: "Manrope"');
  expect(fonts).toContain('font-family: "Source Sans 3"');
  expect(fonts).toContain("data:font/woff2;base64,");
  expect(fonts).toContain("Copyright 2018 The Manrope Project Authors");
  expect(fonts).toContain("Copyright 2010-2020 Adobe");
  expect(fonts).toContain("SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007");
  expect(fonts).not.toContain("Sora");
  expect(fonts).not.toMatch(/src:\s*url\(https?:\/\//);

  await page.goto("/#/homepage");
  await expect.poll(() => page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter(font => font.status === "loaded")
      .map(font => font.family.replaceAll('"', ""));
  })).toEqual(expect.arrayContaining(["Manrope", "Source Sans 3"]));
});

async function checkMobileDestinations(page: Page) {
  const menu = page.getByRole("dialog", {name:"Explore Echelon", exact:true});
  const blog = menu.locator(".echelon-mobile-community").getByRole("link", {name:"Blog", exact:true});
  await expect(blog).toBeVisible();
  await expect(blog).toHaveAttribute("href", "#/blog");
  const resources = menu.locator("details").filter({has:page.locator("summary", {hasText:/^Study resources\s*$/})});
  await expect(resources).not.toHaveAttribute("open", "");
  await resources.locator("summary").click();
  await expect(resources).toHaveAttribute("open", "");
  const education = resources.getByRole("link", {name:"Continuing education", exact:true});
  await expect(education).toBeVisible();
  await expect(education).toHaveAttribute("href", "#/continuing-education");
}

test("real homepage keeps the approved light technical design and both free OIT entry points on a phone", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/homepage");
  const heroTitle = page.getByRole("heading", {name:"See how it works. Master the exam.", level:1, exact:true});
  await expect(heroTitle).toBeVisible();
  await expect(heroTitle).toHaveCSS("font-family", /Manrope/);
  await expect.poll(() => page.locator(".echelon-brand img").evaluate((image: HTMLImageElement) => image.naturalWidth > 0)).toBe(true);
  await page.getByRole("button", {name:"Open navigation menu", exact:true}).click();
  await checkMobileDestinations(page);
  await page.getByRole("dialog").getByRole("button", {name:"Close navigation menu", exact:true}).click();
  const previewTrigger = page.getByRole("button",{name:"New to the field? Try a free OIT preview",exact:true});
  await expect(previewTrigger).toHaveAttribute("aria-expanded", "false");
  await expect(previewTrigger).toHaveAttribute("aria-controls", "oit-preview-choice");
  await previewTrigger.click();
  await expect(previewTrigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#oit-preview-choice")).toBeVisible();
  await expect(page.locator("#oit-preview-choice").getByRole("link",{name:/Water OIT.*Start with 15 free questions/})).toHaveAttribute("href",/^#?\/quiz$/);
  await expect(page.locator("#oit-preview-choice").getByRole("link",{name:/Wastewater OIT.*Start with 15 free questions/})).toHaveAttribute("href",/^#?\/oit-ww$/);
  await page.getByRole("button", {name:"Close practice preview options", exact:true}).click();
  await expect(page.locator("#oit-preview-choice")).toHaveCount(0);
  await expect(previewTrigger).toHaveAttribute("aria-expanded", "false");
  await expect(previewTrigger).toBeFocused();
  await expect(page.locator(".homepage-hero").getByRole("link",{name:"Find your course",exact:true})).toHaveAttribute("href", "#find-course");
  await expect(page.locator("#courses").getByRole("heading",{name:"What’s your trade?",exact:true})).toBeVisible();
  await expect(page.locator("#courses").getByLabel("1. Province")).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/ui-workspace/homepage-mobile.png",fullPage:true});
});

test("the homepage keeps pump selection and answer state across keyboard-accessible examples", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/homepage");
  const demo = page.locator(".homepage-showcase");
  const tabs = demo.getByRole("tab");
  await expect(tabs).toHaveText(["Equipment", "Practice", "AI Tutor"]);
  await demo.getByRole("button", {name:"Next part"}).click();
  await expect(demo.getByRole("link", {name:"Open in Equipment Lab"})).toHaveAttribute("href", /^#?\/equipment-lab\/centrifugal-pump\?part=casing$/);
  await tabs.first().press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await demo.getByRole("textbox").fill("2160");
  await demo.getByRole("button", {name:"Check answer"}).click();
  await expect(demo.getByRole("status")).toContainText("Correct.");
  await tabs.nth(1).press("End");
  await expect(tabs.last()).toBeFocused();
  await expect(demo.getByText("Sample conversation")).toBeVisible();
  await demo.getByRole("button", {name:"What causes the pressure to drop?"}).click();
  await expect(demo.getByText(/Imagine a clogged strainer/)).toBeVisible();
  await demo.getByRole("button", {name:"See the pump"}).click();
  await expect(tabs.first()).toBeFocused();
  await expect(demo.getByText("Volute casing")).toBeVisible();
  await tabs.first().press("ArrowRight");
  await expect(demo.getByRole("textbox")).toHaveValue("2160");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the pump remains selectable without WebGL and a small phone can open secondary content", async ({page}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(this: HTMLCanvasElement, name: string, ...args: unknown[]) {
      return name === "webgl2" ? null : Reflect.apply(original, this, [name, ...args]);
    } as typeof original;
  });
  await page.setViewportSize({width:320,height:720});
  await page.goto("/#/homepage");
  const demo = page.locator(".homepage-showcase");
  await demo.locator('.pump-diagram [data-part="motor"] rect').click({position:{x:14,y:4}});
  await expect(demo.getByText("Motor", {exact:true})).toBeVisible();
  await expect(demo.locator("canvas")).toHaveCount(0);
  for (const panel of [".homepage-tours", "#teams details", "#contact details"]) {
    const details = page.locator(panel);
    const initiallyOpen = panel === ".homepage-tours";
    await expect(details).toHaveJSProperty("open", initiallyOpen);
    // Plant tours are deliberately open on entry. Verify the native close
    // control before testing the same open interaction as other disclosures.
    if (initiallyOpen) {
      await details.locator("summary").first().click();
      await expect(details).not.toHaveAttribute("open", "");
    }
    await details.locator("summary").first().click();
    await expect(details).toHaveAttribute("open","");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    await details.locator("summary").first().click();
    await expect(details).not.toHaveAttribute("open", "");
  }
  await demo.getByRole("link", {name:"Open in Equipment Lab"}).click();
  await expect(page.getByRole("heading", {name:"Electric motor", exact:true})).toBeVisible();
  await expect(page.locator("#lab-check")).toContainText("Study Electric motor");
});

test("the exam blueprint heading has high contrast on the OIT course page", async ({page}) => {
  await page.goto("/#/courses/oit");
  const title = page.getByRole("heading", {name:"Check your certification requirements", exact:true});
  await expect(title).toHaveCSS("color", "rgb(255, 255, 255)");
});

test("phone practice keeps the question first and opens secondary actions on demand", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/class1-water");
  const question = page.getByTestId("practice-question");
  await expect(question).toBeVisible();
  const options = page.locator(".practice-options");
  const summary = options.locator("summary");
  const moduleFilter = options.getByRole("combobox", {name:"Module", exact:true});
  const shortcuts = page.locator(".practice-content .practice-quick-links");
  const quick10 = shortcuts.getByRole("link", {name:/Quick 10/});
  await expect(moduleFilter).toBeHidden();
  await expect(quick10).toBeVisible();
  expect(await shortcuts.evaluate(el => el.getBoundingClientRect().top >=
    document.querySelector(".qs-question-card")!.getBoundingClientRect().bottom)).toBe(true);
  const answer = page.locator(".qs-question-card button[aria-pressed]").first();
  await answer.click();
  await summary.press("Enter");
  await expect(moduleFilter).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(moduleFilter).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(summary).toBeFocused();
  await summary.press("Space");
  await expect(moduleFilter).toBeHidden();
  await expect(answer).toHaveAttribute("aria-pressed","true");
  await page.setViewportSize({width:1280,height:844});
  await expect(quick10).toBeVisible();
  await expect(page.locator(".practice-quick-links")).toHaveCount(1);
  await expect(answer).toHaveAttribute("aria-pressed","true");
});

test("Jobs and Blog are reachable from the homepage and learning desktop navigation", async ({page}) => {
  await page.setViewportSize({width:1280,height:844});
  await page.goto("/#/homepage");
  const jobs = page.locator(".homepage-footer").getByRole("link", {name:"Jobs", exact:true});
  await expect(jobs).toBeVisible();
  await expect(jobs).toHaveAttribute("href", /^#?\/jobs$/);
  await page.getByRole("button", {name:"Resources", exact:true}).click();
  const blog = page.locator("#echelon-resources-menu").getByRole("link", {name:/^Blog\b/});
  await expect(blog).toBeVisible();
  await expect(blog).toHaveAttribute("href", /^#?\/blog$/);
  await page.goto("/#/class1-water");
  // The first question can exist before ownership/access settles and resets it.
  // Reuse the identity suite's committed, idle scope + render-turn readiness.
  await expect.poll(() => page.evaluate(async () => {
    const ready = () => {
      const state = window.__echelonPreviewPracticeReady?.();
      const question = document.querySelector<HTMLElement>('[data-testid="practice-question"]');
      return state?.ownershipReady && state.initialized && !state.questionStatus && state.questionId !== null
        && question?.id && question.dataset.questionId === String(state.questionId)
        ? `${question.id}:${state.questionId}` : null;
    };
    const before = ready();
    if (!before) return false;
    await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    return ready() === before;
  })).toBe(true);
  await page.getByRole("button", {name:"Resources", exact:true}).click();
  for (const {label, href} of [{label:"Jobs", href:/^#?\/jobs$/}, {label:"Blog", href:/^#?\/blog$/}]) {
    const link = page.locator("#echelon-resources-menu").getByRole("link", {name: new RegExp("^" + label + "\\b")});
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", href);
  }
});

test("restored navigation keeps account controls on screen on a narrow laptop", async ({page}) => {
  await page.setViewportSize({width:1100,height:844});
  await page.goto("/#/homepage");
  const trigger = page.getByRole("button", {name:"Open navigation menu", exact:true});
  await expect(trigger).toBeVisible();
  expect(await page.locator(".echelon-nav-actions").evaluate(element => element.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
  await trigger.click();
  await checkMobileDestinations(page);
  await expect(page.locator(".echelon-mobile-actions").getByRole("link", {name:/My account|Sign in/})).toBeVisible();
});

test("finder keeps province, system and level aligned, and resets dependent choices", async ({page}) => {
  await page.goto("/");
  await page.getByLabel("1. Province").selectOption("mb");
  await page.getByLabel("2. System").selectOption("wastewater-collection");
  await page.getByLabel("3. Level").selectOption("wpi-class4-water-coll");
  await expect(page.getByRole("link",{name:"Try this course"})).toHaveAttribute("href","/wpi-class4-water-coll?province=MB");
  await page.getByLabel("1. Province").selectOption("on");
  await expect(page.getByLabel("2. System")).toHaveValue("");
  await expect(page.getByLabel("3. Level")).toBeDisabled();
  await expect(page.getByLabel("2. System").locator('option[value="water-distribution"]')).toHaveText("Water distribution and supply");
  await page.getByLabel("2. System").selectOption("water-distribution");
  await page.getByLabel("3. Level").selectOption("class3-water-dist");
  await expect(page.locator(".course-finder-result")).toContainText("Class 3 Water Distribution and Supply");
  await expect(page.getByRole("link", {name:"Try this course"})).toHaveAttribute("href", "/class3-water-dist?province=ON");
  await page.getByLabel("1. Province").selectOption("mb");
  await expect(page.getByLabel("2. System").locator('option[value="water-distribution"]')).toHaveText("Water distribution");
  await page.screenshot({path:"test-results/ui-workspace/course-finder.png",fullPage:true});
});

test("practice accepts an answer without confidence and filters the actual sample pool", async ({page}) => {
  await page.goto("/#/class1-water");
  await expect(page.getByRole("button",{name:"Choose an answer",exact:true})).toBeDisabled();
  const answer=page.getByRole("button").filter({hasText:"Run jar tests using"});
  await expect(page.locator(".qs-question-card")).toBeVisible();
  await page.locator(".practice-options summary").click();
  await page.getByRole("combobox", {name:"Module", exact:true}).selectOption("Coagulation & Flocculation");
  await page.locator(".practice-options summary").click();
  await answer.click();
  await expect(page.getByRole("button",{name:"Confirm Answer"})).toBeEnabled();
  await page.getByRole("button",{name:"Confirm Answer"}).click();
  await expect(page.getByText("Jar tests help compare doses",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Read topic notes"})).toBeVisible();
  await page.getByRole("button",{name:"Read topic notes"}).click();
  await expect(page.getByText("Review pH, alkalinity and the plant's response",{exact:false})).toBeVisible();
  await page.screenshot({path:"test-results/ui-workspace/practice-notes.png",fullPage:true});
});

for (const width of [320, 390, 720, 820]) {
  for (const tutorOpen of [false, true]) {
    test(`practice navigation fits and retains history at ${width}px with tutor ${tutorOpen ? "open" : "closed"}`, async ({page}) => {
      await page.setViewportSize({width, height:844});
      await page.goto("/#/class1-water");
      const question = page.getByTestId("practice-question");
      await expect(question).toBeVisible();
      const firstQuestion = await question.innerText();
      const confirm = page.getByRole("button", {name:"Confirm Answer", exact:true});
      const chooseAnswer = page.getByRole("button", {name:"Choose an answer", exact:true});
      await expect(chooseAnswer).toBeDisabled();
      await expect(page.getByRole("button", {name:"← Back to previous answer", exact:true})).toHaveCount(0);
      await page.locator('.qs-question-card button[aria-pressed]').first().click();
      await expect(confirm).toBeEnabled();
      await confirm.click();
      await page.getByRole("button", {name:"Next Question →", exact:true}).click();
      await expect(question).not.toHaveText(firstQuestion);
      const secondQuestion = await question.innerText();
      await expect(chooseAnswer).toBeDisabled();
      await expect(page.getByRole("button", {name:"← Back to previous answer", exact:true})).toBeVisible();
      expect(await chooseAnswer.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
      await page.locator('.qs-question-card button[aria-pressed]').first().click();
      await expect(confirm).toBeEnabled();
      expect(await confirm.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
      await confirm.click();
      if (tutorOpen) {
        await page.getByRole("button", {name:"Ask the Tutor about this question", exact:true}).click();
        await expect(page.getByRole("dialog", {name:"AI Tutor"})).toBeVisible();
      }
      const back = page.getByRole("button", {name:"← Back to previous answer", exact:true});
      const next = page.getByRole("button", {name:"Next Question →", exact:true});
      for (const button of [back, next]) {
        await expect(button).toBeVisible();
        expect(await button.evaluate(el => {
          const rect = el.getBoundingClientRect();
          const card = el.closest(".qs-question-card")!.getBoundingClientRect();
          return rect.left >= card.left && rect.right <= card.right && rect.left >= 0 && rect.right <= innerWidth && el.scrollWidth <= el.clientWidth;
        })).toBe(true);
      }
      if (width === 320) {
        // Opening the tutor scrolls the page. Read both rectangles in the same
        // browser frame so a scroll cannot skew the vertical order.
        const [backBottom, nextTop] = await next.evaluate(
          (forward, previous) => [previous.getBoundingClientRect().bottom, forward.getBoundingClientRect().top],
          await back.elementHandle(),
        );
        expect(nextTop).toBeGreaterThanOrEqual(backBottom);
      }
      await back.click();
      await expect(question).toHaveText(firstQuestion);
      await page.getByRole("button", {name:"Next Question →", exact:true}).click();
      await expect(question).toHaveText(secondQuestion);
      if (tutorOpen) await expect(page.getByRole("dialog", {name:"AI Tutor"})).toBeVisible();
    });
  }
}

test("learner gets one primary step with charts in Progress", async ({page}) => {
  await page.goto("/#/dashboard");
  await expect(page.getByRole("region",{name:"Your next study step"})).toBeVisible();
  await expect(page.getByRole("link",{name:"Continue studying"})).toHaveAttribute("href",/class1-water/);
  await expect(page.getByRole("region",{name:"Study activity and history"})).toHaveCount(0);
  await page.screenshot({path:"test-results/ui-workspace/learner-dashboard.png",fullPage:true});
  await page.getByRole("button",{name:"Quiz progress and tutor history",exact:true}).click();
  await expect(page.getByRole("region",{name:"Study activity and history"})).toBeVisible();
});

async function openManagerReport(page: Page) {
  const report = page.locator(".manager-workspace .team-outcomes-report");
  await expect(report).toBeHidden();
  await page.getByRole("button",{name:"Reports and outcomes",exact:true}).click();
  await expect(report).toBeVisible();
  const grid = report.locator(".manager-summary-grid");
  await expect(grid).toBeVisible();
  await expect(grid.locator(":scope > *")).toHaveCount(4);
  expect(await grid.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(" ").length)).toBe(4);
}

test("manager can find a learner and inspect study details without a second active table", async ({page}) => {
  await page.goto("/#/team");
  await expect(page.getByRole("heading",{name:"Your operators"})).toBeVisible();
  await expect(page.locator(".manager-roster").getByText("Assigned · not started",{exact:true})).toBeVisible();
  await page.getByLabel("Find an operator").fill("Lee");
  await expect(page.locator(".manager-roster tbody tr")).toHaveCount(1);
  await expect(page.locator(".manager-roster tbody")).toContainText("Lee Morgan");
  await page.getByLabel("Find an operator").fill("");
  await page.locator(".manager-roster tbody tr").filter({hasText:"Jordan Mercer"}).locator("summary").click();
  await expect(page.getByText("Recent mocks: 73%",{exact:false})).toBeVisible();
  await page.screenshot({path:"test-results/ui-workspace/manager-dashboard.png",fullPage:true});
  await openManagerReport(page);
  await expect(page).toHaveURL(/\?view=reports#\/team$/);
  const coursePassProgress=page.getByRole("table",{name:"Course Pass study progress"});
  await expect(coursePassProgress).toBeVisible();
  await expect(coursePassProgress.getByRole("row").filter({hasText:"taylor@example.test"})).toContainText("100");
  await expect(coursePassProgress.getByRole("row").filter({hasText:"taylor@example.test"})).toContainText("73%");
  await expect(page.getByRole("heading",{name:"Your operators"})).toHaveCount(0);
  await page.getByRole("button",{name:"Operators and access",exact:true}).click();
  await expect(coursePassProgress).toBeHidden();
  await expect(page).toHaveURL("/#/team");
  await expect(page.getByRole("heading",{name:"Your operators"})).toBeVisible();
});

test("CEU remains a self-paced lesson, final exam and certificate flow", async ({page}) => {
  await page.goto(`/#/continuing-education/${course.key}`);
  await expect(page.getByRole("button",{name:"Continue learning"})).toBeVisible();
  await page.screenshot({path:"test-results/ui-workspace/ceu-overview.png",fullPage:true});
  await page.getByRole("button",{name:"Continue learning"}).click();
  await expect(page.getByText("Slide 1 of",{exact:false})).toBeVisible();
  await page.getByRole("button",{name:"Next",exact:true}).click();
  await expect(page.getByText("Slide 2 of",{exact:false})).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Progress saved");
  await page.getByRole("button",{name:"Course overview",exact:true}).click();
  await page.getByRole("button",{name:"Continue learning"}).click();
  await expect(page.getByText("Slide 2 of",{exact:false})).toBeVisible();
  await page.screenshot({path:"test-results/ui-workspace/ceu-lesson.png",fullPage:true});
});

for (const width of [390, 720, 760, 1280]) {
  test(`CEU rendered headers leave lesson controls accessible at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height:844});
    await page.goto(`/#/continuing-education/${course.key}`);
    // Remove only the fixture review toolbar, not application shell elements.
    await page.addStyleTag({content:".preview-review-bar, .preview-ceu-tools { display:none; }"});
    const context = page.getByRole("region", {name:"Continuing education course workspace"});
    const siteHeader = page.locator(".ceu-screen > .echelon-site-header");
    await expect(siteHeader).toBeVisible();
    await expect.poll(async () => context.evaluate(element => {
      const header = element.parentElement!.querySelector(".echelon-site-header")!;
      return Math.abs(element.getBoundingClientRect().top - header.getBoundingClientRect().bottom) < 1;
    })).toBe(true);

    await page.getByRole("button", {name:"Continue learning"}).click();
    await expect(siteHeader).toHaveCount(0);
    await expect.poll(() => context.evaluate(element => element.getBoundingClientRect().top)).toBe(0);
    if (width <= 760) {
      const trigger = page.getByRole("button", {name:"Course modules", exact:true});
      await expect(trigger).toBeVisible();
      expect(await trigger.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const header = document.querySelector(".ceu-course-context")!.getBoundingClientRect();
        return rect.top >= header.bottom && element.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      })).toBe(true);
      await trigger.click();
      const drawer = page.getByRole("complementary", {name:"Course progress"});
      await expect(drawer).toHaveClass(/is-open/);
      await expect.poll(() => drawer.evaluate(element => {
        const header = document.querySelector(".ceu-course-context")!.getBoundingClientRect();
        return Math.abs(element.getBoundingClientRect().top - header.bottom) < 1;
      })).toBe(true);
      // Resize the real context to exercise wrapped text/status clearance.
      await context.locator(".ceu-course-context-inner").evaluate(element => {
        (element as HTMLElement).style.paddingBlock = "24px";
      });
      await expect.poll(() => drawer.evaluate(element => {
        const header = document.querySelector(".ceu-course-context")!.getBoundingClientRect();
        return Math.abs(element.getBoundingClientRect().top - header.bottom) < 1;
      })).toBe(true);
      await drawer.locator(".ceu-sidebar-module > button").first().click();
      await expect(drawer).not.toHaveClass(/is-open/);
    }
    await page.evaluate(() => window.scrollTo(0, 320));
    await expect.poll(() => context.evaluate(element => element.getBoundingClientRect().top)).toBe(0);
    await page.getByRole("button", {name:"Course overview", exact:true}).click();
    await expect(siteHeader).toBeVisible();
    await expect.poll(async () => context.evaluate(element => {
      const header = element.parentElement!.querySelector(".echelon-site-header")!;
      return element.getBoundingClientRect().top >= header.getBoundingClientRect().bottom - 1;
    })).toBe(true);
  });
}

test("active mock fits a phone and question navigation is available", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/mock");
  // Starting during the fixture's guest-to-user change intentionally discards
  // the old actor's response. Wait for auth.me, not dashboardAuth.me navigation.
  await page.waitForFunction(() =>
    JSON.parse(localStorage.getItem("manus-runtime-user-info") ?? "null")?.id === 1
  );
  await page.getByRole("button",{name:/Start Exam/}).click();
  await expect(page.locator(".mes-active-grid")).toBeVisible({timeout:30000});
  await expect(page.locator(".mes-navigator")).not.toHaveAttribute("open","");
  await page.locator(".mes-navigator summary").click();
  await page.getByRole("button",{name:"Question 5, unanswered",exact:true}).click();
  await expect(page.locator(".mes-navigator")).not.toHaveAttribute("open","");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/ui-workspace/mock-mobile.png",fullPage:true});
});

test("mobile manager and practice have no horizontal overflow", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/team");
  await expect(page.locator(".manager-roster tbody tr")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/ui-workspace/manager-mobile.png",fullPage:true});
  await page.getByRole("button",{name:"Practice",exact:true}).first().click();
  await expect(page.locator(".qs-question-card")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/ui-workspace/practice-mobile.png",fullPage:true});
});

test("quiz settings contain keyboard focus and return it on Escape", async ({page}) => {
  await page.goto("/#/class1-water");
  await page.locator(".practice-options summary").click();
  const opener = page.getByRole("button", {name:"Quiz Settings"});
  await opener.click();
  const dialog = page.getByRole("dialog", {name:"Quiz Settings"});
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("button", {name:"Close Quiz Settings"})).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", {name:"Close Quiz Settings"})).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("flashcard options retain module filters, shuffle and learning decisions", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/flashcards");
  const options=page.locator(".fc-options");
  await expect(page.getByTestId("flashcard-study-card")).toBeVisible();
  await expect(options).not.toHaveAttribute("open", "");
  await options.locator("summary").click();
  await page.getByRole("button", {name:"Sedimentation",exact:true}).click();
  await expect(page.getByTestId("flashcard-prompt")).toContainText("clarifier");
  await page.getByRole("button", {name:"Shuffle",exact:true}).click();
  await expect(page.getByTestId("flashcard-prompt")).toContainText("clarifier");
  await options.locator("summary").click();
  await page.getByRole("button", {name:"Reveal answer",exact:true}).click();
  await expect(page.getByRole("button", {name:"Still Learning",exact:true})).toBeVisible();
  await expect(page.getByRole("button", {name:"Got It!",exact:true})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/ui-workspace/flashcards-mobile.png",fullPage:true});
});

test("formula and account screens retain their original functions and approved readable type", async ({page}) => {
  await page.goto("/#/formulas-water1");
  await expect(page.getByRole("heading", {name:/Class 1 Water Treatment/})).toBeVisible();
  await page.getByPlaceholder("Search formulas, variables, or topics…").fill("CT Value");
  await expect(page.getByText("CT (mg·min/L) = C (mg/L) × T (min)", {exact:false})).toBeVisible();
  await expect(page.getByText("Turbidity Removal Efficiency", {exact:true})).toHaveCount(0);
  await page.getByRole("button", {name:"Account",exact:true}).first().click();
  await expect(page.getByRole("heading", {name:"My Account",exact:true})).toBeVisible();
  await expect(page.locator(".account-page")).toHaveCSS("font-family", /Source Sans 3/);
  await expect(page.locator(".account-page")).toHaveCSS("color", "rgb(0, 0, 0)");
});

test("admin keeps all eighteen destinations in five native navigation sections", async ({page}) => {
  await page.setViewportSize({width:1280,height:844});
  await page.goto("/#/admin");
  const navigation = page.getByRole("navigation", {name:"Admin sections"});
  await expect(page.getByRole("heading", {name:"Overview", exact:true})).toBeVisible();
  await expect(navigation.locator(":scope > .admin-sidebar-group")).toHaveCount(5);
  await expect(navigation.locator("details")).toHaveCount(4);
  await expect(navigation.locator("details[open]")).toHaveCount(0);
  await expect(navigation.locator(".admin-sidebar-button")).toHaveCount(15);
  const groups = [
    ["Customers", ["Organizations", "Training delivery", "Captured leads"]],
    ["Sales", ["Sales & purchases", "Subscriptions"]],
    ["Learning", ["Question review", "Learners", "Exam results", "Feedback"]],
    ["More tools", ["System health", "Error reports", "Recovery review", "Data explorer", "Changelog"]],
  ] as const;
  for (const [group, destinations] of groups) {
    const disclosure = navigation.locator("details").filter({has:page.locator("summary", {hasText:new RegExp(`^${group}$`)})});
    await disclosure.locator("summary").focus();
    await page.keyboard.press("Enter");
    await expect(disclosure).toHaveAttribute("open", "");
    for (const label of destinations) {
      const destination = disclosure.getByRole("button", {name:label, exact:true});
      await destination.click();
      await expect(destination).toHaveAttribute("aria-current", "page");
      await expect(destination).toBeFocused();
      await expect(page.getByRole("heading", {name:label, exact:true}).first()).toBeVisible();
      // Wait for the synthetic transport too, not only the synchronous header.
      await page.waitForTimeout(180);
      await expect(page.locator(".admin-portal")).toBeVisible();
      await expect(disclosure).toHaveAttribute("open", "");
    }
    await disclosure.locator("summary").focus();
    await page.keyboard.press("Space");
    await expect(disclosure).not.toHaveAttribute("open", "");
  }
  await expect(page).toHaveURL(/\?view=changelog#\/admin$/);
  await navigation.getByRole("button", {name:"Business overview",exact:true}).click();
  await expect(page).toHaveURL("/#/admin");
  await expect(page.getByRole("heading", {name:"Overview",exact:true})).toBeVisible();
});

test("admin overview shows the sales chart and map above the fold with closed reports", async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/#/admin");
  const summary = page.getByRole("region", {name:"Business summary"});
  await expect(summary).toContainText("CA$169600.00");
  await expect(summary).toContainText("US$126745.00");
  await expect(summary).toContainText("CA$400.00");
  await expect(summary).toContainText("1 · CA$179.00");
  await expect(summary).toContainText("66.7%");
  await expect(summary).toContainText("60%");
  await expect(summary.getByText("Hiring add-on payments are not included; this is not a complete cash/receipts reconciliation.", {exact:true})).toBeVisible();
  const reports = page.locator(".admin-report-details");
  const reportTitles = ["Paid course starts · 30 days", "More business and learning metrics", "Team orders and revenue", "Product metrics · last 30 days", "Continuing education · last 30 days"];
  for (const title of reportTitles) await expect(reports.filter({has:page.locator(":scope > summary", {hasText:title})})).toHaveCount(1);
  const founderReports = reports.filter({has:page.locator(":scope > summary", {hasText:/^Acquisition costs, course sales and verified results · 30 days$/})});
  await expect(founderReports).toHaveCount(1);
  await expect(reports).toHaveCount(reportTitles.length + 1);
  await expect(page.locator(".admin-report-details[open], .admin-metric-definition[open]")).toHaveCount(0);
  await expect(page.locator(".admin-priority-item")).toHaveCount(3);
  await expect(page.locator("#admin-founder-title")).toHaveCSS("font-family", /Manrope/);
  await expect(page.locator(".admin-portal")).toHaveCSS("font-family", /Source Sans 3/);
  await page.evaluate(() => document.fonts.ready);
  // The fixture review toolbar is outside the real application workspace.
  await expect(page.locator(".fi-primary")).toBeVisible();
  expect(await page.locator(".fi-primary").evaluate(element => element.getBoundingClientRect().bottom - element.closest(".admin-portal")!.getBoundingClientRect().top)).toBeLessThan(900);
  const games = page.getByRole("region", {name:"Games activity", exact:true});
  await expect(games.getByRole("status")).toContainText("No tracked course-game answers in this period.");
  expect(await games.evaluate(element => element.previousElementSibling?.matches("details.admin-report-details"))).toBe(true);
  await expect(games.getByRole("combobox", {name:"Period"})).toHaveValue("30");
  await games.getByRole("combobox", {name:"Period"}).selectOption("7");
  await expect(games.getByRole("status")).toContainText("No tracked course-game answers in this period.");
  await expect(games.getByRole("combobox", {name:"Period"})).toHaveValue("7");
  await games.getByRole("combobox", {name:"Period"}).selectOption("30");
  await expect(games.getByRole("status")).toContainText("No tracked course-game answers in this period.");
  await page.screenshot({path:"test-results/ui-workspace/overview-desktop.png",fullPage:true});
  const paidReport = reports.filter({has:page.locator(":scope > summary", {hasText:/^Paid course starts · 30 days$/})});
  await expect(paidReport.getByText(/active individual orders have no recorded check/)).toBeHidden();
  await paidReport.locator(":scope > summary").click();
  await expect(paidReport).toHaveAttribute("open", "");
  await expect(paidReport).toContainText("8 of 10 observed orders have a server-verified answer in the purchased course.");
  await expect(paidReport.getByText(/2 of 12 active individual orders have no recorded check/)).toBeVisible();
  await expect(paidReport.getByText(/A missing answer alone does not establish a lockout/)).toBeVisible();
  await expect(paidReport.getByRole("button", {name:"Review purchases →", exact:true})).toBeVisible();
  await paidReport.locator(":scope > summary").click();
  await expect(paidReport).not.toHaveAttribute("open", "");
  await summary.locator("article").first().locator("summary").click();
  await expect(summary).toContainText("Not net of refunds, disputes or fees.");
  const teamSummary = summary.locator("article").nth(1);
  await teamSummary.locator("summary").click();
  await expect(teamSummary).toContainText("2 paid team orders covering 5 licences");
  const teamReport = page.locator(".admin-report-details").filter({has:page.locator(":scope > summary", {hasText:"Team orders and revenue"})});
  await teamReport.locator(":scope > summary").click();
  await expect(page.locator('.admin-ledger-table-wrap[aria-label="Team orders"]')).toBeVisible();
  await teamReport.locator(":scope > summary").click();
  await page.getByRole("button", {name:/01 Inspect paid conversion/}).click();
  await expect(page.getByRole("heading", {name:"Sales & purchases",exact:true})).toBeVisible();
  const sales = page.locator(".admin-sidebar-group").filter({has:page.locator("summary", {hasText:/^Sales$/})});
  await expect(sales).toHaveAttribute("open", "");
  await expect(page.locator(".admin-priority-item")).toHaveCount(0);
});

test("admin sales filters, keyboard comparison and regional drill-down work on phone and desktop", async ({page}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({width, height:900});
    await page.goto("/#/admin");
    await page.reload();
    const chart = page.getByRole("region", {name:"Daily sales and orders"});
    await expect(chart).toContainText("CA$16,292.00");
    await page.locator(".fi-header").getByRole("button", {name:"USD"}).click();
    // Four FL Distribution Level 3 fixture orders use the current US$129 price.
    await expect(chart).toContainText("US$11,176.00");
    await chart.getByRole("button", {name:"Orders", exact:true}).click();
    await expect(chart.locator(".fi-total strong")).toHaveText("94");
    const slider = chart.getByRole("slider");
    await slider.press("Home");
    await expect(slider).toHaveAttribute("aria-valuenow","1");
    await slider.press("ArrowRight");
    await expect(slider).toHaveAttribute("aria-valuenow","2");
    const comparison = chart.getByRole("button", {name:"Compare previous period"});
    await comparison.click();
    await expect(comparison).toHaveAttribute("aria-pressed","false");
    await page.getByLabel("Study region by revenue").selectOption("US-TX");
    await page.getByRole("button", {name:"View courses for Texas"}).click();
    const detail = page.locator("#founder-region-detail");
    await expect(detail).toHaveAttribute("open","");
    await expect(detail.locator("select")).toHaveValue("US-TX");
    await expect(detail.locator("tbody")).toContainText("US-TX");
    await expect(detail.locator("tbody")).not.toContainText("US-CA");
    for (const period of ["7","90"]) {
      await page.getByLabel("Sales period").selectOption(period);
      await expect(slider).toHaveAttribute("aria-valuemax",period);
      await expect(page.locator(".fi-kpis")).toContainText(period+" complete days");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});

test("admin spend editing locks its currency and dates, cancels safely and resets regional filters", async ({page}) => {
  const apiRequests: string[] = [];
  page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url()); });
  await page.goto("/#/admin");
  const report = page.locator(".admin-report-details").filter({has:page.locator(":scope > summary", {hasText:/^Acquisition costs, course sales and verified results/})});
  await report.locator(":scope > summary").click();
  const detail = report.locator("#founder-region-detail");
  await detail.locator(":scope > summary").click();
  await detail.locator("select").selectOption("CA-ON");
  await report.getByRole("button", {name:"Edit Google spend in CAD"}).click();
  const editor = report.locator(".founder-editor");
  await expect(editor.locator("input")).toHaveCount(30);
  await expect(page.getByLabel("Sales period")).toBeDisabled();
  await expect(page.locator(".fi-header").getByRole("button", {name:"USD",exact:true})).toBeDisabled();
  await editor.locator("input").first().fill("12.345");
  await expect(editor.getByRole("alert")).toContainText("up to two decimal places");
  await expect(editor.getByRole("button", {name:/^Save changes/})).toBeDisabled();
  await editor.locator("input").first().fill("12.34");
  await expect(editor.getByRole("button", {name:/^Save changes/})).toBeEnabled();
  await editor.getByRole("button", {name:"Cancel",exact:true}).click();
  await expect(editor).toHaveCount(0);
  await expect(page.getByLabel("Sales period")).toBeEnabled();
  await page.locator(".fi-header").getByRole("button", {name:"USD",exact:true}).click();
  await expect(detail.locator("select")).toHaveValue("");
  // Currency keys remount FounderPanel, resetting its disclosure to closed.
  await detail.locator(":scope > summary").click();
  await detail.locator("select").selectOption("US-TX");
  await page.getByLabel("Sales period").selectOption("7");
  await expect(detail.locator("select")).toHaveValue("");
  await report.getByRole("button", {name:"Edit Google spend in USD"}).click();
  await expect(editor.locator("input")).toHaveCount(7);
  await expect(editor.getByRole("heading")).toHaveText("Google spend · USD");
  await editor.getByRole("button", {name:"Cancel",exact:true}).click();
  expect(apiRequests).toEqual([]);
});

for (const signal of ["identity", "persisted-page"] as const) {
  test(`admin retires private reports and drafts synchronously on ${signal}`, async ({page}) => {
    await page.goto("/#/admin");
    const report = page.locator(".admin-report-details").filter({has:page.locator(":scope > summary", {hasText:/^Acquisition costs, course sales and verified results/})});
    await report.locator(":scope > summary").click();
    await report.getByRole("button", {name:"Edit Google spend in CAD"}).click();
    await report.locator(".founder-editor input").first().fill("123.45");
    const retiredImmediately = await page.evaluate(kind => {
      if (kind === "identity") window.dispatchEvent(new StorageEvent("storage", {key:"echelon.identity-change.event",newValue:"a".repeat(32)}));
      else window.dispatchEvent(new PageTransitionEvent("pageshow", {persisted:true}));
      return document.querySelector(".admin-portal") === null && document.querySelector(".founder-editor") === null;
    }, signal);
    expect(retiredImmediately).toBe(true);
    await expect(page.getByRole("link", {name:"Refresh for your current account"})).toHaveAttribute("href","/admin");
    await expect(page.getByRole("region", {name:"Business summary"})).toHaveCount(0);
    await expect(page.getByRole("region", {name:"Daily sales and orders"})).toHaveCount(0);
  });
}

test("admin paid-access warnings open the report and review orders on phone and desktop", async ({page}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({width,height:900});
    await page.goto("/#/admin?previewPaidDenied=1");
    await page.reload();
    const report = page.locator(".admin-report-details").filter({has:page.locator(":scope > summary", {hasText:/^Paid course starts · 30 days$/})});
    await expect(report).toHaveAttribute("open", "");
    await expect(report.getByRole("alert")).toHaveText("Access denied on the most recent check for 1 paid pass. Review these orders first.");
    await expect(report.getByRole("alert")).toBeVisible();
    await expect(report.locator("details")).toHaveAttribute("open", "");
    await expect(report.getByText("#19", {exact:true})).toBeVisible();
    await expect(report.getByText(/A missing answer alone does not establish a lockout/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await report.getByRole("button", {name:"Review purchases →", exact:true}).click();
    await expect(page.getByRole("heading", {name:"Sales & purchases", exact:true})).toBeVisible();
  }
});

test("compact overview shortcut opens Learners and uses isolated search and activity fixtures", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/admin");
  const shortcut = page.locator(".admin-priority-card .admin-panel-heading").getByRole("button", {name:"View learner activity →", exact:true});
  await expect(shortcut).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await shortcut.click();
  await expect(page.getByRole("heading", {name:"Learners", exact:true}).first()).toBeVisible();
  await page.getByRole("textbox", {name:"Name or email"}).fill("jordan");
  await page.getByRole("button", {name:"Search learners", exact:true}).click();
  await page.getByRole("button", {name:"Jordan Mercer · jordan@example.test · Account #1", exact:true}).click();
  await expect(page.getByText("No supported timeline activity recorded in this window. Check observed assessment sessions separately below.", {exact:true})).toBeVisible();
  await expect(page.getByLabel("History window")).toHaveValue("7");
  await page.getByLabel("History window").selectOption("30");
  await expect(page.getByText("No supported timeline activity recorded in this window. Check observed assessment sessions separately below.", {exact:true})).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", {name:"Open navigation", exact:true}).click();
  const learning = page.getByRole("navigation", {name:"Admin sections"}).locator("details").filter({has:page.locator("summary", {hasText:/^Learning$/})});
  await expect(learning).toHaveAttribute("open", "");
  await expect(learning.getByRole("button", {name:"Learners", exact:true})).toHaveAttribute("aria-current", "page");
});

test("admin mobile drawer preserves focus containment, disclosures and selected destination", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/admin");
  await expect(page.locator("#admin-founder-title")).toBeVisible();
  const trigger=page.getByRole("button", {name:"Open navigation",exact:true});
  await trigger.click();
  const drawer=page.getByRole("dialog", {name:"Echelon administration navigation"});
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", {name:"Close navigation",exact:true})).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(drawer.getByRole("link", {name:"Back to website"})).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(drawer.getByRole("button", {name:"Close navigation",exact:true})).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(drawer.getByRole("link", {name:"Echelon Institute home",exact:true})).toBeFocused();
  const customers=drawer.locator("summary", {hasText:/^Customers$/});
  await customers.focus();
  await page.keyboard.press("Enter");
  await expect(drawer.getByRole("button", {name:"Captured leads",exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await drawer.locator("summary", {hasText:/^Learning$/}).click();
  await drawer.getByRole("button", {name:"Feedback",exact:true}).click();
  await expect(page.getByRole("heading", {name:"Feedback",exact:true})).toBeVisible();
  await expect(page.locator(".admin-sidebar")).toHaveAttribute("inert", "");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(drawer.getByRole("button", {name:"Feedback",exact:true})).toHaveAttribute("aria-current", "page");
  await expect(drawer.getByRole("button", {name:"Feedback",exact:true})).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/ui-workspace/feedback-mobile.png",fullPage:true});
});

test("CEU final saves answers, shows results and presents the certificate", async ({page}) => {
  await page.goto(`/#/continuing-education/${course.key}`);
  await page.getByRole("button", {name:"Preview final exam with completed sample modules"}).click();
  await expect(page.getByText(`${course.modules.length} of ${course.modules.length} modules done`, {exact:true})).toBeVisible();
  await page.getByRole("button", {name:"Final exam", exact:true}).click();
  for (const [index, question] of course.finalAssessment.entries()) {
    await page.getByRole("radio", {name:question.choices[question.correctIndex], exact:true}).check();
    await expect(page.getByRole("status")).toContainText("Answers saved");
    if (index < course.finalAssessment.length - 1) await page.getByRole("button", {name:"Next question", exact:true}).click();
  }
  await page.screenshot({path:"test-results/ui-workspace/ceu-exam.png",fullPage:true});
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", {name:"Submit exam",exact:true}).click();
  await expect(page.getByRole("heading", {name:"You have completed the course."})).toBeVisible();
  await page.screenshot({path:"test-results/ui-workspace/ceu-results.png",fullPage:true});
  await page.getByRole("button", {name:"View certificate",exact:true}).click();
  await expect(page.locator("#ceu-certificate")).toContainText("Jordan Mercer");
  await expect(page.locator("#ceu-certificate")).toContainText("does not award CEUs");
  await page.screenshot({path:"test-results/ui-workspace/ceu-certificate.png",fullPage:true});
});

test("downloaded HTML works offline with the same styled screens", async ({page,context}) => {
  test.skip(!process.env.UI_PREVIEW_HTML, "Build the single-file review artifact first.");
  await context.setOffline(true);
  await page.goto(pathToFileURL(process.env.UI_PREVIEW_HTML!).href);
  await expect(page.getByRole("heading", {name:"What’s your trade?"})).toBeVisible();
  await page.getByRole("button", {name:"Manager dashboard",exact:true}).click();
  await expect(page.getByRole("heading", {name:"Your operators"})).toBeVisible();
  await openManagerReport(page);
  await page.getByRole("button", {name:"Practice",exact:true}).first().click();
  await expect(page.locator(".qs-question-card")).toBeVisible();
});
