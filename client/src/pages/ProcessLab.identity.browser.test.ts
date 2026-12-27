import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real Lab/Process/Guides/Command pages, course navigation, GuideNav, identity
// boundaries, tutor, recorder and tRPC transports. Only rendering/layout widgets
// and unrelated panels are stubbed; every HTTP response is synthetic and local.
let browser: Browser;
let html: string;
const modules: Record<string, string> = {
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "./SiteNav": "export default ()=>null;",
  "@/components/SiteNav": "export default ()=>null;",
  "@/components/LandingNav": "export default ()=>null;",
  "@/components/SiteFooter": "export default ()=>null;",
  "@/components/TeamsWaterworks": "export default ()=>null;",
  "@/components/USPageLayout": "export default ({children})=><>{children}</>;",
  "@/components/QuizWorkspacePage": "export default ({title,navigation,children})=><main><h1 id='course-page-heading' tabIndex={-1}>{title}</h1>{navigation}{children}</main>;",
  "@/components/CommandFeedback": "export const EmailCapturePanel=()=>null; export const FeedbackPanel=()=>null;",
  "@/lib/anonymousAnalytics": "export const getAnonymousAnalyticsId=()=> 'synthetic-lab-command-guest';",
  "@/components/processLab/Scene": 'export default ({selected,onPin})=><div><button onClick={()=>onPin(1)}>Select part</button><span>Selected part {selected}</span></div>;',
  "@/components/TutorAssistantMessage": 'export const preloadTutorMarkdown=async()=>{}; export const TutorAssistantMessage=({content})=><span>{content}</span>;',
};
beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "lab-identity.js",
    define: { "process.env.NODE_ENV": '"development"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {StrictMode,Fragment,useLayoutEffect} from 'react';
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider,focusManager} from '@tanstack/react-query';
      import {Route,Switch} from 'wouter';
      import {getQueryKey} from '@trpc/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import {SiteLanguageProvider} from '@/lib/siteLanguage';
      import Page from '@/pages/ProcessLab';
      import Pumping from '@/pages/PumpingSystems';
      import Process from '@/pages/Process';
      import Distribution from '@/pages/WaterDistribution';
      import Guides from '@/pages/Guides';
      import Command from '@/pages/IncidentCommand';
      const cache=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:Infinity}}});
      cache.setQueryData(getQueryKey(trpc.access.auditMyEntitlements),{identityType:'otp',email:'stale@example.test',accessibleCourses:[{courseKey:'class1-water',displayName:'Stale private course'}]});
      const client=trpc.createClient({links:createAppTrpcLinks()});
      const root=createRoot(document.getElementById('root'));
      window.unmountLab=()=>root.unmount();
      window.refreshAccess=()=>{focusManager.setFocused(false);focusManager.setFocused(true);};
      const Mode=window.labFixture.strict?StrictMode:Fragment;
      function ReplayWitness(){useLayoutEffect(()=>{window.labFixture.replaySetups++;return()=>{window.labFixture.replayCleanups++;};},[]);return null;}
      root.render(<Mode><ReplayWitness/><trpc.Provider client={client} queryClient={cache}><QueryClientProvider client={cache}><SiteLanguageProvider><Switch><Route path="/pumping" component={Pumping}/><Route path="/process" component={Process}/><Route path="/distribution-guide" component={Distribution}/><Route path="/guides" component={Guides}/><Route path="/command" component={Command}/><Route path="/process-lab" component={Page}/></Switch></SiteLanguageProvider></QueryClientProvider></trpc.Provider></Mode>);
    ` },
    plugins: [{ name: "lab-identity-fixture", setup(builder) {
      builder.onResolve({ filter: /^(?:@\/|\.\/SiteNav$)/ }, args => Object.hasOwn(modules, args.path)
        ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "tsx", contents: modules[args.path], resolveDir: process.cwd() }));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const systemChromium = existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH || systemChromium || chromium.executablePath(), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

type Scenario = "normal" | "access" | "chat" | "failed-start" | "delayed-start";
async function fixture(scenario: Scenario, search: string, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", reducedMotion: "reduce" });
  context.setDefaultTimeout(6000);
  const errors: string[] = [];
  context.on("page", page => page.on("pageerror", error => errors.push(error.message)));
  const page = await context.newPage();
  try {
    await context.addInitScript(({scenario, strict}) => {
      // New tabs briefly execute init scripts in an opaque about:blank document.
      // Install this origin-bound cookie fixture only for the actual test page.
      if (location.origin !== "https://echelonpass.com") return;
      const w = window as any;
      if (!document.cookie.includes("synthetic_lab_owner=")) document.cookie = "synthetic_lab_owner=A; Path=/; Secure";
      const state: any = w.labFixture = { calls: [], held: [], timers: new Map(), failStarts: scenario === "failed-start", strict, replaySetups: 0, replayCleanups: 0 };
      Object.defineProperty(state, "owner", {
        get: () => document.cookie.match(/(?:^|;\s*)synthetic_lab_owner=([^;]+)/)?.[1] ?? "guest",
        set: (owner: string) => { document.cookie = `synthetic_lab_owner=${owner}; Path=/; Secure`; },
      });
      // The isolated network namespace has loopback only; local synthetic HTTP
      // is available regardless of Chromium's real network detection.
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
      const interval = window.setInterval.bind(window);
      const clear = window.clearInterval.bind(window);
      const timeout = window.setTimeout.bind(window);
      const clearTimeout = window.clearTimeout.bind(window);
      state.drainTimeouts = new Map();
      window.setTimeout = ((callback: () => void, ms: number, ...args: any[]) => {
        const id = timeout(callback, ms, ...args);
        if (ms === 60000) state.drainTimeouts.set(id, callback);
        return id;
      }) as any;
      window.clearTimeout = ((id: number | undefined) => { state.drainTimeouts.delete(id); clearTimeout(id); }) as typeof window.clearTimeout;
      state.expireDrains = () => { for (const [id, callback] of [...state.drainTimeouts.entries()]) { window.clearTimeout(id); callback(); } };
      window.setInterval = ((callback: () => void, ms: number) => {
        const id = interval(callback, ms);
        if (ms === 1000 || ms === 5000) state.timers.set(id, callback);
        return id;
      }) as any;
      window.clearInterval = ((id: number | undefined) => { state.timers.delete(id); clear(id); }) as typeof window.clearInterval;
      state.pulse = () => { for (const callback of [...state.timers.values()]) callback(); };
      state.release = () => { for (const resolve of state.held.splice(0)) resolve(); };
      w.fetch = async (url: string, init?: RequestInit) => {
        const parsed = new URL(url, location.href);
        const paths = decodeURIComponent(parsed.pathname.split("/").pop()!).split(",");
        const batch = parsed.searchParams.has("batch");
        const input = JSON.parse(String(init?.body ?? parsed.searchParams.get("input") ?? "{}"));
        const owner = state.owner;
        const responses = await Promise.all(paths.map(async (path: string, i: number) => {
          const payload = (batch ? input[i] : input)?.json;
          state.calls.push({ path, owner, input: payload });
          if (owner === "A" && ((scenario === "access" && path === "access.auditMyEntitlements") ||
            ((scenario === "chat" || scenario === "failed-start") && path === "tutor.chat") ||
            (scenario === "delayed-start" && path === "training.start"))) {
            await new Promise(resolve => state.held.push(resolve));
          }
          if (owner === "A" && state.failStarts && path === "training.start") throw new Error("Synthetic offline start");
          const json = path === "auth.me" ? null :
            path === "dashboardAuth.me" ? { email: owner.toLowerCase() + "@example.test" } :
            path === "access.auditMyEntitlements" ? { identityType: "otp", email: owner.toLowerCase() + "@example.test", accessibleCourses: [
              {courseKey:"class3-water-dist",displayName:owner+" distribution course"},
              {courseKey:"qc-opa",displayName:owner+" Quebec course"},
              {courseKey:"class1-ww",displayName:owner+" wastewater course"},
            ] } : path === "tutor.chat" ? { reply: owner + " private delayed reply" } :
            path === "incidentCommand.getMyHistory" || path === "incidentCommand.getLeaderboard" ? [] :
            path === "incidentCommand.getQueuedDrill" ? null :
            path === "quiz.getBankMeta" ? {bankKey:payload?.bankKey,modules:[]} :
            path === "training.complete" ? {completed:true} : {recorded:true};
          return {result:{data:{json}}};
        }));
        return new Response(JSON.stringify(batch ? responses : responses[0]), {headers:{"content-type":"application/json"}});
      };
    }, {scenario, strict: new URLSearchParams(search).has("strict")});
    // Context routing also intercepts the first request of GuideNav's real new tab.
    await context.route("**/*", route => route.request().isNavigationRequest()
      ? route.fulfill({ body: html, contentType: "text/html" }) : route.abort());
    await page.goto("https://echelonpass.com/process-lab?" + search);
    await run(page);
  } finally {
    await context.close();
    expect(errors).toEqual([]);
  }
}
async function switchOwner(page: Page, persisted = false) {
  const immediate = await page.evaluate(persisted => {
    const w = window as any;
    w.labFixture.owner = "B";
    window.dispatchEvent(persisted ? new PageTransitionEvent("pageshow", {persisted:true}) :
      new StorageEvent("storage", {key:"echelon.identity-change.event",newValue:"a".repeat(32)}));
    // Close-time document listeners cannot save the retired drawer either.
    window.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape"}));
    window.dispatchEvent(new Event("online"));
    w.labFixture.pulse();
    return document.body.innerText;
  }, persisted);
  expect(immediate).not.toMatch(/A distribution course|A Quebec course|A wastewater course|A private|Explain what I’m looking at/);
}
async function calls(page: Page) { return page.evaluate(() => (window as any).labFixture.calls) as Promise<any[]>; }
async function startChat(page: Page, question = "Private question from A") {
  await page.getByRole("button", {name:"Ask AI Tutor",exact:true}).click();
  const input = page.locator(".ai-tutor-composer input");
  await input.fill(question);
  await input.press("Enter");
}
async function openStudyGuide(page: Page) {
  await page.getByRole("combobox", {name:"Study-hours course"}).waitFor();
  await Promise.all([
    page.waitForURL(url => url.pathname === "/process"),
    page.getByRole("link", {name:"Study guide",exact:true}).click(),
  ]);
  await page.getByRole("region", {name:"Process guides navigation"}).waitFor();
  await expect.poll(() => page.getByRole("combobox", {name:"Study-hours course"}).inputValue()).toBe("class3-water-dist");
}

for (const persisted of [false, true]) {
  it(`retires delayed tutor replies and close saves synchronously (${persisted ? "persisted restore" : "account hint"}) without losing public lab progress`, async () => {
    await fixture("chat", "unit=distribution&course=class3-water-dist", async page => {
      await page.getByRole("combobox", {name:"Study-hours course"}).waitFor();
      await page.getByRole("button", {name:"Select part"}).click();
      await page.getByRole("button", {name:"Bookmark unit"}).click();
      await page.getByRole("button", {name:"Mark complete"}).click();
      await startChat(page);
      await page.waitForFunction(() => (window as any).labFixture.calls.some((c: any) => c.path === "tutor.chat"));
      await switchOwner(page, persisted);
      await page.getByRole("option", {name:"B distribution course",exact:true}).waitFor({state:"attached"});
      await page.evaluate(() => (window as any).labFixture.release());
      await page.waitForTimeout(50);
      expect(await page.locator(".ai-tutor-panel").count()).toBe(0);
      expect(await page.getByRole("button", {name:"Bookmark unit"}).getAttribute("aria-pressed")).toBe("true");
      expect(await page.getByRole("button", {name:"Completed",exact:true}).getAttribute("aria-pressed")).toBe("true");
      expect(await page.getByText("Selected part 1", {exact:true}).count()).toBe(1);
      expect((await calls(page)).filter(c => c.path === "tutor.saveSession")).toEqual([]);
      await startChat(page, "Fresh question from B");
      await page.getByText("B private delayed reply", {exact:true}).waitFor();
      await page.getByRole("button", {name:"Close AI Tutor"}).click();
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "tutor.saveSession").length).toBe(1);
      const save = (await calls(page)).find(c => c.path === "tutor.saveSession");
      expect(save.owner).toBe("B");
      expect(JSON.stringify(save.input.messages)).not.toMatch(/A private delayed reply|Private question from A/);
    });
  }, 20000);
}

it("blocks an already-queued close save at actual dispatch when the account switches in the same task", async () => {
  await fixture("normal", "unit=distribution&course=class3-water-dist", async page => {
    await page.getByRole("combobox", {name:"Study-hours course"}).waitFor();
    await startChat(page);
    await page.getByText("A private delayed reply", {exact:true}).waitFor();
    await page.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", {key:"Escape"}));
      (window as any).labFixture.owner = "B";
      window.dispatchEvent(new StorageEvent("storage", {key:"echelon.identity-change.event",newValue:"b".repeat(32)}));
    });
    await page.getByRole("option", {name:"B distribution course",exact:true}).waitFor({state:"attached"});
    expect((await calls(page)).filter(c => c.path === "tutor.saveSession")).toEqual([]);
  });
}, 20000);

it("does not expose or revive delayed old-owner access after persisted restoration", async () => {
  await fixture("access", "unit=distribution&course=class3-water-dist", async page => {
    await page.waitForFunction(() => (window as any).labFixture.held.length > 0);
    expect(await page.locator("body").innerText()).not.toContain("Stale private course");
    await switchOwner(page, true);
    await page.getByRole("option", {name:"B distribution course",exact:true}).waitFor({state:"attached"});
    await page.evaluate(() => (window as any).labFixture.release());
    await page.waitForTimeout(50);
    expect(await page.locator("body").innerText()).not.toContain("A distribution course");
    expect((await calls(page)).filter(c => c.path.startsWith("training."))).toEqual([]);
  });
}, 20000);

for (const scenario of ["failed-start", "delayed-start"] as const) {
  it(`suppresses ${scenario} retries, online flush and cleanup drains for the retired owner`, async () => {
    await fixture(scenario, "unit=distribution&course=class3-water-dist", async page => {
      await page.getByRole("combobox", {name:"Study-hours course"}).waitFor();
      await page.getByRole("button", {name:"Select part"}).click();
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.start").length).toBe(1);
      if (scenario === "failed-start") await page.getByRole("button", {name:"Retry saving"}).waitFor();
      const original = (await calls(page)).find(c => c.path === "training.start").input.sessionKey;
      await switchOwner(page);
      await page.getByRole("option", {name:"B distribution course",exact:true}).waitFor({state:"attached"});
      await page.evaluate(() => {
        const f = (window as any).labFixture;
        f.release();
        window.dispatchEvent(new Event("online"));
        for (let i=0;i<15;i++) f.pulse();
      });
      await page.waitForTimeout(50);
      expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.input.sessionKey === original)).toHaveLength(1);
      await page.getByRole("button", {name:"Select part"}).click();
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.start" && c.owner === "B").length).toBe(1);
      expect((await calls(page)).find(c => c.path === "training.start" && c.owner === "B").input.sessionKey).not.toBe(original);
    });
  }, 20000);
}

it("retires an unstarted cleanup drain even after the lab has unmounted", async () => {
  await fixture("failed-start", "unit=distribution&course=class3-water-dist", async page => {
    await page.getByRole("combobox", {name:"Study-hours course"}).waitFor();
    await page.getByRole("button", {name:"Select part"}).click();
    await page.getByRole("button", {name:"Retry saving"}).waitFor();
    await page.evaluate(() => (window as any).unmountLab());
    await page.waitForTimeout(50);
    const before = (await calls(page)).filter(c => c.path.startsWith("training.")).length;
    await switchOwner(page);
    await page.evaluate(() => { for (let i=0;i<15;i++) (window as any).labFixture.pulse(); });
    await page.waitForTimeout(50);
    expect((await calls(page)).filter(c => c.path.startsWith("training."))).toHaveLength(before);
    expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.owner === "B")).toEqual([]);
  });
}, 20000);

it("preserves same-owner navigation final drain while keeping an explicit Canadian course on the US host", async () => {
  await fixture("normal", "unit=tower&course=class3-water-dist&country=US&state=NY", async page => {
    const selection = page.getByRole("combobox", {name:"Study-hours course"});
    await expect.poll(() => selection.inputValue()).toBe("class3-water-dist");
    const href = await page.getByRole("link", {name:"Practice quiz",exact:true}).getAttribute("href");
    expect(href).toContain("course=class3-water-dist");
    expect(href).not.toMatch(/country=US|state=NY|us-class1/);
    await startChat(page);
    await page.getByText("A private delayed reply", {exact:true}).waitFor();
    expect((await calls(page)).find(c => c.path === "tutor.chat").input).toMatchObject({examType:"class3-water-dist",processLab:{unit:"tower",us:false}});
    await page.evaluate(() => { (window as any).unmountLab(); (window as any).labFixture.pulse(); });
    await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.complete").length).toBe(1);
  });
}, 20000);

it("keeps Quebec origin, preferred course and return links on the US host without enabling the lab tutor", async () => {
  await fixture("normal", "unit=contact&course=qc-opa&country=US&state=NY", async page => {
    const selection = page.getByRole("combobox", {name:"Study-hours course"});
    await expect.poll(() => selection.inputValue()).toBe("qc-opa");
    expect(await page.getByRole("button", {name:"Ask AI Tutor",exact:true}).count()).toBe(0);
    expect(await page.getByText("Use your course for French tutoring.").count()).toBe(1);
    const href = await page.getByRole("link", {name:"Practice quiz",exact:true}).getAttribute("href");
    expect(href).toContain("course=qc-opa");
    expect(href).not.toMatch(/country=US|state=NY|us-class1/);
    await page.getByRole("button", {name:"Select part"}).click();
    await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.start").length).toBe(1);
    expect((await calls(page)).find(c => c.path === "training.start").input.courseKey).toBe("qc-opa");
    expect((await calls(page)).filter(c => c.path.startsWith("tutor."))).toEqual([]);
  });
}, 20000);

for (const { course, unit, step, label } of [
  { course: "class3-water-dist", unit: "tower", step: "distribution", label: "Distribution" },
  { course: "qc-opa", unit: "contact", step: "disinfection", label: "Disinfection" },
]) {
  it(`preserves ${course} study preference and tutor eligibility through the real Study guide and new-tab lab return on the US host`, async () => {
    await fixture("normal", `unit=${unit}&course=${course}&country=US&state=NY&session=private-session&return=%2Faccount`, async page => {
      await expect.poll(() => page.getByRole("combobox", {name:"Study-hours course"}).inputValue()).toBe(course);
      await Promise.all([
        page.waitForURL(url => url.pathname === "/process"),
        page.getByRole("link", {name:"Study guide",exact:true}).click(),
      ]);
      const guideURL = new URL(page.url());
      expect(Object.fromEntries(guideURL.searchParams)).toEqual({course, resume:"1", step});
      await page.getByRole("region", {name:"Process guides navigation"}).waitFor();
      expect(await page.locator(".guide-nav__progress strong").innerText()).toBe(label);
      await expect.poll(() => page.getByRole("combobox", {name:"Study-hours course"}).inputValue()).toBe(course);
      // Origin attribution is separate from the guide's ordinary practice picker.
      expect(await page.getByRole("combobox", {name:"Exam jurisdiction",exact:true}).count()).toBe(1);
      expect(await page.getByRole("combobox", {name:"Practice course",exact:true}).count()).toBe(0);

      const returnLink = page.getByRole("link", {name:/^3D process lab/});
      expect(await returnLink.getAttribute("target")).toBe("_blank");
      const [returned] = await Promise.all([page.waitForEvent("popup"), returnLink.click()]);
      await returned.waitForLoadState("domcontentloaded");
      const returnURL = new URL(returned.url());
      expect(returnURL.origin).toBe("https://echelonpass.com");
      expect(returnURL.pathname).toBe("/process-lab");
      expect(Object.fromEntries(returnURL.searchParams)).toEqual({course, unit, plant:"water"});
      await expect.poll(() => returned.getByRole("combobox", {name:"Study-hours course"}).inputValue()).toBe(course);
      await returned.getByRole("button", {name:"Select part"}).click();
      await expect.poll(async () => (await calls(returned)).filter(c => c.path === "training.start").length).toBe(1);
      expect((await calls(returned)).find(c => c.path === "training.start").input.courseKey).toBe(course);
      if (course === "qc-opa") {
        expect(await returned.getByRole("button", {name:"Ask AI Tutor",exact:true}).count()).toBe(0);
        expect(await returned.getByText("Use your course for French tutoring.", {exact:true}).count()).toBe(1);
        expect((await calls(returned)).filter(c => c.path.startsWith("tutor."))).toEqual([]);
      } else {
        await startChat(returned, "Explain the tower after returning from the guide");
        await returned.getByText("A private delayed reply", {exact:true}).waitFor();
        expect((await calls(returned)).find(c => c.path === "tutor.chat").input).toMatchObject({
          examType:course, processLab:{unit, us:false},
        });
      }
    });
  }, 20000);
}

for (const persisted of [false, true]) {
  it(`retires the real guide's failed A start before online/access refresh/cleanup drains (${persisted ? "persisted restore" : "identity hint"})`, async () => {
    await fixture("failed-start", "unit=tower&course=class3-water-dist", async page => {
      await openStudyGuide(page);
      // A synthetic start fails immediately on pointerdown and changes the
      // recorder's height. Activate the real bookmark with the keyboard so
      // setup is not a pointer-layout race before the identity assertion.
      await page.getByRole("button", {name:"Bookmark this topic",exact:true}).focus();
      await page.getByRole("button", {name:"Bookmark this topic",exact:true}).press("Enter");
      expect(await page.locator(".guide-nav__progress strong").innerText()).toBe("Distribution");
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem("echelon_process_guides_v1")!).guides["drinking-water"].bookmarkedStepIds)).toContain("distribution");
      await page.getByRole("button", {name:"Mark complete",exact:true}).click();
      await page.getByRole("button", {name:"Retry saving",exact:true}).waitFor();
      const original = (await calls(page)).find(c => c.path === "training.start").input.sessionKey;
      expect((await calls(page)).filter(c => c.path === "training.start")).toHaveLength(1);
      const beforeProgress = await page.evaluate(() => JSON.parse(localStorage.getItem("echelon_process_guides_v1")!));
      expect(beforeProgress.guides["drinking-water"].bookmarkedStepIds).toContain("distribution");
      expect(beforeProgress.guides["drinking-water"].completedStepIds).toContain("distribution");

      await switchOwner(page, persisted);
      await page.getByRole("option", {name:"B distribution course",exact:true}).waitFor({state:"attached"});
      const audits = (await calls(page)).filter(c => c.path === "access.auditMyEntitlements" && c.owner === "B").length;
      await page.evaluate(() => (window as any).refreshAccess());
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "access.auditMyEntitlements" && c.owner === "B").length).toBeGreaterThan(audits);
      await page.getByRole("option", {name:"B distribution course",exact:true}).waitFor({state:"attached"});
      await page.evaluate(() => {
        window.dispatchEvent(new Event("online"));
        for (let i=0;i<15;i++) (window as any).labFixture.pulse();
      });
      await page.waitForTimeout(50);
      expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.input.sessionKey === original)).toHaveLength(1);
      // Retirement replaces only the private recorder, not public guide state.
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem("echelon_process_guides_v1")!).guides["drinking-water"])).toEqual(beforeProgress.guides["drinking-water"]);
      expect(await page.getByRole("button", {name:"Remove bookmark",exact:true}).getAttribute("aria-pressed")).toBe("true");
      expect(await page.getByRole("button", {name:"Completed",exact:true}).getAttribute("aria-pressed")).toBe("true");
      expect(await page.locator(".guide-nav__progress strong").innerText()).toBe("Distribution");

      await page.getByRole("button", {name:"Completed",exact:true}).click();
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.start" && c.owner === "B").length).toBe(1);
      const fresh = (await calls(page)).find(c => c.path === "training.start" && c.owner === "B");
      expect(fresh.input).toMatchObject({courseKey:"class3-water-dist",activityType:"process_guide"});
      expect(fresh.input.sessionKey).not.toBe(original);
      await page.getByRole("link", {name:"All guides",exact:true}).click();
      await page.waitForURL(url => url.pathname === "/guides");
      await page.evaluate(() => {
        window.dispatchEvent(new Event("online"));
        for (let i=0;i<15;i++) (window as any).labFixture.pulse();
      });
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.complete" && c.input.sessionKey === fresh.input.sessionKey).length).toBe(1);
      expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.input.sessionKey === original)).toHaveLength(1);
      expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.input.sessionKey === original && c.owner === "B")).toEqual([]);
    });
  }, 20000);
}

