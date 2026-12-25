import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real page, identity boundary, tutor drawer, query client, recorder hook and
// tRPC transports. Only rendering widgets and all network responses are local.
let browser: Browser;
let html: string;
const modules: Record<string, string> = {
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "./SiteNav": "export default ()=>null;",
  "@/components/SiteNav": "export default ()=>null;",
  "@/components/processLab/Scene": 'export default ({selected,onPin})=><div><button onClick={()=>onPin(1)}>Select part</button><span>Selected part {selected}</span></div>;',
  "@/components/TutorAssistantMessage": 'export const preloadTutorMarkdown=async()=>{}; export const TutorAssistantMessage=({content})=><span>{content}</span>;',
};
beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "lab-identity.js",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {Route,Switch} from 'wouter';
      import {getQueryKey} from '@trpc/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import {SiteLanguageProvider} from '@/lib/siteLanguage';
      import Page from '@/pages/ProcessLab';
      import Process from '@/pages/Process';
      const cache=new QueryClient({defaultOptions:{queries:{retry:false,staleTime:Infinity}}});
      cache.setQueryData(getQueryKey(trpc.access.auditMyEntitlements),{identityType:'otp',email:'stale@example.test',accessibleCourses:[{courseKey:'class1-water',displayName:'Stale private course'}]});
      const client=trpc.createClient({links:createAppTrpcLinks()});
      const root=createRoot(document.getElementById('root'));
      window.unmountLab=()=>root.unmount();
      root.render(<trpc.Provider client={client} queryClient={cache}><QueryClientProvider client={cache}><SiteLanguageProvider><Switch><Route path="/process" component={Process}/><Route path="/process-lab" component={Page}/></Switch></SiteLanguageProvider></QueryClientProvider></trpc.Provider>);
    ` },
    plugins: [{ name: "lab-identity-fixture", setup(builder) {
      builder.onResolve({ filter: /^(?:@\/|\.\/SiteNav$)/ }, args => Object.hasOwn(modules, args.path)
        ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "tsx", contents: modules[args.path], resolveDir: process.cwd() }));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH || chromium.executablePath(), args: ["--no-sandbox"] });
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
    await context.addInitScript(scenario => {
      const w = window as any;
      const state: any = w.labFixture = { owner: "A", calls: [], held: [], timers: new Map() };
      const interval = window.setInterval.bind(window);
      const clear = window.clearInterval.bind(window);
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
          if (owner === "A" && scenario === "failed-start" && path === "training.start") throw new Error("Synthetic offline start");
          const json = path === "dashboardAuth.me" ? { email: owner.toLowerCase() + "@example.test" } :
            path === "access.auditMyEntitlements" ? { identityType: "otp", email: owner.toLowerCase() + "@example.test", accessibleCourses: [
              {courseKey:"class3-water-dist",displayName:owner+" distribution course"},
              {courseKey:"qc-opa",displayName:owner+" Quebec course"},
              {courseKey:"class1-ww",displayName:owner+" wastewater course"},
            ] } : path === "tutor.chat" ? { reply: owner + " private delayed reply" } :
            path === "training.complete" ? {completed:true} : {recorded:true};
          return {result:{data:{json}}};
        }));
        return new Response(JSON.stringify(batch ? responses : responses[0]), {headers:{"content-type":"application/json"}});
      };
    }, scenario);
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
  expect(immediate).not.toMatch(/A distribution course|A wastewater course|A private|Explain what I’m looking at/);
}
async function calls(page: Page) { return page.evaluate(() => (window as any).labFixture.calls) as Promise<any[]>; }
async function startChat(page: Page, question = "Private question from A") {
  await page.getByRole("button", {name:"Ask AI Tutor",exact:true}).click();
  const input = page.locator(".ai-tutor-composer input");
  await input.fill(question);
  await input.press("Enter");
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
