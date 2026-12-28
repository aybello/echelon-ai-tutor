import { existsSync } from "node:fs";
import {
  chromium,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import { build } from "esbuild";
import {
  ALL_SCENARIOS,
  CEDAR_RIDGE_STORM,
  SUMMIT_PUMP_CAVITATION,
  getScenarioStepAtIndex,
} from "@shared/commandScenarios";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real page components, session hooks, query cache and client transport. Keep
// unrelated widgets outside this fixture. Every request is synthetic and local.
let browser: Browser;
let html: string;
const modules: Record<string, string> = {
  "@/const": 'export const getLoginUrl = () => "/login/otp";',
  "@/components/TeamsWaterworks": "export default ()=>null;",
  "./SiteNav":
    'export default ({currentPath, brandName = "Echelon Institute"}) => <nav data-path={currentPath}>{brandName}</nav>;',
  "@/lib/anonymousAnalytics":
    "export const getAnonymousAnalyticsId=()=> 'example';",
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true,
    // Ship the full browser fixture at production size, including on reload.
    minify: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    outfile: "command.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import '@/styles/FullSiteRedesign.css';
      import '@/styles/LearningRedesign.css';
      import Page from '@/pages/IncidentCommand';
      const client = trpc.createClient({links:createAppTrpcLinks()});
      const cache = new QueryClient({defaultOptions:{queries:{staleTime:Infinity}}});
      createRoot(document.getElementById("root")).render(
        <trpc.Provider queryClient={cache} client={client}>
          <QueryClientProvider client={cache}><Page /></QueryClientProvider>
        </trpc.Provider>);
    `,
    },
    alias: {
      "@": process.cwd() + "/client/src",
      "@shared": process.cwd() + "/shared",
    },
    plugins: [
      {
        name: "command-fixture",
        setup(b) {
          b.onResolve({ filter: /^(?:@\/|\.\/SiteNav$)/ }, args =>
            Object.hasOwn(modules, args.path)
              ? { path: args.path, namespace: "fixture" }
              : undefined
          );
          b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
            loader: "tsx",
            contents: modules[args.path],
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  const css = bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><style>*{box-sizing:border-box}body{margin:0}\n${css}</style><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath });
}, 30000);
afterAll(async () => {
  await browser?.close();
});

type Call = { path: string; input: unknown };
const judgmentPath = "incidentCommand.evaluateJudgment";
const reviewPath = "incidentCommand.debrief";

async function withCommandPage(
  options: { signedIn?: boolean; width: number; failFirstReview?: boolean },
  run: (page: Page, calls: Call[]) => Promise<void>
) {
  const page = await browser.newPage({
    viewport: { width: options.width, height: 840 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(5000);
  const calls: Call[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const origin = "https://echelonpass.com";
  const replies: Record<string, object | null> = {
    "access.auditMyEntitlements": {
      identityType: options.signedIn ? "otp" : "anonymous",
    },
    "incidentCommand.getLeaderboard": [
      { rank: 1, bestScore: 93, totalRuns: 5, userName: "Confidential" },
    ],
    "incidentCommand.getMyHistory": [],
    "incidentCommand.getQueuedDrill": null,
    "incidentCommand.trackJourney": { tracked: true },
    "incidentCommand.submitFeedback": { saved: true },
    [judgmentPath]: {
      mode: "ai",
      choiceId: "log-later",
      points: 6,
      rationale: "The response did not initiate escalation.",
      rubric: {
        verifiedBeforeActing: true,
        barrierPreserved: true,
        escalationInitiated: false,
        recordDefensible: false,
      },
    },
    [reviewPath]: {
      summary: "Synthetic incident review",
      strengths: ["Verified the incoming signal"],
      improvements: ["Document decisions as they happen"],
      nextDrill: "Record the incident timeline",
      generatedBy: "rules-engine",
      verification: { verified: true, label: "Synthetic review", attempts: 0 },
      totalSteps: 5,
      runSaved: false,
    },
  };
  try {
    // The isolated CI network can report offline even with this local transport.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "onLine", { value: true });
    });
    let failReview = options.failFirstReview;
    await page.context().route("**/*", route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin) return route.abort();
      if (request.isNavigationRequest() && url.pathname === "/command")
        return route.fulfill({ body: html, contentType: "text/html" });
      if (!url.pathname.startsWith("/api/trpc/")) return route.abort();
      const paths = decodeURIComponent(url.pathname.split("/").pop()!).split(
        ","
      );
      const payload = JSON.parse(
        request.postData() ?? url.searchParams.get("input") ?? "{}"
      );
      const results = paths.map((path, index) => {
        calls.push({ path, input: payload[index]?.json });
        if (path === reviewPath && failReview) {
          failReview = false;
          return {
            error: { json: { message: "Synthetic failure", code: -32603 } },
          };
        }
        if (path === reviewPath) {
          const cedar = payload[index].json.scenarioId === CEDAR_RIDGE_STORM.id;
          const score = cedar
            ? { commandScore: 86, optimalCalls: 4 }
            : { commandScore: 100, optimalCalls: 5 };
          return { result: { data: { json: { ...replies[path], ...score } } } };
        }
        return { result: { data: { json: replies[path] ?? null } } };
      });
      return route.fulfill({ json: results });
    });
    await page.goto(origin + "/command");
    await run(page, calls);
    expect(errors).toEqual([]);
  } finally {
    await page.close();
  }
}

it.each([true, false])(
  "keeps the Command leaderboard anonymous when signed in is %s",
  async signedIn => {
    await withCommandPage({ signedIn, width: 320 }, async (page, calls) => {
      const leaderboard = page.getByRole("button", { name: "Leaderboard" });
      const requested = () =>
        calls.some(call => call.path === "incidentCommand.getLeaderboard");
      if (signedIn) {
        await page.getByText("No runs yet.", { exact: false }).waitFor();
        expect(requested()).toBe(false);
        await leaderboard.click();
        await page.getByText("5 runs", { exact: true }).waitFor();
        expect(await page.locator("body").innerText()).not.toContain(
          "Confidential"
        );
        expect(await page.getByText("Rank 1", { exact: true }).count()).toBe(1);
      } else {
        await page.getByText("Sign in to track", { exact: false }).waitFor();
        expect(requested()).toBe(false);
        expect(await leaderboard.count()).toBe(0);
      }
    });
  }
);

async function expectStudyWorkspace(page: Page) {
  const shell = page.locator(".practice-screen.quiz-reading-page");
  expect(await shell.locator('nav[data-path="/command"]').textContent()).toBe(
    "Echelon Institute"
  );
  expect(await shell.getByRole("main").count()).toBe(1);
}

async function expectFocused(target: Locator) {
  await target.waitFor();
  await expect
    .poll(() => target.evaluate(el => el === document.activeElement))
    .toBe(true);
}

// Exercise the registered library. Cedar Ridge uses the less common written
// branch, and its first review response fails after all five decisions.
it.each(ALL_SCENARIOS.map(scenario => ({ title: scenario.title, scenario })))(
  "completes $title as a guest with the correct decision record",
  async ({ scenario }) => {
    const keyboard = scenario.id === CEDAR_RIDGE_STORM.id;
    const width = keyboard ? 390 : 1280;
    await withCommandPage(
      { width, failFirstReview: keyboard },
      async (page, calls) => {
        const button = (name: string) => page.getByRole("button", { name });
        const activate = (name: string) =>
          keyboard ? button(name).press("Enter") : button(name).click();
        const feedback = page.getByRole("region", {
          name: "Plant consequence",
        });
        const review = page.getByRole("heading", {
          level: 1,
          name: "After-action review",
        });
        const decisions: { stepId: string; choiceId: string }[] = [];
        const progress = page.getByRole("progressbar", {
          name: "Decisions made",
        });
        await page.getByText("Sign in to track").waitFor();
        await expectStudyWorkspace(page);
        const robots = page.locator('meta[name="robots"]');
        expect(await robots.getAttribute("content")).toBe("index, follow");
        expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echeloninstitute.ca/command");
        await activate(scenario.title);
        const pump = scenario.id === SUMMIT_PUMP_CAVITATION.id;
        const mapped = keyboard || pump || scenario.id === "riverside-main-break";
        for (const index of scenario.steps.keys()) {
          const step = getScenarioStepAtIndex(
            scenario,
            index,
            decisions.map(d => d.choiceId)
          )!;
          const heading = page.getByRole("heading", {
            level: 2,
            name: step.title,
            exact: true,
          });
          await expectFocused(heading);
          expect(await page.locator(".ec-inspection").count()).toBe(mapped ? 1 : 0);
          if (pump) {
            const readings = page.locator(".ec-instruments");
            const model = page.locator(".ec-pump-metrics");
            expect(await readings.innerText()).toContain(index < 3 ? "P-101 alarm" : "P-102 duty");
            expect(await readings.locator("time").textContent()).toBe(
              index < 3 ? scenario.steps[0].time : step.time
            );
            expect(await model.innerText()).toContain(index < 3 ? "-0.40 m" : "+0.46 m");
            if (index === 0) {
              const fixed = await readings.innerText();
              await activate("1. Impeller eye");
              expect(await page.locator(".ec-observe").innerText()).toContain("vapour pressure");
              await activate("Back to incident");
              const speed = page.getByRole("slider", {name: "Simulated speed"});
              await speed.press("Home");
              expect(await model.locator("[data-risk]").getAttribute("data-risk")).toBe("false");
              await speed.press("End");
              await button("P-102").press("Enter");
              expect(await model.innerText()).toContain("+0.46 m");
              expect(await readings.innerText()).toBe(fixed);
              expect(await page.locator(".ec-score").textContent()).toContain("0/100");
              await activate("Reset trial");
              expect(await model.innerText()).toContain("-0.40 m");
              expect(await speed.inputValue()).toBe("100");
            }
          }
          if (step.id === "filter-breakthrough") {
            await activate("3. Underdrain");
            expect(await page.locator(".ec-observe").innerText()).toContain("Underdrain");
            await activate("Back to incident");
            expect(await page.locator(".ec-observe").innerText()).toContain("0.42 NTU");
          }
          if (index === 0) {
            await expectStudyWorkspace(page);
            expect(await robots.getAttribute("content")).toBe("noindex, nofollow");
            expect(await page.locator('link[rel="canonical"]').count()).toBe(0);
          }
          await page
            .getByRole("timer", { name: /^Simulation time \d\d:\d\d:\d\d$/ })
            .waitFor();
          expect(await progress.getAttribute("aria-valuenow")).toBe(
            String(index)
          );
          expect(await feedback.count()).toBe(0);
          const choice = step.judgment
            ? step.choices.find(c => c.id === "log-later")!
            : step.choices.find(c => c.points === 20)!;
          expect(await page.locator("body").innerText()).not.toContain(
            choice.consequence
          );
          if (step.judgment) {
            const answer = page.getByRole("textbox", { name: /\S/ });
            await answer.fill("Too short");
            expect(await button("Commit judgment").isDisabled()).toBe(true);
            const response =
              "I would keep monitoring the readings and record the result later.";
            await answer.fill(response);
            await activate("Commit judgment");
            await page
              .getByText("The response did not initiate escalation.")
              .waitFor();
            expect(calls.filter(c => c.path === judgmentPath)).toEqual([
              {
                path: judgmentPath,
                input: { scenarioId: scenario.id, stepId: step.id, response },
              },
            ]);
          } else {
            await activate(choice.label);
          }
          await expectFocused(feedback);
          expect(await feedback.innerText()).toContain(choice.consequence);
          expect(await progress.getAttribute("aria-valuenow")).toBe(
            String(index + 1)
          );
          if (step.id === "pump-noise") {
            await activate("Inspect response in 3D");
            expect(await page.locator(".ec-station-status").innerText()).toContain("Storage tank");
            expect(await page.getByRole("slider").count()).toBe(0);
            await activate("Replay alarm");
            expect(await page.locator(".ec-pump-metrics").innerText()).toContain("-0.40 m");
            await activate("View stop");
          }
          if (step.id === "duty-transfer") {
            expect(await page.locator(".ec-pump-metrics").innerText()).toContain("+0.46 m");
            expect(await page.locator(".ec-station-status").innerText()).toContain("On duty");
          }
          if (step.id === "maintenance-handover") {
            expect(await page.locator(".ec-station-status").innerText()).toContain("Locked out");
          }
          decisions.push({ stepId: step.id, choiceId: choice.id });
          const last = index === scenario.steps.length - 1;
          await activate(
            last ? "Generate after-action review" : "Advance incident"
          );
        }
        if (keyboard) {
          expect(decisions.at(-1)?.stepId).toBe("stabilize-record-gap");
          await button("Retry review").waitFor();
          expect(await page.getByRole("alert").count()).toBeGreaterThan(0);
          expect(await review.count()).toBe(0);
          expect(await feedback.isVisible()).toBe(true);
          // Time spent waiting to retry must not extend the simulated attempt.
          await page.evaluate(() => {
            const now = Date.now;
            Date.now = () => now() + 30_000;
          });
          await activate("Retry review");
        }
        await expectFocused(review);
        await expectStudyWorkspace(page);
        await page
          .getByText("Synthetic incident review", { exact: true })
          .waitFor();
        const observations = page.locator(".ec-review-log dt").filter({hasText:"At the time of the decision"});
        expect(await observations.count()).toBe(mapped ? 5 : 0);
        if (mapped) {
          const lab = page.locator('a[href^="/process-lab"]');
          const href = await lab.getAttribute("href");
          if (!href) throw new Error("Missing guide lab link");
          const query = new URL(href, "https://echelonpass.com").searchParams;
          expect(query.get("unit")).toBe(keyboard ? "filters" : pump ? "highlift" : "mains");
          expect(query.get("country")).toBe("US");
          expect(query.get("fromCommand")).toBe("1");
          expect(await lab.getAttribute("target")).toBe("_blank");
        }
        if (pump) {
          const guide = await page.locator('a[href^="/pumping?"]').getAttribute("href");
          const query = new URL(guide!, "https://echelonpass.com").searchParams;
          expect(Object.fromEntries(query)).toMatchObject({
            country: "US", step: "cutaway", view: "impeller", fault: "suction", part: "0", speed: "100",
          });
          const timeline = await page.locator(".ec-review-log").textContent();
          expect(timeline).toContain("P-101 alarm · Model NPSH margin · -0.40 m");
          expect(timeline).toContain("P-102 duty · Model NPSH margin · 0.46 m");
        }
        if (keyboard) {
          expect(await page.locator(".ec-review-log").textContent()).toContain("Filtered turbidity · 0.17 NTU");
        }
        const attempts = calls.filter(call => call.path === reviewPath);
        expect(attempts).toHaveLength(keyboard ? 2 : 1);
        expect(attempts[0].input).toMatchObject({
          scenarioId: scenario.id,
          decisions,
          elapsedSeconds: expect.any(Number),
        });
        const steps = calls
          .filter(call => call.path === "incidentCommand.trackJourney")
          .map(call => call.input as { event: string; stepIndex?: number })
          .filter(input => input.event === "command_step_completed")
          .map(input => input.stepIndex);
        expect(steps).toEqual(scenario.steps.map((_, i) => i));
        if (keyboard) {
          expect(attempts[1].input).toEqual(attempts[0].input);
          await page.getByText("For full credit in this scenario").waitFor();
          await page
            .getByText("Leadership finds a record gap", { exact: true })
            .waitFor();
          // A high rating should never open a public review or submit on its own.
          await page.getByText("Rate this scenario").press("Enter");
          const submit = button("Send private feedback");
          expect(await submit.isDisabled()).toBe(true);
          await page.getByRole("radio", { name: "5 stars" }).press("Space");
          expect(await submit.isEnabled()).toBe(true);
          expect(page.context().pages()).toHaveLength(1);
          const ratings = () =>
            calls.filter(
              call => call.path === "incidentCommand.submitFeedback"
            );
          expect(ratings()).toHaveLength(0);
          await submit.press("Enter");
          await page.getByText(/feedback was saved privately/).waitFor();
          expect(ratings()).toHaveLength(1);
          expect(ratings()[0].input).toMatchObject({
            scenarioId: scenario.id,
            rating: 5,
          });
          await activate("Run again");
          await expectFocused(
            page.getByRole("heading", {
              level: 2,
              name: scenario.steps[0].title,
            })
          );
          expect(await feedback.count()).toBe(0);
          expect(await review.count()).toBe(0);
          expect(await progress.getAttribute("aria-valuenow")).toBe("0");
          const dialog = page.getByRole("dialog", {
            name: "Leave this scenario?",
          });
          await activate("Exit scenario");
          await dialog.waitFor();
          await page.keyboard.press("Escape");
          await dialog.waitFor({ state: "hidden" });
          await expectFocused(button("Exit scenario"));
          await activate("Exit scenario");
          await activate("Leave scenario");
          await button(scenario.title).waitFor();
        } else {
          await activate("All scenarios");
          await button(scenario.title).waitFor();
        }
        expect(calls.map(c => c.path)).not.toContain(
          "incidentCommand.getMyHistory"
        );
        expect(calls.map(c => c.path)).not.toContain(
          "incidentCommand.getQueuedDrill"
        );
        expect(calls.map(c => c.path)).not.toContain(
          "incidentCommand.queueDrill"
        );
        expect(calls.map(c => c.path)).not.toContain(
          "incidentCommand.captureEmail"
        );
      }
    );
  },
  20_000
);

it("keeps the current choice order and allows a written decision to continue offline", async () => {
  await withCommandPage({ width: 320 }, async page => {
    const button = (name: string) => page.getByRole("button", { name });
    await button(CEDAR_RIDGE_STORM.title).click();
    const options = page.locator("button.qs-option");
    const order = await options.allTextContents();
    expect(order).toHaveLength(3);
    const clock = page.getByRole("timer");
    const before = await clock.innerText();
    // The clock ticks once per second; a one-second polling budget races its
    // first tick on a busy CI worker. Still require a real mounted clock update.
    await expect.poll(() => clock.innerText(), { timeout: 3500 }).not.toBe(before);
    expect(await options.allTextContents()).toEqual(order);
    for (let i = 0; i < 3; i++) {
      await options.first().click();
      await button("Advance incident").click();
    }
    // Simulate both the browser's offline signal and a failed assessment.
    await page.route("**/api/trpc/incidentCommand.evaluateJudgment*", route => route.abort());
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await page.getByRole("textbox").fill("I would verify the result and preserve a detailed incident record.");
    await button("Commit judgment").click();
    await button("Use answer choices").click();
    await options.first().click();
    expect(await button("Exit scenario").isEnabled()).toBe(true);
    await button("Advance incident").click();
    expect(await options.count()).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  });
}, 20000);

it("lets a keyboard user compare both sides of the break without committing a response", async () => {
  await withCommandPage({width: 320}, async (page, calls) => {
    await page.getByRole("button", {name: /Riverside Water Main Break/}).click();
    const press = (name: string) => page.getByRole("button", {name, exact: true}).press("Enter");
    const progress = page.getByRole("progressbar", {name: "Decisions made"});
    const model = page.locator(".ec-inspection");
    const readings = page.locator(".ec-instruments");
    const initial = await readings.innerText();
    expect(await page.locator(".ec-brief h2").evaluate(el => getComputedStyle(el).color)).not.toBe("rgb(255, 255, 255)");
    await press("West · Open");
    expect(await model.innerText()).toContain("east side still feeds");
    await press("East · Open");
    expect(await model.innerText()).toContain("Both paths are closed");
    await press("West · Closed");
    expect(await model.innerText()).toContain("west side still feeds");
    expect(await readings.innerText()).toBe(initial);
    expect(await progress.getAttribute("aria-valuenow")).toBe("0");
    await press("Go to decision");
    await expectFocused(page.getByRole("region", {name: "Your decision"}));
    await page.getByRole("button",{name:/Dispatch a crew/}).press("Enter");
    await press("Inspect response in 3D");
    await expectFocused(model);
    await press("View before");
    expect(await model.innerText()).toContain("Before response");
    await press("View response");
    expect(await model.innerText()).toContain("Break isolated");
    expect(await progress.getAttribute("aria-valuenow")).toBe("1");
    await press("Advance incident");
    expect(await model.innerText()).toContain("Customer connection");
    expect(await model.innerText()).not.toContain("West ·");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.reload();
    await page.getByRole("button", {name: /Riverside Water Main Break/}).waitFor();
    expect(await model.count()).toBe(0);
    expect(calls.some(call => call.path === reviewPath)).toBe(false);
  });
});

it("keeps diagram pins, readings and answers usable without WebGL", async () => {
  await withCommandPage({width: 390}, async page => {
    await page.addInitScript(() => {
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {value: () => null});
    });
    await page.reload();
    await page.getByRole("button", {name:/Cedar Ridge Storm Response/}).click();
    await page.getByText("Reference view · normal conditions").waitFor();
    await page.locator(".pl-poster button").first().press("Enter");
    expect(await page.locator(".ec-observe strong").innerText()).toBe("Intake screen");
    expect(await page.locator(".pl-view img").getAttribute("src")).toBe("/process-lab/intake.webp");
    expect(await page.locator(".qs-option:enabled").count()).toBe(3);
    expect(await page.locator(".ec-instruments").innerText()).toContain("28.4");
    expect(await page.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
  });
});

it("keeps a missed stop and premature changeover safe on a phone without WebGL or audio", async () => {
  await withCommandPage({width: 320}, async (page, calls) => {
    await page.addInitScript(() => {
      Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {value: () => null});
      Object.defineProperty(window, "AudioContext", {value: undefined});
    });
    await page.reload();
    const enter = (name: string | RegExp) => page.getByRole("button", {name}).press("Enter");
    const state = page.locator(".ec-station-status dd");
    await enter(SUMMIT_PUMP_CAVITATION.title);
    const pins = page.locator(".pl-poster button");
    await pins.first().waitFor();
    expect(await pins.count()).toBe(5);
    expect(await page.locator(".pl-view img").getAttribute("src")).toBe("/process-lab/rigimpeller.webp");
    expect(await page.locator(".ec-pump-sound").count()).toBe(0);
    await pins.nth(3).press("Enter");
    expect(await page.locator(".ec-observe strong").innerText()).toBe("Mechanical seal");
    await enter("P-102");
    expect(await page.locator(".ec-pump-metrics").innerText()).toContain("+0.46 m");
    expect(await state.allTextContents()).toEqual(["Vibration alarm", "Standby", "P-101"]);
    expect(await page.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    await enter(/Call maintenance and keep/);
    expect(await state.allTextContents()).toEqual(["Stopped", "Standby", "Storage tank"]);
    expect(await page.locator(".ec-outcome").innerText()).toContain("0/20");
    await enter("Advance incident");
    await enter(/Suspect a suction restriction/);
    await enter("Advance incident");
    await enter(/Start P-102 on its ready signal/);
    expect(await state.allTextContents()).toEqual(["Stopped", "Standby", "Storage tank"]);
    expect(await page.locator(".ec-outcome").innerText()).toContain("holds the start");
    await enter("Advance incident");
    expect(await state.allTextContents()).toEqual(["Stopped", "On duty", "P-102"]);
    expect(await page.locator(".ec-score").textContent()).toContain("20/100");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(calls.some(call => call.path === reviewPath || call.path === judgmentPath)).toBe(false);
  });
});
