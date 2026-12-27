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
for (const name of ["SiteNav", "LandingNav", "ExamDateTracker", "GamesPassButton"]) {
  modules["@/components/" + name] = "export default ()=>null";
}

export async function runUSBuyer(origin: string, width: number, email: string, request: (name: string, input: Record<string, unknown>) => Promise<unknown>) {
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
      import Purchase from "@/components/UsCoursePurchase";
      import OtpLogin from "@/pages/OtpLogin";
      import Mock from "@/pages/WpiClass2WaterCollMockExam";
      const client = trpc.createClient({links:createAppTrpcLinks()});
      const cache = new QueryClient({defaultOptions:{queries:{retry:false}}});
      const Page = () => <Switch>
        <Route path="/us/courses"><Purchase courseKey="wpi-class2-water-coll" stateCode="AZ"/></Route>
        <Route path="/purchase-success" component={PurchaseSuccess}/>
        <Route path="/account" component={Account}/>
        <Route path="/login/otp" component={OtpLogin}/>
        <Route path="/wpi-class2-water-coll-mock" component={Mock}/>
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
      await page.goto(origin + "/us/courses?country=US&state=AZ&stream=wastewater-collection&usProduct=wpi-class2-water-coll");
      await page.getByRole("button", { name: /Buy course pass/ }).click();
      await page.getByRole("link", { name: "Finish checkout" }).click();
      await page.getByRole("link", { name: /Sign in with your checkout email/ }).click();
      const billing = "/account?billing=personal&country=US&state=AZ&billingCourse=wpi-class2-water-coll";
      await page.waitForURL(origin + billing);
      await page.locator('input[type="email"]').fill(email);
      await page.getByRole("button", { name: /Sign In with Code/ }).click();
      await page.getByRole("button", { name: /Send Code/ }).click();
      expect(new URL(page.url()).searchParams.get("next")).toBe(billing);
      for (const [i, digit] of [..."314159"].entries()) {
        await page.locator('input[inputmode="numeric"]').nth(i).fill(digit);
      }
      const mock = page.getByRole("link", { name: /Mock Exam/ }).first();
      expect(await mock.getAttribute("href")).toBe("/wpi-class2-water-coll-mock?country=US&state=AZ");
      await downloadReceipt(page);
      await mock.click();
      await page.locator(".mes-start-button").click();
      const answer = page.getByRole("button", { name: /Alpha/ });
      await answer.click();
      const selected = page.locator('button[aria-pressed=true]').filter({ hasText: "Alpha" });
      await selected.waitFor();
      await page.reload();
      await selected.waitFor();
      expect(errors).toEqual([]);
    } catch (error) {
      throw new Error([String(error), ...errors, page.url(), (await page.locator("body").innerText()).slice(0,500)].join("\n"));
    }
  } finally {
    await browser.close();
  }
}

async function downloadReceipt(page: Page) {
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
  expect(contents).toContain("AZ Collection");
  expect(contents).toMatch(/USD[\s$]*129\.00/);
  expect(contents).not.toContain("cs_test_us_learner");
}
