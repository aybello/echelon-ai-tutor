import { simulateTabReturn } from "../../../e2e/fixtures/visibility";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { parse } from "cookie";
import {
  ECHELON_SESSION_COOKIE, issueVerifiedEmailSessionCookie, readVerifiedEmailFromRequest,
} from "../../../server/_core/emailSession";
import { planFlexBulkOnboarding, type FlexBulkRowInput } from "../../../server/teams/flexBulkOnboardingService";

// Only the session codec and pure planner run on the server side of this fixture.
vi.mock("../../../server/_core/env", () => ({ ENV: { cookieSecret: "synthetic-manager-browser-test-only", isProduction: true } }));
vi.mock("../../../server/_core/access", () => ({ normalizeEmail: (email: string) => email.trim().toLowerCase() }));
vi.mock("../../../server/db", () => ({ getDb: () => { throw new Error("No database in this fixture"); } }));
vi.mock("../../../server/email", () => ({ sendCoursePassInvitationEmail: () => { throw new Error("No delivery in this fixture"); } }));

// Real mounted dashboard, React effects, tRPC providers, QueryClient and exact
// application POST adapter. Only unrelated panels and the HTTP boundary are
// substituted. Synthetic replies deliberately settle after abort. No app server.
let browser: Browser;
let html: string;
const origin = "https://echelonpass.com";
const href = origin + "/team?session_id=cs_live_Synthetic";
const billingPath = "stripe.createBillingPortalSession";
const assignmentPath = "org.assignSeat";
const portalHref = (owner: string) => href + "#synthetic-billing-" + owner;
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
    bundle: true, minifyWhitespace: true, minifyIdentifiers: true, write: false, format: "iife", jsx: "automatic", outfile: "return.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {getQueryKey} from '@trpc/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import OrgDashboard from '@/pages/OrgDashboard';
      import {FlexLicencePanel} from './client/src/components/FlexLicencePanel';
      import {Toaster,toast} from 'sonner';
      import TeamTrainingHours from '@/pages/TeamTrainingHours';
      import TrainingHours from '@/pages/TrainingHours';
      const Screen = location.pathname === '/__flex' ? () => <FlexLicencePanel orgId={7}/> :
        location.pathname === '/team/training-hours' ? TeamTrainingHours :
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
      // The real global notification sink must survive complete route unmount.
      createRoot(document.getElementById('notifications')).render(<><span data-testid="notifications-mounted">Independent notifications</span><Toaster duration={Infinity}/></>);
      window.returnToastHistory=()=>toast.getHistory().map(item=>({title:item.title,type:item.type}));
      let root;
      const mountReturn=()=>{
        root=createRoot(document.getElementById('root'));
        root.render(<trpc.Provider client={client} queryClient={queryClient}><QueryClientProvider client={queryClient}><Screen/></QueryClientProvider></trpc.Provider>);
      };
      window.unmountReturn=()=>root.unmount();
      window.mountReturn=mountReturn;
      mountReturn();` },
    alias: {
      "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared",
      // Use Lucide's single-file distribution instead of resolving each icon in the barrel.
      "lucide-react": createRequire(import.meta.url).resolve("lucide-react"),
    },
    plugins: [{ name: "us-return-fixture", setup(builder) {
      builder.onResolve({ filter: /^@\// }, args => args.path in modules ? { path: args.path, namespace: "fixture" } : undefined);
      builder.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({ loader: "tsx", contents: modules[args.path], resolveDir: process.cwd() }));
    } }],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const css = bundle.outputFiles.find(file => file.path.endsWith(".css"))?.text ?? "";
  html = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><div id="root"></div><div id="notifications"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  // Default to the Chromium revision installed by Playwright in the Quality Gate.
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH ||
    (!process.env.CI && !existsSync(chromium.executablePath()) && existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

const canada = "https://echeloninstitute.ca";
type Manager = "A" | "B";
async function signManager(page: Page, owner: Manager) {
  let token = "";
  const response = {
    cookie(name: string, value: string) {
      if (name === ECHELON_SESSION_COOKIE) token = value;
    },
  };
  await issueVerifiedEmailSessionCookie(response as Parameters<typeof issueVerifiedEmailSessionCookie>[0],
    owner.toLowerCase() + "@example.test");
  await page.context().addCookies([{
    name: ECHELON_SESSION_COOKIE, value: token, url: canada + "/", httpOnly: true, secure: true, sameSite: "Lax",
  }]);
}

async function fixture(run: (page: Page) => Promise<void>, target = href, signed?: Manager, multi = false) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    if (signed) await signManager(page, signed);
    if (target === canada + "/__flex") {
      await page.exposeFunction("flexPreview", (rows: FlexBulkRowInput[]) =>
        planFlexBulkOnboarding(rows, [1, 2, 3].map(id => ({
          id, courseKey: "class1-water", status: "unused", activationDeadline: new Date("2030-01-01"),
        })) as Parameters<typeof planFlexBulkOnboarding>[1], new Date("2026-01-01")).preview);
    }
    await page.addInitScript(({ signed, multi }) => {
      const w = window as any;
      const request = window.fetch.bind(window);
      const state: any = w.returnFixture = {
        owner: "A", calls: [], holds: new Set(["usTeam.checkoutStatus"]),
        overview(owner: string, orgId: number) {
          const canadian = location.hostname === "echeloninstitute.ca";
          return { orgId, orgName: owner + " owned organization", managerEmail: owner.toLowerCase() + "@example.test",
            province: canadian ? "ontario" : "united-states", tier: "all-access", billingType: canadian ? "stripe" : "stripe-us-12m", isPrimaryOwner: true,
            status: "active", seatsTotal: 10, seatsAssigned: 1, seatsUsedThisTerm: 1, activeThisWeek: 0,
            avgReadiness: 0, onTrackCount: 0, allowedCourseKeys: canadian ? ["class1-water", "class2-water"] : ["ca-water-treatment-t2"],
            termStart: "2026-01-01T00:00:00Z", termEnd: "2030-01-01T00:00:00Z" };
        },
        member(owner: string) {
          return { id: owner === "B" ? 80 : 70, email: owner.toLowerCase() + "-operator@example.test", name: owner + " private operator",
            status: "assigned", operatorStatus: "not_started", accuracy: null, courseKeys: [], courseKey: null };
        },
        data(path: string, input: any, owner: string) {
          if (multi) {
            if (path === "org.listManagedOrganizations") return [
              { id: 7, name: "A owned organization", status: "active" },
              { id: 8, name: "Second organization", status: "active" },
            ];
            if (input?.orgId === 8) {
              if (path === "org.getOrgOverview") return { ...state.overview("A", 8), isPrimaryOwner: false, orgName: "Second organization" };
              if (path === "org.listMembers") return [state.member("B")];
            }
          }
          const orgId = owner === "B" ? 8 : 7;
          if (path === "usTeam.checkoutStatus") return { state: "ready", orgId };
          if (path === "teamFlex.listLicences") return [1, 2, 3].map(id => ({
            id, courseKey: "class1-water", termMonths: 3, status: "unused", activationDeadline: "2030-01-01",
          }));
          if (path === "org.getOrgOverview") return state.overview(owner, input?.orgId ?? orgId);
          if (path === "training.managerSummary") return {
            orgId: input.orgId, usTeam: input.orgId !== 9, orgName: "Utility " + input.orgId,
            operators: ["one", "two"].map(n => ({ operatorEmail: n + "@example.test", courseKey: "ca-water-treatment-t2",
              courseName: "Water Treatment Grade T2", hasActivity: true, sessionCount: 1, activeSeconds: 2110 })),
          };
          if (path === "training.managerOperatorReport" || path === "training.mySummary") return {
            ...input, reviewVersion: "b".repeat(64), operatorName: owner + " reviewed operator", activeSeconds: 2110, sessionCount: 1,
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
      w.fetch = async (url: string, init: RequestInit = {}) => {
        const parsed = new URL(String(url), location.href);
        const paths = decodeURIComponent(parsed.pathname.split("/").pop()!).split(",");
        const payload = JSON.parse(String(init.body ?? parsed.searchParams.get("input") ?? "{}"));
        // The signed variant uses the actual request cookie, never the page's
        // mock owner. Latch its identity at dispatch even if the cookie changes.
        const owner = signed ? await (await request(url, { ...init, signal: undefined })).text() : state.owner;
        if (signed && owner !== "A" && owner !== "B") throw new Error("Invalid synthetic session");
        return Promise.all(paths.map((path, index) => new Promise((resolve, reject) => {
          const input = payload[index]?.json;
          const value = state.data(path, input, owner);
          const call = { path, input, owner, method: init.method, url: String(url), credentials: init.credentials,
            signal: init.signal, resolve: (data = value) => resolve({ result: { data: { json: data } } }),
            reject: () => reject(new Error("Synthetic late error")) };
          state.calls.push(call);
          if (path === "teamFlex.previewBulkOnboarding") void w.flexPreview(input.rows).then(call.resolve, call.reject);
          else if (!state.holds.has(path)) call.resolve();
        }))).then(results => new Response(JSON.stringify(results), { status: 200, headers: { "Content-Type": "application/json" } }));
      };
    }, { signed: !!signed, multi });
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== new URL(target).origin) return route.abort();
      if (request.isNavigationRequest()) return route.fulfill({ contentType: "text/html", body: html });
      if (!signed || !url.pathname.startsWith("/api/trpc/")) return route.abort();
      const cookies = parse((await request.headerValue("cookie")) ?? "");
      const email = await readVerifiedEmailFromRequest({ cookies } as Parameters<typeof readVerifiedEmailFromRequest>[0]);
      const actor = email === "a@example.test" ? "A" : email === "b@example.test" ? "B" : "";
      return route.fulfill({ status: actor ? 200 : 401, contentType: "text/plain", body: actor });
    });
    await page.goto(target);
    await run(page);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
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

type Retirement = "identity-hint" | "persisted-pageshow" | "complete-unmount";
const retirements: Retirement[] = ["identity-hint", "persisted-pageshow", "complete-unmount"];
async function confirmA(page: Page) {
  await calls(page, "usTeam.checkoutStatus", 1);
  await settle(page, "usTeam.checkoutStatus", 0);
  await page.getByRole("heading", { name: "A owned organization", exact: true }).waitFor();
  await page.getByText("A private operator", { exact: true }).waitFor();
  await page.getByTestId("notifications-mounted").waitFor();
}
async function freshB(page: Page, retirement: Retirement) {
  if (retirement === "complete-unmount") {
    await page.evaluate(() => {
      (window as any).returnFixture.owner = "B";
      (window as any).unmountReturn();
    });
    expect(await page.locator("#root").innerText()).toBe("");
    expect(await page.getByTestId("notifications-mounted").count()).toBe(1);
    expect(await page.evaluate(() => (window as any).returnToastHistory())).toEqual([]);
    await page.evaluate(() => (window as any).mountReturn());
  } else {
    await retire(page, retirement === "persisted-pageshow");
  }
  await calls(page, "usTeam.checkoutStatus", 2);
  expect(await page.locator("#root").innerText()).toContain("Checking your team order");
  await settle(page, "usTeam.checkoutStatus", 1);
  await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
  await page.getByText("B private operator", { exact: true }).waitFor();
  expect(await page.locator("#root").innerText()).not.toContain("A private operator");
  expect(await page.locator("#root").innerText()).not.toContain("Cached A");
  await transportEvidence(page, 2);
}
async function mutationEvidence(page: Page, path: string, count: number) {
  await calls(page, path, count);
  const evidence = await page.evaluate(path => (window as any).returnFixture.calls.filter((call: any) => call.path === path)
    .map((call: any) => ({ owner: call.owner, input: call.input, method: call.method, credentials: call.credentials })), path);
  expect(evidence).toHaveLength(count);
  for (const call of evidence) {
    expect(call.method).toBe("POST");
    expect(call.credentials).toBe("include");
  }
  return evidence;
}
function navigationRequests(page: Page) {
  const requests: string[] = [];
  page.on("request", request => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) requests.push(request.url());
  });
  return requests;
}
async function noGlobalDisclosure(page: Page, requests: string[], expectedToasts: unknown[] = []) {
  // History catches a toast even if it was immediately dismissed or rendered
  // outside the retired dashboard. The mounted independent Toaster is also real.
  expect(await page.evaluate(() => (window as any).returnToastHistory())).toEqual(expectedToasts);
  expect(await page.getByTestId("notifications-mounted").count()).toBe(1);
  expect(await page.locator('#notifications section[aria-live="polite"]').count()).toBe(1);
  expect(await page.locator("#notifications").textContent()).not.toContain("a-late-assignment@example.test");
  expect(await page.locator("body").textContent()).not.toContain("A private operator");
  expect(page.url()).toBe(href);
  expect(requests).toEqual([]);
}
async function dispatchAssignment(page: Page, owner: string) {
  await page.getByRole("button", { name: "Assign Seat", exact: true }).click();
  await page.getByPlaceholder("Operator work email").fill(owner.toLowerCase() + "-late-assignment@example.test");
  await page.getByPlaceholder("e.g. Sample Learner 3").fill(owner + " dispatched operator");
  await page.locator("#assign-course-ca-water-treatment-t2").click();
  await page.getByRole("button", { name: "Add Operator", exact: true }).click();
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

it.each(retirements.flatMap(retirement => [false, true].map(reject => ({ retirement, reject }))))(
  "suppresses dispatched A billing completion after $retirement with fresh B already mounted (reject=$reject)", async ({ retirement, reject }) => {
    await fixture(async page => {
      await confirmA(page);
      await page.evaluate(path => (window as any).returnFixture.holds.add(path), billingPath);
      const requests = navigationRequests(page);
      await page.getByRole("button", { name: "Manage Billing", exact: true }).click();
      expect(await mutationEvidence(page, billingPath, 1)).toEqual([
        { owner: "A", input: { scope: "team", orgId: 7 }, method: "POST", credentials: "include" },
      ]);
      await page.getByRole("button", { name: "Opening...", exact: true }).waitFor();
      // Resolve only after B has passed its own status and private roster reads.
      await freshB(page, retirement);
      await noGlobalDisclosure(page, requests);
      // The synthetic fetch ignores abort and retains the dispatched mutation.
      await settle(page, billingPath, 0, reject, { url: portalHref("A") });
      await noGlobalDisclosure(page, requests);
      await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
      await page.getByText("B private operator", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Manage Billing", exact: true }).waitFor();
      expect(await mutationEvidence(page, billingPath, 1)).toEqual([
        { owner: "A", input: { scope: "team", orgId: 7 }, method: "POST", credentials: "include" },
      ]);
    });
  }, 24000);

it("current B billing success still navigates to its safe same-origin synthetic portal", async () => {
  await fixture(async page => {
    await confirmA(page);
    await freshB(page, "identity-hint");
    await page.evaluate(path => (window as any).returnFixture.holds.add(path), billingPath);
    const requests = navigationRequests(page);
    await page.getByRole("button", { name: "Manage Billing", exact: true }).click();
    expect(await mutationEvidence(page, billingPath, 1)).toEqual([
      { owner: "B", input: { scope: "team", orgId: 8 }, method: "POST", credentials: "include" },
    ]);
    // Actual location assignment changes the fragment without a document reload,
    // external portal request, or a replacement for the browser navigation sink.
    await page.evaluate(({ path, url }) => {
      (window as any).returnFixture.calls.find((call: any) => call.path === path).resolve({ url });
    }, { path: billingPath, url: portalHref("B") });
    await page.waitForURL(portalHref("B"));
    expect(page.url()).toBe(portalHref("B"));
    await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
    expect(await page.evaluate(() => (window as any).returnToastHistory())).toEqual([]);
    expect(requests).toEqual([]);
  });
}, 20000);

it.each([false, true])("old A assignment completion cannot disclose through independent real Sonner after fresh B (reject=%s)", async reject => {
  await fixture(async page => {
    await confirmA(page);
    await page.evaluate(path => (window as any).returnFixture.holds.add(path), assignmentPath);
    const requests = navigationRequests(page);
    await dispatchAssignment(page, "A");
    const evidence = await mutationEvidence(page, assignmentPath, 1);
    expect(evidence[0]).toMatchObject({ owner: "A", input: { orgId: 7, email: "a-late-assignment@example.test", name: "A dispatched operator", courseKeys: ["ca-water-treatment-t2"] } });
    await page.getByRole("button", { name: "Adding...", exact: true }).waitFor();
    await freshB(page, "persisted-pageshow");
    expect(await page.getByRole("dialog").count()).toBe(0);
    await noGlobalDisclosure(page, requests);
    const callsBefore = await page.evaluate(() => (window as any).returnFixture.calls.length);
    await settle(page, assignmentPath, 0, reject, { email: "a-late-assignment@example.test", enrollment: { status: "sent" } });
    await noGlobalDisclosure(page, requests);
    expect(await page.evaluate(() => (window as any).returnFixture.calls.length)).toBe(callsBefore);
    await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
    await page.getByText("B private operator", { exact: true }).waitFor();

    // A fresh B mutation proves the actual hook and global notification sink
    // still complete normally; suppressing all toasts cannot satisfy this case.
    await dispatchAssignment(page, "B");
    const currentEvidence = await mutationEvidence(page, assignmentPath, 2);
    expect(currentEvidence[1]).toMatchObject({ owner: "B", input: { orgId: 8, email: "b-late-assignment@example.test" } });
    await settle(page, assignmentPath, 1, false, { email: "b-late-assignment@example.test", enrollment: { status: "sent" } });
    await page.locator("#notifications").getByText("Seat assigned to b-late-assignment@example.test; enrollment email sent", { exact: true }).waitFor();
    const currentToast = [{ type: "success", title: "Seat assigned to b-late-assignment@example.test; enrollment email sent" }];
    await noGlobalDisclosure(page, requests, currentToast);
    expect(await page.getByRole("dialog").count()).toBe(0);
  });
}, 24000);

it("keeps an incomplete single-seat assignment in the form without dispatching it", async () => {
  await fixture(async page => {
    await confirmA(page);
    await page.getByRole("button", { name: "Assign Seat", exact: true }).click();
    await page.getByPlaceholder("Operator work email").fill("no-course@example.test");
    await page.getByRole("button", { name: "Add Operator", exact: true }).click();
    await page.locator("#notifications").getByText("Select at least one course before assigning this operator.").waitFor();
    expect(await page.getByPlaceholder("Operator work email").inputValue()).toBe("no-course@example.test");
    await calls(page, assignmentPath, 0);
  });
}, 16000);

it("retires a Canadian assignment draft on identity change and binds the next to its verified manager and team", async () => {
  await fixture(async page => {
    await page.getByRole("button", { name: "Assign Seat", exact: true }).click();
    const email = page.getByPlaceholder("Operator work email");
    await email.fill("first@example.test");
    await page.locator("#assign-course-class1-water").click();
    await page.evaluate(() => {
      (window as any).returnFixture.owner = "B";
      window.dispatchEvent(new StorageEvent("storage", { key: "echelon.identity-change.event", newValue: "1".repeat(32) }));
    });
    await page.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
    expect(await page.getByRole("dialog").count()).toBe(0);
    await page.getByRole("button", { name: "Assign Seat", exact: true }).click();
    expect(await email.inputValue()).toBe("");
    expect(await page.locator("#assign-course-class1-water").isChecked()).toBe(false);
    await email.fill("second@example.test");
    await page.locator("#assign-course-class2-water").click();
    await page.evaluate(path => (window as any).returnFixture.holds.add(path), assignmentPath);
    await page.getByRole("button", { name: "Add Operator", exact: true }).click();
    const writes = await mutationEvidence(page, assignmentPath, 1);
    expect(writes[0]).toMatchObject({ owner: "B", input: {
      orgId: 8, expectedActorEmail: "b@example.test", email: "second@example.test", courseKeys: ["class2-water"],
    } });
    await settle(page, assignmentPath, 0, false, { email: "second@example.test", enrollment: { status: "sent" } });
    await page.getByRole("dialog").waitFor({ state: "detached" });
  }, "https://echeloninstitute.ca/team");
}, 20000);

it("keeps an unconfirmed course edit, locks it while saving and retries exactly the selected courses", async () => {
  await fixture(async page => {
    const path = "org.updateSeatCourse";
    await page.evaluate(path => (window as any).returnFixture.holds.add(path), path);
    const edit = page.getByRole("button", { name: "Edit courses for A private operator" });
    await edit.click();
    const save = page.getByRole("button", { name: "Save", exact: true });
    const checks = page.getByRole("row").filter({ has: save }).getByRole("checkbox");
    await checks.nth(0).click();
    await checks.nth(1).click();
    await save.click();
    const first = await mutationEvidence(page, path, 1);
    expect(first[0].input).toMatchObject({ orgId: 7, expectedActorEmail: "a@example.test", courseKeys: ["class1-water", "class2-water"] });
    expect(await page.getByRole("button", { name: "Saving…" }).isDisabled()).toBe(true);
    await settle(page, path, 0, true);
    await save.waitFor();
    expect(await checks.nth(0).isChecked()).toBe(true);
    expect(await checks.nth(1).isChecked()).toBe(true);
    await save.click();
    const retry = await mutationEvidence(page, path, 2);
    expect(retry[1].input).toEqual(first[0].input);
    await settle(page, path, 1, false, { success: true });
    await edit.waitFor();
  }, "https://echeloninstitute.ca/team");
}, 20000);

it.each(["/training-hours", "/team/training-hours?orgId=9"])("recovery keeps invalid dates editable on %s", async path => {
  await fixture(async page => {
    const dates = page.locator('input[type="date"]');
    await dates.last().waitFor();
    const end = await dates.last().inputValue();
    await dates.last().fill("2000-01-01");
    await page.getByText("Choose an end date on or after the start date.").waitFor();
    expect(await dates.count()).toBe(2);
    expect(await page.locator("main").innerText()).not.toMatch(/verify your email|manager verification/i);
    await dates.last().fill(end);
    await page.getByText("0.59 h", { exact: true }).first().waitFor();
    expect(await dates.last().inputValue()).toBe(end);
  }, origin + path);
}, 18000);

it("isolates two signed Canadian manager contexts through a late assignment and account change", async () => {
  const email = (page: Page) => page.getByPlaceholder("Operator work email");
  const name = (page: Page) => page.getByPlaceholder("e.g. Sample Learner 3");
  const firstCourse = (page: Page) => page.locator("#assign-course-class1-water");
  const nextCourse = (page: Page) => page.locator("#assign-course-class2-water");
  const open = (page: Page) => page.getByRole("button", { name: "Assign Seat", exact: true }).click();
  const submit = (page: Page) => page.getByRole("button", { name: "Add Operator", exact: true }).click();
  const noRetiredData = async (page: Page) => {
    const visibleAndStored = await page.evaluate(() => JSON.stringify({
      text: document.body.innerText,
      controls: Array.from(document.querySelectorAll<HTMLInputElement>("input,textarea,select"),
        el => [el.value, el.getAttribute("aria-label"), el.title]),
      local: { ...localStorage }, session: { ...sessionStorage },
      notifications: (window as any).returnToastHistory(),
    }));
    expect(visibleAndStored).not.toMatch(/a@example\.test|a-operator@example\.test|A owned organization|A private operator|Retired Candidate|retired-seat@example\.test|Cached A/);
  };
  // Each fixture creates its own browser context and cookie jar.
  await fixture(async first => {
    await fixture(async other => {
      expect(first.context()).not.toBe(other.context());
      for (const [page, owner] of [[first, "A"], [other, "B"]] as const) {
        await page.getByRole("heading", { name: owner + " owned organization", exact: true }).waitFor();
        await page.getByText(owner + " private operator", { exact: true }).waitFor();
        expect(await page.evaluate(() => document.cookie)).not.toContain(ECHELON_SESSION_COOKIE);
        await page.evaluate(path => { (window as any).returnFixture.holds.add(path); }, assignmentPath);
        await open(page);
      }
      await email(other).fill("independent-seat@example.test");
      await nextCourse(other).click();
      await email(first).fill("retired-seat@example.test");
      await name(first).fill("Retired Candidate");
      await firstCourse(first).click();
      await submit(first);
      expect((await mutationEvidence(first, assignmentPath, 1))[0]).toMatchObject({
        owner: "A", input: { orgId: 7, expectedActorEmail: "a@example.test",
          email: "retired-seat@example.test", courseKeys: ["class1-water"] },
      });

      // Change only the first cookie jar. A second tab in that context emits
      // an actual cross-tab storage event while the A response remains held.
      const signIn = await first.context().newPage();
      try {
        await signIn.route("**/*", route => route.request().url() === canada + "/__sign-in"
          ? route.fulfill({ contentType: "text/html", body: "<title>Synthetic sign-in</title>" }) : route.abort());
        await signIn.goto(canada + "/__sign-in");
        await signManager(signIn, "B");
        await signIn.evaluate(() => localStorage.setItem("echelon.identity-change.event", "c".repeat(32)));
        await first.getByRole("heading", { name: "B owned organization", exact: true }).waitFor();
        await first.getByText("B private operator", { exact: true }).waitFor();
      } finally { await signIn.close(); }

      await noRetiredData(first);
      await open(first);
      expect(await email(first).inputValue()).toBe("");
      expect(await name(first).inputValue()).toBe("");
      expect(await firstCourse(first).isChecked()).toBe(false);
      await settle(first, assignmentPath, 0, false, { email: "retired-seat@example.test", enrollment: { status: "sent" } });
      await noRetiredData(first);
      await noRetiredData(other);
      expect(await other.evaluate(() => localStorage.getItem("echelon.identity-change.event"))).toBeNull();
      expect(await email(first).inputValue()).toBe("");
      expect(await email(other).inputValue()).toBe("independent-seat@example.test");
      expect(await nextCourse(other).isChecked()).toBe(true);
      expect(await firstCourse(other).isChecked()).toBe(false);
      await calls(other, assignmentPath, 0);

      // Each signed B context remains usable and can only submit its own draft.
      await email(first).fill("fresh-seat@example.test");
      await nextCourse(first).click();
      for (const [page, recipient, count] of [[first, "fresh-seat@example.test", 2], [other, "independent-seat@example.test", 1]] as const) {
        await submit(page);
        expect((await mutationEvidence(page, assignmentPath, count)).at(-1)).toMatchObject({
          owner: "B", input: { orgId: 8, expectedActorEmail: "b@example.test", email: recipient, courseKeys: ["class2-water"] },
        });
        await settle(page, assignmentPath, count - 1, false, { email: recipient, enrollment: { status: "sent" } });
        await page.getByRole("dialog").waitFor({ state: "detached" });
        await noRetiredData(page);
      }
    }, canada + "/team", "B");
  }, canada + "/team", "A");
}, 40000);

it("blocks stale Flex sends after a header-only paste, malformed address and duplicate replacement", async () => {
  await fixture(async page => {
    await page.getByRole("button", { name: "Bulk onboard", exact: true }).click();
    const dialog = page.getByRole("dialog");
    const validate = dialog.getByRole("button", { name: "Validate cohort", exact: true });
    const send = dialog.getByRole("button", { name: /^Send \d+ invitations$/ });
    const paste = async (rows: string) => {
      await dialog.locator("textarea").fill(rows);
      expect(await send.isDisabled()).toBe(true);
      await dialog.getByRole("button", { name: "Import pasted rows" }).click();
    };
    await paste("prior@example.test,class1-water");
    await validate.click();
    await dialog.getByText("1 rows ready", { exact: true }).waitFor();
    expect(await send.isEnabled()).toBe(true);
    await paste("Operator Email,Course");
    expect(await send.isDisabled()).toBe(true);
    expect(await validate.isDisabled()).toBe(true);
    expect(await dialog.locator('input[type="email"]').count()).toBe(0);

    const recipients = ["email-first@example.test", "broken-address", "EMAIL-FIRST@example.test"];
    await paste(["Email,Course", ...recipients.map(email => email + ",class1-water")].join("\n"));
    await validate.click();
    await dialog.getByText("Enter a valid operator email.", { exact: true }).waitFor();
    await dialog.getByText("This operator and course appear more than once in the cohort.", { exact: true }).waitFor();
    expect(await send.isDisabled()).toBe(true);
    const previews = await mutationEvidence(page, "teamFlex.previewBulkOnboarding", 2);
    expect(previews[1].input.rows.map((row: FlexBulkRowInput) => row.operatorEmail)).toEqual(recipients);
    expect(await dialog.locator('input[type="email"]').evaluateAll(inputs => inputs.map(el => (el as HTMLInputElement).value)))
      .toEqual(recipients);
    await calls(page, "teamFlex.bulkInviteLicences", 0);
  }, canada + "/__flex");
}, 20000);

async function returnToPrivateForm(page: Page, path: string) {
  const target = page.url();
  await page.goto("about:blank");
  await page.goBack();
  expect(page.url()).toBe(target);
  await page.goForward();
  expect(page.url()).toBe("about:blank");
  await page.goBack();
  expect(page.url()).toBe(target);
  await calls(page, path, 0);
}

it("distinguishes an invalid signature and denied access from transport failures", async () => {
  await fixture(async page => {
    const name = page.getByLabel("Your full name");
    const checked = page.getByRole("checkbox");
    const sign = page.getByRole("button", { name: "Sign and freeze this record" });
    const alert = page.locator(".attest-form [role=alert]");
    await name.fill(" x ");
    await checked.check();
    expect(await sign.isDisabled()).toBe(true);
    expect(await alert.innerText()).toContain("Your full name must be between 2 and 200 characters");
    await calls(page, "training.attest", 0);
    await name.fill("Fixture Supervisor");
    await checked.check();
    await page.evaluate(() => {
      const request = window.fetch;
      window.fetch = (url, init) => String(url).includes("training.attest")
        ? Promise.resolve(Response.json([{ error: { json: { code: -32003, message: "Forbidden",
          data: { code: "FORBIDDEN", httpStatus: 403, path: "training.attest" } } } }], { status: 403 }))
        : request(url, init);
    });
    await sign.click();
    await alert.waitFor();
    expect(await alert.innerText()).toContain("Check your team access");
    expect(await checked.isChecked()).toBe(false);
    expect(await page.getByRole("button", { name: "Retry signature" }).count()).toBe(0);
  }, canada + "/team/training-hours?orgId=9");
}, 18000);

it.each([7, 9])("keeps the same signature on retry after a lost response in team %i", async orgId => {
  const path = "training.attest";
  await fixture(async page => {
    const name = page.getByLabel("Your full name");
    await name.fill("Fixture Supervisor");
    const checked = page.getByRole("checkbox");
    await checked.check();
    await page.evaluate(path => { (window as any).returnFixture.holds.add(path); }, path);
    const sign = page.getByRole("button", { name: "Sign and freeze this record" });
    await sign.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await calls(page, path, 1);
    const [original] = await mutationEvidence(page, path, 1);
    expect(original.input).toMatchObject({ orgId, signedByName: "Fixture Supervisor", reviewVersion: "b".repeat(64) });
    expect(original.input.requestId).toMatch(/^[0-9a-f-]{36}$/);
    await simulateTabReturn(page);
    await calls(page, path, 1);
    await page.context().setOffline(true);
    await settle(page, path, 0, true);
    const alert = page.locator(".attest-form [role=alert]");
    await alert.waitFor();
    expect(await alert.innerText()).toContain("could not confirm");
    expect(await name.inputValue()).toBe("Fixture Supervisor");
    expect(await checked.isChecked()).toBe(true);
    await page.context().setOffline(false);
    await page.getByRole("button", { name: "Retry signature" }).click();
    await calls(page, path, 2);
    expect((await mutationEvidence(page, path, 2))[1].input).toEqual(original.input);
    await settle(page, path, 1, false, { reportId: original.input.requestId });
    await expect.poll(() => checked.isChecked()).toBe(false);
    expect(await alert.count()).toBe(0);
    await calls(page, path, 2);
    await page.reload();
    await name.waitFor();
    await returnToPrivateForm(page, path);
    await name.waitFor();
    expect(await checked.isChecked()).toBe(false);
    expect(await name.inputValue()).toBe("");
    await calls(page, path, 0);
  }, (orgId === 9 ? canada : origin) + "/team/training-hours?orgId=" + orgId);
});

it("requires fresh inventory after a dropped Flex reply and never sends twice", async () => {
  const path = "teamFlex.bulkInviteLicences";
  await fixture(async page => {
    const open = page.getByRole("button", { name: "Bulk onboard", exact: true });
    await open.click();
    const dialog = page.getByRole("dialog");
    const validate = dialog.getByRole("button", { name: "Validate cohort", exact: true });
    await dialog.locator("textarea").fill("invitee@example.test,class1-water");
    await dialog.getByRole("button", { name: "Import pasted rows" }).click();
    await validate.click();
    await dialog.getByText("1 rows ready", { exact: true }).waitFor();
    await page.evaluate(path => { (window as any).returnFixture.holds.add(path); }, path);
    const send = dialog.getByRole("button", { name: /^Send \d+ invitations$/ });
    await send.evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await calls(page, path, 1);
    await simulateTabReturn(page);
    await calls(page, path, 1);
    await page.context().setOffline(true);
    await settle(page, path, 0, true);
    await dialog.getByText(/Delivery unconfirmed/).waitFor();
    expect(await send.isDisabled()).toBe(true);
    await page.context().setOffline(false);
    expect(await dialog.locator('input[type="email"]').inputValue()).toBe("invitee@example.test");
    await validate.click();
    await calls(page, "teamFlex.previewBulkOnboarding", 2);
    await dialog.getByText("1 rows ready", { exact: true }).waitFor();
    await calls(page, path, 1);
    await page.reload();
    await open.waitFor();
    await returnToPrivateForm(page, path);
    await open.waitFor();
    await calls(page, path, 0);
    expect(await dialog.count()).toBe(0);
    expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain("invitee@example.test");
  }, canada + "/__flex");
}, 20000);

it.each([origin, canada])("restores the manager section and safe filters through reload, Back and Forward on %s", async host => {
  await fixture(async page => {
    await page.getByText("A private operator", { exact: true }).waitFor();
    const reports = page.getByRole("button", { name: "Reports and outcomes", exact: true });
    const stage = page.getByRole("combobox", { name: "Study activity" });
    const search = page.getByPlaceholder("Name or email", { exact: true });
    const filter = page.getByLabel("Filter operators", { exact: true });
    await search.fill("a-operator@example.test");
    await stage.selectOption("assigned");
    await reports.click();
    expect(page.url()).toBe(host + "/team?view=reports");
    expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain("a-operator");
    await filter.selectOption("not_started");
    await page.reload();
    await page.getByText(/Command Centre team scores are unavailable/).waitFor();
    expect(await reports.getAttribute("aria-pressed")).toBe("true");
    expect(await filter.inputValue()).toBe("not_started");
    await page.goBack();
    await stage.waitFor();
    expect(await stage.inputValue()).toBe("assigned");
    expect(await search.inputValue()).toBe("");
    await page.goForward();
    await page.getByText(/Command Centre team scores are unavailable/).waitFor();
    expect(await filter.inputValue()).toBe("not_started");
  }, host + "/team");
}, 18000);

it("revalidates the organization and role after changing teams and revisiting a previous section", async () => {
  await fixture(async page => {
    const roster = page.getByRole("button", { name: "Operators and access", exact: true });
    const search = page.getByPlaceholder("Name or email", { exact: true });
    const stage = page.getByRole("combobox", { name: "Study activity" });
    const other = page.getByText("B private operator", { exact: true });
    await page.getByText("A private operator", { exact: true }).waitFor();
    await search.fill("a-operator@example.test");
    await stage.selectOption("assigned");
    await page.getByRole("button", { name: "Managers", exact: true }).click();
    await page.getByRole("button", { name: "Reports and outcomes" }).click();
    await page.getByRole("banner").getByRole("combobox").click();
    await page.getByRole("option", { name: /Second organization/ }).click();
    await other.waitFor();
    expect(await stage.inputValue()).toBe("all");
    expect(await search.inputValue()).toBe("");
    await page.goBack();
    await other.waitFor();
    expect(await roster.getAttribute("aria-pressed")).toBe("true");
    expect(await page.getByRole("button", { name: "Managers", exact: true }).count()).toBe(0);
    await page.reload();
    await other.waitFor();
    expect(await stage.inputValue()).toBe("all");
    expect(await page.locator("body").innerText()).not.toContain("A private operator");
    expect(await roster.getAttribute("aria-pressed")).toBe("true");
  }, canada + "/team", undefined, true);
}, 18000);