it("keeps a failed standalone-guide cleanup drain retired after the guide has navigated away", async () => {
  await fixture("failed-start", "unit=tower&course=class3-water-dist", async page => {
    await openStudyGuide(page);
    await page.getByRole("button", {name:"Mark complete",exact:true}).click();
    await page.getByRole("button", {name:"Retry saving",exact:true}).waitFor();
    const original = (await calls(page)).find(c => c.path === "training.start").input.sessionKey;
    await page.getByRole("link", {name:"All guides",exact:true}).click();
    await page.waitForURL(url => url.pathname === "/guides");
    await page.waitForTimeout(50);
    const before = (await calls(page)).filter(c => c.path.startsWith("training.") && c.input.sessionKey === original).length;
    await switchOwner(page);
    await page.evaluate(() => { for (let i=0;i<15;i++) (window as any).labFixture.pulse(); });
    await page.waitForTimeout(50);
    expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.input.sessionKey === original)).toHaveLength(before);
    expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.owner === "B")).toEqual([]);
  });
}, 20000);

for (const cleanup of ["navigation", "unmount"] as const) {
  it(`allows the same owner's failed guide start to recover during ${cleanup} final drain`, async () => {
    await fixture("failed-start", "unit=tower&course=class3-water-dist", async page => {
      await openStudyGuide(page);
      await page.getByRole("button", {name:"Mark complete",exact:true}).click();
      await page.getByRole("button", {name:"Retry saving",exact:true}).waitFor();
      const original = (await calls(page)).find(c => c.path === "training.start").input.sessionKey;
      await page.evaluate(() => { (window as any).labFixture.failStarts = false; });
      if (cleanup === "navigation") {
        await page.getByRole("link", {name:"All guides",exact:true}).click();
        await page.waitForURL(url => url.pathname === "/guides");
      } else await page.evaluate(() => (window as any).unmountLab());
      await page.evaluate(() => (window as any).labFixture.pulse());
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.complete").length).toBe(1);
      const training = (await calls(page)).filter(c => c.path.startsWith("training."));
      expect(training.filter(c => c.path === "training.start")).toHaveLength(2);
      expect(training.every(c => c.owner === "A" && c.input.sessionKey === original)).toBe(true);
      expect(training.find(c => c.path === "training.start").input.courseKey).toBe("class3-water-dist");
    });
  }, 20000);
}

