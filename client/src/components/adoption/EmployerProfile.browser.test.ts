import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

let browser: Browser;
let script: string;
let css: string;

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import { createRoot } from "react-dom/client";
      import { SiteLanguageProvider } from "@/lib/siteLanguage";
      import { EmployerProfile } from "@/components/adoption/EmployerProfile";
      import { EmployerInsights } from "@/components/adoption/EmployerInsights";
      createRoot(document.getElementById("root")).render(
        <SiteLanguageProvider initial={window.language}>
          <EmployerProfile compact={window.compact} />
          {!window.compact && <EmployerInsights />}
        </SiteLanguageProvider>
      );` },
    plugins: [{ name: "employer-fixture", setup(builder) {
      builder.onResolve({ filter: /^@\/lib\/trpc$/ }, args => ({ path: args.path, namespace: "fixture" }));
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", resolveDir: process.cwd(), contents: `
        import { useState } from "react";
        let preference = null;
        const row = { employer: "Demo utility", region: "CA-ON", operators: 7, paid: 3, interested: 3, ambassadors: null, teamNameMatch: false };
        window.mutations = [];
        function mutation(input) {
          window.mutations.push(input);
          preference = input.preference || null;
        }
        const edit = { useMutation: () => ({ mutateAsync: mutation, reset() {} }) };
        export const trpc = { employerAdoption: {
          profile: { useQuery: () => {
            const [saved, save] = useState(preference);
            return { data: { editor: "fixture", preference: saved, teamAccess: true }, refetch: () => save(preference) };
          } },
          save: edit, remove: edit,
          insights: { useQuery: () => ({ data: { rows: [row, { ...row, employer: "Demo municipality", teamNameMatch: true }], minimumGroup: 3 } }) }
        } };` }));
    } }],
  });
  script = result.outputFiles[0].text;
  const require = createRequire(import.meta.url);
  const { compile } = createRequire(require.resolve("@tailwindcss/vite"))("@tailwindcss/node");
  const source = (await Promise.all(["EmployerProfile", "EmployerInsights"].map(file =>
    readFile("client/src/components/adoption/" + file + ".tsx", "utf8")))).join("\n");
  const sheet = await compile('@import "tailwindcss";', { base: process.cwd(), onDependency() {} });
  css = sheet.build([...new Set(source.match(/[A-Za-z0-9_\-:[\]().,%/#]+/g) ?? [])]);
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function open(language: string, width: number, compact = false) {
  const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(4500);
  await page.route("**/*", request => request.abort("blockedbyclient"));
  await page.setContent('<!doctype html><html><body><div id="root" style="display:grid;grid-template-columns:minmax(0, 1fr)"></div></body></html>');
  await page.addStyleTag({ content: css });
  await page.addScriptTag({ content: "window.language=" + JSON.stringify(language) + ";window.compact=" + compact + ";" + script });
  return page;
}

describe("Voluntary employer preferences", { timeout: 20000 }, () => {
  it("compact onboarding can be skipped without recording employer or marketing consent", async () => {
    const page = await open("en", 320, true);
    try {
      await page.getByRole("button", { name: "Skip" }).click();
      await page.locator("#root section").waitFor({ state: "detached" });
      expect(await page.evaluate("window.mutations")).toEqual([{ editor: "fixture", preference: { situation: "skip", ambassador: false } }]);
    } finally { await page.close(); }
  });
  for (const [language, width] of [["fr", 320], ["en", 1024]] as const) {
    it("requires consent, updates personal preferences, filters protected totals and retires on identity change in " + language, async () => {
      const page = await open(language, width);
      const profile = page.locator("#root > section").first();
      try {
        await page.getByRole("button", { name: /Add work profile|Ajouter un profil professionnel/ }).click();
        await profile.locator("select").first().selectOption("employed");
        await profile.getByRole("textbox").fill("Synthetic Works");
        await profile.locator("select").last().selectOption("US-NY");
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await profile.getByRole("checkbox").nth(0).check();
        await profile.getByRole("checkbox").nth(1).check();
        await profile.locator("button[type=submit]").click();
        expect(await page.evaluate("window.mutations")).toEqual([]);
        await profile.getByRole("checkbox").last().check();
        await profile.locator("button[type=submit]").click();
        await profile.getByText("Synthetic Works · US-NY").waitFor();
        await profile.getByRole("link", { name: /Invite a coworker|Inviter un collègue/ }).waitFor();
        expect(await page.evaluate("window.mutations[0].preference")).toEqual({
          situation: "employed", employer: "Synthetic Works", region: "US-NY", teamsInterest: true, ambassador: true, consent: true,
        });
        await page.getByRole("checkbox").check();
        expect(await page.locator("tbody tr").count()).toBe(1);
        expect(await page.locator("tbody").textContent()).toContain("Demo utility");
        await profile.getByRole("button", { name: /Remove profile|Supprimer le profil/ }).click();
        await profile.getByRole("button", { name: /Yes, delete|Oui, supprimer/ }).click();
        await profile.getByRole("button", { name: /Add work profile|Ajouter un profil professionnel/ }).waitFor();
        expect(await page.evaluate("window.mutations[1]")).toEqual({ editor: "fixture" });
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
        expect(await page.locator("section").count()).toBe(0);
      } finally { await page.close(); }
    });
  }
});
