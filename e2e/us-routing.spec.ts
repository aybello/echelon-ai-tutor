import { test, expect, type Page } from "@playwright/test";
import { independentUSPracticeCourses, matchedUSCourses, sharedUSCourses, US_STATE_CONFIGS } from "../shared/usExamRouting";
import { getAllCourses } from "../shared/courseRegistry";
import { US_COMMERCIAL_RELEASE_KEYS } from "../shared/usCommercialRelease";

async function mockServices(page: Page) {
  await page.route("https://analytics.example.test/**", route => route.fulfill({body:""}));
  await page.route("**/api/trpc/**", async route => {
    const url = new URL(route.request().url());
    const paths = decodeURIComponent(url.pathname.split("/api/trpc/")[1]).split(",");
    const responses = paths.map(path => {
      // A signed-out visitor gets a typed denial from the private course router.
      // A fake success here would render the network failure screen instead.
      if (path === "wastewaterCourse.identity") return { error: { json: {
        message: "Sign in to access this course.", code: -32003, data: { code: "FORBIDDEN", httpStatus: 403, path },
      } } };
      let data: unknown = {success:true};
      if (["auth.me","dashboardAuth.me"].includes(path)) data = null;
      else if (path === "stripe.checkAccess") data = {hasAccess:true,unlockedExamTypes:getAllCourses().map(course=>course.courseKey)};
      else if (path === "stripe.getCommercialAvailability") data = {products:US_COMMERCIAL_RELEASE_KEYS.map(key=>({key,questionCount:250}))};
      else if (path === "quiz.getBankMeta") data = {modules:["Math & Calculations"],totalQuestions:20};
      else if (path === "quiz.getModuleOverviews") data = {};
      else if (["quiz.getRandomQuestions","quiz.getQuestions"].includes(path)) data = {questions:Array.from({length:20},(_,i)=>({id:i+1,module:"Math & Calculations",difficulty:"medium",question:"A pump delivers 120 L/min. How much water is delivered in one hour?",options:["7200 L","120 L","2 L","1200 L"],correctAnswer:0,correctIndex:0,explanation:"120 L/min multiplied by 60 min is 7200 L.",isCalc:true})),total:20,hasMore:false,locked:false};
      else if (path === "quiz.getMissedQuestions") data = {questions:[],total:0};
      else if (path === "blog.listPosts" || path === "feedback.publicReviews") data=[];
      return {result:{data:{json:data}}};
    });
    await route.fulfill({contentType:"application/json",body:JSON.stringify(url.searchParams.has("batch")?responses:responses[0])});
  });
}

test("shared US catalogue uses all 16 canonical courses and never old shorthand routes", async ({page}) => {
  await mockServices(page);
  await page.goto("/us/courses");
  // Shared and multi-state courses are listed here. A course written for one state is on that state's page.
  await expect(page.locator("[data-course-key]")).toHaveCount(16 + 4);
  await expect(page.locator('a[href="/us/states/texas"]')).toContainText("17 courses");
  for (const course of sharedUSCourses()) {
    const card=page.locator(`[data-course-key="${course.courseKey}"]`);
    await expect(card.getByRole("link",{name:`Course details for ${course.displayName}`,exact:true})).toHaveAttribute("href",`https://echelonpass.com/courses/${course.courseKey}`);
    await expect(card).toContainText("US$");
  }
  const course=sharedUSCourses()[1];
  await page.goto(`/us/courses?country=US&stream=${course.track}&usProduct=${course.courseKey}`);
  const open=page.locator(`[data-selected-course="${course.courseKey}"]`);
  await expect(open.getByRole("link",{name:"Practice Quiz",exact:true})).toHaveAttribute("href",`${course.quizPath}?country=US`);
  await expect(open.getByRole("link",{name:"Mock Exam",exact:true})).toHaveAttribute("href",`${course.mockExamPath}?country=US`);
  await expect(open.getByRole("link",{name:"Flashcards",exact:true})).toHaveAttribute("href",`${course.flashcardPath}?country=US`);
});

test("state and stream selections survive reload and Back and expose only confirmed classes", async ({page}) => {
  const state=Object.values(US_STATE_CONFIGS).find(item=>matchedUSCourses(item).length>0)!;
  expect(state).toBeDefined();
  await mockServices(page);
  await page.goto(`/us/courses?state=${state.code}`);
  await expect(page.getByRole("combobox",{name:"State",exact:true})).toHaveValue(state.code);
  const visibleCount = (stream?: string) => new Set([...matchedUSCourses(state,stream), ...independentUSPracticeCourses(state,stream)].map(item=>item.courseKey)).size;
  await expect(page.locator("[data-course-key]")).toHaveCount(visibleCount());
  const course=matchedUSCourses(state)[0];
  await page.getByRole("combobox",{name:"Certification stream",exact:true}).selectOption(course.track);
  await expect(page).toHaveURL(new RegExp(`state=${state.code}.*stream=${course.track}`));
  await page.reload();
  await expect(page.getByRole("combobox",{name:"Certification stream",exact:true})).toHaveValue(course.track);
  await expect(page.locator("[data-course-key]")).toHaveCount(visibleCount(course.track));
  await page.goBack();
  await expect(page.getByRole("combobox",{name:"Certification stream",exact:true})).toHaveValue("");
});

