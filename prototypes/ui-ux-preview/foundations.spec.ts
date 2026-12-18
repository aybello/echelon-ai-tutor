import new3 from "../../server/ceu/courses/ceu-supervisor-essentials.json" with { type: "json" };
import new2 from "../../server/ceu/courses/ceu-water-distribution-overview.json" with { type: "json" };
import new1 from "../../server/ceu/courses/ceu-basic-instrumentation.json" with { type: "json" };
import new0 from "../../server/ceu/courses/ceu-chlorination-principles.json" with { type: "json" };
import { CEU_COURSES } from "../../shared/ceuCourses";
import { expect, test } from "./mediaFixture";
import math from "../../server/ceu/courses/ceu-basic-math.json" with { type: "json" };
import hydraulics from "../../server/ceu/courses/ceu-basic-hydraulics.json" with { type: "json" };
import safety from "../../server/ceu/courses/ceu-basic-safety.json" with { type: "json" };
import { ceuModuleSlides } from "../../shared/ceuSlides";

for (const course of [math, hydraulics, safety, new0, new1, new2, new3]) {
  test(`${course.key}: actual overview, every lesson slide, diagrams, images and sample quiz`, async ({ page }) => {
    test.setTimeout(120000);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(`/#/continuing-education/${course.key}?previewAnonymous=1`);
    await expect(page.getByRole("heading", { name: course.title, exact: true })).toBeVisible();
    const cover = page.locator(".ceu-overview-cover");
    await expect(cover).toBeVisible();
    await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    await page.screenshot({ path: `test-results/ui-workspace/${course.key}-overview.png`, fullPage: true });
    await page.getByRole("button", { name: "Open all lessons", exact: true }).click();
    let diagramCount = 0;
    let illustrationCount = 0;
    for (const module of course.modules) {
      await page.locator(".ceu-sidebar-module > button").filter({ hasText: module.title }).click();
      const slides = ceuModuleSlides(module);
      for (let index = 0; index < slides.length; index++) {
        const slide = slides[index];
        await page.locator(".ceu-sidebar-module ol button").nth(index).click();
        await expect(page.locator(".ceu-lesson-card > h1")).toHaveText(slide.title);
        const expectedDiagrams = (slide.body.match(/<svg\b/g) ?? []).length;
        await expect(page.locator(".ceu-reading svg")).toHaveCount(expectedDiagrams);
        diagramCount += expectedDiagrams;
        if (expectedDiagrams) {
          await expect(page.locator(".ceu-reading svg").first()).toBeVisible();
          await expect(page.locator(".ceu-reading svg text").first()).toBeVisible();
          expect(await page.locator(".ceu-reading svg").first().evaluate(node => node.getBoundingClientRect().height)).toBeGreaterThan(20);
          await expect(page.locator(".ceu-reading script, .ceu-reading foreignObject")).toHaveCount(0);
        }
        const lessonImages = page.locator(".ceu-reading img");
        for (const image of await lessonImages.all()) {
          await expect(image).toBeVisible();
          await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
        }
        const pictures = page.locator(".ceu-safety-illustration");
        if (await pictures.count()) {
          illustrationCount++;
          await expect.poll(() => pictures.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
        }
        if (slide.kind === "quick_check") {
          for (const check of module.checks) await expect(page.getByRole("heading", { name: check.prompt, exact: true })).toBeVisible();
        }
      }
      await page.screenshot({ path: `test-results/ui-workspace/${course.key}-${module.id}-lesson.png`, fullPage: true });
    }
    expect(diagramCount).toBe(course.modules.reduce((sum, module) => sum + (module.lesson.match(/<svg\b/g) ?? []).length, 0));
    if (course.key === "ceu-basic-safety") expect(illustrationCount).toBe(4);
    await page.locator(".ceu-sidebar-final").click();
    await expect(page.locator(".ceu-exam-question-card h1")).toBeVisible();
    await expect(page.locator(".ceu-exam-question-card")).toContainText("Read-only inspection");
    await expect(page.locator(".ceu-exam-question-card").getByRole("radio")).toHaveCount(4);
    for (const radio of await page.locator(".ceu-exam-question-card").getByRole("radio").all()) await expect(radio).toBeDisabled();
    await expect(page.locator(".ceu-exam-question-card")).not.toContainText("undefined");
    await page.screenshot({ path: `test-results/ui-workspace/${course.key}-quiz.png`, fullPage: true });
    expect(errors).toEqual([]);
  });
}

test("catalog has all registered courses and working cover images", async ({ page }) => {
  await page.goto("/#/continuing-education");
  await expect(page.locator(".academy-card")).toHaveCount(6);
  await page.getByRole("button", {name:"Show all 28 courses"}).click();
  await expect(page.locator(".academy-card a")).toHaveCount(CEU_COURSES.length);
  for (const course of CEU_COURSES) {
    await expect(page.getByRole("heading", { name: course.title, exact: true })).toBeVisible();
  }
  await expect(page.locator(".ceu-course-cover")).toHaveCount(CEU_COURSES.length);
  const sources = new Set<string>();
  for (const image of await page.locator(".ceu-course-cover").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
    await expect(image).toHaveAttribute("alt", /\S/);
    sources.add(await image.evaluate((element: HTMLImageElement) => element.currentSrc));
  }
  expect(sources.size).toBe(CEU_COURSES.length);
  // The original managed artwork for these courses is a title card or illustration.
  for (const topic of [
    "water-treatment-concepts", "wastewater-treatment-concepts", "sludge-thickening",
    "sludge-digestion", "sludge-dewatering", "lift-stations", "effluent-filtration",
    "reverse-osmosis", "lime-softening", "fluoride", "chloramines",
  ]) {
    const course = CEU_COURSES.find(item => item.key === "ceu-" + topic)!;
    const card = page.locator(".academy-card").filter({ has: page.getByRole("heading", { name: course.title, exact: true }) });
    const src = await card.locator("img").getAttribute("src");
    expect(src).toContain("/" + topic + ".webp");
  }
  await page.screenshot({ path: "test-results/ui-workspace/foundation-catalog.png", fullPage: true });
});

test("mobile course overview uses its photo and recovers if the photo is unavailable", async ({page}) => {
  const course = CEU_COURSES.find(item => item.key === "ceu-lift-stations")!;
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/continuing-education/" + course.key + "?previewAnonymous=1");
  const photo = page.locator(".ceu-overview-cover");
  await expect(photo).toHaveAttribute("src", /lift-stations\.webp/);
  await expect(photo).toHaveAttribute("alt", /Pumps and discharge pipes/);
  await photo.evaluate((image: HTMLImageElement) => image.decode());
  const photoUrl = await photo.evaluate((image: HTMLImageElement) => image.currentSrc);
  await page.route(photoUrl, route => route.abort());
  await page.reload();
  await expect(photo).toHaveAttribute("src", course.cover!.src);
  await expect(photo).toHaveAttribute("alt", course.cover!.alt);
  await photo.evaluate((image: HTMLImageElement) => image.decode());
});

test("academy search, paths, outlines and a visitor's record work on a phone",async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.goto("/#/continuing-education?previewAnonymous=1");
  const search=page.getByRole("searchbox",{name:"Search courses and topics"});
  await expect(search).toBeVisible();
  const water=page.getByRole("button",{name:/^Wastewater/});
  expect((await water.boundingBox())!.y).toBeLessThan(844);
  await water.click();
  await search.fill("solids retention");
  await expect(page.locator(".academy-card")).toHaveCount(2);
  await page.getByRole("button",{name:/^Outline · Activated Sludge/}).click();
  await expect(page.getByRole("dialog")).toContainText("Solids inventory");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await search.fill("xyzzy");
  await page.getByRole("button",{name:"Clear filters"}).click();
  await expect(page.locator(".academy-card")).toHaveCount(6);
  await page.getByRole("button",{name:"My learning"}).click();
  await expect(page.locator(".academy-empty")).toContainText("Sign in");
  await page.getByRole("button",{name:"Plant scenarios"}).click();
  await expect(page.locator(".academy-card")).toHaveCount(3);
  expect(await page.locator("body").evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(390);
});

test("the practice route gives feedback and a working handover with no WebGL",async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,type:string,...rest:unknown[]){
      return type.startsWith("webgl")?null:Reflect.apply(getContext,this,[type,...rest]);
    } as typeof getContext;
  });
  await page.goto("/#/continuing-education");
  await page.locator(".academy-signal").click();
  await expect(page.getByRole("heading",{name:"Why is turbidity rising?"})).toBeVisible();
  await page.getByRole("button",{name:/Assume the filter/}).click();
  await expect(page.getByRole("status")).toContainText("Reconsider");
  await page.getByRole("button",{name:/Compare the filter trend/}).click();
  await page.getByRole("button",{name:"Inspect equipment",exact:true}).click();
  await expect(page.locator(".academy-inspector")).toContainText("3D unavailable");
  await page.getByRole("group",{name:"Equipment parts"}).getByRole("button").first().click();
  await expect(page.locator(".academy-observation strong")).toHaveText(/inlet/i);
  expect(await page.locator("body").evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button",{name:"Write the handover"}).click();
  await page.getByRole("button",{name:/The readings disagree/}).click();
  await expect(page.getByRole("status")).toContainText("Scenario complete");
  await expect(page.getByRole("link",{name:"Water Treatment Process Control"})).toHaveAttribute("href",/ceu-water-treatment-process-control/);
  await page.getByRole("button",{name:"Start over"}).click();
  await expect(page.getByRole("heading",{name:"Why is turbidity rising?"})).toBeVisible();
});

test("a visitor can compare two solids boundaries, inspect equipment and return to the same slide",async ({page})=>{
  await page.goto("/#/continuing-education/ceu-activated-sludge-troubleshooting?previewAnonymous=1");
  await page.getByRole("button",{name:"Open all lessons"}).click();
  await page.getByRole("button",{name:/Why the boundary defines/}).click();
  await page.setViewportSize({width:390,height:844});
  const model=page.locator(".field-guide");
  await expect(model).toContainText("15.3 days");
  await model.getByRole("checkbox").check();
  await expect(model).toContainText("18.0 days");
  await model.getByRole("button",{name:/Inspect aeration basin/}).click();
  await expect(page.getByRole("dialog")).toContainText("Aeration basin");
  await page.keyboard.press("Escape");
  await expect(model.getByRole("checkbox")).toBeChecked();
  expect(await page.locator("body").evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(390);
});
