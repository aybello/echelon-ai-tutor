import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser, js: string, css: string;
const origin = "https://games.echelon.test";

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, outfile: "games.js", format: "iife", jsx: "automatic",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(), loader: "tsx", contents: `
        import {createRoot} from "react-dom/client";
        import Games from "./client/src/pages/Electrician309AGames";
        createRoot(document.getElementById("root")).render(<Games />);
      `,
    },
    plugins: [{ name: "synthetic-course", setup(b) {
      b.onResolve({ filter: /^(@\/hooks\/(useQuestionBank|usePageMeta)|@\/lib\/trpc|\.\/PurchaseGate|\.\/SiteNav|@\/components\/SiteNav)$/ }, args => ({ path: args.path, namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
        loader: "js", resolveDir: process.cwd(),
        contents: args.path.endsWith("SiteNav") ? 'export default ({currentPath})=>{window.navPath=currentPath;return null}' : {
          "./PurchaseGate": 'export default ({productKey,features,children})=>{window.gate={productKey,features};return children}',
          "@/hooks/usePageMeta": 'export const usePageMeta=()=>{};',
          // "refresh" stands for the reload that follows a return to the tab: another random set of the bank.
          "@/hooks/useQuestionBank": `import {useEffect,useState} from "react";
            const deal=set=>Array.from({length:24},(_,i)=>({id:1001+i+100*set,question:"Synthetic question "+(i+100*set)+". What does it do?",options:["Alpha "+i,"Bravo "+i,"Charlie "+i,"Delta "+i],correctIndex:i%4,explanation:"Synthetic reason "+i+"."}));
            export const useQuestionBank=(...args)=>{window.request=args;const [questions,set]=useState(()=>deal(0));
              useEffect(()=>{const on=()=>set(deal(1));addEventListener("refresh",on);return()=>removeEventListener("refresh",on)},[]);return {questions}};`,
          // The page's own card hook runs for real. Only the server answer is made up.
          "@/lib/trpc": `import {useEffect,useState} from "react";
            const cards=["A","B","C"].flatMap(s=>[1,2,3,4].map(n=>({id:"309A-F-"+s+n,module:s+". Synthetic",task:s+"-"+n,front:"Front "+s+n,back:"Back "+s+n})));
            const answer=()=>({data:{available:true,locked:!!window.locked,total:12,cards:window.locked?[]:cards},isLoading:false,isError:false});
            export const trpc={flashcard:{getWrittenCards:{useQuery:(input,options)=>{window.cardOptions=options;const [state,set]=useState(answer);
              useEffect(()=>{const on=event=>set(old=>({...old,...event.detail}));addEventListener("cards",on);return()=>removeEventListener("cards",on)},[]);
              return {...state,refetch:()=>{window.retried=true;set(answer())}}}}}};`,
        }[args.path]!,
      }));
    }}],
  });
  js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  css = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH;
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function open(width: number, path = "/electrician-309a-games", locked = false) {
  const context = await browser.newContext({ viewport: { width, height: 860 }, serviceWorkers: "block" });
  await context.route("**/*", route => route.fulfill({ contentType: "text/html",
    body: `<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}*{box-sizing:border-box}${css}</style><div id="root"></div><script>${js.replaceAll("</script", "<\\/script")}</script>` }));
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  if (locked) await page.addInitScript(() => { (window as any).locked = true; });
  await page.goto(origin + path);
  return page;
}
async function match(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    const question = page.locator("[data-question]:enabled").first();
    const front = (await question.innerText()).match(/Front \w+/)![0];
    await question.click();
    await page.locator("[data-answer]").filter({ hasText: new RegExp(`${front.replace("Front", "Back")}$`) }).click();
  }
}