test("unrecognized states do not silently show a full matching catalogue", async ({page}) => {
  await mockServices(page);
  await page.goto("/us/courses?state=XX");
  await expect(page.locator("[data-course-key]")).toHaveCount(0);
  await expect(page.getByRole("status")).toContainText("not recognized");
  const response=await page.goto("/us/states/not-a-state");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading",{name:"State Not Found"})).toBeVisible();
});

test("a state page lists only its own courses, then explains each stream", async ({page}) => {
  const state=Object.values(US_STATE_CONFIGS).find(item=>item.programs.some(program=>["wpi-customized","state-specific"].includes(program.examSystem)))!;
  expect(state).toBeDefined();
  await mockServices(page);
  await page.goto(`/us/states/${state.slug}`);
  // evaluateAll reads at once, so wait for the page to draw its courses first.
  await expect(page.locator("#courses [data-course-key]").first()).toBeVisible();
  const listed=await page.locator("#courses [data-course-key]").evaluateAll(cards=>cards.map(card=>card.getAttribute("data-course-key")));
  expect(listed.sort()).toEqual([...new Set([...matchedUSCourses(state),...independentUSPracticeCourses(state)].map(course=>course.courseKey))].sort());
  await expect(page.locator("#exam-details [data-program]")).toHaveCount(4);
  for (const program of state.programs) {
    const section=page.locator(`[data-program="${program.stream}"]`);
    await section.locator("summary").first().click();
    await expect(section.getByText("Levels:")).toBeVisible();
  }
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("main")).not.toContainText(/scope unconfirmed|no shared course|not a confirmed match/i);
});

test("every Texas course opens a course page with its price and one buy button", async ({page}) => {
  await mockServices(page);
  await page.goto("/us/states/texas");
  await expect(page.locator("#courses [data-course-key]")).toHaveCount(17);
  for (const key of ["us-texas-class-d-water","tx-water-b","tx-wastewater-collection-iii"]) {
    await page.goto(`/courses/${key}?country=US&state=TX`);
    await expect(page.locator("#exam-pass")).toContainText("US$");
    await expect(page.locator(`#exam-pass [data-us-purchase="${key}"]`)).toHaveCount(1);
    await expect(page.getByRole("link",{name:"Start the free preview"})).toHaveAttribute("href",/state=TX/);
    await expect(page.getByRole("heading",{name:"Worked example"})).toBeVisible();
  }
});