for (const course of ["class3-water-dist", "qc-opa"]) {
  for (const detour of ["hub", "Command"] as const) {
    it(`keeps ${course} attribution through the real lab → ${detour} → ${detour === "Command" ? "new-tab " : ""}lab journey`, async () => {
      await fixture("normal", `unit=contact&course=${course}&country=US&state=NY&session=private-session&return=%2Faccount`, async page => {
        await expect.poll(() => page.getByRole("combobox", {name:"Study-hours course"}).inputValue()).toBe(course);
        const destination = detour === "hub" ? "/guides" : "/command";
        await Promise.all([
          page.waitForURL(url => url.pathname === destination),
          page.getByRole("link", {name:detour === "hub" ? "All study guides" : "Echelon Command",exact:true}).click(),
        ]);
        expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({course});
        const link = page.getByRole("link", {name:/^Explore the 3D process lab/});
        const href = await link.getAttribute("href");
        expect(href).toContain(`course=${course}`);
        expect(href).not.toMatch(/country=US|state=NY|us-class1|private-session|return=/);
        let returned: Page;
        if (detour === "Command") {
          expect(await link.getAttribute("target")).toBe("_blank");
          [returned] = await Promise.all([page.waitForEvent("popup"), link.click()]);
          await returned.waitForLoadState("domcontentloaded");
        } else {
          await link.click();
          returned = page;
          await returned.waitForURL(url => url.pathname === "/process-lab");
        }
        const url = new URL(returned.url());
        expect(url.origin).toBe("https://echelonpass.com");
        expect(url.pathname).toBe("/process-lab");
        expect(url.searchParams.get("course")).toBe(course);
        expect(url.searchParams.has("country")).toBe(false);
        expect(url.searchParams.has("state")).toBe(false);
        expect(url.searchParams.has("fromCommand")).toBe(detour === "Command");
        await expect.poll(() => returned.getByRole("combobox", {name:"Study-hours course"}).inputValue()).toBe(course);
        // Both passes are distribution courses. The hub opens the town,
        // while Command can take a learner straight to the incident.
        if (detour === "hub") expect(url.searchParams.get("plant")).toBe("supply");
        if (!await returned.getByRole("link", {name:"Study guide",exact:true}).count()) {
          const unit = detour === "hub" ? /High-lift pumping/ : /Chlorine contact/;
          await returned.locator(".pl-stages").getByRole("button", {name:unit}).click();
        }
        await returned.getByRole("button", {name:"Select part",exact:true}).click();
        await expect.poll(async () => (await calls(returned)).filter(c => c.path === "training.start").length).toBe(1);
        expect((await calls(returned)).find(c => c.path === "training.start").input).toMatchObject({courseKey:course,activityType:"process_guide"});
        if (course === "qc-opa") {
          expect(await returned.getByRole("button", {name:"Ask AI Tutor",exact:true}).count()).toBe(0);
          expect(await returned.getByText("Use your course for French tutoring.", {exact:true}).count()).toBe(1);
          expect((await calls(returned)).filter(c => c.path.startsWith("tutor."))).toEqual([]);
        } else {
          await startChat(returned, "Explain this unit after the detour");
          await returned.getByText("A private delayed reply", {exact:true}).waitFor();
          expect((await calls(returned)).find(c => c.path === "tutor.chat").input).toMatchObject({examType:course,processLab:{us:false}});
        }
      });
    }, 20000);
  }
}

