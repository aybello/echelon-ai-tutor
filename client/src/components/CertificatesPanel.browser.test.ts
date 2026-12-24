import { expect, it } from "vitest";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

it("keeps the US register and imports state-specific while preserving Canadian choices", async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "register.js",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import {createRoot} from 'react-dom/client';
      import {CertificatesPanel} from './client/src/components/CertificatesPanel';
      createRoot(document.getElementById('root')).render(
        <div id="certificates"><CertificatesPanel orgId={7} region={window.region} organization="Example Utility" /></div>
      );
    ` },
    plugins: [{
      name: "isolated-register",
      setup(b) {
        b.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
        b.onLoad({ namespace: "fixture", filter: /.*/ }, () => ({ loader: "js", contents: `
          const rows = [{id: 1, certificateType: "us:TX:Water Class D", certificateLabel: "TX · Water Class D",
            certificateNumber: "TX-123", operatorMemberId: 1, operatorName: "Example Operator", expiresAt: "2030-01-02", statusBand: "current",
            daysUntilExpiry: 500, version: 1, coursePath: "/oit"}];
          const api = new Proxy({}, { get: (_, name) => ({
            useQuery: () => ({data: name === "list" && window.region === "US" ? rows : undefined}),
            useMutation: () => ({mutate: input => {window.submitted = input;}})
          }) });
          export const trpc = {certificates: api, org: api, useUtils: () => ({})};
        ` }));
      },
    }],
  });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  try {
    for (const region of ["US", "CA"]) {
      const page = await browser.newPage({ viewport: { width: 390, height: 740 }, offline: true });
      page.setDefaultTimeout(3000);
      await page.setContent(`<main id="root" style="margin-top:1100px"></main><script>window.region="${region}"; if (window.region === "US") location.hash = "#certificates"</script>`);
      await page.addScriptTag({ content: bundle.outputFiles[0].text });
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
        expect(await page.evaluate("window.submitted.mapping.state")).toBe(1);
        await page.getByRole("button", { name: "Add license" }).click();
        const form = page.getByRole("dialog");
        expect(await form.getByLabel("Issuing state").locator("option").count()).toBe(51);
        await form.getByLabel("Issuing state").selectOption("NY");
        await form.getByLabel("License title and grade").fill("Wastewater Grade 1A");
        await form.getByLabel("Operator name").fill("Example Operator");
        await form.getByLabel("License number").fill("NY-456");
        await form.getByLabel("Expiry date").fill("2030-04-01");
        await form.getByRole("button", { name: "Add license" }).click();
        expect(await page.evaluate("window.submitted")).toMatchObject({
          orgId: 7, certificateType: "us:NY:Wastewater Grade 1A", certificateNumber: "NY-456",
        });
      }
      await page.close();
    }
  } finally { await browser.close(); }
}, 20_000);
