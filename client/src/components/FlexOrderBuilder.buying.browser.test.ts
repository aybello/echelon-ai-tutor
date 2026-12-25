import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic",
    loader: { ".css": "empty", ".woff": "empty", ".woff2": "empty", ".ttf": "empty" },
    define: { "import.meta.env": '{"VITE_OAUTH_PORTAL_URL":"https://unused.invalid","VITE_APP_ID":"fixture"}' },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "chrome-only", setup(b) {
      for (const name of ["SiteNav", "SiteFooter", "TrustedOrganizations", "TeamsWaterworks"]) {
        b.onResolve({ filter: new RegExp(`^@/components/${name}$`) }, () => ({ path: name, namespace: "fixture" }));
      }
      b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ contents: "export default function Chrome(){return null}", loader: "jsx" }));
    } }],
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';import{createRoot}from'react-dom/client';
      import{QueryClient,QueryClientProvider,onlineManager}from'@tanstack/react-query';
      import{observable}from'@trpc/server/observable';import{TRPCClientError}from'@trpc/client';
      import{trpc}from'./client/src/lib/trpc';import{FlexOrderBuilder}from'./client/src/components/FlexOrderBuilder';
      import Teams from './client/src/pages/Teams';import{SiteLanguageProvider}from'./client/src/lib/siteLanguage';
      const f=window.__fixture;window.__calls=[];window.__writes=[];window.__online=onlineManager;
      const qc=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});window.__qc=qc;
      window.__ownerUnauthorized=()=>{const q=qc.getQueryCache().getAll().find(q=>q.queryKey[0].join('.')==='teamFlex.checkoutOrganizations'&&q.state.status==='success');q?.setState({status:'error',fetchStatus:'idle',errorUpdatedAt:Date.now(),error:TRPCClientError.from({error:{message:'Checkout identity changed',code:-32001,data:{code:'UNAUTHORIZED'}}})});};
      const rpc=trpc.createClient({links:[()=>({op})=>observable(observer=>{
        const run=async()=>{
          window.__calls.push({path:op.path,input:op.input,type:op.type});
          if(f.fail===op.path)throw TRPCClientError.from({error:{message:'Synthetic read failed',code:-32603,data:{code:'INTERNAL_SERVER_ERROR'}}});
          if(op.type==='mutation'){window.__writes.push({path:op.path,input:op.input});
            if(op.path==='stripe.createTeamCheckout'&&f.staleTeamPrice)throw TRPCClientError.from({error:{message:'Stale quote',code:-32009,data:{code:'CONFLICT'}}});
            if(op.path==='teamFlex.createOrder'&&f.deferOrder)await new Promise(resolve=>{window.__releaseOrder=()=>resolve();});if(op.path==='teamFlex.createOrder'&&f.lostOrderResponse){window.__completedOrders=(window.__completedOrders||0)+1;throw TRPCClientError.from(new Error('Synthetic response connection lost'));}if(op.path==='teamFlex.createOrder'&&f.unavailableOrder)throw TRPCClientError.from({error:{message:'Unknown or unavailable course: class1-water',code:-32600,data:{code:'BAD_REQUEST'}}});if(op.path==='teamFlex.createOrder'&&f.rejectOrder)throw TRPCClientError.from({error:{message:'Annual coverage has changed. Review coverage before checkout.',code:-32012,data:{code:'PRECONDITION_FAILED'}}});if(op.path==='municipal.request'&&f.deferInquiry)await new Promise(resolve=>{window.__releaseInquiry=()=>resolve();});return op.path==='municipal.request'?{receiptId:91,annualTotalBeforeTaxCents:299500}:{url:f.orderUrl||null,orderId:91};}
          if(op.path==='teamFlex.checkoutIdentity'){if(f.deferIdentity)await new Promise(resolve=>{window.__releaseIdentity=()=>resolve();});return{managerEmail:f.signed?(f.email||'manager@echelon.test'):null};}
          if(op.path==='org.listManagedOrganizations')return f.dashboardOrganizations||f.organizations|| (f.signed?[{id:7,name:'Synthetic utility',status:'active'}]:[]);
          if(op.path==='teamFlex.checkoutOrganizations'){if(op.input?.expectedManagerEmail&&op.input.expectedManagerEmail!==(f.signed?(f.email||'manager@echelon.test'):''))throw TRPCClientError.from({error:{message:'Checkout identity changed',code:-32001,data:{code:'UNAUTHORIZED'}}});const rows=f.organizations||(f.signed?[{id:7,name:'Synthetic utility',status:'active'}]:[]);if(f.deferOwners)await new Promise(resolve=>{window.__releaseOwners=()=>resolve();});return rows;}
          if(op.path==='teamFlex.checkoutCoverage'){if(f.deferCoverage)await new Promise(resolve=>{window.__releaseCoverage=()=>resolve();});const id=op.input.orgId;if(!f.signed&&id)throw TRPCClientError.from({error:{message:'Sign in as the organization manager to add licences to an existing team.',code:-32001,data:{code:'UNAUTHORIZED'}}});const owned=f.organizations||[{id:7}];if(f.signed&&id&&!owned.some(row=>row.id===id))throw TRPCClientError.from({error:{message:'You do not manage this organization.',code:-32003,data:{code:'FORBIDDEN'}}});return f.nullCoverage?null:f.signed?{orgId:id||7,province:'ontario',allowedCourseKeys:f.coverage||['oit']}:null;}
          if(op.path==='stripe.getCommercialAvailability'){if(f.deferAvailability)await new Promise(resolve=>{window.__releaseAvailability=()=>resolve();});return{products:(f.products||['oit','class1-water']).map(key=>({key}))};}
          return null;
        };let live=true;run().then(data=>{if(live){observer.next({result:{data}});observer.complete();}},e=>{if(live)observer.error(e)});return()=>{live=false};
      })]});
      function Route(){const[show,setShow]=React.useState(true);window.__hideRoute=()=>setShow(false);window.__showRoute=()=>setShow(true);return show?(f.teams?<Teams/>:<FlexOrderBuilder/>):<p>Other route</p>;}const root=createRoot(document.getElementById('root'));window.__unmount=()=>root.unmount();root.render(<trpc.Provider client={rpc} queryClient={qc}><QueryClientProvider client={qc}><SiteLanguageProvider initial={f.language || 'en'}><Route/></SiteLanguageProvider></QueryClientProvider></trpc.Provider>);
    ` },
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, ...(process.env.TEAMS_TEST_CHROMIUM ? { executablePath: process.env.TEAMS_TEST_CHROMIUM } : {}) });
}, 30000);
afterAll(async () => { await browser?.close(); });
async function journey(fixture: Record<string, unknown>, width: number, run: (p: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  page.setDefaultTimeout(3000);
  const errors: string[] = []; page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => route.request().url().startsWith("https://teams.echelon.test/") ? route.fulfill({ contentType: "text/html", body: '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div></body></html>' }) : route.abort());
  try {
    await page.goto("https://teams.echelon.test/teams" + (fixture.teams ? "?request=pilot" : ""));
    if (fixture.noDialog) await page.goto("https://teams.echelon.test/teams");
    await page.evaluate(f => { (window as any).__fixture = f; }, fixture);
    await page.addStyleTag({ content: readFileSync("client/src/styles/TeamsRedesign.css", "utf8") });
    await page.addScriptTag({ content: script });
    if (fixture.language === "fr" && !fixture.teams) await page.getByLabel("Nom de l'organisation", { exact: true }).waitFor();
    else if (fixture.teams) await page.getByText(fixture.language === "fr" ? "Formez votre équipe. Suivez chaque opérateur." : "Train your crew. Track every operator.", { exact: true }).waitFor();
    else await page.getByText("Build a Teams Flex order", { exact: true }).waitFor();
    await run(page); expect(errors).toEqual([]);
  } catch (error) {
    console.error("Teams browser fixture diagnostics", errors, await page.locator("body").innerText(), await page.evaluate(() => (window as any).__calls));
    throw error;
  } finally { await page.close(); }
}
async function course(page: Page, name = "OIT Water") {
  await page.getByRole("combobox", { name: "Course for row 1", exact: true }).click();
  await page.getByRole("option", { name, exact: true }).click();
}
async function details(page: Page) {
  await page.getByLabel("Organization name", { exact: true }).fill("Synthetic utility");
  await page.getByLabel("Billing email", { exact: true }).fill("billing@echelon.test");
  await course(page);
}
const checkout = (page: Page) => page.getByRole("button", { name: /Proceed to secure checkout/ });
const ack = (page: Page) => page.getByRole("checkbox", { name: /I understand these courses/ });
const writes = (page: Page) => page.evaluate(() => (window as any).__writes);

describe("Teams buying: real React and tRPC, synthetic transport, no production writes", { timeout: 15000 }, () => {
  it("quotes and submits the same six-month plan and seat count on mobile", async () => {
    await journey({ teams: true, noDialog: true }, 390, async p => {
      await p.getByRole("button", { name: /^Teams 6-Month/ }).click();
      const count = p.getByLabel("Number of operators", { exact: true });
      await count.fill("4");
      expect(await p.getByRole("button", { name: "Continue to checkout" }).isDisabled()).toBe(true);
      await count.fill("10");
      await p.getByText("CA$3,257.10", { exact: true }).waitFor();
      await p.getByText("Renews every 6 months until cancelled.", { exact: true }).waitFor();
      await p.getByRole("button", { name: /Switch to annual and save CA\$584\.10/ }).click();
      await p.getByText("CA$5,930.10", { exact: true }).waitFor();
      await p.getByRole("button", { name: /^Teams 6-Month/ }).click();
      await p.getByLabel("Organization name", { exact: true }).fill("Synthetic utility");
      await p.getByLabel("Manager email", { exact: true }).fill("manager@echelon.test");
      await p.getByRole("button", { name: /^Start 10-seat 6-month plan/ }).click();
      await p.waitForFunction(() => (window as any).__writes.length > 0);
      expect(await writes(p)).toEqual([{
        path: "stripe.createTeamCheckout",
        input: expect.objectContaining({ seats: 10, termMonths: 6, tier: "all-access", expectedTotalBeforeTaxCents: 325710 }),
      }]);
    });
  });

  it.each(["en", "fr"])("blocks a stale annual quote and asks the buyer to review the price in %s", async language => {
    await journey({ teams: true, noDialog: true, language, staleTeamPrice: true }, 390, async p => {
      const fr = language === "fr";
      const submit = p.locator(".teams-checkout-button");
      await p.getByText(fr ? /conservent leur tarif au renouvellement/ : /keep their current rate at renewal/).waitFor();
      await p.locator("#annual-operator-licences").fill("10");
      expect((await p.locator(".teams-bill-total strong").innerText()).replace(/\s/g, " ")).toBe(fr ? "5 930,10 $ CA" : "CA$5,930.10");
      expect((await p.locator(".teams-comparison").innerText()).replace(/\s/g, " ")).toContain(fr ? "584,10 $ CA" : "CA$584.10");
      await p.locator("#annual-organization-name").fill("Synthetic utility");
      await p.locator("#annual-manager-email").fill("manager@echelon.test");
      await submit.click();
      await p.getByRole("alert").filter({ hasText: fr ? "Actualisez la page" : "Refresh the page" }).waitFor();
      expect(await submit.isDisabled()).toBe(true);
      expect(await writes(p)).toEqual([{
        path: "stripe.createTeamCheckout",
        input: expect.objectContaining({ seats: 10, termMonths: 12, tier: "all-access", expectedTotalBeforeTaxCents: 593010 }),
      }]);
      await p.getByRole("button", { name: fr ? /^Équipes 6 mois/ : /^Teams 6-Month/ }).click();
      expect(await submit.isEnabled()).toBe(true);
    });
  });

  it("keeps French Flex controls, quantities and checkout display aligned without an order", async () => {
    for (const width of [390, 1440]) await journey({ language: "fr" }, width, async p => {
      await p.getByLabel("Nom de l'organisation", { exact: true }).fill("Synthetic utility");
      await p.getByLabel("Courriel de facturation", { exact: true }).fill("billing@echelon.test");
      await p.getByRole("combobox", { name: "Cours, ligne 1", exact: true }).click();
      await p.getByRole("option", { name: "OIT eau potable", exact: true }).click();
      expect(await p.getByRole("combobox", { name: /Durée/ }).count()).toBe(0);
      expect(await p.locator("body").innerText()).toContain("6 mois");
      expect(await p.locator("body").innerText()).not.toContain("3 mois");
      await p.getByLabel("Quantité, ligne 1", { exact: true }).fill("101");
      expect(await p.getByLabel("Quantité, ligne 1", { exact: true }).inputValue()).toBe("100");
      await p.getByText("Total avant taxes", { exact: true }).waitFor();
      await p.getByRole("button", { name: /Passer au paiement sécurisé/ }).waitFor();
      expect(await writes(p)).toEqual([]);
      expect(await p.getByRole("link", { name: /individual|individuel/i }).count()).toBe(0);
    });
  });

  for (const width of [390, 1440]) {
    it(`quotes seven six-month wastewater passes at CA$793 before tax at ${width}px`, async () => {
      const items = [
        { courseKey: "class1-ww", termMonths: 6, quantity: 3 },
        { courseKey: "class2-ww", termMonths: 6, quantity: 3 },
        { courseKey: "class3-ww", termMonths: 6, quantity: 1 },
      ];
      await journey({ products: items.map(item => item.courseKey), deferOrder: true }, width, async p => {
        await p.getByLabel("Organization name", { exact: true }).fill("Synthetic utility");
        await p.getByLabel("Billing email", { exact: true }).fill("billing@echelon.test");
        for (const [index, item] of items.entries()) {
          const row = index + 1;
          if (index) await p.getByRole("button", { name: "Add another course" }).click();
          await p.getByRole("combobox", { name: `Course for row ${row}` }).click();
          await p.getByRole("option", { name: `Class ${row} Wastewater Treatment`, exact: true }).click();
          await p.getByLabel(`Quantity for row ${row}`).fill(String(item.quantity));
        }
        expect(await p.getByRole("combobox", { name: /Term for row/ }).count()).toBe(0);
        expect(await p.getByText("Total before tax", { exact: true }).locator("..").innerText()).toContain("793.00");
        await checkout(p).click();
        await expect.poll(() => writes(p)).toEqual([{ path: "teamFlex.createOrder", input: expect.objectContaining({ items }) }]);
      });
    });

    it(`keeps blank rows out of the preview and enforces row/quantity limits at ${width}px`, async () => {
      await journey({}, width, async p => {
        await details(p); await p.getByLabel("Quantity for row 1", { exact: true }).fill("9");
        const summary = () => p.getByText("Total before tax", { exact: true }).locator("..");
        expect(await summary().innerText()).toContain("441.00");
        await p.getByRole("button", { name: "Add another course" }).click();
        expect(await summary().innerText()).toContain("441.00"); expect(await checkout(p).isDisabled()).toBe(true);
        await p.getByLabel("Quantity for row 1", { exact: true }).fill("101");
        expect(await p.getByLabel("Quantity for row 1", { exact: true }).inputValue()).toBe("100");
        for (let i = 2; i < 20; i++) await p.getByRole("button", { name: "Add another course" }).click();
        expect(await p.getByRole("spinbutton").count()).toBe(20);
        expect(await p.getByRole("button", { name: "Add another course" }).isDisabled()).toBe(true);
        expect(await writes(p)).toEqual([]);
      });
    });
    it(`requires explicit Annual overlap acknowledgement and clears it on an edit at ${width}px`, async () => {
      await journey({ signed: true }, width, async p => {
        await details(p); await ack(p).waitFor();
        expect(await p.getByText("Courses matching the organization’s recorded Annual tier: OIT Water.", { exact: true }).count()).toBe(1);
        expect(await checkout(p).isDisabled()).toBe(true);
        await ack(p).check(); expect(await checkout(p).isEnabled()).toBe(true);
        await p.getByLabel("Quantity for row 1", { exact: true }).fill("2"); expect(await ack(p).isChecked()).toBe(false);
        await p.getByLabel("Quantity for row 1", { exact: true }).fill("1"); expect(await ack(p).isChecked()).toBe(false);
        await ack(p).check(); await checkout(p).click();
        await p.waitForFunction(() => (window as any).__writes.length === 1);
        expect(await writes(p)).toEqual([{ path: "teamFlex.createOrder", input: expect.objectContaining({ orgId: 7, overlapAcknowledged: true, items: [{ courseKey: "oit", termMonths: 6, quantity: 1 }] }) }]);
      });
    });
    it(`shows the region and clears withdrawn callback details at ${width}px`, async () => {
      await journey({ teams: true }, width, async p => {
        const dialog = p.getByRole("dialog"); await dialog.waitFor();
        expect(await writes(p)).toEqual([]);
        await dialog.getByRole("combobox", { name: "Province or region", exact: true }).click();
        await p.getByRole("option", { name: "Western Canada (WPI)", exact: true }).click();
        await dialog.getByLabel("Organization", { exact: true }).fill("Synthetic utility");
        await dialog.getByLabel("Contact name").fill("Synthetic manager");
        await dialog.getByLabel("Work email").fill("manager@echelon.test");
        await dialog.getByRole("checkbox").check();
        for (const id of ["inquiry-organization", "inquiry-region", "inquiry-contact-name", "inquiry-work-email", "callback-phone", "callback-time", "inquiry-requirements"]) {
          const field = dialog.locator(`#${id}`);
          await field.focus();
          const clearance = await field.evaluate(control => {
            const label = document.querySelector(`label[for="${control.id}"]`)!;
            const gap = control.getBoundingClientRect().top - label.getBoundingClientRect().bottom;
            const style = getComputedStyle(control);
            return gap - parseFloat(style.outlineWidth) - parseFloat(style.outlineOffset);
          });
          expect(clearance, `Focus ring must clear the ${id} label`).toBeGreaterThanOrEqual(2);
        }
        await dialog.getByLabel("Phone for a callback", { exact: true }).fill("4165550100");
        await dialog.getByLabel("Preferred callback time and time zone (optional)").fill("Monday Eastern");
        await dialog.getByRole("checkbox").uncheck();
        expect(await dialog.getByLabel("Phone for a callback", { exact: true }).inputValue()).toBe("");
        await dialog.getByRole("button", { name: "Submit request" }).click();
        await p.waitForFunction(() => (window as any).__writes.length === 1);
        expect(await writes(p)).toEqual([{ path: "municipal.request", input: expect.objectContaining({ kind: "pilot", region: "western", callbackRequested: false, phone: "", preferredCallbackTime: "" }) }]);
      });
    });
  }
  it("lets guests buy nonoverlapping courses without false acknowledgement", async () => {
    await journey({}, 390, async p => {
      await details(p); expect(await ack(p).count()).toBe(0); await checkout(p).click();
      await p.waitForFunction(() => (window as any).__writes.length === 1);
      expect((await writes(p))[0].input).toMatchObject({ managerEmail: "billing@echelon.test", overlapAcknowledged: false });
      expect((await writes(p))[0].input.orgId).toBeUndefined(); expect((await writes(p))[0].input.expectNewOrganization).toBe(true);
    });
  });
  it("blocks a coverage failure and recovers through its explicit retry", async () => {
    await journey({ signed: true, fail: "teamFlex.checkoutCoverage" }, 390, async p => {
      await details(p); expect(await checkout(p).isDisabled()).toBe(true);
      await p.getByRole("alert").filter({ hasText: "Synthetic read failed" }).waitFor();
      await p.evaluate(() => { (window as any).__fixture.fail = null; });
      await p.getByRole("button", { name: "Retry", exact: true }).click();
      await ack(p).waitFor(); expect(await checkout(p).isDisabled()).toBe(true);
      expect(await writes(p)).toEqual([]);
    });
  });
  it("clears acknowledgement when the current server coverage changes", async () => {
    await journey({ signed: true }, 1440, async p => {
      await details(p); await ack(p).check();
      await p.evaluate(async () => {
        (window as any).__fixture.coverage = ["oit", "class1-water"];
        await (window as any).__qc.invalidateQueries({ predicate: (q: any) => q.queryKey[0].join(".") === "teamFlex.checkoutCoverage" });
      });
      await expect.poll(() => ack(p).isChecked()).toBe(false);
      expect(await checkout(p).isDisabled()).toBe(true);
      expect(await writes(p)).toEqual([]);
    });
  });
  it("requires organization selection and resets acknowledgement when switching teams", async () => {
    await journey({ signed: true, organizations: [{ id: 7, name: "Synthetic A", status: "active" }, { id: 8, name: "Synthetic B", status: "active" }] }, 390, async p => {
      await details(p); expect(await checkout(p).isDisabled()).toBe(true); expect(await ack(p).count()).toBe(0);
      await p.getByRole("combobox", { name: "Existing organization" }).click(); await p.getByRole("option", { name: "Synthetic A (active)" }).click();
      await ack(p).check();
      await p.getByRole("combobox", { name: "Existing organization" }).click(); await p.getByRole("option", { name: "Synthetic B (active)" }).click();
      await ack(p).waitFor(); expect(await ack(p).isChecked()).toBe(false); expect(await checkout(p).isDisabled()).toBe(true);
      expect(await writes(p)).toEqual([]);
    });
  });
  it("allows a signed-in new purchaser without selecting a delegated dashboard team", async () => {
    await journey({ signed: true, organizations: [], dashboardOrganizations: [{ id: 70, name: "Delegated utility", status: "active" }], nullCoverage: true }, 390, async p => {
      await details(p); expect(await checkout(p).isEnabled()).toBe(true); expect(await ack(p).count()).toBe(0);
      await checkout(p).click(); await p.waitForFunction(() => (window as any).__writes.length === 1);
      expect((await writes(p))[0].input.orgId).toBeUndefined(); expect((await writes(p))[0].input.expectNewOrganization).toBe(true);
    });
  });
  it("locks plan switching while signed-in Flex checkout is in flight", async () => {
    await journey({ signed: true, teams: true, noDialog: true, coverage: [] }, 1440, async p => {
      await p.getByRole("button", { name: /^Teams Flex/ }).click(); await details(p);
      await p.evaluate(() => { (window as any).__fixture.deferCoverage = true; });
      await checkout(p).click(); await p.waitForFunction(() => !!(window as any).__releaseCoverage);
      expect(await p.getByRole("button", { name: /^Teams Annual/ }).isDisabled()).toBe(true);
      expect(await p.getByRole("button", { name: /^Teams Flex/ }).isDisabled()).toBe(true);
      await p.evaluate(() => (window as any).__releaseCoverage());
      await p.waitForFunction(() => (window as any).__writes.length === 1); expect(await writes(p)).toHaveLength(1);
    });
  });
  it("does not create an order after an abandoned preflight unmounts", async () => {
    await journey({ signed: true, coverage: [] }, 390, async p => {
      await details(p); await p.evaluate(() => { (window as any).__fixture.deferCoverage = true; });
      await checkout(p).click(); await p.waitForFunction(() => !!(window as any).__releaseCoverage);
      await p.evaluate(() => { (window as any).__unmount(); (window as any).__releaseCoverage(); });
      await p.waitForTimeout(150); expect(await writes(p)).toEqual([]);
    });
  });
  it("shows the existing order reference instead of silently locking when the payment link is missing", async () => {
    await journey({}, 390, async p => {
      await details(p); await checkout(p).click(); await p.waitForFunction(() => (window as any).__writes.length === 1);
      const alert = p.getByRole("alert"); await alert.waitFor(); expect(await alert.innerText()).toContain("91");
      expect(await alert.innerText()).toContain("abello@echeloninstitute.ca"); expect(await checkout(p).isDisabled()).toBe(true);
      expect(await writes(p)).toHaveLength(1);
    });
  });
  for (const path of ["teamFlex.checkoutIdentity", "stripe.getCommercialAvailability"]) {
    it(`blocks ${path} failure and recovers through Retry`, async () => {
      await journey({ fail: path }, 390, async p => {
        await p.getByRole("alert").waitFor(); expect(await checkout(p).isDisabled()).toBe(true);
        await p.evaluate(() => { (window as any).__fixture.fail = null; });
        await p.getByRole("button", { name: "Retry", exact: true }).click();
        await details(p); expect(await checkout(p).isEnabled()).toBe(true); expect(await writes(p)).toEqual([]);
      });
    });
  }
  it("does not submit stale overlap consent after a background organization read fails during preflight", async () => {
    await journey({ signed: true }, 390, async p => {
      await details(p); await ack(p).check();
      await p.evaluate(() => { (window as any).__fixture.deferCoverage = true; });
      await checkout(p).click(); await p.waitForFunction(() => !!(window as any).__releaseCoverage);
      await p.evaluate(async () => {
        (window as any).__fixture.fail = "teamFlex.checkoutOrganizations";
        await (window as any).__qc.invalidateQueries({ predicate: (q: any) => q.queryKey[0].join(".") === "teamFlex.checkoutOrganizations" });
      });
      await p.getByRole("alert").filter({ hasText: "Could not load your managed organizations" }).waitFor();
      await p.evaluate(() => (window as any).__releaseCoverage()); await p.waitForTimeout(150);
      expect(await writes(p)).toEqual([]);
    });
  });
  it("does not apply a delayed inquiry receipt to a newly opened unsent quote", async () => {
    await journey({ teams: true, noDialog: true, deferInquiry: true }, 1440, async p => {
      await p.getByRole("button", { name: "Request official quote / PO", exact: true }).click();
      let dialog = p.getByRole("dialog");
      await dialog.getByLabel("Organization", { exact: true }).fill("First synthetic utility");
      await dialog.getByLabel("Contact name").fill("Synthetic manager");
      await dialog.getByLabel("Work email").fill("manager@echelon.test");
      await dialog.getByRole("button", { name: "Submit request", exact: true }).click();
      await p.waitForFunction(() => !!(window as any).__releaseInquiry);
      await dialog.getByRole("button", { name: "Close", exact: true }).last().click();
      await p.getByRole("button", { name: "25", exact: true }).click();
      await p.getByRole("button", { name: "Request official quote / PO", exact: true }).click();
      dialog = p.getByRole("dialog"); await dialog.getByLabel("Organization", { exact: true }).fill("Second synthetic utility");
      await p.evaluate(() => (window as any).__releaseInquiry()); await p.waitForTimeout(150);
      expect(await dialog.getByRole("button", { name: "Submit request", exact: true }).count()).toBe(1);
      expect(await dialog.getByText(/Request #91 received/).count()).toBe(0); expect(await writes(p)).toHaveLength(1);
    });
  });
  it("prints the submitted quote snapshot rather than a changed pending draft", async () => {
    await journey({ teams: true, noDialog: true, deferInquiry: true }, 390, async p => {
      await p.getByRole("button", { name: "Request official quote / PO", exact: true }).click();
      const dialog = p.getByRole("dialog");
      await dialog.getByLabel("Organization", { exact: true }).fill("Submitted synthetic utility");
      await dialog.getByLabel("Contact name").fill("Synthetic manager");
      await dialog.getByLabel("Work email").fill("manager@echelon.test");
      await dialog.getByRole("button", { name: "Submit request", exact: true }).click();
      await p.waitForFunction(() => !!(window as any).__releaseInquiry);
      await dialog.getByLabel("Organization", { exact: true }).fill("Unsubmitted changed draft");
      await p.evaluate(() => (window as any).__releaseInquiry());
      await dialog.getByText("Organization: Submitted synthetic utility", { exact: true }).waitFor();
      expect(await dialog.getByText(/Unsubmitted changed draft/).count()).toBe(0);
      expect(await dialog.getByText("Named annual operator licences: 5", { exact: true }).count()).toBe(1);
      expect(await dialog.getByText("Annual amount before applicable taxes: $2,995", { exact: true }).count()).toBe(1);
      expect(await writes(p)).toHaveLength(1);
    });
  });
  it("checks the current cache before mutation when availability changes and preflight resolves in the same task", async () => {
    await journey({ signed: true }, 390, async p => {
      await details(p); await ack(p).check();
      await p.evaluate(() => { (window as any).__fixture.deferCoverage = true; });
      await checkout(p).click(); await p.waitForFunction(() => !!(window as any).__releaseCoverage);
      await p.evaluate(() => {
        const w = window as any;
        w.__qc.setQueriesData({ predicate: (q: any) => q.queryKey[0].join(".") === "stripe.getCommercialAvailability" }, { products: [{ key: "class1-water" }] });
        w.__releaseCoverage();
      });
      await p.waitForTimeout(150); expect(await writes(p)).toEqual([]);
    });
  });
  it("invalidates overlap acknowledgement when a nonoverlapping row becomes unavailable then returns", async () => {
    await journey({ signed: true }, 390, async p => {
      await details(p); await p.getByRole("button", { name: "Add another course" }).click();
      await p.getByRole("combobox", { name: "Course for row 2", exact: true }).click();
      await p.getByRole("option", { name: "Class 1 Water Treatment", exact: true }).click();
      await ack(p).check();
      await p.evaluate(() => { const w=window as any;w.__qc.setQueriesData({ predicate: (q: any) => q.queryKey[0].join(".") === "stripe.getCommercialAvailability" }, { products: [{ key: "oit" }] }); });
      await p.getByText("Choose an available course for this region or remove this row.", { exact: true }).waitFor();
      expect(await ack(p).isChecked()).toBe(false);
      await p.evaluate(() => { const w=window as any;w.__qc.setQueriesData({ predicate: (q: any) => q.queryKey[0].join(".") === "stripe.getCommercialAvailability" }, { products: [{ key: "oit" }, { key: "class1-water" }] }); });
      await p.waitForTimeout(50); expect(await ack(p).isChecked()).toBe(false); expect(await checkout(p).isDisabled()).toBe(true);
      expect(await writes(p)).toEqual([]);
    });
  });
  it("does not silently redirect an explicitly selected recipient after an owner list refresh", async () => {
    await journey({ signed: true, coverage: [], organizations: [{ id: 7, name: "Synthetic A", status: "active" }, { id: 8, name: "Synthetic B", status: "active" }] }, 390, async p => {
      await details(p);
      await p.getByRole("combobox", { name: "Existing organization" }).click();
      await p.getByRole("option", { name: "Synthetic A (active)" }).click();
      await checkout(p).waitFor(); await p.waitForFunction(() => !(document.querySelector(".teams-checkout-button") as HTMLButtonElement)?.disabled);
      await p.evaluate(async () => {
        const w = window as any; w.__fixture.organizations = [{ id: 8, name: "Synthetic B", status: "active" }];
        await w.__qc.invalidateQueries({ predicate: (q: any) => q.queryKey[0].join(".") === "teamFlex.checkoutOrganizations" });
      });
      await p.waitForTimeout(100);
      expect(await checkout(p).isDisabled()).toBe(true);
      expect(await writes(p)).toEqual([]);
      await p.getByRole("combobox", { name: "Existing organization" }).click();
      await p.getByRole("option", { name: "Synthetic B (active)" }).click();
      await p.waitForFunction(() => !(document.querySelector(".teams-checkout-button") as HTMLButtonElement)?.disabled);
      await checkout(p).click(); await p.waitForFunction(() => (window as any).__writes.length === 1);
      expect((await writes(p))[0].input.orgId).toBe(8);
    });
  });
  it("invalidates consent when a selected course disappears and returns within one task", async () => {
    await journey({ signed: true }, 390, async p => {
      await details(p); await p.getByRole("button", { name: "Add another course" }).click();
      await p.getByRole("combobox", { name: "Course for row 2", exact: true }).click();
      await p.getByRole("option", { name: "Class 1 Water Treatment", exact: true }).click();
      await ack(p).check();
      await p.evaluate(() => { (window as any).__fixture.deferCoverage = true; });
      await checkout(p).click(); await p.waitForFunction(() => !!(window as any).__releaseCoverage);
      await p.evaluate(() => {
        const w=window as any; const filter={predicate:(q:any)=>q.queryKey[0].join(".") === "stripe.getCommercialAvailability"};
        w.__qc.setQueriesData(filter, { products: [{ key: "oit" }] });
        w.__qc.setQueriesData(filter, { products: [{ key: "oit" }, { key: "class1-water" }] });
        w.__releaseCoverage();
      });
      await p.waitForTimeout(150); expect(await writes(p)).toEqual([]);
      expect(await ack(p).isChecked()).toBe(false); expect(await checkout(p).isDisabled()).toBe(true);
    });
  });
  it("allows cancelling an offline-paused preflight without a write after reconnect", async () => {
    await journey({ signed: true, teams: true, noDialog: true, coverage: [] }, 390, async p => {
      await p.getByRole("button", { name: /^Teams Flex/ }).click(); await details(p);
      await p.evaluate(() => (window as any).__online.setOnline(false));
      await checkout(p).click();
      await p.waitForFunction(() => (window as any).__qc.getQueryCache().getAll().some((q:any) => q.queryKey[0].join(".") === "teamFlex.checkoutCoverage" && q.state.fetchStatus === "paused"));
      await p.getByRole("button", { name: "Cancel checkout check", exact: true }).click();
      expect(await p.getByLabel("Organization name", { exact: true }).isEnabled()).toBe(true);
      expect(await p.getByRole("button", { name: /^Teams Annual/ }).isEnabled()).toBe(true);
      await p.evaluate(() => (window as any).__online.setOnline(true));
      await p.waitForTimeout(200); expect(await writes(p)).toEqual([]);
      await p.waitForFunction(() => !(document.querySelector(".teams-checkout-button") as HTMLButtonElement)?.disabled);
      await checkout(p).click(); await p.waitForFunction(() => (window as any).__writes.length === 1);
      expect(await writes(p)).toHaveLength(1);
      expect(await p.getByRole("button", { name: "Cancel checkout check", exact: true }).count()).toBe(0);
    });
  });
  it("requires explicit recipient confirmation after removal and restoration within one task", async () => {
    await journey({ signed: true, coverage: [] }, 390, async p => {
      await details(p); await p.waitForFunction(() => !(document.querySelector(".teams-checkout-button") as HTMLButtonElement)?.disabled);
      await p.evaluate(() => {
        const w=window as any; const filter={predicate:(q:any)=>q.queryKey[0].join(".") === "teamFlex.checkoutOrganizations"};
        const original=w.__qc.getQueryCache().getAll().find((q:any)=>filter.predicate(q) && q.state.status === "success").state.data;
        w.__qc.setQueriesData(filter, []); w.__qc.setQueriesData(filter, original);
      });
      await expect.poll(() => checkout(p).isDisabled()).toBe(true);
      expect(await writes(p)).toEqual([]);
      await p.getByRole("combobox", { name: "Existing organization" }).click();
      await p.getByRole("option", { name: "Synthetic utility (active)" }).click();
      await p.waitForFunction(() => !(document.querySelector(".teams-checkout-button") as HTMLButtonElement)?.disabled);
      expect(await writes(p)).toEqual([]);
    });
  });
  it("never queues an offline guest order for reconnect after unmount", async () => {
    await journey({}, 390, async p => {
      await details(p); await p.evaluate(() => (window as any).__online.setOnline(false));
      await checkout(p).click(); await p.waitForTimeout(50);
      await p.evaluate(() => { (window as any).__unmount(); (window as any).__online.setOnline(true); });
      await p.waitForTimeout(200); expect(await writes(p)).toEqual([]);
    });
  });
  it("never queues an offline guest order after route-only unmount with persistent provider", async () => {
    await journey({},390,async p=>{
      await details(p);await p.evaluate(()=>(window as any).__online.setOnline(false));
      await checkout(p).click();await p.waitForTimeout(50);
      await p.evaluate(()=>(window as any).__hideRoute());await p.getByText("Other route",{exact:true}).waitFor();
      await p.evaluate(()=>(window as any).__online.setOnline(true));
      await p.waitForTimeout(200);expect(await writes(p)).toEqual([]);
    });
  });
  it("hides prior buyer names on remount until fresh owner discovery finishes", async () => {
    await journey({signed:true,organizations:[{id:7,name:"Previous private A",status:"active"},{id:8,name:"Previous private B",status:"active"}]},390,async p=>{
      await p.getByRole("combobox",{name:"Existing organization"}).waitFor();
      await p.evaluate(()=>(window as any).__hideRoute());await p.getByText("Other route",{exact:true}).waitFor();
      await p.evaluate(async()=>{const w=window as any;w.__fixture.email="next@echelon.test";w.__fixture.organizations=[];w.__fixture.nullCoverage=true;w.__fixture.deferOwners=true;await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutIdentity",type:"all"});w.__showRoute();});
      await p.getByText(/Manager: next@echelon.test/).waitFor();await p.waitForFunction(()=>!!(window as any).__releaseOwners);
      expect(await p.getByRole("combobox",{name:"Existing organization"}).count()).toBe(0);
      await p.evaluate(()=>(window as any).__releaseOwners());await p.waitForTimeout(100);
      expect(await p.getByRole("combobox",{name:"Existing organization"}).count()).toBe(0);expect(await writes(p)).toEqual([]);
    });
  });
  it("accepts a deliberate guest click after a completed within-task availability restoration", async () => {
    await journey({}, 390, async p => {
      await details(p);
      await p.evaluate(() => {
        const w=window as any; const filter={predicate:(q:any)=>q.queryKey[0].join(".") === "stripe.getCommercialAvailability"};
        const original=w.__qc.getQueryCache().getAll().find((q:any)=>filter.predicate(q)).state.data;
        w.__qc.setQueriesData(filter, {products:[]}); w.__qc.setQueriesData(filter, original);
      });
      await checkout(p).click(); await p.waitForFunction(() => (window as any).__writes.length === 1);
      expect(await writes(p)).toHaveLength(1);
    });
  });
  it("rechecks owner discovery before showing teams after a verified account switch", async () => {
    await journey({ signed:true, coverage:[], organizations:[{id:7,name:"Previous owner private team",status:"active"},{id:8,name:"Second previous private team",status:"active"}] },390,async p=>{
      await details(p);
      await p.evaluate(async()=>{
        const w=window as any;w.__fixture.email="next@echelon.test";w.__fixture.organizations=[];w.__fixture.nullCoverage=true;
        await w.__qc.invalidateQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutIdentity"});
      });
      await p.waitForTimeout(150);
      expect(await p.getByRole("combobox",{name:"Existing organization"}).count()).toBe(0);
      expect(await p.getByLabel("Billing email",{exact:true}).inputValue()).toBe("");
      expect(await p.getByLabel("Organization name",{exact:true}).inputValue()).toBe("");
      await p.getByLabel("Billing email",{exact:true}).fill("next-billing@echelon.test");
      await p.getByLabel("Organization name",{exact:true}).fill("Next utility");
      await p.waitForFunction(()=>!(document.querySelector(".teams-checkout-button")as HTMLButtonElement)?.disabled);
      await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===1);
      expect((await writes(p))[0].input).toMatchObject({managerEmail:"next@echelon.test",billingEmail:"next-billing@echelon.test",organizationName:"Next utility"});
      expect((await writes(p))[0].input.orgId).toBeUndefined(); expect((await writes(p))[0].input.expectNewOrganization).toBe(true);
    });
  });
  it("requires a deliberate new-organization choice after the last selected team disappears", async () => {
    await journey({signed:true,coverage:[]},390,async p=>{
      await details(p);await p.waitForFunction(()=>!(document.querySelector(".teams-checkout-button")as HTMLButtonElement)?.disabled);
      await p.evaluate(async()=>{const w=window as any;w.__fixture.organizations=[];w.__fixture.nullCoverage=true;await w.__qc.invalidateQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutOrganizations"});});
      await expect.poll(()=>checkout(p).isDisabled()).toBe(true);
      await p.getByRole("button",{name:"Start a new organization order",exact:true}).click();
      await p.waitForFunction(()=>!(document.querySelector(".teams-checkout-button")as HTMLButtonElement)?.disabled);
      await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===1);
      expect((await writes(p))[0].input.orgId).toBeUndefined(); expect((await writes(p))[0].input.expectNewOrganization).toBe(true);
    });
  });
  it("requires a fresh online guest click after refusing offline dispatch", async () => {
    await journey({},390,async p=>{
      await details(p);await p.evaluate(()=>(window as any).__online.setOnline(false));
      await checkout(p).click();await p.waitForTimeout(80);expect(await writes(p)).toEqual([]);
      await p.evaluate(()=>(window as any).__online.setOnline(true));await p.waitForTimeout(150);expect(await writes(p)).toEqual([]);
      await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===1);expect(await writes(p)).toHaveLength(1);
    });
  });

  it("pins confirmed new-recipient intent when one owned team appears before checkout", async () => {
    await journey({signed:true,organizations:[],nullCoverage:true,coverage:[]},390,async p=>{
      await details(p);await p.waitForFunction(()=>!(document.querySelector(".teams-checkout-button")as HTMLButtonElement)?.disabled);
      await p.evaluate(async()=>{const w=window as any;w.__fixture.organizations=[{id:8,name:"Newly available existing team",status:"active"}];w.__fixture.nullCoverage=false;await w.__qc.invalidateQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutOrganizations"});});
      await p.waitForTimeout(200);expect(await checkout(p).isDisabled()).toBe(true);expect(await writes(p)).toEqual([]);
      await p.getByRole("combobox",{name:"Existing organization"}).click();await p.getByRole("option",{name:"Newly available existing team (active)"}).click();
      await p.waitForFunction(()=>!(document.querySelector(".teams-checkout-button")as HTMLButtonElement)?.disabled);await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===1);expect((await writes(p))[0].input.orgId).toBe(8);
    });
  });
  it("hides prior identity-specific controls while verified identity refresh is pending", async () => {
    await journey({signed:true,organizations:[{id:7,name:"Previous private A",status:"active"},{id:8,name:"Previous private B",status:"active"}]},390,async p=>{
      await p.getByRole("combobox",{name:"Existing organization"}).waitFor();
      await p.evaluate(()=>{const w=window as any;w.__fixture.email="next@echelon.test";w.__fixture.deferIdentity=true;void w.__qc.invalidateQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutIdentity"});});
      await p.waitForFunction(()=>!!(window as any).__releaseIdentity);await p.waitForTimeout(50);
      expect(await p.getByText(/Manager: manager@echelon.test/).count()).toBe(0);expect(await p.getByRole("combobox",{name:"Existing organization"}).count()).toBe(0);
      expect(await p.getByRole("checkbox",{name:"Manager email is the same as billing email"}).count()).toBe(0);expect(await checkout(p).isDisabled()).toBe(true);expect(await writes(p)).toEqual([]);
    });
  });
  it("refreshes owner discovery on failed scoped coverage retry after the final team disappears", async () => {
    await journey({signed:true,coverage:[],fail:"teamFlex.checkoutCoverage"},390,async p=>{
      await p.getByRole("alert").filter({hasText:"Synthetic read failed"}).waitFor();
      await p.evaluate(()=>{const w=window as any;w.__fixture.organizations=[];w.__fixture.nullCoverage=true;w.__fixture.fail=null;});
      await p.getByRole("button",{name:"Retry",exact:true}).click();
      await p.getByRole("button",{name:"Start a new organization order",exact:true}).waitFor();expect(await checkout(p).isDisabled()).toBe(true);expect(await writes(p)).toEqual([]);
    });
  });

  it("invalidates pending checkout during a same-data availability fetch completed within one task", async () => {
    await journey({signed:true},390,async p=>{
      await details(p);await ack(p).check();await p.evaluate(()=>(window as any).__fixture.deferCoverage=true);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseCoverage);
      await p.evaluate(async()=>{const w=window as any;await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="stripe.getCommercialAvailability"});w.__releaseCoverage();});
      await p.waitForTimeout(150);expect(await writes(p)).toEqual([]);expect(await ack(p).isChecked()).toBe(false);
      await p.evaluate(()=>(window as any).__fixture.deferCoverage=false);await ack(p).check();await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===1);
    });
  });
  it("names the sole existing licence recipient independently of the editable organization name", async () => {
    await journey({signed:true,coverage:[]},390,async p=>{
      await details(p);await p.getByLabel("Organization name",{exact:true}).fill("Different draft utility");
      await p.getByText("Licences will be added to Synthetic utility.",{exact:true}).waitFor();expect(await writes(p)).toEqual([]);
    });
  });

  it("requires renewed consent after writer rejects overlap despite unchanged subsequent coverage", async () => {
    await journey({signed:true,rejectOrder:true},390,async p=>{
      await details(p);await ack(p).check();await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===1);await p.waitForTimeout(150);
      expect(await ack(p).isChecked()).toBe(false);expect(await checkout(p).isDisabled()).toBe(true);
      await p.evaluate(()=>(window as any).__fixture.rejectOrder=false);await ack(p).check();await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===2);
    });
  });
  it("starts a newly opened pilot without a previous quote callback opt-in", async () => {
    await journey({teams:true,noDialog:true},390,async p=>{
      await p.getByRole("button",{name:"Request official quote / PO",exact:true}).click();let d=p.getByRole("dialog");
      await d.getByRole("checkbox").check();await d.getByLabel("Phone for a callback",{exact:true}).fill("4165550100");await d.getByLabel("Preferred callback time and time zone (optional)").fill("Monday Eastern");await d.getByRole("button",{name:"Close",exact:true}).last().click();
      await p.getByRole("button",{name:"Request 3-operator pilot",exact:true}).click();d=p.getByRole("dialog");
      expect(await d.getByRole("checkbox").isChecked()).toBe(false);expect(await d.getByLabel("Phone for a callback",{exact:true}).inputValue()).toBe("");
      await d.getByLabel("Organization",{exact:true}).fill("Next utility");await d.getByLabel("Contact name").fill("Next manager");await d.getByLabel("Work email").fill("next@echelon.test");await d.getByRole("button",{name:"Submit request",exact:true}).click();await p.waitForFunction(()=>(window as any).__writes.length===1);
      expect((await writes(p))[0].input).toMatchObject({callbackRequested:false,phone:"",preferredCallbackTime:""});
    });
  });

  it("withholds owner-first account data until identity is rediscovered", async () => {
    await journey({signed:true},390,async p=>{
      await details(p);await ack(p).waitFor();
      await p.evaluate(async()=>{const w=window as any;w.__fixture.email="next@echelon.test";w.__fixture.organizations=[{id:8,name:"Next private team A",status:"active"},{id:9,name:"Next private team B",status:"active"}];w.__fixture.deferIdentity=true;await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutOrganizations"});});
      await p.waitForTimeout(100);expect(await p.getByRole("combobox",{name:"Existing organization"}).count()).toBe(0);expect(await writes(p)).toEqual([]);
      await p.waitForFunction(()=>!!(window as any).__releaseIdentity);await p.evaluate(()=>{const w=window as any;w.__fixture.deferIdentity=false;w.__releaseIdentity();});await p.getByText(/Manager: next@echelon.test/).waitFor();await p.getByRole("combobox",{name:"Existing organization"}).waitFor();
    });
  });
  for(const orderUrl of [null,"https://checkout.echelon.test/session-a"])it(`does not reveal a previous buyer success after account change: ${orderUrl?"redirect":"reference"}`,async()=>{
    await journey({signed:true,coverage:[],deferOrder:true,orderUrl},390,async p=>{
      const navigations:string[]=[];p.on("request",r=>{if(r.url().startsWith("https://checkout.echelon.test/"))navigations.push(r.url());});
      await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(async()=>{const w=window as any;w.__fixture.email="next@echelon.test";w.__fixture.organizations=[];w.__fixture.nullCoverage=true;await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutIdentity"});});
      await p.getByText(/Manager: next@echelon.test/).waitFor();await p.evaluate(()=>(window as any).__releaseOrder());await p.waitForTimeout(150);
      expect(navigations).toEqual([]);expect(await p.getByText(/order #91/).count()).toBe(0);expect(await writes(p)).toHaveLength(1);expect(await checkout(p).isDisabled()).toBe(true);
    });
  });

  it("recovers an existing payment link after the same buyer identity refresh completes", async () => {
    await journey({signed:true,coverage:[],deferOrder:true,orderUrl:"https://checkout.echelon.test/session-a"},390,async p=>{
      const navigations:string[]=[];p.on("request",r=>{if(r.url().startsWith("https://checkout.echelon.test/"))navigations.push(r.url());});
      await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(()=>{const w=window as any;w.__fixture.deferIdentity=true;void w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutIdentity"});});
      await p.waitForFunction(()=>!!(window as any).__releaseIdentity);await p.evaluate(()=>(window as any).__releaseOrder());
      await p.getByRole("alert").filter({hasText:"Do not submit again"}).waitFor();
      expect(await p.getByRole("link",{name:"Continue to secure checkout",exact:true}).count()).toBe(0);expect(navigations).toEqual([]);
      await p.evaluate(()=>{const w=window as any;w.__fixture.deferIdentity=false;w.__releaseIdentity();});
      const link=p.getByRole("link",{name:"Continue to secure checkout",exact:true});await link.waitFor();
      expect(await link.getAttribute("href")).toBe("https://checkout.echelon.test/session-a");
      expect(await checkout(p).isDisabled()).toBe(true);expect(await writes(p)).toHaveLength(1);
      await p.evaluate(()=>{const w=window as any;w.__fixture.deferIdentity=true;void w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutIdentity"});});
      await p.getByRole("alert").filter({hasText:"Do not submit again"}).waitFor();expect(await link.count()).toBe(0);
    });
  });

  for (const changedBuyer of [false, true]) it(`recovers identity read after successful checkout without another write: ${changedBuyer ? "changed" : "same"} buyer`, async () => {
    await journey({signed:true,coverage:[],deferOrder:true,orderUrl:"https://checkout.echelon.test/session-a"},390,async p=>{
      await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(async()=>{const w=window as any;w.__fixture.fail="teamFlex.checkoutIdentity";await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutIdentity"});w.__releaseOrder();});
      await p.getByRole("alert").filter({hasText:"Do not submit again"}).waitFor();
      const retry=p.getByRole("alert").filter({hasText:"Could not verify your checkout identity."}).getByRole("button",{name:"Retry",exact:true});
      expect(await retry.isEnabled()).toBe(true);
      await p.evaluate(changed=>{const w=window as any;w.__fixture.fail=null;if(changed){w.__fixture.email="next@echelon.test";w.__fixture.organizations=[];w.__fixture.nullCoverage=true;}},changedBuyer);
      await retry.click();await p.getByText(new RegExp(changedBuyer ? "Manager: next@echelon.test" : "Manager: manager@echelon.test")).waitFor();
      const link=p.getByRole("link",{name:"Continue to secure checkout",exact:true});
      if(changedBuyer)expect(await link.count()).toBe(0);else{await link.waitFor();expect(await link.getAttribute("href")).toBe("https://checkout.echelon.test/session-a");}
      expect(await writes(p)).toHaveLength(1);expect(await checkout(p).isDisabled()).toBe(true);
    });
  });
  it("withholds successful payment after synchronous owner-identity rejection before React effects", async () => {
    await journey({signed:true,coverage:[],deferOrder:true,orderUrl:"https://checkout.echelon.test/session-a"},390,async p=>{
      const navigations:string[]=[];p.on("request",r=>{if(r.url().startsWith("https://checkout.echelon.test/"))navigations.push(r.url());});
      await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(()=>{const w=window as any;w.__fixture.email="next@echelon.test";w.__fixture.deferIdentity=true;w.__ownerUnauthorized();w.__releaseOrder();});
      await p.waitForTimeout(150);expect(navigations).toEqual([]);
      expect(await p.getByRole("link",{name:"Continue to secure checkout",exact:true}).count()).toBe(0);expect(await p.getByText(/order #91/).count()).toBe(0);expect(await writes(p)).toHaveLength(1);
    });
  });

  it("recovers the existing payment after owner discovery retries for the same buyer", async () => {
    await journey({signed:true,coverage:[],deferOrder:true,orderUrl:"https://checkout.echelon.test/session-a"},390,async p=>{
      await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(async()=>{const w=window as any;w.__fixture.fail="teamFlex.checkoutOrganizations";await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutOrganizations"});w.__releaseOrder();});
      await p.getByRole("alert").filter({hasText:"Do not submit again"}).waitFor();
      const retry=p.getByRole("alert").filter({hasText:"Could not load your managed organizations."}).getByRole("button",{name:"Retry",exact:true});
      expect(await retry.isEnabled()).toBe(true);expect(await p.getByRole("link",{name:"Continue to secure checkout",exact:true}).count()).toBe(0);
      await p.evaluate(()=>(window as any).__fixture.fail=null);await retry.click();
      const link=p.getByRole("link",{name:"Continue to secure checkout",exact:true});await link.waitFor();
      expect(await link.getAttribute("href")).toBe("https://checkout.echelon.test/session-a");expect(await writes(p)).toHaveLength(1);expect(await checkout(p).isDisabled()).toBe(true);
    });
  });

  it("locks a dispatched order when its success response is lost", async () => {
    await journey({lostOrderResponse:true},390,async p=>{
      await details(p);await checkout(p).click();await p.waitForFunction(()=>(window as any).__completedOrders===1);await p.waitForTimeout(150);
      expect(await checkout(p).isDisabled()).toBe(true);await p.getByRole("alert").filter({hasText:/Do not submit again/}).waitFor();
      await p.evaluate(()=>(window as any).__fixture.lostOrderResponse=false);await p.waitForTimeout(100);expect(await writes(p)).toHaveLength(1);
    });
  });
  it("refreshes released courses after the server rejects an unavailable order", async () => {
    await journey({unavailableOrder:true},390,async p=>{
      await details(p);await p.getByLabel("Quantity for row 1",{exact:true}).fill("9");await p.getByRole("button",{name:"Add another course"}).click();
      await p.getByRole("combobox",{name:"Course for row 2",exact:true}).click();await p.getByRole("option",{name:"Class 1 Water Treatment",exact:true}).click();
      await p.evaluate(()=>(window as any).__fixture.products=["oit"]);await checkout(p).click();await p.waitForFunction(()=>(window as any).__writes.length===1);
      await expect.poll(()=>p.getByText("Total before tax",{exact:true}).locator("..").innerText()).toContain("441.00");expect(await checkout(p).isDisabled()).toBe(true);
      await p.getByText("Choose an available course for this region or remove this row.",{exact:true}).waitFor();expect(await writes(p)).toHaveLength(1);
    });
  });
  it("withholds a completed order when coverage discovers sign-out before identity", async () => {
    await journey({signed:true,coverage:[],deferOrder:true,orderUrl:"https://checkout.echelon.test/session-a"},390,async p=>{
      const navigations:string[]=[];p.on("request",r=>{if(r.url().startsWith("https://checkout.echelon.test/"))navigations.push(r.url());});
      await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(async()=>{const w=window as any;w.__fixture.signed=false;w.__fixture.deferIdentity=true;await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutCoverage"});w.__releaseOrder();});
      await p.waitForTimeout(150);expect(navigations).toEqual([]);expect(await p.getByRole("link",{name:"Continue to secure checkout",exact:true}).count()).toBe(0);expect(await p.getByText(/order #91/).count()).toBe(0);expect(await writes(p)).toHaveLength(1);
      await p.waitForFunction(()=>!!(window as any).__releaseIdentity);
      await p.evaluate(()=>{const w=window as any;w.__fixture.signed=true;w.__fixture.deferIdentity=false;w.__releaseIdentity();});
      await p.getByRole("link",{name:"Continue to secure checkout",exact:true}).waitFor();expect(await writes(p)).toHaveLength(1);expect(await checkout(p).isDisabled()).toBe(true);
    });
  });

  for (const changedBuyer of [false, true]) for (const orderUrl of [null, "https://checkout.echelon.test/session-a"]) {
    it(`withholds FORBIDDEN coverage-first checkout until buyer verification: ${changedBuyer ? "changed" : "same"} buyer, ${orderUrl ? "URL" : "reference"}`, async () => {
      await journey({signed:true,coverage:[],deferOrder:true,orderUrl},390,async p=>{
        const navigations:string[]=[];
        p.on("request",r=>{if(r.url().startsWith("https://checkout.echelon.test/"))navigations.push(r.url());});
        await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
        await p.evaluate(async changed=>{
          const w=window as any;w.__fixture.organizations=[];w.__fixture.deferIdentity=true;
          if(changed)w.__fixture.email="next@echelon.test";
          await w.__qc.refetchQueries({predicate:(q:any)=>q.queryKey[0].join(".")==="teamFlex.checkoutCoverage"});
          w.__releaseOrder();
        },changedBuyer);
        await p.waitForTimeout(150);
        expect(navigations).toEqual([]);
        expect(await p.getByRole("link",{name:"Continue to secure checkout",exact:true}).count()).toBe(0);
        expect(await p.getByText(/order #91/).count()).toBe(0);
        await p.waitForFunction(()=>!!(window as any).__releaseIdentity);
        await p.evaluate(changed=>{
          const w=window as any;w.__fixture.deferIdentity=false;
          if(!changed)w.__fixture.organizations=[{id:7,name:"Synthetic utility",status:"active"}];
          w.__releaseIdentity();
        },changedBuyer);
        await p.getByText(new RegExp(changedBuyer?"Manager: next@echelon.test":"Manager: manager@echelon.test")).waitFor();
        if(changedBuyer){
          expect(await p.getByRole("link",{name:"Continue to secure checkout",exact:true}).count()).toBe(0);
          expect(await p.getByText(/order #91/).count()).toBe(0);
        }else if(orderUrl){
          const link=p.getByRole("link",{name:"Continue to secure checkout",exact:true});await link.waitFor();expect(await link.getAttribute("href")).toBe(orderUrl);
        }else await p.getByText(/Checkout link unavailable for order #91/).waitFor();
        expect(navigations).toEqual([]);expect(await writes(p)).toHaveLength(1);expect(await checkout(p).isDisabled()).toBe(true);
      });
    });
  }
  for (const offline of [false, true]) it(`unlocks rejected order editing while availability is ${offline ? "offline-paused" : "deferred"}`, async () => {
    await journey({teams:true,noDialog:true,unavailableOrder:true,deferOrder:true},390,async p=>{
      await p.getByRole("button",{name:/^Teams Flex/}).click();await details(p);await checkout(p).click();
      await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(paused=>{const w=window as any;if(paused)w.__online.setOnline(false);else w.__fixture.deferAvailability=true;w.__releaseOrder();},offline);
      await p.waitForFunction(paused=>{const w=window as any;return paused?w.__qc.getQueryCache().getAll().some((q:any)=>q.queryKey[0].join(".")==="stripe.getCommercialAvailability"&&q.state.fetchStatus==="paused"):!!w.__releaseAvailability;},offline);
      await expect.poll(()=>p.getByLabel("Organization name",{exact:true}).isEnabled()).toBe(true);
      expect(await p.getByRole("button",{name:/^Teams Annual/}).isEnabled()).toBe(true);
      expect(await checkout(p).isDisabled()).toBe(true);
      await p.getByLabel("Quantity for row 1",{exact:true}).fill("2");
      await p.evaluate(paused=>{const w=window as any;w.__fixture.unavailableOrder=false;if(paused)w.__online.setOnline(true);else{w.__fixture.deferAvailability=false;w.__releaseAvailability();}},offline);
      await expect.poll(()=>checkout(p).isEnabled()).toBe(true);expect(await writes(p)).toHaveLength(1);
      await p.getByRole("button",{name:/^Teams Annual/}).click();expect(await p.getByText("Build a Teams Flex order",{exact:true}).count()).toBe(0);
      expect(await writes(p)).toHaveLength(1);
    });
  });
  it("keeps a failed rejection availability refresh retryable without a second order",async()=>{
    await journey({unavailableOrder:true,deferOrder:true},390,async p=>{
      await details(p);await checkout(p).click();await p.waitForFunction(()=>!!(window as any).__releaseOrder);
      await p.evaluate(()=>{const w=window as any;w.__fixture.fail="stripe.getCommercialAvailability";w.__releaseOrder();});
      const alert=p.getByRole("alert").filter({hasText:"Could not load released course availability."});await alert.waitFor();
      expect(await alert.getByRole("button",{name:"Retry",exact:true}).isEnabled()).toBe(true);
      expect(await checkout(p).isDisabled()).toBe(true);
      await p.evaluate(()=>(window as any).__fixture.fail=null);await alert.getByRole("button",{name:"Retry",exact:true}).click();
      await expect.poll(()=>checkout(p).isEnabled()).toBe(true);expect(await writes(p)).toHaveLength(1);
    });
  });

});
