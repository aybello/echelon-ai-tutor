import { expect, it } from "vitest";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

it("keeps the US register and imports state-specific while preserving Canadian choices", async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "register.js",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import {CertificatesPanel} from './client/src/components/CertificatesPanel';
      const queryClient=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
      const client=trpc.createClient({links:createAppTrpcLinks()});
      createRoot(document.getElementById('root')).render(
        <trpc.Provider client={client} queryClient={queryClient}>
          <QueryClientProvider client={queryClient}>
            <div id="certificates"><CertificatesPanel orgId={7} region={window.region} organization="Example Utility" /></div>
          </QueryClientProvider>
        </trpc.Provider>
      );
    ` },
  });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  try {
    for (const region of ["US", "CA"]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 740 }, serviceWorkers: "block" });
      page.setDefaultTimeout(3000);
      await page.addInitScript(region => {
        const w = window as any;
        w.region = region;
        // The isolated namespace has no external interface. This fixture models
        // an online caller; all HTTP is still confined to the synthetic boundary.
        Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true });
        const rows = [{ id: 1, certificateType: "us:TX:Water Class D", certificateLabel: "TX · Water Class D",
          certificateNumber: "TX-123", operatorMemberId: 1, operatorName: "Example Operator", expiresAt: "2030-01-02", statusBand: "current",
          daysUntilExpiry: 500, version: 1, coursePath: "/oit" }];
        w.fetch = async (url: string, init: RequestInit = {}) => {
          const parsed = new URL(String(url), location.href);
          const paths = decodeURIComponent(parsed.pathname.split("/").pop()!).split(",");
          const payload = JSON.parse(String(init.body ?? parsed.searchParams.get("input") ?? "{}"));
          const results = paths.map((path, index) => {
            let data: unknown = [];
            if (init.method === "POST") {
              w.submitted = payload[index]?.json;
              data = path === "certificates.importCsv" ? { imported: 1, failures: [] } : { id: 2 };
            } else if (path === "certificates.list") data = region === "US" ? rows : [];
            else if (path === "certificates.summary") data = { operatorsTracked: 1, expiringWithin90: 0, expiringWithin30: 0, expired: 0 };
            return { result: { data: { json: data } } };
          });
          return new Response(JSON.stringify(results), { headers: { "content-type": "application/json" } });
        };
      }, region);
      const html = `<main id="root" style="margin-top:1100px"></main><script>${bundle.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>`;
      await page.route("**/*", route => route.request().isNavigationRequest()
        ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
      await page.goto("https://echelonpass.com/register-fixture" + (region === "US" ? "#certificates" : ""));
      if (region === "CA") {
        await page.getByRole("button", { name: "Add certificate" }).click();
        expect(await page.getByLabel("Certificate type").inputValue()).toBe("oit");
        expect(await page.getByLabel("Issuing state").count()).toBe(0);
      } else {
        await page.getByText("Operator license renewals").waitFor();
        await page.waitForFunction(() => window.scrollY > 600);
        expect(await page.locator("a[href='/oit']").count()).toBe(0);
        expect(await page.locator("a[href='/us/states/texas']").count()).toBe(1);
        await page.emulateMedia({ media: "print" });
        await page.evaluate(() => {
          window.print = () => {
            const printed = document.querySelector<HTMLElement>("[data-certificate-print]")!;
            document.body.dataset.printed = printed.innerText;
            document.body.dataset.dashboard = getComputedStyle(document.getElementById("root")!).display;
          };
        });
        await page.getByRole("button", { name: "Print / PDF" }).click();
        expect(await page.locator("body").getAttribute("data-printed")).toContain("Example Utility");
        expect(await page.locator("body").getAttribute("data-printed")).toContain("TX-123");
        expect(await page.locator("body").getAttribute("data-dashboard")).toBe("none");
        await page.emulateMedia({ media: "screen" });
        await page.getByRole("button", { name: "Edit license for Example Operator" }).click();
        const edit = page.getByRole("dialog");
        await edit.getByLabel("Operator name").fill("Corrected spelling");
        const save = edit.getByRole("button", { name: "Save changes" });
        expect(await save.isDisabled()).toBe(true);
        await edit.getByLabel(/I confirm this is still/).check();
        expect(await save.isEnabled()).toBe(true);
        await edit.getByLabel("License number").fill("TX-789");
        expect(await save.isDisabled()).toBe(true);
        await page.keyboard.press("Escape");
        await edit.waitFor({ state: "hidden" });
        await page.locator("input[type=file]").first().setInputFiles({
          name: "licenses.csv", mimeType: "text/csv", buffer: Buffer.from(
            "Operator,Issuing state,License title,License number,Expiry date\nExample,TX,Class D,112,2030-01-02"
          ),
        });
        await page.getByText("1 likely valid").waitFor();
        await page.getByRole("button", { name: "Import licenses" }).click();
        await expect.poll(() => page.evaluate("window.submitted?.mapping?.state")).toBe(1);
        await page.getByRole("button", { name: "Add license" }).click();
        const form = page.getByRole("dialog");
        expect(await form.getByLabel("Issuing state").locator("option").count()).toBe(51);
        await form.getByLabel("Issuing state").selectOption("NY");
        await form.getByLabel("License title and grade").fill("Wastewater Grade 1A");
        await form.getByLabel("Operator name").fill("Example Operator");
        await form.getByLabel("License number").fill("NY-456");
        await form.getByLabel("Expiry date").fill("2030-04-01");
        await form.getByRole("button", { name: "Add license" }).click();
        await expect.poll(() => page.evaluate("window.submitted")).toMatchObject({
          orgId: 7, certificateType: "us:NY:Wastewater Grade 1A", certificateNumber: "NY-456",
        });
      }
      await page.close();
    }
  } finally { await browser.close(); }
}, 20_000);
