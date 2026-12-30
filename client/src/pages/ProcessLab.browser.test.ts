import { readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { parts } from "@shared/processParts";
import { incidents } from "@shared/processLab";

let browser: Browser;
let html: string;
const scripts = new Map<string, string>();

// Use the live page, workspace, tutor drawer and quiz. Keep the user's
// storage local to each test and prevent all service or provider calls.
const fixtures: Record<string, string> = {
  useAuth: "export const useAuth = () => ({user:null,isAuthenticated:false})",
  LabIdentityBoundary:
    "export const LabIdentityBoundary = ({children}) => children",
  webglSupport: "export const supportsWebGL2 = () => false",
  useLearningActivitySession:
    'import {createContext} from "react"; export const LearningActivityLifetime=createContext(undefined); export const useLearningActivitySession = (options) => { if(options.activityType==="ai_tutor"&&options.enabled) throw Error("Double recording"); return {status:"ready",unsavedSeconds:0,retry(){}} }',
  trpc: `
    const unexpected = () => { throw Error("Unexpected mutation") };
    const rpc = (service, method) => ({
      useQuery: () => ({data:undefined,isLoading:false}),
      useMutation: () => ({
        isPending:false, mutate:unexpected,
        mutateAsync: service === "tutor" && method === "chat"
          ? async input => {
              window.lastTurn = input;
              return {reply:"Offline tutor reply."};
            }
          : unexpected,
      }),
    });
    export const trpc = new Proxy({useUtils:()=>({})}, {
      get:(target,service)=>target[service] ?? new Proxy({}, {get:(_,method)=>rpc(service,method)})
    });`,
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true,
    write: false,
    format: "esm",
    splitting: true,
    jsx: "automatic",
    outdir: "/process-fixture",
    external: ["*.ttf", "*.woff", "*.woff2"],
    define: { "process.env.NODE_ENV": '"production"' },
    alias: {
      "@": process.cwd() + "/client/src",
      "@shared": process.cwd() + "/shared",
    },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {SiteLanguageProvider} from "@/lib/siteLanguage";
        import "@/styles/FullSiteRedesign.css";
        import "@/styles/TeamsRedesign.css";
        import "@/styles/LearningRedesign.css";
        import Page from "@/pages/ProcessLab";
        createRoot(document.getElementById("root")).render(
          <SiteLanguageProvider><Page/></SiteLanguageProvider>
        );`,
    },
    plugins: [
      {
        name: "offline",
        setup(b) {
          b.onResolve(
            {
              filter:
                /\/(trpc|useAuth|useLearningActivitySession|webglSupport|LabIdentityBoundary)$/,
            },
            (args) => ({
              path: args.path.split("/").pop()!,
              namespace: "fixture",
            }),
          );
          b.onLoad({ filter: /.*/, namespace: "fixture" }, (args) => ({
            contents: fixtures[args.path],
            loader: "js",
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
  });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".js"))
      scripts.set("/" + file.path.split("/").pop(), file.text);
  }
  const css = bundle.outputFiles.find((file) =>
    file.path.endsWith("/stdin.css"),
  )!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>*{box-sizing:border-box}body{margin:0}${css}</style>
    <div class="echelon-system-shell" id="root"></div><script type="module" src="/stdin.js"></script>`;
  browser = await chromium.launch({
    executablePath:
      process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
      chromium.executablePath(),
    args: ["--no-sandbox", "--disable-webgl"],
  });
}, 30000);

afterAll(async () => {
  await browser?.close();
});