test("every kind of US page has the shared header, and the ones that end have the shared footer", async ({page}) => {
  await mockServices(page);
  for (const path of ["/us", "/us/states", "/us/states/texas", "/us/courses", "/us/resources", "/us/teams",
    "/us/wastewater/treatment", "/us/wastewater/collection"]) {
    await page.goto(path);
    await expect(page.locator(".echelon-site-header"), path).toHaveCount(1);
    await expect(page.locator(".site-footer"), path).toHaveCount(1);
  }
  // An open course is a study tool. It keeps the header and has no footer.
  await page.goto("/us/wastewater/treatment?state=NY");
  await expect(page.locator(".echelon-site-header")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Sign in to open your course", exact: true })).toBeVisible();
  const changeState = page.getByRole("navigation", { name: "Course navigation" })
    .getByRole("link", { name: "Change state", exact: true });
  await expect(changeState).toBeVisible();
  await expect(changeState).toHaveAttribute("href", "/us/wastewater/treatment");
  await expect(page.locator(".site-footer")).toHaveCount(0);
  // The course has its own study tabs, so the header does not repeat them.
  await expect(page.locator(".echelon-course-bar")).toHaveCount(0);
});

test("US practice keeps US state through tools, names its own edition and never shows Western Canada", async ({page}) => {
  const state=Object.values(US_STATE_CONFIGS).find(item=>matchedUSCourses(item).some(course=>course.track==="water-treatment"))!;
  const course=matchedUSCourses(state,"water-treatment")[0];
  // A dedicated US course must name itself as a US Class I edition. A shared
  // Canadian WPI course must stay honest that it is shared preparation.
  // Neither may ever fall back to an Ontario or Western Canada label.
  const isDedicatedUS=course.examFamily==="us-wpi";
  const expectedIdentity=isDedicatedUS?`${state.name} / US Class I`:`${state.name} / Shared WPI`;
  const expectedHeader=isDedicatedUS?"US Class I preparation":"Shared WPI preparation";
  await mockServices(page);
  await page.goto(`${course.quizPath}?country=US&state=${state.code}`);
  await expect(page.getByTestId("practice-question")).toBeVisible();
  await expect(page.locator(".echelon-course-identity small")).toHaveText(expectedIdentity);
  await expect(page.locator(".practice-header")).toContainText(expectedHeader);
  await expect(page.locator(".practice-header")).not.toContainText("EOCP");
  await expect(page.locator(".echelon-course-identity")).not.toContainText("Western Canada");
  await expect(page.locator(".echelon-course-identity small")).not.toHaveText("Ontario");
  const tabs=page.locator(".echelon-course-tabs-desktop a");
  for(const href of await tabs.evaluateAll(links=>links.map(link=>link.getAttribute("href")!))) {
    const url=new URL(href,"https://echelon.test");
    expect(url.searchParams.get("country")).toBe("US");
    expect(url.searchParams.get("state")).toBe(state.code);
    expect(url.searchParams.has("province")).toBe(false);
  }
});

test("all 50 states remain searchable with no mobile horizontal clipping", async ({page},testInfo) => {
  await page.setViewportSize({width:390,height:844});
  await mockServices(page);
  await page.goto("/us/states");
  await expect(page.locator(".us-state-card")).toHaveCount(50);
  await page.getByLabel("Search states or authorities").fill("Alabama");
  await expect(page.locator(".us-state-card")).toHaveCount(1);
  await page.locator(".us-state-card").click();
  await expect(page.getByRole("heading",{level:1})).toContainText("Alabama");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:testInfo.outputPath("us-state-mobile.png"),fullPage:false});
});

test("US landing stays in bounds on phones and opens US pricing context", async ({page},testInfo) => {
  await page.setViewportSize({width:390,height:844});
  await mockServices(page);
  await page.goto("/us");
  await expect(page.getByRole("heading",{level:1})).toHaveText("Prepare for your operator exam.");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.getByRole("button",{name:"Open navigation menu",exact:true}).click();
  const pricing=page.locator('.echelon-mobile-menu').getByRole("link",{name:"Pricing",exact:true});
  await expect(pricing).toHaveAttribute("href","/us/courses#course-prices");
  await expect(pricing).toBeVisible();
  await pricing.click();
  await expect(page).toHaveURL(/\/us\/courses#course-prices$/);
  await expect(page.locator('#course-prices')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:testInfo.outputPath("us-landing-mobile.png"),fullPage:false});
});

// Use bytes instead of timing the shared CI runner. Test the built app, never an
// external page. Deliberately avoid collecting URLs with query strings.
for (const path of ["/oit", "/pricing", "/teams", "/us", "/us/courses", "/us/states/new-york"]) {
  test(`mobile release checks for ${path}`, async ({ page, context, baseURL }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await context.route("**/*", route => {
      const url = new URL(route.request().url());
      // Managed storage requires the deployed media proxy, absent on the CI host.
      return url.origin === new URL(baseURL!).origin && !url.pathname.startsWith("/manus-storage/")
        ? route.continue() : route.abort();
    });
    await mockServices(page);
    const failed: string[] = [];
    page.on("response", response => {
      if (response.status() >= 400 && ["document","stylesheet","image","script","font"].includes(response.request().resourceType()))
        failed.push(new URL(response.url()).pathname);
    });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const metrics = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - innerWidth,
      imageAlt: [...document.querySelectorAll("img:not([alt])")].filter(x => x.getClientRects().length).length,
      scriptBytes: performance.getEntriesByType("resource")
        .map(entry => entry as PerformanceResourceTiming)
        .filter(entry => new URL(entry.name).pathname.endsWith(".js"))
        .reduce((sum, entry) => sum + entry.decodedBodySize, 0),
    }));
    console.log(path, metrics);
    expect(metrics.overflow).toBeLessThanOrEqual(1);
    expect(metrics.imageAlt).toBe(0);
    expect(metrics.scriptBytes).toBeGreaterThan(0);
    expect(metrics.scriptBytes).toBeLessThan(4 * 1024 * 1024);
    expect(failed).toEqual([]);
    const menu = page.getByRole("button", { name: "Open navigation menu", exact: true });
    await expect(menu).toBeVisible();
    await menu.press("Enter");
    await expect(page.locator(".echelon-mobile-menu").getByRole("link").first()).toBeVisible();
  });
}
