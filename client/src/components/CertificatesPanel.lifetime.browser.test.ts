import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Actual components, tRPC hooks/transport, TanStack mutation execution and Sonner.
// Only unrelated navigation/meta and the HTTP/file boundaries are substituted.
// The notification root survives workspace retirement, including full unmount.
let browser: Browser;
let html: string;
const origin = "https://echelonpass.com";
const csvText = "Operator,Issuing state,License title,License number,Expiry date\nSynthetic file operator,TX,Class D,TX-112,2030-01-02";
const modules: Record<string, string> = {
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/components/SiteNav": "export default ()=>null;",
  "@/lib/learnerActivityPreference": "export const learnerActivityPreference=()=> 'off';",
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "lifetime.js",
    define: { "process.env.NODE_ENV": '"production"' },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {useLayoutEffect,useState} from 'react';
      import {createRoot} from 'react-dom/client';
      import {flushSync} from 'react-dom';
      import {QueryClient,QueryClientProvider,MutationCache,onlineManager,useQueryClient} from '@tanstack/react-query';
      import {navigate} from 'wouter/use-browser-location';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import {PrivateTeamWorkspace} from '@/components/PrivateTeamWorkspace';
      import {CertificatesPanel} from '@/components/CertificatesPanel';
      import TeamTrainingHours from '@/pages/TeamTrainingHours';
      import {Toaster,toast} from 'sonner';
      const state=window.lifetimeFixture;
      // Apply the test retry policy to private clients constructed by the real
      // workspace too; a held rejected CSV must not spawn automatic retries.
      const defaultQueries=QueryClient.prototype.defaultQueryOptions;
      QueryClient.prototype.defaultQueryOptions=function(options){
        // Offline regressions retain real, fresh A/B cache entries. Reconnect
        // must not add unrelated automatic reads to the privacy observations.
        return defaultQueries.call(this,{retry:false,...(state.offlineRegression?
          {staleTime:Infinity,refetchOnReconnect:false}:{}),...options});
      };
      const invalidate=QueryClient.prototype.invalidateQueries;
      QueryClient.prototype.invalidateQueries=function(...args){
        state.invalidations.push(args[0]);
        return invalidate.apply(this,args);
      };
      // Completion is recorded after hook-level callbacks, even for a mutation
      // removed by queryClient.clear(). No callback is mocked or suppressed.
      const notify=MutationCache.prototype.notify;
      MutationCache.prototype.notify=function(event){
        if(event.type==='updated' && ['success','error'].includes(event.action.type))
          state.completed.push(event.action.type);
        return notify.call(this,event);
      };
      const anchorClick=HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click=function(){
        if(this.download){state.downloads.push({name:this.download,url:this.href});return;}
        return anchorClick.call(this);
      };
      const queryClient=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
      const client=trpc.createClient({links:createAppTrpcLinks()});
      createRoot(document.getElementById('notifications')).render(
        <><span data-testid="notifications-mounted">Independent notifications</span><Toaster duration={Infinity}/></>);
      window.lifetimeToastHistory=()=>toast.getHistory().map(item=>({title:item.title,type:item.type}));
      window.dismissLifetimeToasts=()=>toast.dismiss();
      window.setLifetimeOnline=online=>{
        state.online=online;
        onlineManager.setOnline(online);
      };
      window.lifetimeConnection=()=>({navigator:navigator.onLine,tanstack:onlineManager.isOnline()});
      window.setLifetimeOnline(true);
      function WorkspaceCacheProbe(){
        const cache=useQueryClient();
        window.lifetimeWorkspaceCache=cache;
        useLayoutEffect(()=>{
          // A real cache-level asynchronous preflight exposes the interval
          // between mutate() and the actual mutationFn invocation.
          cache.getMutationCache().config.onMutate=()=>{
            if(state.holdMutationPreflight) return new Promise(resolve=>state.mutationPreflights.push({resolve}));
          };
        },[cache]);
        return null;
      }
      function Screen(){
        const [orgId,setOrgId]=useState(7);
        window.chooseLifetimeOrg=id=>flushSync(()=>{
          navigate((state.training?'/team/training-hours':'/certificate-lifetime')+'?orgId='+id);
          setOrgId(id);
        });
        return state.training ? <TeamTrainingHours/> : <PrivateTeamWorkspace>{()=>
          <><WorkspaceCacheProbe/><CertificatesPanel key={state.unkeyed?undefined:orgId} orgId={orgId} region="US" organization={'Utility '+orgId}/></>
        }</PrivateTeamWorkspace>;
      }
      let root;
      window.mountLifetime=()=>{
        root=createRoot(document.getElementById('root'));
        root.render(<trpc.Provider client={client} queryClient={queryClient}>
          <QueryClientProvider client={queryClient}><Screen/></QueryClientProvider>
        </trpc.Provider>);
      };
      window.unmountLifetime=()=>root.unmount();
      window.mountLifetime();
    ` },
    plugins: [{ name: "lifetime-isolation", setup(builder) {
      builder.onResolve({ filter: /^@\// }, args => args.path in modules ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "tsx", contents: modules[args.path], resolveDir: process.cwd() }));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const css = bundle.outputFiles.find(file => file.path.endsWith(".css"))?.text ?? "";
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><div id="notifications"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(run: (page: Page) => Promise<void>, training = false, unkeyed = false, offlineRegression = false) {
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(({ training, unkeyed, csvText, offlineRegression }) => {
      const w = window as any;
      const state: any = w.lifetimeFixture = {
        training, unkeyed, offlineRegression, online: true, owner: "A", calls: [], completed: [], invalidations: [], downloads: [],
        holdReads: false, reads: [], holdMutationPreflight: false, mutationPreflights: [],
        data(path: string, input: any, owner: string) {
          const orgId = input?.orgId ?? 7;
          if (path === "certificates.list") return [{
            id: orgId * 10, version: 1, operatorName: owner + " private operator " + orgId,
            certificateType: "us:TX:Class D", certificateLabel: "TX · Class D", certificateNumber: "TX-123",
            issuedAt: null, expiresAt: "2030-01-02", daysUntilExpiry: 500, statusBand: "current",
            courseKey: null, coursePath: null, operatorMemberId: null, operatorUserId: null,
            rosterReviewStatus: "needs_review", followUpOwner: null, followUpStatus: "open",
          }];
          if (path === "certificates.summary") return { operatorsTracked: 1, expiringWithin90: 0, expiringWithin30: 0, expired: 0 };
          if (path === "org.listMembers" || path === "certificates.audit") return [];
          if (path === "certificates.evidence") return [{ id: orgId * 100, fileName: owner + " evidence.pdf", reviewedAt: null }];
          if (path === "certificates.openEvidence") return { url: location.origin + "/synthetic-evidence" };
          if (path === "certificates.importCsv") return { imported: 1, failures: [{ rowNumber: 3, reason: owner + " private invalid date" }] };
          if (path === "certificates.renew") return { coursePath: null };
          if (path === "training.managerSummary") return {
            orgId, usTeam: true, orgName: owner + " utility " + orgId,
            operators: [{ operatorEmail: owner.toLowerCase() + "@example.test", courseKey: "ca-water-treatment-t2",
              courseName: "Water Treatment Grade T2", hasActivity: true, activeSeconds: 2110, sessionCount: 1 }],
          };
          if (path === "training.managerOperatorReport") return {
            ...input, reviewVersion: "a".repeat(64), operatorName: owner + " reviewed operator " + orgId, activeSeconds: 2110, sessionCount: 1,
            supervisorReview: null, byActivity: [], attestations: [], sessions: [],
          };
          if (path === "training.attest") return { reportId: owner + "-private-report" };
          if (path === "training.managerCsv") return { csv: owner + " private CSV", filename: owner + "-activity.csv" };
          return {};
        },
      };
      // Chromium's mandatory isolated network namespace can report offline
      // even with this synthetic transport. Make navigator genuinely mutable
      // and normally online; tests verify both it and TanStack's online state.
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => state.online });
      const mutations = new Set(["create", "update", "remove", "renew", "importCsv", "setWorkflow", "uploadEvidence", "reviewEvidence", "deleteEvidence"]
        .map(name => "certificates." + name).concat("training.attest"));
      w.fetch = (url: string, init: RequestInit = {}) => {
        const parsed = new URL(String(url), location.href);
        const paths = decodeURIComponent(parsed.pathname.split("/").pop()!).split(",");
        const payload = JSON.parse(String(init.body ?? parsed.searchParams.get("input") ?? "{}"));
        const owner = state.owner;
        return Promise.all(paths.map((path, index) => new Promise((resolve, reject) => {
          const input = payload[index]?.json;
          const call = { path, input, owner, method: init.method ?? "GET", credentials: init.credentials,
            resolve: () => resolve({ result: { data: { json: state.data(path, input, owner) } } }),
            reject: () => reject(new Error(owner + " private rejection")),
          };
          state.calls.push(call);
          // Deliberately non-cooperative with init.signal: installed hook-level
          // mutation callbacks must be safe even when the transport settles late.
          if (!mutations.has(path) && path !== "training.managerCsv") call.resolve();
        }))).then(results => new Response(JSON.stringify(results), { status: 200, headers: { "Content-Type": "application/json" } }));
      };
      const text = File.prototype.text;
      const arrayBuffer = File.prototype.arrayBuffer;
      for (const kind of ["text", "arrayBuffer"] as const) {
        (File.prototype as any)[kind] = function (this: File): any {
          if (!state.holdReads) return kind === "text" ? text.call(this) : arrayBuffer.call(this);
          const owner = state.owner;
          return new Promise((resolve, reject) => state.reads.push({ kind,
            resolve: () => resolve(kind === "text" ? csvText : new Uint8Array([37, 80, 68, 70]).buffer),
            reject: () => reject(new Error(owner + " private read rejection")),
          }));
        };
      }
    }, { training, unkeyed, csvText, offlineRegression });
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.goto(origin + (training ? "/team/training-hours" : "/certificate-lifetime") + "?orgId=7");
    await ready(page, training, "A", 7);
    await page.getByTestId("notifications-mounted").waitFor();
    await run(page);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

async function frames(page: Page) {
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}
async function ready(page: Page, training: boolean, owner: string, orgId: number) {
  if (training) await page.getByRole("heading", { name: owner + " reviewed operator " + orgId, exact: true }).waitFor();
  else await page.getByRole("cell", { name: owner + " private operator " + orgId, exact: true }).waitFor();
  await frames(page);
}
type Retirement = "identity-hint" | "persisted-pageshow" | "complete-unmount" | "org-roundtrip" | "org-prop-roundtrip";
const retirements: Retirement[] = ["identity-hint", "persisted-pageshow", "complete-unmount", "org-roundtrip"];
async function retire(page: Page, retirement: Retirement, training = false) {
  if (retirement === "org-roundtrip" || retirement === "org-prop-roundtrip") {
    await page.evaluate(() => (window as any).chooseLifetimeOrg(8));
    await ready(page, training, "A", 8);
    await page.evaluate(() => (window as any).chooseLifetimeOrg(7));
    await ready(page, training, "A", 7);
    return "A";
  }
  await page.evaluate(retirement => {
    const w = window as any;
    w.lifetimeFixture.owner = "B";
    if (retirement === "complete-unmount") w.unmountLifetime();
    else if (retirement === "persisted-pageshow") window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    else window.dispatchEvent(new StorageEvent("storage", { key: "echelon.identity-change.event", newValue: "1".repeat(32) }));
  }, retirement);
  if (retirement === "complete-unmount") {
    expect(await page.locator("#root").textContent()).toBe("");
    expect(await page.getByTestId("notifications-mounted").count()).toBe(1);
    await page.evaluate(() => (window as any).mountLifetime());
  }
  await ready(page, training, "B", 7);
  return "B";
}
async function snapshot(page: Page) {
  await frames(page);
  return page.evaluate(() => {
    const state = (window as any).lifetimeFixture;
    return { calls: state.calls.length, invalidations: state.invalidations.length, downloads: state.downloads.length };
  });
}
async function noDisclosure(page: Page, before: Awaited<ReturnType<typeof snapshot>>) {
  expect(await snapshot(page)).toEqual(before);
  expect(await page.evaluate(() => (window as any).lifetimeToastHistory())).toEqual([]);
  expect(await page.getByTestId("notifications-mounted").count()).toBe(1);
  expect(await page.locator('#notifications section[aria-live="polite"]').count()).toBe(1);
}
async function callCount(page: Page, path: string, count: number) {
  await expect.poll(() => page.evaluate(path => (window as any).lifetimeFixture.calls.filter((call: any) => call.path === path).length, path)).toBe(count);
}
async function settle(page: Page, path: string, index: number, reject: boolean, completed?: number) {
  await page.evaluate(({ path, index, reject }) => {
    const call = (window as any).lifetimeFixture.calls.filter((call: any) => call.path === path)[index];
    reject ? call.reject() : call.resolve();
  }, { path, index, reject });
  if (completed !== undefined) {
    await expect.poll(() => page.evaluate(() => (window as any).lifetimeFixture.completed.length)).toBe(completed);
  }
  await frames(page);
}
async function expectedToast(page: Page, title: string, type = "success") {
  await expect.poll(() => page.evaluate(() => (window as any).lifetimeToastHistory())).toEqual([{ title, type }]);
}
async function chooseFile(page: Page, evidence: boolean) {
  if (evidence) {
    // Follow-up may have remained open in the unkeyed prop-switch case.
    if (!await page.getByRole("dialog").count()) await page.getByRole("button", { name: "Follow-up", exact: true }).click();
    await page.getByLabel("Evidence file", { exact: true }).setInputFiles({ name: "synthetic.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") });
  } else {
    await page.locator('input[type="file"]').first().setInputFiles({ name: "synthetic.csv", mimeType: "text/csv", buffer: Buffer.from(csvText) });
  }
}

const mutationCases = [
  { name: "create", title: "License added." },
  { name: "update", title: "License updated." },
  { name: "remove", title: "License removed." },
  { name: "renew", title: "Renewal date recorded." },
  { name: "importCsv", title: "" },
  { name: "setWorkflow", title: "Manager follow-up saved." },
  { name: "uploadEvidence", title: "Evidence uploaded. It remains unverified until a manager reviews it." },
  { name: "reviewEvidence", title: "Evidence marked manager-reviewed." },
  { name: "deleteEvidence", title: "Evidence deleted." },
];
async function dispatchCertificate(page: Page, name: string) {
  if (name === "create" || name === "update") {
    if (name === "create") await page.getByRole("button", { name: "Add license", exact: true }).click();
    else await page.getByRole("button", { name: /Edit license for/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Operator name", { exact: false }).fill("Synthetic operator");
    await dialog.getByLabel("Issuing state", { exact: false }).selectOption("TX");
    await dialog.getByLabel("License title and grade", { exact: true }).fill("Class D");
    await dialog.getByLabel("License number", { exact: true }).fill("TX-112");
    await dialog.getByLabel("Expiry date", { exact: true }).fill("2030-01-02");
    await dialog.getByRole("button", { name: name === "create" ? "Add license" : "Save changes", exact: true }).click();
  } else if (name === "remove") {
    await page.locator("table tbody tr").first().getByRole("button").last().click();
    await page.getByRole("button", { name: "Confirm remove", exact: true }).click();
  } else if (name === "renew") {
    await page.getByRole("button", { name: "Renew", exact: true }).click();
    await page.getByLabel("New expiry date", { exact: true }).fill("2030-01-02");
    await page.getByRole("button", { name: "Save renewal", exact: true }).click();
  } else if (name === "importCsv") {
    await chooseFile(page, false);
    await page.getByText("1 likely valid", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Import licenses", exact: true }).click();
  } else {
    if (!await page.getByRole("dialog").count()) await page.getByRole("button", { name: "Follow-up", exact: true }).click();
    if (name === "uploadEvidence") await chooseFile(page, true);
    else await page.getByRole("dialog").getByRole("button", { name: name === "setWorkflow" ? "Save follow-up" : name === "reviewEvidence" ? "Mark reviewed" : "Delete", exact: true }).click();
  }
}

async function connection(page: Page, online: boolean) {
  await page.evaluate(online => (window as any).setLifetimeOnline(online), online);
  expect(await page.evaluate(() => (window as any).lifetimeConnection())).toEqual({ navigator: online, tanstack: online });
}
async function preloadFollowUp(page: Page, count: number) {
  await page.getByRole("button", { name: "Follow-up", exact: true }).click();
  await callCount(page, "certificates.audit", count);
  await callCount(page, "certificates.evidence", count);
  await page.getByText("A evidence.pdf", { exact: false }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}
async function preloadOrganizations(page: Page) {
  await connection(page, true);
  await preloadFollowUp(page, 1);
  await page.evaluate(() => {
    const w = window as any;
    w.originalLifetimeWorkspaceCache = w.lifetimeWorkspaceCache;
    w.chooseLifetimeOrg(8);
  });
  await ready(page, false, "A", 8);
  await preloadFollowUp(page, 2);
  await page.evaluate(() => (window as any).chooseLifetimeOrg(7));
  await ready(page, false, "A", 7);
  expect(await page.evaluate(() => {
    const w = window as any;
    const rows = w.lifetimeWorkspaceCache.getQueryCache().getAll().filter((query: any) =>
      JSON.stringify(query.queryKey[0]) === JSON.stringify(["certificates", "list"]));
    return { sameCache: w.originalLifetimeWorkspaceCache === w.lifetimeWorkspaceCache,
      orgIds: rows.filter((query: any) => query.state.status === "success").map((query: any) => query.queryKey[1].input.orgId).sort() };
  })).toEqual({ sameCache: true, orgIds: [7, 8] });
}
async function retireOfflineOrganization(page: Page, roundtrip: boolean) {
  await page.evaluate(() => (window as any).chooseLifetimeOrg(8));
  await ready(page, false, "A", 8);
  if (roundtrip) {
    await page.evaluate(() => (window as any).chooseLifetimeOrg(7));
    await ready(page, false, "A", 7);
  }
  expect(await page.evaluate(() => {
    const w = window as any;
    return w.originalLifetimeWorkspaceCache === w.lifetimeWorkspaceCache;
  })).toBe(true);
}
async function noNewDisclosure(page: Page, before: Awaited<ReturnType<typeof snapshot>>, history: unknown[]) {
  expect(await snapshot(page)).toEqual(before);
  const after = await page.evaluate(() => (window as any).lifetimeToastHistory());
  expect(after.slice(0, history.length)).toEqual(history);
  expect(after.slice(history.length)).toEqual([]);
  expect(await page.getByTestId("notifications-mounted").count()).toBe(1);
  expect(await page.locator('#notifications section[aria-live="polite"]').count()).toBe(1);
}
async function currentFileAction(page: Page, evidence: boolean, orgId: number, history: unknown[], completed: number) {
  if (await page.getByRole("dialog").count()) {
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
  }
  const before = await snapshot(page);
  const path = evidence ? "certificates.uploadEvidence" : "certificates.importCsv";
  await dispatchCertificate(page, evidence ? "uploadEvidence" : "importCsv");
  await callCount(page, path, 1);
  const payload = await page.evaluate(path => {
    const call = (window as any).lifetimeFixture.calls.find((call: any) => call.path === path);
    return { input: call.input, method: call.method, credentials: call.credentials };
  }, path);
  expect(payload).toMatchObject({ input: { orgId }, method: "POST", credentials: "include" });
  expect(payload.input).not.toHaveProperty("scope");
  expect(payload.input).not.toHaveProperty("input");
  if (evidence) expect(payload.input).toMatchObject({ id: orgId * 10, fileName: "synthetic.pdf", dataBase64: "JVBERg==" });
  else expect(payload.input.csvText).toBe(csvText);
  await settle(page, path, 0, false, completed);
  await expect.poll(() => page.evaluate(length => (window as any).lifetimeToastHistory().slice(length), history.length))
    .toEqual([{ title: evidence ? mutationCases[6].title : "Imported 1. 1 row failed: Row 3: A private invalid date", type: evidence ? "success" : "warning" }]);
  const after = await snapshot(page);
  if (evidence) expect(after.calls).toBeGreaterThan(before.calls + 1);
  else {
    expect(after.invalidations).toBe(before.invalidations + 2);
    expect(await page.getByText("Match your spreadsheet columns, then import.", { exact: false }).count()).toBe(0);
  }
}

it.each([false, true].flatMap(evidence => [false, true].map(roundtrip => ({ evidence, roundtrip }))))(
  "rejects a fully read offline file action locally, with no reconnect dispatch after org retirement (evidence=$evidence, roundtrip=$roundtrip)",
  async ({ evidence, roundtrip }) => {
    await fixture(async page => {
      await preloadOrganizations(page);
      await connection(page, false);
      const offlineBefore = await snapshot(page);
      await dispatchCertificate(page, evidence ? "uploadEvidence" : "importCsv");
      await expect.poll(() => page.evaluate(() => (window as any).lifetimeFixture.completed)).toEqual(["error"]);
      expect(await snapshot(page)).toEqual(offlineBefore);
      await callCount(page, evidence ? "certificates.uploadEvidence" : "certificates.importCsv", 0);
      await expectedToast(page, "Reconnect before saving certificate changes.", "error");
      expect(await page.evaluate(() => (window as any).lifetimeWorkspaceCache.getMutationCache().getAll()
        .map((mutation: any) => ({ status: mutation.state.status, paused: mutation.state.isPaused })))).toEqual([{ status: "error", paused: false }]);
      // This is real current-account feedback, not a suppressed toast. Dismiss
      // it through Sonner; history is retained, so compare only later additions.
      await page.evaluate(() => (window as any).dismissLifetimeToasts());
      const history = await page.evaluate(() => (window as any).lifetimeToastHistory());
      expect(history).toEqual([{ title: "Reconnect before saving certificate changes.", type: "error" }]);
      await retireOfflineOrganization(page, roundtrip);
      const before = await snapshot(page);
      await connection(page, true);
      await frames(page);
      await noNewDisclosure(page, before, history);
      await callCount(page, evidence ? "certificates.uploadEvidence" : "certificates.importCsv", 0);
      await currentFileAction(page, evidence, roundtrip ? 7 : 8, history, 2);
    }, false, false, true);
  }, 20000,
);

it.each([false, true].flatMap(evidence => [false, true].map(roundtrip => ({ evidence, roundtrip }))))(
  "retires a held offline file read before completion, then reconnects without old work (evidence=$evidence, roundtrip=$roundtrip)",
  async ({ evidence, roundtrip }) => {
    await fixture(async page => {
      await preloadOrganizations(page);
      await connection(page, false);
      await page.evaluate(() => { (window as any).lifetimeFixture.holdReads = true; });
      const offlineBefore = await snapshot(page);
      await chooseFile(page, evidence);
      await expect.poll(() => page.evaluate(() => (window as any).lifetimeFixture.reads.length)).toBe(1);
      expect(await snapshot(page)).toEqual(offlineBefore);
      await callCount(page, evidence ? "certificates.uploadEvidence" : "certificates.importCsv", 0);
      await retireOfflineOrganization(page, roundtrip);
      const before = await snapshot(page);
      await page.evaluate(() => (window as any).lifetimeFixture.reads[0].resolve());
      await frames(page);
      await noDisclosure(page, before);
      await connection(page, true);
      await frames(page);
      await noDisclosure(page, before);
      expect(await page.getByText("Match your spreadsheet columns, then import.", { exact: false }).count()).toBe(0);
      await page.evaluate(() => { (window as any).lifetimeFixture.holdReads = false; });
      await currentFileAction(page, evidence, roundtrip ? 7 : 8, [], 1);
    }, false, false, true);
  }, 20000,
);

it.each([false, true].flatMap(evidence => [false, true].map(unkeyed => ({ evidence, unkeyed }))))(
  "checks the original immutable scope at actual mutation invocation after offline A-B-A preflight (evidence=$evidence, unkeyed=$unkeyed)",
  async ({ evidence, unkeyed }) => {
    await fixture(async page => {
      await preloadOrganizations(page);
      await connection(page, false);
      await page.evaluate(() => { (window as any).lifetimeFixture.holdMutationPreflight = true; });
      const offlineBefore = await snapshot(page);
      await dispatchCertificate(page, evidence ? "uploadEvidence" : "importCsv");
      await expect.poll(() => page.evaluate(() => (window as any).lifetimeFixture.mutationPreflights.length)).toBe(1);
      expect(await snapshot(page)).toEqual(offlineBefore);
      await callCount(page, evidence ? "certificates.uploadEvidence" : "certificates.importCsv", 0);
      if (evidence && unkeyed) {
        // A retained dialog would deliberately keep row 70 while org 8 is
        // selected, adding unrelated uncached audit/evidence read keys. Close
        // only the dialog; the real pending mutation remains in the same cache.
        await page.keyboard.press("Escape");
        await page.getByRole("dialog").waitFor({ state: "hidden" });
      }
      await retireOfflineOrganization(page, true);
      const before = await snapshot(page);
      // Reconnect before releasing the real cache preflight: online checks and
      // a newly sampled A signal would now pass, but original A is retired.
      await connection(page, true);
      await page.evaluate(() => {
        const state = (window as any).lifetimeFixture;
        state.holdMutationPreflight = false;
        state.mutationPreflights[0].resolve();
      });
      await expect.poll(() => page.evaluate(() => (window as any).lifetimeFixture.completed)).toEqual(["error"]);
      await noDisclosure(page, before);
      await callCount(page, evidence ? "certificates.uploadEvidence" : "certificates.importCsv", 0);
      await currentFileAction(page, evidence, 7, [], 2);
    }, false, unkeyed, true);
  }, 20000,
);

// Every hook-level success and error path is exercised; the selected retirement
// also covers a retained component with A→B→A props (not just keyed remounts).
const certificateCases = mutationCases.flatMap((operation, index) => [false, true].map(reject => ({
  ...operation, reject, retirement: ([...retirements, "org-prop-roundtrip"] as Retirement[])[index % 5],
}))).concat(retirements.flatMap(retirement => [false, true].map(reject => ({
  ...mutationCases[4], reject, retirement,
}))));
it.each(certificateCases)("fences certificates.$name after $retirement (reject=$reject), preserving current feedback", async ({ name, title, reject, retirement }) => {
  await fixture(async page => {
    const path = "certificates." + name;
    await dispatchCertificate(page, name);
    await callCount(page, path, 1);
    const owner = await retire(page, retirement);
    const before = await snapshot(page);
    await settle(page, path, 0, reject, 1);
    await noDisclosure(page, before);
    // A current operation must still notify and, on success, refresh the proper
    // private data. Current errors must not be blanket-suppressed either.
    if (await page.getByRole("dialog").count()) {
      await page.keyboard.press("Escape");
      await page.getByRole("dialog").waitFor({ state: "hidden" });
    }
    await dispatchCertificate(page, name);
    await callCount(page, path, 2);
    await settle(page, path, 1, reject, 2);
    await expectedToast(page, reject ? owner + " private rejection" : name === "importCsv"
      ? `Imported 1. 1 row failed: Row 3: ${owner} private invalid date` : title, reject ? "error" : name === "importCsv" ? "warning" : "success");
    const after = await snapshot(page);
    if (!reject && ["uploadEvidence", "reviewEvidence", "deleteEvidence"].includes(name)) expect(after.calls).toBeGreaterThan(before.calls + 1);
    else if (!reject) expect(after.invalidations).toBe(before.invalidations + 2);
    const evidence = await page.evaluate(path => (window as any).lifetimeFixture.calls.filter((call: any) => call.path === path)
      .map((call: any) => ({ owner: call.owner, input: call.input, method: call.method, credentials: call.credentials })), path);
    expect(evidence).toHaveLength(2);
    expect(evidence[0]).toMatchObject({ owner: "A", input: { orgId: 7 }, method: "POST", credentials: "include" });
    expect(evidence[1]).toMatchObject({ owner, input: { orgId: 7 }, method: "POST", credentials: "include" });
  }, false, retirement === "org-prop-roundtrip");
}, 20000);

it.each([false, true].flatMap(evidence => [false, true].flatMap(reject => retirements.map(retirement => ({ evidence, reject, retirement })))))
  ("retires held file reads (evidence=$evidence, reject=$reject, $retirement) before disclosure or dispatch", async ({ evidence, reject, retirement }) => {
    await fixture(async page => {
      await page.evaluate(() => { (window as any).lifetimeFixture.holdReads = true; });
      await chooseFile(page, evidence);
      await expect.poll(() => page.evaluate(() => (window as any).lifetimeFixture.reads.length)).toBe(1);
      const owner = await retire(page, retirement);
      const before = await snapshot(page);
      await page.evaluate(reject => {
        const read = (window as any).lifetimeFixture.reads[0];
        reject ? read.reject() : read.resolve();
      }, reject);
      await frames(page);
      await noDisclosure(page, before);
      expect(await page.getByText("Match your spreadsheet columns, then import.", { exact: false }).count()).toBe(0);
      await page.evaluate(() => { (window as any).lifetimeFixture.holdReads = false; });
      await chooseFile(page, evidence);
      if (!evidence) {
        await page.getByText("1 likely valid", { exact: true }).waitFor();
        await page.getByRole("button", { name: "Import licenses", exact: true }).click();
      }
      const path = evidence ? "certificates.uploadEvidence" : "certificates.importCsv";
      await callCount(page, path, 1);
      await settle(page, path, 0, false, 1);
      await expectedToast(page, evidence ? mutationCases[6].title : `Imported 1. 1 row failed: Row 3: ${owner} private invalid date`, evidence ? "success" : "warning");
      if (evidence) expect(await page.evaluate(() => (window as any).lifetimeFixture.calls.find((call: any) => call.path === "certificates.uploadEvidence").input))
        .toMatchObject({ orgId: 7, id: 70, fileName: "synthetic.pdf", dataBase64: "JVBERg==" });
    });
  }, 20000);

async function dispatchAttestation(page: Page) {
  await page.getByLabel("Your full name", { exact: true }).fill("Synthetic Manager");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Sign and freeze this record", exact: true }).click();
}
it.each([false, true].flatMap(reject => retirements.map(retirement => ({ reject, retirement }))))
  ("fences training attestation after $retirement (reject=$reject), preserving current feedback", async ({ reject, retirement }) => {
    await fixture(async page => {
      await dispatchAttestation(page);
      await callCount(page, "training.attest", 1);
      const owner = await retire(page, retirement, true);
      const before = await snapshot(page);
      await settle(page, "training.attest", 0, reject, 1);
      await noDisclosure(page, before);
      await dispatchAttestation(page);
      await callCount(page, "training.attest", 2);
      await settle(page, "training.attest", 1, reject, 2);
      await expectedToast(page, reject ? owner + " private rejection" : "Record attested: " + owner + "-private-report", reject ? "error" : "success");
      if (!reject) expect((await snapshot(page)).calls).toBeGreaterThan(before.calls + 1);
      expect(await page.evaluate(() => (window as any).lifetimeFixture.calls.filter((call: any) => call.path === "training.attest")
        .map((call: any) => ({ owner: call.owner, orgId: call.input.orgId, method: call.method, credentials: call.credentials }))))
        .toEqual([{ owner: "A", orgId: 7, method: "POST", credentials: "include" }, { owner, orgId: 7, method: "POST", credentials: "include" }]);
    }, true);
  }, 20000);

it.each([false, true].flatMap(reject => retirements.map(retirement => ({ reject, retirement }))))
  ("fences held training CSV after $retirement (reject=$reject), preserving current downloads", async ({ reject, retirement }) => {
    await fixture(async page => {
      await page.getByRole("button", { name: "CSV detail", exact: true }).click();
      await callCount(page, "training.managerCsv", 1);
      const owner = await retire(page, retirement, true);
      const before = await snapshot(page);
      await settle(page, "training.managerCsv", 0, reject);
      await noDisclosure(page, before);
      await page.getByRole("button", { name: "CSV detail", exact: true }).click();
      await callCount(page, "training.managerCsv", 2);
      await settle(page, "training.managerCsv", 1, reject);
      if (reject) await expectedToast(page, owner + " private rejection", "error");
      else {
        await expect.poll(() => page.evaluate(() => (window as any).lifetimeFixture.downloads.map((download: any) => download.name))).toEqual([owner + "-activity.csv"]);
        expect(await page.evaluate(() => (window as any).lifetimeToastHistory())).toEqual([]);
      }
    }, true);
  }, 20000);
