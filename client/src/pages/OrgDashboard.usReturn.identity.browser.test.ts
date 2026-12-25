import { existsSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real mounted dashboard, React effects, tRPC providers, QueryClient and exact
// application POST adapter. Only unrelated panels and the HTTP boundary are
// substituted. Synthetic replies deliberately settle after abort. No app server.
let browser: Browser;
let html: string;
const origin = "https://echelonpass.com";
const href = origin + "/team?session_id=cs_live_Synthetic";
const modules: Record<string, string> = {
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/components/SiteNav": "export default ()=>null;",
  "@/_core/hooks/useLogout": "export const useLogout=()=>({logout:()=>{},isPending:false});",
  "@/components/ManagerAccess": "export const ManagerAccess=()=>null;",
  "@/components/WorkforceBrief": "export const WorkforceBrief=()=>null;",
  "@/components/FlexLicencePanel": "export const FlexLicencePanel=()=>null;",
  "@/components/CertificatesPanel": "export const CertificatesPanel=()=>null;",
  "@/components/FlexProgressDashboard": "export const FlexProgressDashboard=()=>null;",
  "@/components/LearnerAssessmentDetails": "export default ()=>null; export const FlexLearnerDrilldowns=()=>null;",
  "@/components/ExamOutcomesPanel": "export default ()=>null;",
  "@/components/RecruitmentPanel": "export default ()=>null; export const HiringManagerPanel=()=>null;",
  "@/components/ManagedTrainingDesk": "export const ManagedTrainingDesk=()=>null; export const DeskLoadState=()=>null;",
  "@/components/FeatureAnnouncements": "export default ()=>null; export const FeatureAnnouncementNewLabel=()=>null;",
  "@/components/FlexCheckoutReturn": "export const FlexCheckoutReturn=()=>null; export const flexCheckoutReturn=()=>undefined;",
  "@/lib/learnerActivityPreference": "export const learnerActivityPreference=()=> 'off';",
};
beforeAll(async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "return.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {getQueryKey} from '@trpc/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import OrgDashboard from '@/pages/OrgDashboard';
      import TeamTrainingHours from '@/pages/TeamTrainingHours';
      import TrainingHours from '@/pages/TrainingHours';
      const Screen = location.pathname === '/team/training-hours' ? TeamTrainingHours :
        location.pathname === '/training-hours' ? TrainingHours : OrgDashboard;
      const queryClient=new QueryClient({defaultOptions:{queries:{retry:false}}});
      // Simulate unchanged ordinary auth hints and both old/current org caches.
      queryClient.setQueryData(getQueryKey(trpc.auth.me),{id:1,email:'cached-a@example.test'});
      queryClient.setQueryData(getQueryKey(trpc.dashboardAuth.me),{email:'cached-a@example.test'});
      for(const orgId of [7,8]) {
        queryClient.setQueryData(getQueryKey(trpc.org.getOrgOverview,{orgId},'query'),window.returnFixture.overview('Cached A',orgId));
        queryClient.setQueryData(getQueryKey(trpc.org.listMembers,{orgId},'query'),[window.returnFixture.member('Cached A')]);
      }
      queryClient.setQueryData(getQueryKey(trpc.org.listManagedOrganizations,undefined,'query'),[{id:7,name:'Cached A organization',status:'active'}]);
      window.sharedReturnCache=queryClient;
      const client=trpc.createClient({links:createAppTrpcLinks()});
      const root=createRoot(document.getElementById('root'));
      window.unmountReturn=()=>root.unmount();
      root.render(<trpc.Provider client={client} queryClient={queryClient}><QueryClientProvider client={queryClient}><Screen/></QueryClientProvider></trpc.Provider>);` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "us-return-fixture", setup(builder) {
      builder.onResolve({ filter: /^@\// }, args => args.path in modules ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "tsx", contents: modules[args.path], resolveDir: process.cwd() }));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const css = bundle.outputFiles.find(file => file.path.endsWith(".css"))?.text ?? "";
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function fixture(run: (page: Page) => Promise<void>, target = href) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    await page.addInitScript(() => {
      const w = window as any;
      const state: any = w.returnFixture = {
        owner: "A", calls: [], holds: new Set(["usTeam.checkoutStatus"]),
        overview(owner: string, orgId: number) {
          return { orgId, orgName: owner + " owned organization", managerEmail: owner.toLowerCase() + "@example.test",
            province: "united-states", tier: "all-access", billingType: "stripe-us-12m", isPrimaryOwner: true,
            status: "active", seatsTotal: 10, seatsAssigned: 1, seatsUsedThisTerm: 1, activeThisWeek: 0,
            avgReadiness: 0, onTrackCount: 0, allowedCourseKeys: ["ca-water-treatment-t2"],
            termStart: "2026-01-01T00:00:00Z", termEnd: "2030-01-01T00:00:00Z" };
        },
        member(owner: string) {
          return { id: owner === "B" ? 80 : 70, email: owner.toLowerCase() + "-operator@example.test", name: owner + " private operator",
            status: "assigned", operatorStatus: "not_started", accuracy: null, courseKeys: [], courseKey: null };
        },
        data(path: string, input: any, owner: string) {
          const orgId = owner === "B" ? 8 : 7;
          if (path === "usTeam.checkoutStatus") return { state: "ready", orgId };
          if (path === "org.getOrgOverview") return state.overview(owner, input?.orgId ?? orgId);
          if (path === "training.managerSummary") return {
            orgId: input.orgId, usTeam: input.orgId !== 9, orgName: "Utility " + input.orgId,
            operators: ["one", "two"].map(n => ({ operatorEmail: n + "@example.test", courseKey: "ca-water-treatment-t2",
              courseName: "Water Treatment Grade T2", hasActivity: true, sessionCount: 1, activeSeconds: 2110 })),
          };
          if (path === "training.managerOperatorReport" || path === "training.mySummary") return {
            ...input, operatorName: owner + " reviewed operator", activeSeconds: 2110, sessionCount: 1,
            supervisorReview: input.orgId === 7 ? null : { supervisorReviewSeconds: 1800 },
            byActivity: [{ label: "Quiz", activityType: "quiz", activeSeconds: 2110, sessionCount: 1 }],
            attestations: [], sessions: [], byCourse: [],
          };
          if (path === "org.listManagedOrganizations") return [{ id: orgId, name: owner + " owned organization", status: "active" }];
          if (path === "org.listMembers") return [state.member(owner), {
            ...state.member(owner), name: "Manager as operator", id: 99, email: owner.toLowerCase() + "@example.test",
            courseKey: "ca-water-treatment-t2", courseKeys: ["ca-water-treatment-t2"], revokedAt: null,
          }];
          if (path === "orgIntel.getTeamReadinessSummary") return { totalQuestions: 0, topWeakTopics: [] };
          if (path === "orgIntel.getOperatorReadiness") return { operators: [{
            ...state.member(owner), name: owner + " reporting operator", memberStatus: "assigned", readinessScore: 0, totalAttempts: 0,
            examRisk: "none", daysUntilExam: null,
            recentMockScores: [], weakestTopic: null,
          }] };
          if (path === "orgIntel.getCommandCohortSummary") return { available: false, reason: "unattributed_runs" };
          if (path === "org.getAttention") return { atRisk: [], stalled: [] };
          if (path === "managedDesk.status") return { available: false };
          return null;
        },
      };
      w.fetch = (url: string, init: RequestInit = {}) => {
        const parsed = new URL(String(url), location.href);
        const paths = decodeURIComponent(parsed.pathname.split("/").pop()!).split(",");
        const payload = JSON.parse(String(init.body ?? parsed.searchParams.get("input") ?? "{}"));
        const owner = state.owner;
        return Promise.all(paths.map((path, index) => new Promise((resolve, reject) => {
          const input = payload[index]?.json;
          const value = state.data(path, input, owner);
          const call = { path, input, owner, method: init.method, url: String(url), credentials: init.credentials,
            signal: init.signal, resolve: (data = value) => resolve({ result: { data: { json: data } } }),
            reject: () => reject(new Error("Synthetic late error")) };
          state.calls.push(call);
          if (!state.holds.has(path)) call.resolve();
        }))).then(results => new Response(JSON.stringify(results), { status: 200, headers: { "Content-Type": "application/json" } }));
      };
    });
    await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url().startsWith(origin + "/")
      ? route.fulfill({ contentType: "text/html", body: html }) : route.abort());
    await page.goto(target);
    await run(page);
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}
async function calls(page: Page, path: string, count: number) {
  await expect.poll(() => page.evaluate(path => (window as any).returnFixture.calls.filter((call: any) => call.path === path).length, path)).toBe(count);
}
async function settle(page: Page, path: string, index: number, reject = false, data?: unknown) {
  await page.evaluate(({ path, index, reject, data }) => {
    const call = (window as any).returnFixture.calls.filter((call: any) => call.path === path)[index];
    reject ? call.reject() : data === undefined ? call.resolve() : call.resolve(data);
  }, { path, index, reject, data });
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
}
async function retire(page: Page, persisted: boolean, owner = "B") {
  const text = await page.evaluate(({ persisted, owner }) => {
    (window as any).returnFixture.owner = owner;
    if (persisted) window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    else window.dispatchEvent(new StorageEvent("storage", { key: "echelon.identity-change.event", newValue: "1".repeat(32) }));
    return document.getElementById("root")?.textContent;
  }, { persisted, owner });
  expect(text).toContain("Checking your team order");
  expect(text).not.toContain("owned organization");
  expect(text).not.toContain("private operator");
  expect(text).not.toContain("Team plan activated");
}
async function transportEvidence(page: Page, count: number) {
  const evidence = await page.evaluate(() => (window as any).returnFixture.calls.filter((call: any) => call.path === "usTeam.checkoutStatus")
    .map((call: any) => ({ input: call.input, method: call.method, url: call.url, credentials: call.credentials })));
  expect(evidence).toHaveLength(count);
  for (const call of evidence) {
    expect(call.input).toEqual({ sessionId: "cs_live_Synthetic" });
    expect(call.method).toBe("POST");
    expect(call.credentials).toBe("include");
    expect(call.url).not.toContain("cs_live_Synthetic");
    expect(call.url).not.toContain("input=");
  }
}

it.each([false, true].flatMap(reject => [false, true].map(persisted => ({ reject, persisted }))))(
  "retires pending A, reads B separately with unchanged URL/auth cache, and ignores late A (reject=$reject, persisted=$persisted)", async ({ reject, persisted }) => {
    await fixture(async page => {
      await calls(page, "usTeam.checkoutStatus", 1);
      await retire(page, persisted);
      await calls(page, "usTeam.checkoutStatus", 2);
      expect(await page.evaluate(() => (window as any).returnFixture.calls[0].signal.aborted)).toBe(true);
      // Settle A before B: no private queries or confirmation may be enabled.
      await settle(page, "usTeam.checkoutStatus", 0, reject);
      expect(await page.locator("#root").innerText()).toContain("Checking your team order");
      expect(await page.evaluate(() => (window as any).returnFixture.calls.some((call: any) => call.path === "org.getOrgOverview"))).toBe(false);
      await page.evaluate(() => (window as any).returnFixture.holds.add("org.getOrgOverview"));
      await settle(page, "usTeam.checkoutStatus", 1);
      await calls(page, "org.getOrgOverview", 1);
      expect(await page.locator("#root").innerText()).not.toContain("Cached A");
      expect(await page.evaluate(() => (window as any).returnFixture.calls.find((call: any) => call.path === "org.getOrgOverview").input)).toEqual({ orgId: 8 });
      await settle(page, "org.getOrgOverview", 0);
      await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
      await page.getByText("B private operator", { exact: true }).waitFor();
      expect(await page.locator("#root").innerText()).not.toContain("A private operator");
      expect(await page.locator("#root").innerText()).not.toContain("Cached A");
    expect(page.url()).toBe(href);
    await transportEvidence(page, 2);
    // Old ordinary auth data remains unchanged; it never authorizes return.
      expect(await page.evaluate(() => (window as any).sharedReturnCache.getQueryCache().getAll().find((query: any) => query.queryKey[0]?.join('.') === "auth.me").state.data.id)).toBe(1);
    });
  }, 20000);

it.each(["A", "B"])("persisted confirmed dashboard removes visible A records and requires fresh status/overview even for owner %s", async owner => {
  await fixture(async page => {
    await calls(page, "usTeam.checkoutStatus", 1);
    await settle(page, "usTeam.checkoutStatus", 0);
    await page.getByRole("heading", { name: "A owned organization", exact: true }).waitFor();
    await page.getByText("A private operator", { exact: true }).waitFor();
    await page.evaluate(() => (window as any).returnFixture.holds.add("org.getOrgOverview"));
    await retire(page, true, owner);
    await calls(page, "usTeam.checkoutStatus", 2);
    await settle(page, "usTeam.checkoutStatus", 1);
    await calls(page, "org.getOrgOverview", 2);
    // The same org's previous cache is not reusable on persisted restoration.
    expect(await page.locator("#root").innerText()).not.toContain("owned organization");
    expect(await page.locator("#root").innerText()).not.toContain("private operator");
    expect(await page.locator("#root").innerText()).not.toContain("Team plan activated");
    await settle(page, "org.getOrgOverview", 1);
    await page.getByRole("heading", { name: owner + " owned organization", exact: true }).waitFor();
    await page.getByText(owner + " private operator", { exact: true }).waitFor();
    expect(await page.locator("#root").innerText()).not.toContain("Cached A");
    await transportEvidence(page, 2);
  });
}, 22000);

it.each([false, true])("persisted confirmed A retires latch, drafts and old roster; rechecks B before fresh owned data (late roster rejects=%s)", async reject => {
  await fixture(async page => {
    await page.evaluate(() => (window as any).returnFixture.holds.add("org.listMembers"));
    await calls(page, "usTeam.checkoutStatus", 1);
    await settle(page, "usTeam.checkoutStatus", 0);
    await page.getByRole("heading", { name: "A owned organization", exact: true }).waitFor();
    await calls(page, "org.listMembers", 1);
    expect(await page.locator("#root").innerText()).toContain("Team plan activated");
    await page.getByRole("button", { name: "Assign Seat", exact: true }).click();
    await page.getByPlaceholder("e.g. Sample Learner 3").fill("A unsent draft");
    await retire(page, true);
    await calls(page, "usTeam.checkoutStatus", 2);
    expect(await page.getByPlaceholder("e.g. Sample Learner 3").count()).toBe(0);
    expect(await page.evaluate(() => (window as any).returnFixture.calls.find((call: any) => call.path === "org.listMembers").signal.aborted)).toBe(true);
    await settle(page, "org.listMembers", 0, reject);
    expect(await page.locator("#root").innerText()).toContain("Checking your team order");
    await settle(page, "usTeam.checkoutStatus", 1);
    await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
    await calls(page, "org.listMembers", 2);
    expect(await page.locator("#root").innerText()).not.toContain("A private operator");
    await settle(page, "org.listMembers", 1);
    await page.getByText("B private operator", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Assign Seat", exact: true }).click();
    expect(await page.getByPlaceholder("e.g. Sample Learner 3").inputValue()).toBe("");
    await transportEvidence(page, 2);
  });
}, 24000);

it.each([false, true])("unmount cancels status and ignores non-cooperative late completion (reject=%s)", async reject => {
  await fixture(async page => {
    await calls(page, "usTeam.checkoutStatus", 1);
    await page.evaluate(() => (window as any).unmountReturn());
    expect(await page.evaluate(() => (window as any).returnFixture.calls[0].signal.aborted)).toBe(true);
    await settle(page, "usTeam.checkoutStatus", 0, reject);
    expect(await page.locator("#root").innerText()).toBe("");
    expect(await page.evaluate(() => (window as any).returnFixture.calls.filter((call: any) => call.path === "org.getOrgOverview").length)).toBe(0);
  });
}, 12000);

it("preserves sign-in return and read-only retry for a pending historical paid order", async () => {
  await fixture(async page => {
    await calls(page, "usTeam.checkoutStatus", 1);
    await settle(page, "usTeam.checkoutStatus", 0, false, { state: "sign-in" });
    const signIn = await page.getByRole("link", { name: "Sign in as manager", exact: true }).getAttribute("href");
    expect(new URL(signIn!, origin).searchParams.get("next")).toBe("/team?session_id=cs_live_Synthetic");
    await retire(page, true);
    await calls(page, "usTeam.checkoutStatus", 2);
    await settle(page, "usTeam.checkoutStatus", 1, false, { state: "pending" });
    await page.getByRole("button", { name: "Check again", exact: true }).click();
    await calls(page, "usTeam.checkoutStatus", 3);
    await settle(page, "usTeam.checkoutStatus", 2);
    await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
    await transportEvidence(page, 3);
    expect(await page.evaluate(() => (window as any).returnFixture.calls.some((call: any) => !["GET", "POST"].includes(call.method)))).toBe(false);
  });
}, 20000);

it.each([false, true])("isolates a regular US team visit across identity and history changes (persisted=%s)", async persisted => {
  await fixture(async page => {
    await page.getByText("A private operator", { exact: true }).waitFor();
    const study = page.getByRole("link", { name: "Study CA T2 Treatment" });
    expect(await study.getAttribute("href")).toBe("/us/practice/ca-water-treatment-t2?country=US");
    expect(await page.locator('a[href="/teams"]').count()).toBe(0);
    expect(await page.getByRole("link", { name: "Request additional seats" }).getAttribute("href")).toContain("mailto:");
    await page.getByRole("button", { name: "Assign Seat", exact: true }).click();
    await page.getByPlaceholder("e.g. Sample Learner 3").fill("A unsent draft");
    const immediate = await page.evaluate(persisted => {
      const state = (window as any).returnFixture;
      state.owner = "B";
      state.holds.add("org.getOrgOverview");
      if (persisted) window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      else window.dispatchEvent(new StorageEvent("storage", { key: "echelon.identity-change.event", newValue: "1".repeat(32) }));
      return document.body.innerText;
    }, persisted);
    expect(immediate).not.toContain("A private operator");
    expect(await page.getByPlaceholder("e.g. Sample Learner 3").count()).toBe(0);
    await calls(page, "org.getOrgOverview", 2);
    await settle(page, "org.getOrgOverview", 1);
    await page.getByText("B private operator", { exact: true }).waitFor();
    await calls(page, "usTeam.checkoutStatus", 0);
    expect(await page.locator("#root").innerText()).not.toContain("A private operator");
  }, origin + "/team");
}, 20000);

it.each([7, 9])("preserves the selected team and local training context for organization %i", async orgId => {
  await fixture(async page => {
    await page.getByText("A reviewed operator", { exact: true }).waitFor();
    expect(await page.getByText("Utility " + orgId, { exact: true }).count()).toBe(1);
    const record = page.locator(".report-card");
    expect(await record.innerText()).toContain("0.59 h");
    if (orgId === 7) {
      expect(await record.innerText()).not.toMatch(/Ontario|Supervisor-review|ORO/);
      expect(await page.getByRole("combobox").count()).toBe(0);
    } else {
      expect(await record.innerText()).toContain("Ontario");
      expect(await page.getByRole("combobox").count()).toBe(1);
    }
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: /two@example.test/ }).click();
    await calls(page, "training.managerOperatorReport", 2);
    await page.getByText("A reviewed operator", { exact: true }).waitFor();
    expect(await page.getByRole("checkbox").isChecked()).toBe(false);
    const inputs = await page.evaluate(() => (window as any).returnFixture.calls
      .filter((c: any) => c.path.startsWith("training.")).map((c: any) => c.input));
    expect(inputs).toHaveLength(3);
    for (const input of inputs) expect(input.orgId).toBe(orgId);
    expect(inputs[2].operatorEmail).toBe("two@example.test");
  }, origin + "/team/training-hours?orgId=" + orgId);
}, 18000);

it("keeps Ontario-specific review time out of the US operator's personal study record", async () => {
  await fixture(async page => {
    await page.getByRole("heading", { name: "My Training Hours" }).waitFor();
    const text = await page.locator("main").innerText();
    expect(text).toContain("0.59 h");
    expect(text).not.toMatch(/Ontario|Supervisor-review|quarter-hour floor/);
    expect(text).toContain("state’s rules");
  }, origin + "/training-hours");
});

it("blocks stale portal redirects and exports when the signed-in manager changes", async () => {
  await fixture(async page => {
    await page.getByText("A private operator", { exact: true }).waitFor();
    const billing = "stripe.createBillingPortalSession";
    const csv = "orgIntel.exportTeamCSV";
    await page.evaluate(({ billing, csv }) => {
      const state = (window as any).returnFixture;
      state.holds.add(billing);
      state.holds.add(csv);
      state.downloads = [];
      HTMLAnchorElement.prototype.click = function () { state.downloads.push(this.download); };
    }, { billing, csv });
    await page.getByRole("button", { name: "Manage Billing" }).click();
    await calls(page, billing, 1);
    await page.getByRole("button", { name: "Reports and outcomes" }).click();
    await page.getByText(/Command Centre team scores are unavailable/).waitFor();
    await page.getByRole("button", { name: "Export CSV", exact: true }).click();
    await calls(page, csv, 1);
    await page.evaluate(() => {
      (window as any).returnFixture.owner = "B";
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
    });
    await page.getByText("B private operator", { exact: true }).waitFor();
    await settle(page, csv, 0, false, { csv: "private", orgName: "Manager A" });
    await settle(page, billing, 0, false, { url: "#private-portal-a" });
    expect(page.url()).toBe(origin + "/team");
    expect(await page.evaluate(() => (window as any).returnFixture.downloads)).toEqual([]);
    await page.getByRole("button", { name: "Manage Billing" }).click();
    await calls(page, billing, 2);
    await settle(page, billing, 1, false, { url: "#private-portal-b" });
    expect(page.url()).toBe(origin + "/team#private-portal-b");
  }, origin + "/team");
}, 18000);

it("shares the reminder lock and sent state between the roster and reports", async () => {
  await fixture(async page => {
    const method = "orgIntel.sendOperatorReminder";
    await page.getByText("A private operator", { exact: true }).waitFor();
    await page.evaluate(path => (window as any).returnFixture.holds.add(path), method);
    await page.getByText("Study details", { exact: true }).first().click();
    await page.getByRole("button", { name: "Send study reminder" }).click();
    await calls(page, method, 1);
    await page.getByRole("button", { name: "Reports and outcomes" }).click();
    expect(await page.getByRole("button", { name: "Remind Inactive" }).isDisabled()).toBe(true);
    await settle(page, method, 0, false, { email: "a-operator@example.test" });
    await page.getByRole("button", { name: "Operators and access" }).click();
    await page.getByText("Study details", { exact: true }).first().click();
    expect(await page.getByRole("button", { name: "Reminder sent" }).isDisabled()).toBe(true);
  }, origin + "/team");
}, 18000);
