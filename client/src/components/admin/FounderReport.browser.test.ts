import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";

let browser: Browser;
let script: string;
let styles: string;
beforeAll(async () => {
  const output = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "founder.js",
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {observable} from '@trpc/server/observable';
      import {trpc} from './client/src/lib/trpc';
      import {FounderPanel, reportingAccessLost} from './client/src/components/admin/FounderReport';
      import {founderFixture} from './prototypes/ui-ux-preview/founderFixture';
      import {metaMarkets, usMetaMarkets} from './shared/metaCampaigns';
      const markets=metaMarkets.map(market=>({
        ...market, visitors:42, practiceStarts:19, signups:7,
        orders:market.id==='calgary'?2:0, newCustomers:market.id==='calgary'?1:0,
        revenueCents:market.id==='calgary'?12550:0,
      }));
      const states=usMetaMarkets.filter(market=>market.id==='US-NC'||market.id==='US-CA').map(market=>({
        ...market, visitors:15, practiceStarts:5, signups:3, orders:1, newCustomers:1, revenueCents:7900,
      }));
      const queryClient = new QueryClient({defaultOptions:{queries:{retry:false}}});
      window.__reportReads=0; window.__writes=[];
      const client=trpc.createClient({links:[()=>({op})=>observable(observer=>{
        const complete=data=>{observer.next({result:{data}});observer.complete();};
        if(op.path==='admin.founder.report') {
          window.__reportReads++;
          if(window.__fail){observer.error(new Error("Offline"));return;}
          if(window.__delayRefresh && window.__reportReads>1) window.__finishRefresh=()=>complete(founderFixture(30));
          else complete(founderFixture(30));
        } else if(op.path==='admin.founder.saveSpend') {
          window.__writes.push(op.input);
          window.__finishSave=()=>complete({success:true});
        } else throw new Error('Unexpected synthetic request');
      })]});
      function Harness() {
        const [active,setActive]=React.useState(true),[editor,setEditor]=React.useState(null),[region,setRegion]=React.useState('');
        const [currency,changeCurrency]=React.useState('cad'),[tagged,setTagged]=React.useState(false),[days,setDays]=React.useState(30);
        const report=trpc.admin.founder.report.useQuery({days:30});
        return <><button onClick={()=>{setActive(false);setEditor(null);}}>Leave reporting</button>
          <button onClick={()=>setActive(true)}>Return reporting</button>
          <button onClick={()=>report.refetch()}>Refresh</button>
          <button onClick={()=>setTagged(true)}>Load tagged markets</button>
          <button onClick={()=>setDays(7)}>Change period</button>
          {report.error&&<p role="alert">Could not refresh this report</p>}
          {active&&report.data&&!reportingAccessLost(report.error)&&<FounderPanel data={{...report.data,days:report.data.days.slice(-days),
            metaMarkets:tagged?markets:undefined,usMetaMarkets:tagged?states:[]}}
            currency={currency} changeCurrency={changeCurrency} onReview={()=>{}}
            region={region} setRegion={setRegion} editor={editor} setEditor={setEditor}/>}</>;
      }
      createRoot(document.getElementById('root')).render(<trpc.Provider client={client} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}><Harness/></QueryClientProvider></trpc.Provider>);
    ` },
  });
  script = output.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  styles = output.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  const executablePath = [chromium.executablePath(), "/usr/bin/chromium"].find(path => existsSync(path));
  browser = await chromium.launch({ headless: true, executablePath });
}, 30_000);
afterAll(async () => { await browser?.close(); });

async function mount(delayRefresh = false): Promise<Page> {
  const page = await browser.newPage();
  await page.route("**/*", route => route.abort());
  await page.setContent('<!doctype html><div id="root"></div>');
  await page.addStyleTag({ content: styles });
  await page.evaluate(delay => { (window as any).__delayRefresh = delay; }, delayRefresh);
  await page.addScriptTag({ content: script });
  await page.getByRole("button", { name: "Edit Google spend in CAD" }).waitFor();
  return page;
}
async function save(page: Page) {
  await page.getByRole("button", { name: "Edit Google spend in CAD" }).click();
  await page.locator(".founder-editor input").first().fill("123.45");
  await page.getByRole("button", { name: /^Save changes/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__writes.length)).toBe(1);
}
async function replaceEditor(page: Page) {
  await page.getByRole("button", { name: "Leave reporting", exact: true }).click();
  await page.getByRole("button", { name: "Return reporting", exact: true }).click();
  await page.getByRole("button", { name: "Edit Meta spend in CAD" }).click();
  await page.locator(".founder-editor input").first().fill("678.90");
}

describe("Canadian Meta markets", () => {
  it("keeps manual ROAS separate from saved channel costs and resets spend across periods and currencies", async () => {
    const page = await mount();
    try {
      const markets = page.getByRole("table", { name: "Meta ads by Canadian market" });
      expect(await markets.count()).toBe(0);
      const channels = page.getByRole("region", { name: "Paid channel performance" });
      const original = await channels.innerText();
      await page.getByRole("button", { name: "Load tagged markets" }).click();
      expect(await markets.getByRole("rowheader").allTextContents()).toEqual([
        "Calgary", "Metro Vancouver", "Toronto / Peel", "Ottawa", "Electricians, all of Canada",
      ]);
      const row = markets.getByRole("row", { name: /Calgary/ });
      expect((await row.getByRole("cell").allInnerTexts()).slice(0, 6)).toEqual(["42", "19", "7", "2", "1", "CA$125.50"]);
      const spend = row.getByRole("textbox");
      const roas = row.getByRole("status", { name: "Calgary ROAS" });
      expect(await spend.inputValue()).toBe("");
      expect(await roas.innerText()).toBe("—");
      await spend.fill("50.20");
      expect(await roas.innerText()).toBe("2.50×");
      await markets.getByLabel("Ottawa spend in CAD").fill("4");
      expect(await markets.getByLabel("Ottawa ROAS").innerText()).toBe("—");
      expect(await roas.innerText()).toBe("2.50×");
      expect(await channels.innerText()).toBe(original);
      for (const amount of ["-1", "1.001", "10000001", "0", ""]) {
        await spend.fill(amount);
        expect(await spend.getAttribute("aria-invalid")).toBe(String(!["0", ""].includes(amount)));
        expect(await roas.innerText()).toBe("—");
      }
      await spend.fill("42");
      await page.getByRole("button", { name: "Change period" }).click();
      expect(await spend.inputValue()).toBe("");
      expect(await markets.getByLabel("Ottawa spend in CAD").inputValue()).toBe("");
      await spend.fill("42");
      await page.getByRole("button", { name: "USD", exact: true }).click();
      expect(await markets.count()).toBe(0);
      await page.getByRole("button", { name: "CAD", exact: true }).click();
      expect(await spend.inputValue()).toBe("");
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
    } finally { await page.close(); }
  });
  it("keeps market labels, spend and returns together at phone widths", async () => {
    const page = await mount();
    try {
      await page.getByRole("button", { name: "Load tagged markets" }).click();
      const table = page.getByRole("table", { name: "Meta ads by Canadian market" });
      for (const width of [320, 390]) {
        await page.setViewportSize({ width, height: 760 });
        const input = table.getByLabel("Metro Vancouver spend in CAD");
        await input.focus();
        await page.keyboard.press("Tab");
        expect(await table.getByLabel("Toronto / Peel spend in CAD").evaluate(el => el === document.activeElement)).toBe(true);
        expect(await table.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth)).toBe(true);
        expect(await table.getByText("Practice starts", { exact: true }).last().isVisible()).toBe(true);
      }
    } finally { await page.close(); }
  });
});

describe("US Meta markets", () => {
  it("prepares a selectable nationwide or state link before any US activity without publishing or saving", async () => {
    const page = await mount();
    try {
      const requests: string[] = [];
      page.on("request", request => requests.push(request.url()));
      await page.setViewportSize({ width: 320, height: 760 });
      const summary = page.getByText("Prepare a US ad link", { exact: true });
      expect(await summary.count()).toBe(0);
      await page.getByRole("button", { name: "USD", exact: true }).click();
      expect(await page.getByText(/No tagged US activity/).isVisible()).toBe(true);
      expect(await page.getByRole("table", { name: "Meta ads by US market" }).count()).toBe(0);
      const link = page.getByLabel("Tagged US link");
      expect(await link.isVisible()).toBe(false);
      await summary.click();
      const target = page.getByRole("combobox", { name: "Target market", exact: true });
      expect(await target.locator("option").count()).toBe(52);
      expect(await target.locator("option").nth(1).innerText()).toBe("Texas electricians");
      expect(await target.inputValue()).toBe("US");
      expect(new URL(await link.inputValue()).pathname).toBe("/");
      expect(await link.isEditable()).toBe(false);
      await target.selectOption("US-NC");
      const url = "https://echelonpass.com/us/states/north-carolina?utm_source=meta&utm_medium=paid_social&utm_campaign=us_nc_operators&utm_content=operator_practice";
      expect(await link.inputValue()).toBe(url);
      await target.focus();
      await page.keyboard.press("Tab");
      expect(await link.evaluate((el: HTMLTextAreaElement) => el.value.slice(el.selectionStart, el.selectionEnd))).toBe(url);
      expect(await link.evaluate(el => el.getBoundingClientRect().right <= innerWidth)).toBe(true);
      await summary.click();
      expect(await link.isVisible()).toBe(false);
      expect(requests).toEqual([]);
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
    } finally { await page.close(); }
  });

  it("prepares the Canadian electrician link without mixing in US targets", async () => {
    const page = await mount();
    try {
      await page.getByRole("button", { name: "Load tagged markets" }).click();
      await page.getByText("Prepare a Canadian ad link", { exact: true }).click();
      const target = page.getByRole("combobox", { name: "Target market", exact: true });
      expect(await target.locator("option").allTextContents()).toEqual(["Electricians, all of Canada"]);
      expect(await page.getByLabel("Tagged Canadian link").inputValue()).toBe("https://echeloninstitute.ca/courses/electrician-309a?utm_source=meta&utm_medium=paid_social&utm_campaign=ca_electricians&utm_content=electrician_practice");
      await page.getByRole("button", { name: "USD", exact: true }).click();
      expect(await page.getByText("Prepare a Canadian ad link").count()).toBe(0);
    } finally { await page.close(); }
  });

  it("shows only observed US markets in USD with spend isolated by currency and period", async () => {
    const page = await mount();
    try {
      await page.getByRole("button", { name: "Load tagged markets" }).click();
      const cad = page.getByRole("button", { name: "CAD", exact: true });
      const usd = page.getByRole("button", { name: "USD", exact: true });
      await page.getByLabel("Calgary spend in CAD").fill("20");
      await usd.click();
      const table = page.getByRole("table", { name: "Meta ads by US market" });
      expect(await table.getByRole("rowheader").allTextContents()).toEqual(["California", "North Carolina"]);
      expect(await table.innerText()).not.toMatch(/CA\$|CAD|Calgary/);
      expect(await table.getByRole("row", { name: /North Carolina/ }).innerText()).toContain("US$79.00");
      const spend = table.getByLabel("North Carolina spend in USD");
      expect(await spend.inputValue()).toBe("");
      await spend.fill("19.75");
      expect(await table.getByLabel("North Carolina ROAS").innerText()).toBe("4.00×");
      await page.getByRole("button", { name: "Change period" }).click();
      expect(await spend.inputValue()).toBe("");
      await spend.fill("10");
      await cad.click();
      expect(await page.getByLabel("Calgary spend in CAD").inputValue()).toBe("");
      expect(await page.getByText("Prepare a US ad link").count()).toBe(0);
      await usd.click();
      expect(await spend.inputValue()).toBe("");
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
    } finally { await page.close(); }
  });
});

describe("Founder spend editor mounted-instance safety", () => {
  it("refreshes and closes the same still-mounted editor after a successful save", async () => {
    const page = await mount();
    try {
      await save(page);
      await page.evaluate(() => (window as any).__finishSave());
      await expect.poll(() => page.locator(".founder-editor").count()).toBe(0);
      expect(await page.evaluate(() => (window as any).__reportReads)).toBe(2);
      const writes = await page.evaluate(() => (window as any).__writes);
      expect(writes[0]).toMatchObject({ currency: "cad", channel: "google", entries: [{ cents: 12345, version: 1 }] });
    } finally { await page.close(); }
  });
  it("does not let an unmounted form's delayed save close a newer draft", async () => {
    const page = await mount();
    try {
      await save(page);
      await replaceEditor(page);
      await page.evaluate(() => (window as any).__finishSave());
      await expect.poll(() => page.evaluate(() => (window as any).__reportReads)).toBe(2);
      await page.waitForTimeout(50);
      expect(await page.locator(".founder-editor input").first().inputValue()).toBe("678.90");
      expect(await page.locator(".founder-editor h3").innerText()).toBe("Meta spend · CAD");
      expect(await page.evaluate(() => (window as any).__writes.length)).toBe(1);
    } finally { await page.close(); }
  });
  it("checks mounted identity after waiting for report invalidation, not only when save completes", async () => {
    const page = await mount(true);
    try {
      await save(page);
      await page.evaluate(() => (window as any).__finishSave());
      await expect.poll(() => page.evaluate(() => typeof (window as any).__finishRefresh)).toBe("function");
      await replaceEditor(page);
      await page.evaluate(() => (window as any).__finishRefresh());
      await page.waitForTimeout(50);
      expect(await page.locator(".founder-editor input").first().inputValue()).toBe("678.90");
      expect(await page.locator(".founder-editor h3").innerText()).toBe("Meta spend · CAD");
      expect(await page.evaluate(() => (window as any).__writes.length)).toBe(1);
    } finally { await page.close(); }
  });
});

it("recovery keeps a scoped spend draft through a failed refresh and retry", async () => {
  const page = await mount();
  try {
    const refresh = page.getByRole("button", { name: "Refresh", exact: true });
    await page.getByRole("button", { name: "Edit Google spend in CAD" }).click();
    const field = page.locator(".founder-editor input").first();
    await field.fill("789.01");
    await page.evaluate(() => { (window as any).__fail = true; });
    await refresh.click();
    await page.getByRole("alert").waitFor();
    expect(await field.inputValue()).toBe("789.01");
    await page.evaluate(() => { (window as any).__fail = false; });
    await refresh.click();
    await page.getByRole("alert").waitFor({ state: "hidden" });
    expect(await field.inputValue()).toBe("789.01");
    expect(await page.evaluate(() => (window as any).__writes.length)).toBe(0);
  } finally { await page.close(); }
});