for (const courses of ["course=qc-opa&course=class3-water-dist", "course=class3-water-dist&course=qc-opa"]) {
  it(`rejects duplicate originating-course inputs at the actual Lab page (${courses})`, async () => {
    await fixture("normal", `unit=contact&${courses}&country=US&state=NY`, async page => {
      const selection = page.getByRole("combobox", {name:"Study-hours course"});
      await selection.waitFor();
      expect(await selection.inputValue()).toBe("");
      for (const label of ["Study guide", "All study guides", "Echelon Command", "Practice quiz"]) {
        const href = await page.getByRole("link", {name:label,exact:true}).getAttribute("href");
        expect(href).not.toMatch(/course=qc-opa|course=class3-water-dist/);
      }
      await page.getByRole("button", {name:"Select part",exact:true}).click();
      expect((await calls(page)).filter(c => c.path.startsWith("training."))).toEqual([]);
      expect(await page.getByText("Use your course for French tutoring.", {exact:true}).count()).toBe(0);
      await startChat(page, "Explain the unambiguous host-default course");
      await page.getByText("A private delayed reply", {exact:true}).waitFor();
      expect((await calls(page)).find(c => c.path === "tutor.chat").input).toMatchObject({examType:"us-class1-water",processLab:{unit:"contact",us:true}});
    });
  }, 20000);
}