async function fixture(width: number, run: (page: Page) => Promise<void>) {
  const context = await browser.newContext({
    viewport: { width, height: 840 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.context().route("**/*", (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const script = scripts.get(path);
    if (script && req.resourceType() === "script") {
      return route.fulfill({ contentType: "text/javascript", body: script });
    }
    if (/^\/process-lab\/[a-z]+\.webp$/.test(path)) {
      return route.fulfill({
        contentType: "image/webp",
        body: readFileSync("client/public" + path),
      });
    }
    if (req.resourceType() === "document")
      return route.fulfill({ contentType: "text/html", body: html });
    return route.abort();
  });
  try {
    await run(page);
    expect(errors).toEqual([]);
  } finally {
    await page.context().close();
  }
}

it("opens a wastewater cutaway from the phone list and shares saved progress with the guide", async () => {
  await fixture(390, async (page) => {
    await page.goto("https://guide.test/process-lab");
    await page
      .locator(".pl-stages button")
      .filter({ hasText: "Secondary clarification" })
      .press("Enter");
    await page.getByText("Still view · select a part").waitFor();
    expect(
      await page
        .getByRole("link", { name: "Test sludge settling" })
        .getAttribute("href"),
    ).toBe("/lab?tab=settling");
    const poster = page.locator(".pl-view img");
    expect(await poster.getAttribute("src")).toBe(
      "/process-lab/secondary.webp",
    );
    await poster.evaluate((img: HTMLImageElement) => img.decode());
    const target = page.locator(".pl-poster button").nth(2);
    const start = await target.boundingBox();
    await target.hover();
    await page.mouse.down();
    const pressed = await target.boundingBox();
    await page.mouse.up();
    expect(
      Math.abs(pressed!.x + pressed!.width / 2 - start!.x - start!.width / 2),
    ).toBeLessThan(1);
    expect(await page.locator(".pl-info h2").innerText()).toBe(
      parts.secondary[2][0],
    );
    const pin = page.locator(".pl-tabs button").nth(1);
    await pin.press("Space");
    expect(await pin.getAttribute("aria-pressed")).toBe("true");
    expect(await page.locator(".pl-lesson").textContent()).toContain(
      parts.secondary[1][1],
    );
    await page.getByRole("button", { name: /bookmark/i }).press("Enter");
    await page.getByRole("button", { name: /mark complete/i }).click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.reload();
    await page.locator(".pl-lesson").waitFor();
    const saved = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("echelon_process_guides_v1")!).guides[
          "wastewater-treatment"
        ],
    );
    expect(saved).toMatchObject({
      completedStepIds: ["secondary"],
      bookmarkedStepIds: ["secondary"],
      lastStepId: "secondary",
    });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}, 20000);

it("links the secondary clarifier to the settling bench with the originating course", async () => {
  await fixture(390, async (page) => {
    await page.goto(
      "https://echelonpass.com/process-lab?unit=secondary&state=GA&stream=wastewater-treatment&course=wpi-class1-wastewater&part=1&token=ignore",
    );
    const settling = page.getByRole("link", { name: "Test sludge settling" });
    expect(await settling.getAttribute("href")).toBe(
      "/lab?tab=settling&state=GA&stream=wastewater-treatment&country=US&course=wpi-class1-wastewater",
    );
    await page.goto(
      "https://guide.test/process-lab?unit=filters&course=us-class1-water&state=GA&token=ignore",
    );
    expect(
      await page
        .getByRole("link", { name: "Check turbidity" })
        .getAttribute("href"),
    ).toBe("/lab?tab=turbidity&state=GA&country=US&course=us-class1-water");
    await page.goto("https://guide.test/process-lab?unit=settling");
    await page.locator(".pl-lesson").waitFor();
    expect(await settling.count()).toBe(0);
    expect(
      await page.getByRole("link", { name: "Check turbidity" }).count(),
    ).toBe(0);
  });
}, 15000);

it("preserves US context and the selected component through a flow change and the tutor drawer", async () => {
  await fixture(1440, async (page) => {
    await page.goto(
      "https://echelonpass.com/process-lab?plant=water&unit=filters&country=US&state=NY&part=1",
    );
    await page.locator(".pl-tabs button[aria-pressed=true]").waitFor();
    expect(await page.locator(".pl-lesson").textContent()).toContain(
      parts.filters[1][1],
    );
    const experiment = page.locator(".pl-experiment");
    expect(await experiment.textContent()).toContain("60 min");
    await experiment.getByRole("button", { name: "Double flow" }).click();
    expect(await experiment.textContent()).toContain("736.27 gal/day/ft²");
    expect(await experiment.textContent()).toContain("30 min");
    await page.getByRole("button", { name: "Ask AI Tutor" }).click();
    const message = page.locator(".ai-tutor-composer input");
    await message.fill("What should I check?");
    await message.press("Enter");
    await page.getByText("Offline tutor reply.").waitFor();
    expect(
      await page.evaluate(
        () => (window as Window & { lastTurn?: unknown }).lastTurn,
      ),
    ).toMatchObject({
      processLab: { unit: "filters", part: 1, flow: 12000, us: true },
      examType: "us-class1-water",
      usCountry: "US",
      usState: "NY",
      selectedIndex: null,
      patternMode: false,
      recentPerformance: [],
    });
  });
}, 20000);

it("reveals evidence in stages and resets both decisions after reviewing a storm", async () => {
  await fixture(320, async (page) => {
    const rain = incidents.find((i) => i.id === "rain")!;
    await page.goto("https://guide.test/process-lab");
    await page
      .locator(".pl-scenarios > div:last-child button")
      .filter({ hasText: rain.title })
      .click();
    const exercise = page.locator(".pl-case");
    const options = exercise.locator("fieldset button");
    await options.first().waitFor();
    expect(await exercise.textContent()).not.toContain(rain.evidence);
    expect(await page.locator(".pl-experiment").isVisible()).toBe(false);
    await options.first().click();
    expect(await options.last().isDisabled()).toBe(true);
    expect(await exercise.textContent()).toContain(rain.decision.feedback[0]);
    await exercise.getByRole("button", { name: "Reveal evidence" }).click();
    expect(await exercise.textContent()).toContain(rain.evidence);
    await options.nth(rain.response.best).press("Space");
    await exercise.getByRole("button", { name: "Review decisions" }).click();
    expect(await exercise.textContent()).toContain("1 of 2 decisions");
    expect(await exercise.textContent()).toContain(rain.review);
    expect(
      await exercise
        .getByRole("link", { name: "Echelon Command" })
        .getAttribute("href"),
    ).toBe("/command");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await exercise.getByRole("button", { name: "Try again" }).click();
    expect(await options.first().isEnabled()).toBe(true);
    expect(await exercise.textContent()).not.toContain(rain.evidence);
  });
}, 20000);

it("runs a field question in the shared quiz and returns to the selected lab instrument", async () => {
  await fixture(1280, async (page) => {
    await page.goto(
      "https://guide.test/process-lab?plant=field&country=US&state=NY",
    );
    await page
      .locator(".pl-field button")
      .filter({ hasText: /laboratory/i })
      .click();
    await page.locator(".pl-tabs button").nth(2).click();
    await page.getByRole("link", { name: "Practice quiz" }).click();
    await page.getByText(/A wet well receives 120 gal/).waitFor();
    await page.locator(".practice-choices button").first().click();
    await page
      .getByRole("button", { name: "Confirm Answer", exact: true })
      .click();
    await page.getByText(/Inflow continues during pumping/).waitFor();
    await page.getByRole("link", { name: /Back to operator lab/ }).click();
    await page.locator(".pl-tabs button[aria-pressed=true]").waitFor();
    expect(await page.locator(".pl-lesson").textContent()).toContain(
      parts.laboratory[2][1],
    );
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toMatchObject({
      country: "US",
      state: "NY",
      unit: "laboratory",
      part: "2",
    });
  });
}, 20000);

it("retains the originating distribution pass at the storage tank and keeps Quebec out of Ontario tutor usage", async () => {
  await fixture(1280, async (page) => {
    await page.goto(
      "https://guide.test/process-lab?unit=tower&course=class3-water-dist",
    );
    await page.getByRole("button", { name: "Ask AI Tutor" }).click();
    const input = page.locator(".ai-tutor-composer input");
    await input.fill("How does level affect pressure?");
    await input.press("Enter");
    await page.getByText("Offline tutor reply.").waitFor();
    expect(
      await page.evaluate(
        () => (window as Window & { lastTurn?: unknown }).lastTurn,
      ),
    ).toMatchObject({
      examType: "class3-water-dist",
      processLab: { unit: "tower", us: false },
    });
    await page.goto(
      "https://guide.test/process-lab?unit=contact&course=qc-opa",
    );
    await page.locator(".pl-tabs").waitFor();
    expect(await page.locator(".pl-ask").count()).toBe(0);
    expect(await page.locator(".pl-nav a").getAttribute("href")).toContain(
      "course=qc-opa",
    );
  });
}, 20000);

it("merges outfall progress across tabs, including the gap before the storage event arrives", async () => {
  await fixture(390, async (page) => {
    await page.goto("https://guide.test/process-lab?unit=outfall");
    await page.locator(".pl-tabs").waitFor();
    await page.evaluate(() =>
      localStorage.setItem("echelon_process_lab_v1", JSON.stringify(["rain"])),
    );
    await page.getByRole("button", { name: /bookmark/i }).click();
    expect(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("echelon_process_lab_v1")!),
      ),
    ).toEqual(["rain", "saved-outfall"]);
    const tab = await page.context().newPage();
    await tab.goto("https://guide.test/process-lab?unit=outfall");
    await tab.getByRole("button", { name: "Mark complete" }).click();
    await page.getByRole("button", { name: "Completed" }).waitFor();
    expect(
      await page
        .getByRole("button", { name: /bookmark/i })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
}, 20000);

it("links a two-sided break to a saved distribution unit, real tutor context and the US practice page", async () => {
  await fixture(390, async (page) => {
    await page.goto(
      "https://echelonpass.com/process-lab?plant=supply&country=US&state=GA",
    );
    const trial = page.locator(".town-experiment");
    await trial.getByRole("button", { name: "Main break" }).click();
    const meters = trial.locator(".town-meters strong");
    expect(await meters.nth(2).innerText()).toBe("571 gpm");
    await trial.getByText("West valve · Open").click();
    expect(await meters.nth(2).innerText()).toBe("380 gpm");
    await trial.getByText("East valve · Open").click();
    expect(await meters.nth(2).innerText()).toBe("0 gpm");
    await page.getByRole("button", { name: "Trace the network" }).click();
    await page.getByRole("button", { name: "End tour" }).click();
    expect(await meters.nth(2).innerText()).toBe("0 gpm");
    await page.locator(".pl-poster button").nth(4).click();
    await page.locator(".pl-tabs button").nth(1).click();
    await page.getByRole("button", { name: "Mark complete" }).click();
    await page.getByRole("button", { name: "Bookmark unit" }).click();
    expect(await page.locator(".pl-lesson a").getAttribute("href")).toContain(
      "step=distribution_mains",
    );
    await page.locator(".pl-ask").click();
    await page.locator(".ai-tutor-composer input").fill("What changed?");
    await page.locator(".ai-tutor-composer input").press("Enter");
    await page.getByText("Offline tutor reply.").waitFor();
    expect(
      await page.evaluate(
        () => (window as Window & { lastTurn?: unknown }).lastTurn,
      ),
    ).toMatchObject({
      processLab: { unit: "mains", part: 1, mode: "isolated", us: true },
      examType: "us-class1-water-dist",
    });
    await page.goto(
      "https://echelonpass.com/process-lab?plant=supply&country=US&state=GA",
    );
    expect(await page.locator(".pl-count").first().innerText()).toContain(
      "1 / 7",
    );
    await page.locator(".town-buttons button").last().click();
    await page.locator(".town-valves button").first().click();
    await page.locator(".town-valves button").last().click();
    await page.getByRole("link", { name: "Practice quiz" }).click();
    await page.locator(".qs-option").first().waitFor();
    expect(page.url()).toContain("mode=isolated");
    expect(page.url()).toContain("plant=supply");
    expect(page.url()).toContain("state=GA");
  });
}, 25000);

it("changes network, simulates heavy rain, and inspects the pumps at phone width", async () => {
  await fixture(320, async (page) => {
    await page.goto("https://guide.test/process-lab?plant=supply");
    await page.locator(".pl-nav button").last().click();
    const trial = page.locator(".town-experiment");
    await trial.getByText("Heavy rain").click();
    expect(await trial.innerText()).toContain("2.36 m");
    await trial.getByText("Rain + assist pump").click();
    expect(await trial.innerText()).toContain("1.58 m");
    await trial.getByText("Inspect the lift station").click();
    await page.locator(".pl-poster button").nth(2).click();
    expect(await page.locator(".pl-info").textContent()).toContain(
      parts.lift[2][1],
    );
    expect(
      await page.locator('.pl-lesson a[href^="/pumping"]').getAttribute("href"),
    ).toBe("/pumping?resume=1&step=cutaway&course=class1-wastewater-coll");
    expect(
      await page
        .locator('.pl-lesson a[href^="/collection-guide"]')
        .getAttribute("href"),
    ).toContain("/collection-guide?resume=1&step=liftstation");
    const fault = incidents.find((i) => i.id === "storm")!;
    await page
      .locator(".pl-scenarios button")
      .filter({ hasText: fault.title })
      .click();
    expect(await trial.count()).toBe(0);
    await page
      .locator(".pl-case fieldset button")
      .nth(fault.decision.best)
      .click();
    await page.getByRole("button", { name: "Reveal evidence" }).click();
    expect(await page.locator(".pl-signals").innerText()).toContain("56 L/s");
    await page
      .locator(".pl-case fieldset button")
      .nth(fault.response.best)
      .click();
    await page.getByRole("button", { name: "Review decisions" }).click();
    expect(await page.locator(".pl-case").innerText()).toContain("2 of 2");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}, 25000);

it("links plant instruments to the corresponding lab and only passes the public course context", async () => {
  await fixture(390, async (page) => {
    for (const [unit, tab, name] of [
      ["contact", "residual", "Check chlorine residual"],
      ["aeration", "oxygen", "Review DO and BOD₅"],
      ["laboratory", "probes", "Check pH and conductivity"],
    ]) {
      await page.goto(
        "https://echelonpass.com/process-lab?state=GA&course=us-class1-water&token=ignore&unit=" +
          unit,
      );
      expect(await page.getByRole("link", { name }).getAttribute("href")).toBe(
        "/lab?tab=" + tab + "&state=GA&country=US&course=us-class1-water",
      );
    }
  });
}, 20000);

it.each(["reload", "quiz-back"])("resumes the current lab unit and component after %s", async action => {
  await fixture(390, async page => {
    const start = "https://guide.test/process-lab?plant=wastewater&unit=aeration";
    await page.goto(start);
    const length = await page.evaluate(() => history.length);
    await page.locator(".pl-step .pl-primary").click();
    await page.getByRole("button", { name: /Bookmark unit/ }).click();
    await page.locator(".pl-tabs button").nth(1).click();
    await page.waitForURL(/unit=secondary.*part=1/);
    expect(await page.evaluate(() => history.length)).toBe(length);
    if (action === "reload") await page.reload();
    else {
      await page.getByRole("link", { name: "Practice quiz" }).click();
      await page.getByTestId("practice-question").waitFor();
      await page.goBack();
    }
    await page.locator(".pl-tabs button[aria-pressed=true]").waitFor();
    expect(await page.locator(".pl-info h2").innerText()).toBe(parts.secondary[1][0]);
    const readGuide = () => page.evaluate(() => JSON.parse(
      localStorage.getItem("echelon_process_guides_v1")!
    ).guides["wastewater-treatment"]);
    expect(await readGuide()).toMatchObject({
      lastStepId: "secondary", bookmarkedStepIds: ["secondary"],
    });
    await page.goto(start);
    await page.locator(".pl-tabs").waitFor();
    expect((await readGuide()).lastStepId).toBe("biological");
  });
}, 20000);
