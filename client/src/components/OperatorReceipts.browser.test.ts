import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { decodePDFRawStream, PDFDocument, PDFRawStream } from "pdf-lib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let script: string;
let css: string;
const original = "https://pay.stripe.com/receipts/payment/synthetic?s=ap";
type Harness = typeof window & {
  calls: { purchaseId: number }[];
  finish: (success: boolean) => void;
  resets: number;
};

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { SiteLanguageProvider } from "@/lib/siteLanguage";
      import { OperatorReceipts, ReceiptDownload } from "@/components/OperatorReceipts";
      createRoot(document.getElementById("root")).render(
        <SiteLanguageProvider initial={window.language}>
          <OperatorReceipts expanded />
          <aside aria-label="Checkout"><ReceiptDownload purchaseId={74} /></aside>
        </SiteLanguageProvider>
      );` },
    // Keep the actual language provider, PDF renderer and Blob download. Only the transport is synthetic.
    plugins: [{ name: "receipt-fixture", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", resolveDir: process.cwd(), contents: `
        import { useState } from "react";
        const paid = {
          id: 41, course: "Water treatment", createdAt: new Date("2026-04-08T12:00:00Z"),
          amount: 11274, currency: window.language === "fr" ? "cad" : "usd", status: "paid"
        };
        const data = [paid, ...["refunded", "disputed", "unavailable"].map((status, index) =>
          ({ ...paid, status, id: 42 + index, course: "Course " + index }))];
        window.calls = [];
        window.resets = 0;
        export const trpc = { stripe: {
          operatorReceipts: { useQuery: () => {
            const [isError, fail] = useState(window.innerWidth < 600);
            return { data: isError ? undefined : data, isFetching: false, isError, refetch: () => fail(false) };
          } },
          operatorReceipt: { useMutation: () => ({
            reset: () => window.resets++,
            mutateAsync: input => new Promise((resolve, reject) => {
              window.calls.push(input);
              window.finish = success => success ? resolve({
                id: input.purchaseId, course: paid.course, paidAt: paid.createdAt,
                payerName: "Élodie 測試", payerEmail: "operator@example.test", receiptNumber: "TEST-" + input.purchaseId,
                subtotal: 10900, discount: 400, tax: 774, total: paid.amount, currency: paid.currency,
                stripeReceiptUrl: ${JSON.stringify(original)}
              }) : reject(new Error("synthetic private provider detail"));
            })
          }) }
        } };` }));
    } }],
  });
  script = result.outputFiles[0].text;
  const require = createRequire(import.meta.url);
  const { compile } = createRequire(require.resolve("@tailwindcss/vite"))("@tailwindcss/node");
  const source = await readFile("client/src/components/OperatorReceipts.tsx", "utf8");
  const sheet = await compile('@import "tailwindcss";', { base: process.cwd(), onDependency() {} });
  css = sheet.build([...new Set(source.match(/[A-Za-z0-9_\-:[\]().,%/#]+/g) ?? [])]);
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
}, 30000);
afterAll(async () => { await browser?.close(); });

describe("operator reimbursement receipts", { timeout: 15000 }, () => {
  for (const language of ["en", "fr"] as const) for (const width of [320, 1280]) {
    it(`downloads only a verified paid receipt and supports retry in ${language} at ${width}px`, async () => {
      const mobile = width < 600;
      const page = await browser.newPage({
        viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile,
        serviceWorkers: "block", acceptDownloads: true,
      });
      page.setDefaultTimeout(4000);
      const errors: string[] = [];
      const downloads: string[] = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("download", download => downloads.push(download.suggestedFilename()));
      const url = "https://receipts.echelon.test/account";
      await page.context().route("**/*", route => {
        if (route.request().url() === url && route.request().isNavigationRequest()) {
          return route.fulfill({ contentType: "text/html", body:
            '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div>' });
        }
        if (route.request().url() === new URL("/echelon-logo.webp", url).href) {
          // Desktop uses the local mark. Offline devices should still get a printable receipt.
          return mobile ? route.abort() : route.fulfill({ path: "client/public/echelon-logo.webp" });
        }
        errors.push("Unexpected network request");
        return route.abort("blockedbyclient");
      });
      try {
        await page.goto(url);
        await page.addStyleTag({ content: css });
        await page.evaluate(language => { Object.assign(window, { language }); }, language);
        await page.addScriptTag({ content: script });
        const fr = language === "fr";
        if (mobile) {
          const notice = page.getByRole("alert");
          await notice.waitFor();
          expect(await notice.innerText()).toContain(fr ? "Reçus indisponibles" : "Receipts are unavailable");
          expect(await page.getByRole("article").count()).toBe(0);
          await notice.getByRole("button", { name: fr ? "réessayez" : "try again" }).click();
        }
        const statuses = fr ? ["Remboursé", "Contesté", "Indisponible"] : ["Refunded", "Disputed", "Unavailable"];
        const paid = page.getByRole("article", { name: "Water treatment" });
        const button = paid.getByRole("button", { name: fr ? "Télécharger le PDF" : "Download PDF" });
        const link = page.getByRole("link", { name: fr ? "Reçu Stripe" : "Stripe receipt" });
        await button.waitFor();
        expect(await page.locator("summary").innerText()).toContain(fr ? "Reçus d’achat (4)" : "Purchase receipts (4)");
        expect(await paid.innerText()).toMatch(fr ? /112,74\s*CAD/ : /USD\s*112\.74/);
        for (const [i, status] of statuses.entries()) {
          const row = page.getByRole("article", { name: "Course " + i });
          expect(await row.innerText()).toContain(status);
          expect(await row.locator("button, a").count()).toBe(0);
        }
        expect(await page.locator("a").count()).toBe(0);
        expect(await page.evaluate(() => (window as Harness).calls)).toEqual([]);
        // Two synchronous clicks exercise the in-flight lock before React can repaint.
        await button.evaluate(element => { const target = element as HTMLButtonElement; target.click(); target.click(); });
        const busy = paid.getByRole("button", { name: fr ? "Préparation…" : "Preparing…" });
        await busy.waitFor();
        expect(await busy.isDisabled()).toBe(true);
        expect(await page.evaluate(() => (window as Harness).calls)).toEqual([{ purchaseId: 41 }]);
        expect(await page.locator("a").count()).toBe(0);
        await page.evaluate(() => (window as Harness).finish(false));
        const alert = paid.getByRole("alert");
        await alert.waitFor();
        expect(await alert.innerText()).toContain(fr ? "Impossible de préparer ce reçu" : "We couldn’t prepare this receipt");
        expect(await page.locator("body").innerText()).not.toContain("private provider detail");
        expect(downloads).toEqual([]);
        expect(await page.locator("a").count()).toBe(0);
        await button.click();
        await busy.waitFor();
        expect(await alert.count()).toBe(0);
        const [download] = await Promise.all([
          page.waitForEvent("download"),
          page.evaluate(() => (window as Harness).finish(true)),
        ]);
        await link.waitFor();
        expect(await link.getAttribute("href")).toBe(original);
        expect(await link.getAttribute("referrerpolicy")).toBe("no-referrer");
        expect(downloads).toEqual(["Echelon-receipt-41.pdf"]);
        const pdf = await PDFDocument.load(await readFile(await download.path()));
        expect(pdf.getPageCount()).toBe(1);
        expect(pdf.getTitle()).toContain(fr ? "Reçu de paiement" : "Payment receipt");
        expect(pdf.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
        // Inspect metadata and decompressed streams, including hex-encoded text;
        // a compressed-byte search alone would miss a printed private URL.
        const contents = pdf.context.enumerateIndirectObjects().map(([, object]) =>
          object.toString() + (object instanceof PDFRawStream
            ? Buffer.from(decodePDFRawStream(object).decode()).toString("latin1") : "")
        ).join("\n").replace(/<([0-9a-f\s]+)>/gi, (_, hex: string) =>
          Buffer.from(hex.replace(/\s/g, ""), "hex").toString("latin1"));
        expect(contents).toContain("operator@example.test");
        expect(contents).not.toContain(original);
        expect(contents).not.toContain("pay.stripe.com");
        expect(contents).not.toContain("synthetic?s=ap");
        expect(await page.evaluate(() => (window as Harness).resets)).toBe(2);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

        // Account history already has a private URL. The standalone checkout
        // button is still awaiting its response when another tab signs out.
        const checkout = page.getByRole("complementary", { name: "Checkout" });
        await checkout.getByRole("button").click();
        await checkout.locator('[aria-busy="true"]').waitFor();
        expect(await page.evaluate(() => (window as Harness).calls.map(call => call.purchaseId))).toEqual([41, 41, 74]);
        const retired = await page.evaluate(() => {
          window.dispatchEvent(new StorageEvent("storage", {
            key: "echelon.identity-change.event", newValue: "a".repeat(32),
          }));
          const hidden = !document.querySelector('article, button, a[href*="stripe.com"]');
          (window as Harness).finish(true);
          return hidden;
        });
        expect(retired).toBe(true);
        const refresh = page.getByRole("link", { name: fr ? /Actualiser les reçus/ : /Refresh receipts/ });
        expect(await refresh.count()).toBe(2);
        expect(await page.locator("a").evaluateAll(links => links.map(el => el.getAttribute("href"))))
          .toEqual(["/account?billing=personal", "/account?billing=personal"]);
        expect(downloads).toEqual(["Echelon-receipt-41.pdf"]);
        expect(errors).toEqual([]);
      } finally {
        await page.close();
      }
    });
  }
});