it("keeps the distribution pass across a pump visit and retires private lab services on an account change", async () => {
  await fixture("chat", "unit=highlift&course=class3-water-dist&country=US&state=NY", async page => {
    const link = page.locator('.pl-lesson a[href^="/pumping"]');
    const href = new URL(await link.getAttribute("href") ?? "", page.url());
    expect(href.searchParams.getAll("course")).toEqual(["class3-water-dist"]);
    expect(href.searchParams.has("state")).toBe(false);
    await link.click();
    await page.locator(".rig-meters").waitFor();
    const study = page.getByRole("combobox", {name:"Study-hours course"});
    await expect.poll(() => study.inputValue()).toBe("class3-water-dist");
    await page.locator(".rig-modes button").nth(1).click();
    await startChat(page);
    await page.waitForFunction(() => (window as any).labFixture.calls.some((c: any) => c.path === "tutor.chat"));
    await switchOwner(page);
    await page.getByRole("option", {name:"B distribution course",exact:true}).waitFor({state:"attached"});
    await page.evaluate(() => (window as any).labFixture.release());
    expect(await page.locator(".ai-tutor-panel").count()).toBe(0);
    expect(await page.locator(".rig-meters").innerText()).toContain("91.3 L/s");
    expect((await calls(page)).filter(c => c.path === "tutor.saveSession")).toEqual([]);
  });
}, 20000);

