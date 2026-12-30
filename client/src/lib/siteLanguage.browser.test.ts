import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";

let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import { createRoot } from 'react-dom/client';
      import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
      import { SiteLanguageProvider, LanguageSwitch, useT } from './client/src/lib/siteLanguage';
      import {AccountContent} from './client/src/pages/Account';
      const Account = () => <AccountContent isCurrent={() => true} returning={false} />;
      import OtpLogin from './client/src/pages/OtpLogin';
      function PracticeState() {
        const t = useT();
        const [answer, setAnswer] = React.useState('');
        const [count, setCount] = React.useState(0);
        React.useEffect(() => { window.__mounts = (window.__mounts || 0) + 1; }, []);
        return <><h1>{t('Practice draft', 'Brouillon de pratique')}</h1>
          <input aria-label="Unfinished answer" value={answer} onChange={e => setAnswer(e.target.value)} />
          <button onClick={() => setCount(n => n + 1)}>Answer count {count}</button></>;
      }
      const client = new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
      const Page = window.__mode === 'account' ? Account : window.__mode === 'otp' ? OtpLogin : PracticeState;
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}>
        <SiteLanguageProvider initial={window.__initial || 'en'}><LanguageSwitch /><Page /></SiteLanguageProvider>
      </QueryClientProvider>);
    ` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "isolated-language-transport", setup(builder) {
      builder.onResolve({ filter: /^(?:@\/lib\/trpc|@\/_core\/hooks\/useAuth|@\/components\/(?:SiteNav|LandingNav|GamesPassButton|ExamDateTracker|MyCertificates))$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "js", resolveDir: process.cwd(), contents:
        args.path === "@/_core/hooks/useAuth" ? "export const useAuth=()=>({isAuthenticated:true,logout:()=>{}});"
        : args.path !== "@/lib/trpc" ? "export default ()=>null; export const MyCertificates=()=>null;"
        : `
          const values = {
            'auth.me': {id:1,email:'learner@echelon.test'},
            'access.myPassTerms': {learner:'user:1',passes:[],openCourses:['class1-water'],sharedCourses:[]},
            'dashboardAuth.me': {email:'learner@echelon.test'},
            'access.auditMyEntitlements': {isManager:false,accessibleCourses:[{courseKey:'class1-water'}],purchasedProductKeys:['class1-water']},
            'stripe.getMyPurchases': {purchases:[],unlockedExamTypes:['class1-water']},
            'stripe.operatorReceipts': [],
            'stripe.getMySubscriptions': {subscriptions:[],unlockedExamTypes:[]},
            'stripe.getMySubscriptionsForEmailSession': {subscriptions:[]},
            'flashcard.getAllProgress': {progress:{}},
          };
          const branch = path => new Proxy({}, {get:(_,key)=> key==='useUtils' ? ()=>branch('')
            : key==='invalidate' ? async()=>{}
            : key==='useQuery' ? ()=>({data:values[path],isLoading:false,isError:false})
            : key==='useMutation' ? ()=>({isPending:false,mutate:input=>window.__writes.push(input)})
            : branch(path ? path+'.'+String(key) : String(key))});
          export const trpc=branch('');
        ` }));
    } }],
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function mount(mode: "practice" | "account" | "otp", width: number, initial: "en" | "fr" = "en") {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  page.setDefaultTimeout(3000);
  await page.route("**/*", route => route.request().isNavigationRequest()
    ? route.fulfill({ contentType: "text/html", body: '<!doctype html><html><body><div id="root"></div></body></html>' }) : route.abort());
  await page.goto(`https://language.echelon.test/${mode}`);
  await page.evaluate(({ mode, initial }) => {
    Object.assign(window, { __mode: mode, __initial: initial, __writes: [], __mounts: 0 });
    localStorage.setItem("echelon_trial_email", "learner@echelon.test");
  }, { mode, initial });
  await page.addScriptTag({ content: script });
  return page;
}
async function switchTo(page: Page, language: "en" | "fr") {
  await page.getByRole("button", { name: language === "fr" ? "Français" : "English", exact: true }).click();
}

describe("site language changes preserve mounted learner state", { timeout: 15000 }, () => {
  it.each([320, 1440])("updates text without clearing a stateful practice draft at %ipx", async width => {
    const page = await mount("practice", width);
    try {
      const input = page.getByRole("textbox", { name: "Unfinished answer" });
      await input.fill("Keep my current answer");
      await page.getByRole("button", { name: "Answer count 0" }).click();
      await switchTo(page, "fr");
      await page.getByRole("heading", { name: "Brouillon de pratique" }).waitFor();
      expect(await input.inputValue()).toBe("Keep my current answer");
      expect(await page.getByRole("button", { name: "Answer count 1" }).count()).toBe(1);
      await switchTo(page, "en");
      await page.getByRole("heading", { name: "Practice draft" }).waitFor();
      expect(await input.inputValue()).toBe("Keep my current answer");
      expect(await page.evaluate(() => (window as any).__mounts)).toBe(1);
    } finally { await page.close(); }
  });
  it("preserves the real OTP email draft and translates without sending email", async () => {
    const page = await mount("otp", 390);
    try {
      const input = page.locator('input[type="email"]');
      await input.fill("unfinished@echelon.test");
      await switchTo(page, "fr");
      await page.getByRole("button", { name: "Envoyer le code" }).waitFor();
      expect(await input.inputValue()).toBe("unfinished@echelon.test");
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
    } finally { await page.close(); }
  });
  it.each(["en", "fr"] as const)("resolves real Account course labels on each language render, starting %s", async initial => {
    const page = await mount("account", 390, initial);
    try {
      const english = "Class 1 Water Treatment Pass";
      const french = "Accès au traitement de l’eau de classe 1";
      await page.getByText(initial === "en" ? english : french, { exact: true }).waitFor();
      await switchTo(page, initial === "en" ? "fr" : "en");
      await page.getByText(initial === "en" ? french : english, { exact: true }).waitFor();
      expect(await page.getByRole("link", { name: /Practice|Pratiquer/ }).first().getAttribute("href")).toBe("/class1-water");
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
    } finally { await page.close(); }
  });
});