describe("309A games", () => {
  it.each([320, 1440])("deals short rounds and moves keyboard focus to the next one at %i px", async width => {
    const page = await open(width);
    try {
      expect(await page.evaluate(() => (window as any).request)).toEqual(["electrician-309a", "full", "practice"]);
      expect(await page.evaluate(() => (window as any).navPath)).toBe("/electrician-309a-games");
      expect(await page.evaluate(() => (window as any).gate)).toMatchObject({ productKey: "electrician-309a" });
      const drill = page.locator(".interactive-drill");
      const stems = new Set<string>();
      for (let i = 1; i <= 10; i++) {
        await drill.getByText(`Activity ${i} of 10`).waitFor();
        stems.add(await drill.locator("h2").innerText());
        await page.getByRole("button", { name: "Yes", exact: true }).click();
        await page.getByRole("button", { name: i < 10 ? /Next activity/ : /Next round/ }).click();
      }
      await drill.getByText("Activity 1 of 10").waitFor();
      expect(stems.size).toBe(10);
      expect(stems.has(await drill.locator("h2").innerText())).toBe(false);
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("H2");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    } finally { await page.context().close(); }
  }, 20000);

  it("reopens the same matching round, pairs and selection after a reload", async () => {
    const page = await open(390);
    try {
      await page.getByRole("button", { name: "Matching cards" }).click();
      const game = page.getByTestId("electrician-match-game");
      await match(page, 5);
      await page.getByRole("button", { name: /Next round/ }).click();
      await match(page, 2);
      await page.locator("[data-question]:enabled").first().click();
      const before = await game.innerText();
      expect(before).toContain("Round 2 of 3.");
      expect(before).toContain("2 of 5 matched");
      const saved = await page.evaluate(() => sessionStorage.getItem("echelon_309a_matching"));
      expect(saved).not.toMatch(/Front|Back/);
      await page.reload();
      await game.waitFor();
      expect(await page.getByRole("button", { name: "Matching cards" }).getAttribute("aria-pressed")).toBe("true");
      const choices = () => page.locator("[data-question], [data-answer]").allInnerTexts();
      expect((await game.innerText()).split("\n")[0]).toBe(before.split("\n")[0]);
      expect(await game.innerText()).toContain("2 of 5 matched");
      await match(page, 0);
      expect(await page.locator("[data-question][aria-pressed=true]").count()).toBe(1);
      expect(await choices()).toHaveLength(10);
      // A damaged save starts a new deal instead of failing.
      await page.evaluate(() => sessionStorage.setItem("echelon_309a_matching", "{broken"));
      await page.reload();
      await game.getByText("Round 1 of 3.").waitFor();
    } finally { await page.context().close(); }
  }, 20000);

  it("keeps the question on screen when the bank is loaded again on a return to the tab", async () => {
    const page = await open(390);
    try {
      const drill = page.locator(".interactive-drill");
      await page.getByRole("button", { name: "Yes", exact: true }).click();
      await page.getByRole("button", { name: /Next activity/ }).click();
      await drill.getByText("Activity 2 of 10").waitFor();
      const before = await drill.locator("h2").innerText();
      await page.evaluate(() => dispatchEvent(new Event("refresh")));
      await page.waitForTimeout(150);
      expect(await drill.innerText()).toContain("Activity 2 of 10");
      expect(await drill.locator("h2").innerText()).toBe(before);
    } finally { await page.context().close(); }
  }, 10000);

  it("keeps the matching round through a failed card refresh, and after the cards were gone", async () => {
    const page = await open(390, "/electrician-309a-games?game=matching");
    try {
      const game = page.getByTestId("electrician-match-game");
      await match(page, 5);
      await page.getByRole("button", { name: /Next round/ }).click();
      await match(page, 2);
      expect(await page.evaluate(() => (window as any).cardOptions.refetchOnWindowFocus)).toBe(false);
      // A failed refresh leaves the earlier cards in memory, so nothing changes on screen.
      await page.evaluate(() => dispatchEvent(new CustomEvent("cards", { detail: { isError: true } })));
      await page.waitForTimeout(150);
      expect(await game.innerText()).toMatch(/Round 2 of 3\.[\s\S]*2 of 5 matched/);
      // If the cards do go, Try again returns to the same place.
      await page.evaluate(() => dispatchEvent(new CustomEvent("cards", { detail: { data: undefined, isError: true } })));
      await page.getByRole("button", { name: "Try again" }).click();
      await game.waitFor();
      expect(await game.innerText()).toMatch(/Round 2 of 3\.[\s\S]*2 of 5 matched/);
      await match(page, 1);
      expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("echelon_309a_matching")!).progress)).toMatchObject({ roundIndex: 1 });
    } finally { await page.context().close(); }
  }, 15000);

  it("asks a learner whose pass was not found to sign in, without showing a card", async () => {
    const page = await open(390, "/electrician-309a-games?game=matching", true);
    try {
      const alert = page.getByRole("alert");
      expect(await alert.innerText()).toContain("could not confirm your course pass");
      expect(await alert.getByRole("link", { name: "Sign in" }).getAttribute("href")).toContain("/account?next=");
      await alert.getByRole("button", { name: "Try again" }).click();
      expect(await page.evaluate(() => (window as any).retried)).toBe(true);
      expect(await page.locator("[data-question]").count()).toBe(0);
    } finally { await page.context().close(); }
  }, 10000);
});