for (const surface of ["lab", "standalone guide"] as const) {
  it(`keeps the mounted ${surface} owner alive after StrictMode replay cleanup expires`, async () => {
    await fixture("normal", "unit=tower&course=class3-water-dist&strict=1", async page => {
      await page.getByRole("combobox", {name:"Study-hours course"}).waitFor();
      if (surface === "standalone guide") await openStudyGuide(page);
      expect(await page.evaluate(() => ({strict:(window as any).labFixture.strict,setups:(window as any).labFixture.replaySetups,cleanups:(window as any).labFixture.replayCleanups}))).toEqual({strict:true,setups:2,cleanups:1});
      await page.evaluate(() => (window as any).labFixture.expireDrains());
      await page.getByRole("combobox", {name:"Study-hours course"}).waitFor();
      if (surface === "lab") await page.getByRole("button", {name:"Select part",exact:true}).click();
      else await page.getByRole("button", {name:"Mark complete",exact:true}).click();
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.start").length).toBeGreaterThan(0);
      await page.evaluate(() => { (window as any).labFixture.pulse(); window.dispatchEvent(new Event("online")); });
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.heartbeat").length).toBeGreaterThan(0);
      expect((await calls(page)).filter(c => c.path.startsWith("training.")).every(c => c.owner === "A")).toBe(true);
      if (surface === "lab") {
        await startChat(page, "Explain after replay cleanup");
        await page.getByText("A private delayed reply", {exact:true}).waitFor();
        expect((await calls(page)).filter(c => c.path === "tutor.chat")).toHaveLength(1);
      }
      const oldKeys = (await calls(page)).filter(c => c.path.startsWith("training.")).map(c => c.input.sessionKey);
      await switchOwner(page);
      await expect.poll(() => page.getByRole("combobox", {name:"Study-hours course"}).locator("option").allTextContents()).toContain("B distribution course");
      await page.evaluate(() => { (window as any).labFixture.expireDrains(); (window as any).labFixture.pulse(); window.dispatchEvent(new Event("online")); });
      expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.owner === "B").every(c => !oldKeys.includes(c.input.sessionKey))).toBe(true);
      if (surface === "lab") await page.getByRole("button", {name:"Select part",exact:true}).click();
      else await page.getByRole("button", {name:"Completed",exact:true}).click();
      await expect.poll(async () => (await calls(page)).filter(c => c.path === "training.start" && c.owner === "B").length).toBe(1);
      expect((await calls(page)).filter(c => c.path.startsWith("training.") && c.owner === "B").every(c => !oldKeys.includes(c.input.sessionKey))).toBe(true);
    });
  }, 20000);
}

