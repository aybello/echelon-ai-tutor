import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { existsSync } from "node:fs";

let browser: Browser;
let script: string;
beforeAll(async () => {
  const output = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {observable} from '@trpc/server/observable';
      import {trpc} from './client/src/lib/trpc';
      import {FounderPanel, reportingAccessLost} from './client/src/components/admin/FounderReport';
      import {founderFixture} from './prototypes/ui-ux-preview/founderFixture';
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
        const report=trpc.admin.founder.report.useQuery({days:30});
        return <><button onClick={()=>{setActive(false);setEditor(null);}}>Leave reporting</button>
          <button onClick={()=>setActive(true)}>Return reporting</button>
          <button onClick={()=>report.refetch()}>Refresh</button>
          {report.error&&<p role="alert">Could not refresh this report</p>}
          {active&&report.data&&!reportingAccessLost(report.error)&&<FounderPanel data={report.data} currency='cad' changeCurrency={()=>{}} onReview={()=>{}}
            region={region} setRegion={setRegion} editor={editor} setEditor={setEditor}/>}</>;
      }
      createRoot(document.getElementById('root')).render(<trpc.Provider client={client} queryClient={queryClient}>
        <QueryClientProvider client={queryClient}><Harness/></QueryClientProvider></trpc.Provider>);
    ` },
  });
  script = output.outputFiles[0].text;
  browser = await chromium.launch({ headless: true, executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined });
}, 30_000);
afterAll(async () => { await browser?.close(); });

async function mount(delayRefresh = false): Promise<Page> {
  const page = await browser.newPage();
  await page.route("**/*", route => route.abort());
  await page.setContent('<!doctype html><div id="root"></div>');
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
