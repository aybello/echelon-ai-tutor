import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    alias: {
      "@": `${process.cwd()}/client/src`,
      "@shared": `${process.cwd()}/shared`,
    },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
  import React from 'react';import{createRoot}from'react-dom/client';
  import{QueryClient,QueryClientProvider}from'@tanstack/react-query';
  import{observable}from'@trpc/server/observable';import{trpc}from'./client/src/lib/trpc';
  import{SiteLanguageProvider}from'./client/src/lib/siteLanguage';
  import{FlexCheckoutReturn}from'./client/src/components/FlexCheckoutReturn';
  import{IDENTITY_CHANGE_EVENT_KEY}from'./shared/identityChange';
  const f=window.__fixture;window.__calls=[];window.__ready=[];
  const qc=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const rpc=trpc.createClient({links:[()=>({op})=>observable(observer=>{let live=true;
   const run=async()=>{window.__calls.push({path:op.path,type:op.type,input:op.input});
    if(op.path==='teamFlex.checkoutIdentity'){if(f.rejectIdentity)throw Error('Unavailable');if(f.holdIdentity)await new Promise(r=>window.__releaseIdentity=r);return{managerEmail:f.email||null};}
    if(op.path==='teamFlex.checkoutStatus'){if(f.rejectStatus)throw Error('Order unavailable');if(f.holdStatus)await new Promise(r=>window.__releaseStatus=r);return{state:f.state,orderId:901,orgId:41,totalLicences:7};}throw Error('Unexpected RPC');};
   run().then(data=>{if(live){observer.next({result:{data}});observer.complete();}},e=>observer.error(e));return()=>live=false;
  })]});
  window.__identityHint=()=>window.dispatchEvent(new StorageEvent('storage',{key:IDENTITY_CHANGE_EVENT_KEY,newValue:'1234567890abcdef1234567890abcdef'}));
  createRoot(document.getElementById('root')).render(<trpc.Provider client={rpc} queryClient={qc}><QueryClientProvider client={qc}><SiteLanguageProvider initial={f.lang||'en'}><FlexCheckoutReturn order={{orderId:901,sessionId:'cs_fixture'}} onReady={id=>window.__ready.push(id)}/></SiteLanguageProvider></QueryClientProvider></trpc.Provider>);
  `,
    },
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.TEAMS_TEST_CHROMIUM || process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
}, 30000);
afterAll(async () => {
  await browser?.close();
});
async function journey(
  fixture: Record<string, unknown>,
  width: number,
  run: (page: Page) => Promise<void>
) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route =>
    route.request().url().startsWith("https://checkout.echelon.test/")
      ? route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><div id="root"></div>',
        })
      : route.abort()
  );
  try {
    await page.goto(
      "https://checkout.echelon.test/team?flex_order_id=901&session_id=cs_fixture"
    );
    await page.evaluate(f => ((window as any).__fixture = f), fixture);
    await page.addScriptTag({ content: script });
    await page
      .getByRole("heading", { name: fixture.lang === "fr" ? "Commande de laissez-passer TF-901" : "Course Pass order TF-901" })
      .waitFor();
    await run(page);
    expect(errors).toEqual([]);
    expect(
      await page.evaluate(() =>
        (window as any).__calls.every((c: any) => c.type === "query")
      )
    ).toBe(true);
  } finally {
    await page.close();
  }
}
describe("Flex checkout return in a real browser", () => {
  it.each([390, 1440])(
    "preserves order context through sign-in at %spx and never claims guest payment",
    async width => {
      await journey({}, width, async p => {
        await p
          .getByText(/Sign in with the purchasing manager email to verify/)
          .waitFor();
        const href = await p
          .getByRole("link", { name: "Sign in as manager" })
          .getAttribute("href");
        expect(href).toBe(
          "/account?next=%2Fteam%3Fflex_order_id%3D901%26session_id%3Dcs_fixture"
        );
        expect(await p.locator("body").innerText()).not.toContain(
          "Payment verified."
        );
        expect(
          await p.evaluate(() =>
            (window as any).__calls.filter(
              (c: any) => c.path === "teamFlex.checkoutStatus"
            )
          )
        ).toEqual([]);
      });
    }
  );
  it.each([["en", 1440], ["fr", 360]] as const)(
    "offers purchaser sign-in after a rejected order in %s",
    async (lang, width) => {
      await journey({ email: "other@echelon.test", rejectStatus: true, lang }, width, async p => {
        await p.getByText(lang === "fr" ? /adresse courriel du gestionnaire inscrite sur la commande/ : /manager email registered for this order/).waitFor();
        const link = p.getByRole("link", {
          name: lang === "fr" ? "Se connecter comme gestionnaire" : "Sign in as manager",
        });
        expect(await link.getAttribute("href")).toBe(
          "/login/otp?next=%2Fteam%3Fflex_order_id%3D901%26session_id%3Dcs_fixture"
        );
        expect(await p.locator("body").innerText()).not.toMatch(/Payment verified|Paiement confirmé|@echelon.test/);
        expect(await p.evaluate(() => (window as any).__ready)).toEqual([]);
        expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        // Recheck must still work after a transient failure, without switching accounts.
        await p.evaluate(() => Object.assign((window as any).__fixture, { rejectStatus: false, state: "ready" }));
        await p.getByRole("button", { name: lang === "fr" ? "Vérifier à nouveau" : "Check again" }).click();
        await expect.poll(() => p.evaluate(() => (window as any).__ready)).toEqual([41]);
        await p.getByText(lang === "fr" ? /Paiement confirmé/ : /Payment verified/).waitFor();
      });
    }
  );

  it.each([
    ["processing", "en préparation"],
    ["payment_pending", "pas encore confirmé"],
    ["expired", "a expiré"],
    ["needs_review", "examiner cette commande"],
  ])("keeps the French recovery advice for %s", async (state, advice) => {
    await journey({ lang: "fr", email: "manager@echelon.test", state, holdStatus: true }, 360, async p => {
      await p.getByText(/Vérification de votre commande/).waitFor();
      await p.waitForFunction(() => (window as any).__releaseStatus);
      await p.evaluate(() => (window as any).__releaseStatus());
      await p.getByText(advice, { exact: false }).waitFor();
      const contact = await p.getByRole("link", { name: "Contacter le soutien" }).getAttribute("href");
      expect(decodeURIComponent(contact || "")).toMatch(/subject=Commande de laissez-passer TF-901$/);
      expect(await p.locator("body").innerText()).not.toMatch(/Payment|Sign in|Check again/);
      expect(await p.evaluate(() => (window as any).__ready)).toEqual([]);
    });
  });

  it("keeps French guest sign-in on the account page without querying a payment", async () => {
    await journey({ lang: "fr" }, 360, async p => {
      await p.getByText(/Pour vérifier cette commande/).waitFor();
      const link = p.getByRole("link", { name: "Se connecter comme gestionnaire" });
      expect(await link.getAttribute("href")).toBe(
        "/account?next=%2Fteam%3Fflex_order_id%3D901%26session_id%3Dcs_fixture"
      );
      expect(await p.evaluate(() => (window as any).__calls.map((call: any) => call.path)))
        .toEqual(["teamFlex.checkoutIdentity"]);
    });
  });

  it("offers a safe retry if the identity check fails after a change in another tab", async () => {
    await journey({ email: "owner@example.test", state: "processing" }, 390, async p => {
      await p.getByText(/Payment verified/).waitFor();
      expect(await p.getByRole("link", { name: /Sign in/ }).count()).toBe(0);
      await p.evaluate(() => {
        (window as any).__fixture.rejectIdentity = true;
        (window as any).__identityHint();
      });
      await p.getByText(/Order status could not be verified/).waitFor();
      expect(await p.locator("body").innerText()).not.toMatch(/Payment verified|Checking your order/);
      await p.evaluate(() => Object.assign((window as any).__fixture, { rejectIdentity: false, email: null }));
      await p.getByRole("button", { name: "Check again" }).click();
      await p.getByText(/Sign in with the purchasing manager email/).waitFor();
      expect(await p.evaluate(() => (window as any).__calls.filter((c: any) => c.path === "teamFlex.checkoutStatus").length)).toBe(1);
      expect(await p.evaluate(() => (window as any).__ready)).toEqual([]);
    });
  });

  it("keeps manual retries behind manager verification", async () => {
    await journey({}, 390, async p => {
      await p.getByText(/Sign in with the purchasing manager email to verify/).waitFor();
      await p.getByRole("button", { name: "Check again" }).click();
      await p.waitForFunction(() => (window as any).__calls.filter((call: any) => call.path === "teamFlex.checkoutIdentity").length > 1);
      expect(await p.evaluate(() => (window as any).__calls.some((call: any) => call.path === "teamFlex.checkoutStatus"))).toBe(false);
      await p.evaluate(() => Object.assign((window as any).__fixture, { email: "manager@echelon.test", state: "ready" }));
      await p.getByRole("button", { name: "Check again" }).click();
      await expect.poll(() => p.evaluate(() => (window as any).__ready)).toEqual([41]);
    });
  });

  it("distinguishes paid-but-processing setup and never invites a second purchase", async () => {
    await journey(
      { email: "manager@echelon.test", state: "processing" },
      390,
      async p => {
        await p
          .getByText(/Payment verified. Your licences are still being prepared/)
          .waitFor();
        expect(
          await p.getByRole("link", { name: /buy|pricing/i }).count()
        ).toBe(0);
        expect(await p.evaluate(() => (window as any).__ready)).toEqual([]);
      }
    );
  });
  it("does not claim success while the exact-order read is pending", async () => {
    await journey(
      { email: "manager@echelon.test", state: "ready", holdStatus: true },
      1440,
      async p => {
        await p.waitForFunction(() => (window as any).__releaseStatus);
        expect(await p.locator("body").innerText()).not.toContain(
          "Payment verified."
        );
        await p.evaluate(() => (window as any).__releaseStatus());
        await expect
          .poll(() => p.evaluate(() => (window as any).__ready))
          .toEqual([41]);
      }
    );
  });
  it("hides prior payment status synchronously when another tab changes account", async () => {
    await journey(
      { email: "manager@echelon.test", state: "processing" },
      390,
      async p => {
        await p.getByText(/Payment verified./).waitFor();
        const visible = await p.evaluate(() => {
          (window as any).__fixture.holdIdentity = true;
          (window as any).__identityHint();
          return document.body.innerText.includes("Payment verified.");
        });
        expect(visible).toBe(false);
      }
    );
  });
});