for (const course of ["class3-water-dist", "qc-opa", "us-class1-water-dist"]) {
  for (const entry of ["card", "topic", "resume"] as const) {
    it(`retains ${course} through the municipal hub ${entry} destination on the US host`, async () => {
      await fixture("normal", `unit=highlift&course=${course}&country=US&state=NY`, async page => {
        await page.getByRole("link", {name:"All study guides",exact:true}).click();
        await page.waitForURL(url => url.pathname === "/guides");
        const hub = page.url();
        const card = page.locator(".guide-library-card").filter({has:page.getByRole("heading", {name:"Water Distribution",exact:true})});
        const topic = card.locator('details a[href*="unit=reservoir"]');
        const target = entry === "card" ? card.getByRole("link", {name:"Water Distribution",exact:true}) : topic;
        const checkContext = (url: URL) => {
          expect(url.searchParams.getAll("course")).toEqual([course]);
          expect(url.searchParams.get("plant")).toBe("supply");
          expect(url.searchParams.get("country")).toBe(course.startsWith("us-") ? "US" : null);
          expect(url.searchParams.get("state")).toBe(course.startsWith("us-") ? "NY" : null);
        };
        if (entry !== "card") await card.locator("summary").click();
        checkContext(new URL(await target.getAttribute("href") ?? "", page.url()));
        await target.click();
        await page.waitForURL(url => url.pathname === "/process-lab");
        checkContext(new URL(page.url()));
        if (entry === "resume") {
          await page.getByRole("button", {name:"Bookmark unit",exact:true}).click();
          await page.goto(hub);
          const resume = page.getByRole("link", {name:"Continue learning",exact:true});
          const url = new URL(await resume.getAttribute("href") ?? "", page.url());
          checkContext(url);
          expect(url.searchParams.get("unit")).toBe("reservoir");
          await resume.click();
          await page.waitForURL(url => url.pathname === "/process-lab");
          checkContext(new URL(page.url()));
        }
        const selection = page.getByRole("combobox", {name:"Study-hours course"});
        await selection.waitFor();
        if (!course.startsWith("us-")) await expect.poll(() => selection.inputValue()).toBe(course);
        if (course === "qc-opa") {
          expect(await page.getByRole("button", {name:"Ask AI Tutor",exact:true}).count()).toBe(0);
          await page.getByText("Use your course for French tutoring.", {exact:true}).waitFor();
        } else {
          await startChat(page, "Explain the municipal destination");
          await page.getByText("A private delayed reply", {exact:true}).waitFor();
          expect((await calls(page)).find(c => c.path === "tutor.chat").input).toMatchObject({examType:course,processLab:{us:course.startsWith("us-")}});
        }
      });
    }, 25000);
  }
}

