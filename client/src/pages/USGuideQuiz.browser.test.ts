import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let script: string;
const origin = "https://guide.synthetic.test";
const guide = "/us/courses?state=NY&grade=3A&practice=sample";

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import USGuideQuiz from "@/pages/USGuideQuiz";
      window.writes = 0;
      const pool = Array.from({length:12}, (_, i) => ({
        prompt: "Fixture prompt " + (i+1), choices: ["Correct option","Wrong option","Third option","Fourth option"],
        correct: 0, explanation: "Fixture explanation " + (i+1),
      }));
      if (window.reorder) [pool[4],pool[5]] = [pool[5],pool[4]];
      createRoot(document.getElementById("root")).render(<USGuideQuiz pool={pool} title="Fixture guide"
        immediateQuick10={location.pathname==="/process-lab"} challengeLocale={window.crew ? "en" : undefined}/>);
    ` },
    plugins: [{ name: "read-only-guide", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth|hooks\/usePageMeta|components\/SiteNav)$/ },
        args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ resolveDir: process.cwd(), contents: `
        import { useState, useEffect } from 'react';
        export default function SiteNav(){return null}
        export const useAuth = () => ({user:null, isAuthenticated:false});
        export const usePageMeta = () => {};
        const empty = {useQuery: () => ({data:null, refetch(){}})};
        function useEmail() {
          const [state, set] = useState({data:{email:window.actor??null}});
          useEffect(() => {
            const fail = () => set(previous => ({...previous, isError:true}));
            addEventListener("fixture-error", fail);
            return () => removeEventListener("fixture-error", fail);
          }, []);
          return {...state, refetch:()=>set({data:{email:window.actor??null}})};
        }
        const write = () => {window.writes++; throw Error("Unexpected write in public practice")};
        const readOnly = {useMutation: () => ({mutate:write, mutateAsync:write})};
        const utils={client:{}};
        export const trpc = {useUtils:()=>utils, quiz:{getMissedQuestions:empty,logAttempt:readOnly},
          dashboard:{toggleBookmark:readOnly}, auth:{me:empty},
          dashboardAuth:{me:{useQuery:useEmail}},
          stripe:{getCommercialAvailability:{useQuery:()=>({data:{products:[]}})},checkAccess:empty,createCheckoutSession:readOnly}};
      ` }));
    }}],
  });
  script = bundle.outputFiles[0].text;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH;
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function open(page: Page, path: string, config: { actor?: string; reorder?: boolean; crew?: boolean } = {}) {
  if (page.url() === origin + path) await page.reload();
  else await page.goto(origin + path);
  await page.evaluate(options => { Object.assign(window, options); }, config);
  await page.addScriptTag({ content: script });
  await page.getByTestId("practice-question").waitFor();
}

async function fixture(run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.route("**/*", route => route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }) : route.abort());
    await run(page);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

const choose = (page: Page, text: string) => page.locator(".qs-option").filter({ hasText: text }).first().click();
const advance = (page: Page) => page.locator(".practice-action-buttons button").last().click();
const quick = (page: Page) => page.locator(".practice-mode-shortcut").first().click();
const progress = (page: Page) => page.getByRole("progressbar").getAttribute("aria-valuenow");
const drafts = (page: Page) => page.evaluate(() =>
  Object.keys(sessionStorage).filter(k => k.startsWith("echelon.guide-quick10.")).map(k => [k, sessionStorage.getItem(k)]));

describe("Public guide Quick 10 recovery", () => {
  it("hides the recovered answer after a failed check and reopens it only for its owner", async () => {
    await fixture(async page => {
      const path = "/process-lab?plant=water&quiz=1";
      const owner = { actor: "first@example.test" };
      await open(page, path, owner);
      await quick(page);
      await choose(page, "Wrong option");
      await open(page, path, owner);
      const feedback = page.locator('[data-correct="false"]');
      await feedback.waitFor();
      for (const actor of [owner.actor, "second@example.test"]) {
        await page.evaluate(next => {
          (window as any).actor = next;
          dispatchEvent(new Event("fixture-error"));
        }, actor);
        const check = page.getByRole("button", { name: "Check account again" });
        await check.waitFor();
        expect(await feedback.isVisible()).toBe(false);
        expect(await page.locator("body").innerText()).not.toContain("Fixture explanation");
        await check.click();
        if (actor === owner.actor) await feedback.waitFor();
      }
      await page.getByTestId("practice-question").waitFor();
      expect(await progress(page)).toBe("0");
      expect(await feedback.count()).toBe(0);
    });
  }, 20000);

  it("keeps the pending choice while reading a previous answer through reload", async () => {
    await fixture(async page => {
      await open(page, guide);
      await quick(page);
      await choose(page, "Correct option");
      await advance(page);
      await advance(page);
      await choose(page, "Wrong option");
      await page.getByRole("button", { name: /Back to previous answer/ }).click();
      await open(page, guide);
      await page.locator('[data-correct="true"]').waitFor();
      await advance(page);
      expect(await page.locator('.qs-option[aria-pressed="true"]').textContent()).toContain("Wrong option");
      expect(await progress(page)).toBe("1");
    });
  });

  it("discards only the stale guide draft if the next save exceeds quota", async () => {
    await fixture(async page => {
      const path = "/process-lab?plant=water&quiz=1";
      await open(page, path);
      await quick(page);
      await choose(page, "Correct option");
      await advance(page);
      const [[key]] = await drafts(page);
      await page.evaluate(draftKey => {
        sessionStorage.setItem("unrelated-tab-record", "intact");
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === draftKey) throw new DOMException("Full", "QuotaExceededError");
          write.call(this, key, value);
        };
      }, key);
      await choose(page, "Wrong option");
      await advance(page);
      await page.getByText(/Refreshing will restart practice/).waitFor();
      expect(await page.getByTestId("practice-question").textContent()).toBe("Fixture prompt 3");
      expect(await drafts(page)).toEqual([]);
      expect(await page.evaluate(() => sessionStorage.getItem("unrelated-tab-record"))).toBe("intact");
      await open(page, path);
      expect(await page.getByTestId("practice-question").textContent()).toBe("Fixture prompt 1");
      expect(await progress(page)).toBe("0");
    });
  }, 20000);

  it("restores a selection and feedback, rebuilds the score and clears the completed guest round", async () => {
    await fixture(async page => {
      await open(page, guide);
      await quick(page);
      await choose(page, "Wrong option");
      await open(page, guide);
      await advance(page);
      await page.locator('[data-correct="false"]').waitFor();
      await open(page, guide);
      expect(await page.locator('[data-correct="false"]').textContent()).toContain("Fixture explanation 1");
      expect(await progress(page)).toBe("1");
      await advance(page);
      for (let i = 2; i <= 10; i++) {
        await choose(page, "Correct option");
        await advance(page);
        await advance(page);
      }
      expect(await page.locator(".practice-result-ring").textContent()).toContain("90%");
      expect(await drafts(page)).toEqual([]);
      expect(await page.evaluate(() => (window as any).writes)).toBe(0);
    });
  }, 25000);

  it("isolates a lab round by identity, route and ordered pool and never revives it in Crew Challenge", async () => {
    await fixture(async page => {
      const path = "/process-lab?plant=water&quiz=1";
      const owner = { actor: "synthetic@example.test" };
      await open(page, path, owner);
      await quick(page);
      await choose(page, "Correct option");
      await advance(page);
      const saved = await drafts(page);
      expect(saved).toHaveLength(1);
      expect(JSON.stringify(saved)).not.toMatch(/synthetic|prompt|option|correct|explanation|plant|process-lab/i);
      for (const config of [{}, {actor:"other@example.test"}, {...owner,reorder:true}, {...owner,crew:true}]) {
        await open(page, path, config);
        expect(await progress(page)).toBe("0");
        if ("crew" in config) expect(await page.locator(".practice-mode-shortcut").count()).toBe(0);
      }
      await open(page, "/process-lab?plant=sewer&quiz=1", owner);
      expect(await progress(page)).toBe("0");
      await open(page, path, owner);
      expect(await page.getByTestId("practice-question").textContent()).toBe("Fixture prompt 2");
      expect(await progress(page)).toBe("1");
      await page.evaluate(() => {
        const key = Object.keys(sessionStorage).find(k => k.startsWith("echelon.guide-quick10."))!;
        const value = JSON.parse(sessionStorage.getItem(key)!);
        sessionStorage.setItem(key, JSON.stringify({ ...value, updatedAt: Date.now() - 86_400_001 }));
      });
      await open(page, path, owner);
      expect(await progress(page)).toBe("0");
      expect(await drafts(page)).toEqual([]);
    });
  }, 25000);
});
