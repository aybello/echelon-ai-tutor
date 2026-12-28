import { existsSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { build } from "esbuild";
import { expect } from "vitest";
import superjson from "superjson";
import { readFile } from "node:fs/promises";
import { decodePDFRawStream, PDFDocument, PDFRawStream } from "pdf-lib";

// Real page components, session hooks, query cache and client transport. Keep
// unrelated widgets outside this fixture. Every request is synthetic and local.
const modules: Record<string, string> = {
  "./adoption/ManagerDraft": "export const ManagerDraft=()=>null;",
  "@/lib/googleAds": "export const adsMeasurement=()=>null;",
  "@/const": 'export const getLoginUrl = () => "/login/otp";',
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/components/AccountCoursePasses": "export const AccountCoursePasses=({children})=>children;",
  "@/components/PurchaseExamDatePrompt": "export default ()=><p>Set your exam date</p>;",
  "@/components/MyCertificates": "export const MyCertificates=()=>null;",
  "@/components/adoption/EmployerProfile": "export const EmployerProfile=()=>null;",
  "@/components/adoption/ManagerDraft": "export const ManagerDraft=()=>null;",
};
for (const name of ["LandingNav", "ExamDateTracker", "GamesPassButton"]) {
  modules["@/components/" + name] = "export default ()=>null";
}

// Independent expectations for the distinct learner destinations.
export const buyerJourneys = {
  HI: {
    key: "us-class1-water", stream: "water-treatment", course: "US Class I Water Treatment",
    cents: 12900, billing: "/account?billing=personal&country=US&state=HI&billingCourse=us-class1-water",
    path: "/us-class1-water?country=US&state=HI",
  },
  SD: {
    key: "us-class1-water-dist", stream: "water-distribution", course: "US Class I Distribution",
    cents: 12900, billing: "/account?billing=personal&country=US&state=SD&billingCourse=us-class1-water-dist",
    path: "/us-class1-water-dist?country=US&state=SD",
  },
  AZ: {
    key: "wpi-class2-water-coll", stream: "wastewater-collection", course: "AZ Collection",
    cents: 12900, billing: "/account?billing=personal&country=US&state=AZ&billingCourse=wpi-class2-water-coll",
    path: "/wpi-class2-water-coll-mock?country=US&state=AZ",
  },
  NY: {
    key: "us-ww-treatment", stream: "wastewater-treatment", course: "Wastewater Treatment",
    cents: 7900, billing: "/account?billing=personal&country=US&state=NY&billingCourse=us-ww-treatment",
    path: "/us/wastewater/treatment?state=NY&tab=practice",
  },
  MD: {
    key: "abc-water-treatment", stream: "water-treatment", course: "Multi-State Water Treatment",
    cents: 12900, billing: "/account?billing=personal&country=US&state=MD&billingCourse=abc-water-treatment",
    path: "/us/practice/abc-water-treatment?country=US&state=MD",
    guide: "/us/courses?state=MD&stream=water-treatment&lesson=abc-water-treatment",
  },
  TX: {
    key: "us-texas-class-d-water", stream: "water-distribution", course: "Texas Class D Water",
    cents: 12900, billing: "/account?billing=personal", path: "/us-texas-class-d-water",
  },
} as const;

export async function runUSBuyer(state: keyof typeof buyerJourneys, origin: string, width: number, email: string, request: (name: string, input: Record<string, unknown>) => Promise<unknown>) {
  const { key, stream, course, cents, billing, path } = buyerJourneys[state];
  const destination = { HI: "UsClass1WaterQuiz", SD: "UsClass1WaterDistQuiz", MD: "UsBankQuiz", AZ: "WpiClass2WaterCollMockExam", TX: "UsTexasClassDQuiz", NY: "WastewaterCourse" }[state];
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "billing.js",
    loader: { ".woff2": "empty", ".woff": "empty", ".ttf": "empty" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import Account from '@/pages/Account';
      import PurchaseSuccess from '@/pages/PurchaseSuccess';
      import { Switch, Route } from "wouter";
      ${state === "MD" ? 'import Catalogue from "@/pages/USCourses";' : 'import Purchase from "@/components/UsCoursePurchase";'}
      import OtpLogin from "@/pages/OtpLogin";
      import Study from "@/pages/${destination}";
      const client = trpc.createClient({links:createAppTrpcLinks()});
      const cache = new QueryClient({defaultOptions:{queries:{retry:false}}});
      const Page = () => <Switch>
        <Route path="/us/courses">${state === "MD" ? "<Catalogue />" : `<Purchase courseKey="${key}" stateCode="${state}"/>`}</Route>
        <Route path="/purchase-success" component={PurchaseSuccess}/>
        <Route path="/account" component={Account}/>
        <Route path="/login/otp" component={OtpLogin}/>
        <Route path="${path.split("?")[0]}">${state === "MD" ? `<Study courseKey="${key}" />` : "<Study />"}</Route>
      </Switch>;
      createRoot(document.getElementById("root")).render(
        <trpc.Provider queryClient={cache} client={client}>
          <QueryClientProvider client={cache}><Page /></QueryClientProvider>
        </trpc.Provider>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "billing-fixture", setup(b) {
      b.onResolve({ filter: /.*/ }, args => Object.hasOwn(modules,args.path) ? {path:args.path,namespace:"fixture"} : undefined);
      b.onLoad({ filter: /.*/, namespace:"fixture" }, args => ({loader:"tsx",contents:modules[args.path], resolveDir:process.cwd()}));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script>${js.replace(/<\/script/gi,"<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  const browser = await chromium.launch({executablePath});
  try {
    const page = await browser.newPage({ viewport: { width, height: 844 }, hasTouch: width < 600, serviceWorkers: "block" });
    page.setDefaultTimeout(5000);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.context().route("**/*", async route => {
      try {
        const req = route.request();
        const url = new URL(req.url());
        if (req.isNavigationRequest()) {
          if (url.href === "https://checkout.example.test/session") {
            const returnUrl = await request("test.checkout", {});
            return await route.fulfill({ contentType: "text/html", body: '<a href="' + returnUrl + '">Finish checkout</a>' });
          }
          expect(url.origin).toBe(origin);
          return await route.fulfill({ contentType: "text/html", body: html });
        }
        if (url.origin !== origin || !url.pathname.startsWith("/api/trpc/")) return await route.abort();
        const names = url.pathname.slice("/api/trpc/".length).split(",");
        const inputs = JSON.parse(req.postData() ?? url.searchParams.get("input") ?? "{}");
        const results = await Promise.all(names.map(async (name, index) => ({
          result: { data: superjson.serialize(await request(name, inputs[index]?.json ?? {})) },
        })));
        await route.fulfill({ json: results });
      } catch (error) {
        errors.push(String(error));
        await route.abort();
      }
    });
    try {
      await page.goto(origin + `/us/courses?country=US&state=${state}&stream=${stream}&usProduct=${key}`);
      await page.getByRole("button", { name: "Buy course pass · US$" + cents / 100 }).click();
      await page.getByRole("link", { name: "Finish checkout" }).click();
      await page.getByRole("link", { name: /Sign in with your checkout email/ }).click();
      await page.waitForURL(origin + billing);
      await page.locator('input[type="email"]').fill(email);
      await page.getByRole("button", { name: /Sign In with Code/ }).click();
      await page.getByRole("button", { name: /Send Code/ }).click();
      expect(new URL(page.url()).searchParams.get("next")).toBe(billing);
      for (const [i, digit] of [..."314159"].entries()) {
        await page.locator('input[inputmode="numeric"]').nth(i).fill(digit);
      }
      // OTP success deliberately pauses before a full navigation. Verify the
      // actual billing return before looking for the signed-in course links.
      await page.waitForURL(origin + billing);
      expect(page.url()).toBe(origin + billing);
      const launch = page.getByRole("link", { name: state === "AZ" ? /Mock Exam/ : /Practice →/ }).first();
      expect(await launch.getAttribute("href")).toBe(path);
      await downloadReceipt(page, course, cents);
      if (state === "MD") {
        const guide = buyerJourneys.MD.guide;
        const local = page.getByRole("link", { name: "Maryland study guide" });
        expect(await local.getAttribute("href")).toBe(guide);
        await local.click();
        await page.waitForURL(origin + guide);
        const section = page.locator("#water-unit-3");
        await section.locator("summary").first().click();
        await section.getByRole("link", { name: "Practice 4 questions" }).click();
        await page.waitForURL(origin + guide + "&practice=guide-3");
        const mini = page.locator(".practice-screen:has([data-testid=practice-question])");
        await mini.locator("button.qs-option").first().click();
        await mini.getByRole("button", { name: "Confirm Answer" }).click();
        await mini.getByRole("link", { name: "← Return to lesson" }).click();
        await page.waitForURL(origin + guide + "#water-unit-3");
        await section.locator(".water-unit").waitFor();
        const practice = page.getByRole("link", { name: "Try the practice quiz" });
        expect(await practice.getAttribute("href")).toBe(path);
        await practice.click();
      } else {
        await launch.click();
      }
      await page.waitForURL(origin + path);
      if (state === "NY") {
        await page.getByRole("radio").first().check();
        await page.getByRole("button", { name: "Confirm Answer" }).click();
        await page.getByRole("button", { name: "AI Tutor" }).waitFor();
      } else if (state === "TX" || state === "MD" || state === "HI" || state === "SD") {
        // The production queue draws at random. Verify the actual displayed item.
        const prompt = await page.getByText(/Synthetic water question [0-9]+/).first().innerText();
        const shown = Number(prompt.match(/Synthetic water question (\d+)/)?.[1]);
        expect(shown).toBeGreaterThan(0);
        expect(shown).toBeLessThanOrEqual(15);
        await page.getByRole("button", { name: /Alpha/ }).first().click();
        const [response] = await Promise.all([
          page.waitForResponse(r => r.url().includes("quiz.logAttempt")),
          page.getByRole("button", { name: /Confirm Answer/i }).click(),
        ]);
        expect(response.ok()).toBe(true);
        const paths = new URL(response.url()).pathname.split("/").at(-1)!.split(",");
        const payload = response.request().postDataJSON()[paths.indexOf("quiz.logAttempt")].json;
        expect(payload).toMatchObject({ examType: key, bankKey: key, questionId: shown,
          attemptToken: "test-" + (shown - 1), quizMode: "standard" });
        await page.getByText("Synthetic water explanation", { exact: false }).first().waitFor();
        if (state === "TX") {
          // Receipt links identify the combined pass, without a stream preference.
          const resources = page.locator(".practice-resource-actions");
          const guide = new URL(await resources.getByRole("link", { name: "Explore the process guide" }).getAttribute("href") ?? "", origin);
          const lab = new URL(await resources.getByRole("link", { name: "Explore the 3D process lab" }).getAttribute("href") ?? "", origin);
          const context = { country: "US", state, course: key, stream: "water-treatment" };
          expect(guide.pathname).toBe("/process");
          expect(Object.fromEntries(guide.searchParams)).toEqual(context);
          expect(lab.pathname).toBe("/process-lab");
          expect(Object.fromEntries(lab.searchParams)).toEqual({ ...context, plant: "supply", unit: "reservoir" });
        }
      } else {
        await page.locator(".mes-start-button").click();
        const answer = page.getByRole("button", { name: /Alpha/ });
        await answer.click();
        const selected = page.locator('button[aria-pressed=true]').filter({ hasText: "Alpha" });
        await selected.waitFor();
        await page.reload();
        await selected.waitFor();
      }
      expect(errors).toEqual([]);
    } catch (error) {
      throw new Error([String(error), ...errors, page.url()].join("\n"));
    }
  } finally {
    await browser.close();
  }
}

async function downloadReceipt(page: Page, course: string, cents: number) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download PDF" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Echelon-receipt-41.pdf");
  const pdf = await PDFDocument.load(await readFile(await download.path()));
  expect(pdf.getTitle()).toContain("Payment receipt");
  expect(pdf.getPageCount()).toBe(1);
  const contents = pdf.context.enumerateIndirectObjects().map(([, object]) =>
    object instanceof PDFRawStream ? Buffer.from(decodePDFRawStream(object).decode()).toString("latin1") : ""
  ).join("\n").replace(/<([0-9a-f\s]+)>/gi, (_, hex: string) =>
    Buffer.from(hex.replace(/\s/g, ""), "hex").toString("latin1"));
  expect(contents).toContain(course);
  expect(contents).toMatch(new RegExp("USD[\\s$]*" + cents / 100 + "\\.00"));
  expect(contents).not.toContain("cs_test_us_learner");
}