it.each(["IL", "KS", "MN"])("returns to the %s supply course and selected stream from the process guide", async code => {
  const key = code.toLowerCase() + "-water-supply";
  await fixture("normal", `country=US&state=${code}&stream=water-distribution&course=${key}&unit=backflow`, async page => {
    for (const stream of ["water-distribution", "water-treatment"]) {
      const route = stream === "water-distribution" ? "/distribution-guide" : "/process";
      await page.goto(`https://echelonpass.com${route}?country=US&state=${code}&stream=${stream}&course=${key}&resume=1&token=private`);
      expect(await page.getByRole("combobox", { name: "Practice course" }).inputValue()).toBe(key);
      const practice = page.locator(".guide-nav__course a");
      const suffix = stream === "water-distribution" ? "&stream=water-distribution" : "";
      expect(await practice.getAttribute("href")).toBe(`/us/practice/${key}?country=US&state=${code}${suffix}&source=process-guides`);
    }
  });
});

it.each([
  ["water-treatment", "backflow", "Study notes", ""],
  ["water-distribution", "filters", "Study guide", "&stream=water-distribution"],
  ["water-distribution", "highlift", "Pump station", "&stream=water-distribution"],
])("returns from a related lab to the original %s practice", async (stream, unit, action, suffix) => {
  const key = "ks-water-supply";
  await fixture("normal", `country=US&state=KS&stream=${stream}&course=${key}&unit=${unit}`, async page => {
    await page.getByRole("link", { name: action, exact: true }).click();
    const picker = page.getByRole("combobox", { name: "Practice course" });
    expect(await picker.inputValue()).toBe(key);
    expect(await page.locator(".guide-nav__course a").getAttribute("href"))
      .toBe(`/us/practice/${key}?country=US&state=KS${suffix}&source=process-guides`);
  });
});
