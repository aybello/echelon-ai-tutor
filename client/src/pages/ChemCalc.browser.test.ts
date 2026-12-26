import { readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { equipment } from "@shared/dosingLesson";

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
    outdir: "/dosing-fixture",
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
        import Page from "@/pages/ChemCalc";
        import Laboratory from "@/pages/Lab";
        import {Route,Switch} from "wouter";
        createRoot(document.getElementById("root")).render(
          <SiteLanguageProvider><Switch><Route path="/lab" component={Laboratory}/><Route><Page/></Route></Switch></SiteLanguageProvider>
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
            args => ({
              path: args.path.split("/").pop()!,
              namespace: "fixture",
            })
          );
          b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
            contents: fixtures[args.path],
            resolveDir: process.cwd(),
            loader: "js",
          }));
        },
      },
    ],
  });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".js"))
      scripts.set("/" + file.path.split("/").pop(), file.text);
  }
  const css = bundle.outputFiles.find(file =>
    file.path.endsWith("/stdin.css")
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
  page.on("pageerror", e => errors.push(e.message));
  await page.context().route("**/*", route => {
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

const station = "https://guide.test/chem-calc";
function button(p: Page, name: string) {
  return p.getByRole("button", { name, exact: true });
}
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  ).toBe(true);
}

it("keeps every dosing component inspectable by keyboard without WebGL", async () => {
  await fixture(1280, async p => {
    await p.goto(station);
    const image = p.locator(".pl-view img");
    await image.evaluate((node: HTMLImageElement) => node.decode());
    expect(await image.getAttribute("src")).toBe("/process-lab/rigskid.webp");
    const pins = p.locator(".pl-poster button");
    await pins.first().waitFor();
    expect(await pins.count()).toBe(7);
    for (const [i, [code, name]] of equipment.entries()) {
      const pin = pins.nth(i);
      expect(await pin.getAttribute("aria-label")).toBe(name);
      await pin.press("Enter");
      expect(await pin.getAttribute("aria-pressed")).toBe("true");
      expect(await p.locator('.pl-poster [aria-pressed="true"]').count()).toBe(
        1
      );
      expect(await p.locator(".ic-note h2").textContent()).toBe(name);
      expect(await p.locator(".ic-note .ic-code").textContent()).toContain(
        code
      );
    }
    await button(p, "Bookmark topic").click();
    await button(p, "Mark complete").click();
    await p.goto(station + "?resume=1");
    expect(await button(p, "Bookmark topic").getAttribute("aria-pressed")).toBe(
      "true"
    );
    expect(await button(p, "Completed").getAttribute("aria-pressed")).toBe(
      "true"
    );
    expect(await p.locator(".ic-study .ic-code").textContent()).toContain(
      "1/5 complete"
    );
    await fits(p);
  });
}, 30000);

async function readStation(p: Page, state: string, feed: string, dose: string) {
  const panel = p.locator(".dose-panel");
  expect(await panel.locator(".feed-state").textContent()).toBe(state);
  expect(await panel.locator(".feed-output b").textContent()).toBe(feed);
  expect(await panel.locator(".feed-output strong").textContent()).toContain(
    dose
  );
}

it("separates pump output, dose, capacity and interlocks in both modes", async () => {
  await fixture(1280, async p => {
    await p.goto(station);
    const fault = p.getByLabel("Simulate a condition");
    const flow = p.getByRole("slider", { name: "Water flow" });
    // 25 kg/day at 150 g/L needs 6.944 L/h. Weak stock reduces only the dose.
    await readStation(p, "On target", "6.94 L/h", "2.50");
    await fault.selectOption("weak");
    await readStation(p, "Weak stock", "6.94 L/h", "1.88");
    await fault.selectOption("air");
    await readStation(p, "Low delivery", "2.43 L/h", "0.88");
    await fault.selectOption("block");
    await readStation(p, "High pressure", "0.00 L/h", "0.00");
    await fault.selectOption("empty");
    await readStation(p, "Empty", "0.00 L/h", "0.00");
    await fault.selectOption("normal");
    await button(p, "Manual").click();
    const command = p.getByRole("slider", { name: "Manual command" });
    await command.press("Home");
    await readStation(p, "Stopped", "0.00 L/h", "0.00");
    await command.press("End");
    await readStation(p, "Off target", "15.00 L/h", "5.40");
    await flow.press("Home");
    await readStation(p, "No flow", "0.00 L/h", "0.00");
    await flow.press("End");
    await readStation(p, "Off target", "15.00 L/h", "2.25");
    await button(p, "Flow paced").click();
    await readStation(p, "At capacity", "15.00 L/h", "2.25");
    await button(p, "Adjust stock").click();
    await p.getByRole("slider", { name: "Tank inventory" }).press("Home");
    await readStation(p, "Empty", "0.00 L/h", "0.00");
    await button(p, "Reset").click();
    await readStation(p, "On target", "6.94 L/h", "2.50");
    await button(p, "US").click();
    await readStation(p, "On target", "1.835 US gal/h", "2.50");
    await button(p, "Metric").click();
    await readStation(p, "On target", "6.94 L/h", "2.50");
  });
}, 30000);

it("grades a measured drawdown, rejects invalid input and accepts zero only on a stalled run", async () => {
  await fixture(390, async p => {
    await p.goto(station);
    await button(p, "Check pump calibration").click();
    const panel = p.locator(".dose-cal");
    const volume = panel.locator(".dc-current");
    const answer = panel.getByLabel("Measured feed (L/h)");
    const next = button(p, "Advance ten seconds");
    async function finish() {
      expect(await volume.textContent()).toBe("1800.00");
      for (let i = 0; i < 6; i++) await next.click();
      expect(await next.isDisabled()).toBe(true);
    }
    await finish();
    expect(await volume.textContent()).toBe("1684.26");
    await answer.fill("-1");
    await button(p, "Check").click();
    expect(await answer.getAttribute("aria-invalid")).toBe("true");
    await answer.fill("0");
    await answer.press("Enter");
    expect(await panel.locator(".dc-error").textContent()).toContain(
      "Try again"
    );
    await answer.fill("6,94");
    await answer.press("Enter");
    const feedback = panel.locator(".dc-feedback");
    expect(await feedback.textContent()).toContain("Correct");
    expect(await feedback.textContent()).toContain(
      "Drawdown matches the command"
    );
    await fits(p);
    await button(p, "Reset calibration").click();
    expect(await volume.textContent()).toBe("1800.00");
    expect(await answer.count()).toBe(0);
    await button(p, "Back to controls").click();
    await p.getByLabel("Simulate a condition").selectOption("block");
    await button(p, "Calibration").click();
    await finish();
    expect(await volume.textContent()).toBe("1800.00");
    await answer.fill("0");
    await answer.press("Enter");
    expect(await feedback.textContent()).toContain("Correct");
    expect(await feedback.textContent()).toContain(
      "No drawdown despite a positive command"
    );
    await button(p, "Back to controls").click();
    await readStation(p, "High pressure", "0.00 L/h", "0.00");
  });
}, 30000);

it("keeps standalone product calculations independent of the station and hides stale results", async () => {
  await fixture(390, async p => {
    await p.goto(station);
    const flow = p.getByRole("slider", { name: "Water flow" });
    await flow.press("End");
    await button(p, "Calculators").click();
    const results = p.locator(".dose-calc-results");
    const purity = p.locator("#chlorine-purity");
    const form = p.locator("#chem-form-select");
    expect(await results.textContent()).toContain("38.46 kg/day");
    await purity.fill("30");
    expect(await results.textContent()).toContain("83.33 kg/day");
    await form.selectOption("liquid");
    expect(await purity.isDisabled()).toBe(true);
    expect(await purity.inputValue()).toBe("12.5");
    expect(await results.textContent()).toContain("166.67 L/day");
    await form.selectOption("granular");
    expect(await purity.inputValue()).toBe("30");
    await p.locator("#chlorine-flow").fill("2000");
    await button(p, "Station").click();
    expect(await flow.inputValue()).toBe("24000");
    await readStation(p, "At capacity", "15.00 L/h", "2.25");

    for (const [name, value] of [
      ["Chlorine", "38.46 kg/day"],
      ["Alum", "300 kg/day"],
      ["Lime", "124.44 kg/day"],
      ["Fluoride", "6 kg/day"],
      ["Polymer", "1000 L/day"],
    ]) {
      await p
        .locator(".dose-presets")
        .getByRole("button", { name, exact: true })
        .click();
      await button(p, "Calculators").click();
      expect(await p.locator(".dose-calc h2").textContent()).toContain(
        name + " calculator"
      );
      const input = p.locator("#" + name.toLowerCase() + "-flow");
      await input.fill("");
      expect(await input.inputValue()).toBe("");
      await p.locator("#dose-calc-hint").waitFor({ state: "visible" });
      expect(
        await input.evaluate(field => document.activeElement === field)
      ).toBe(true);
      expect(await results.count()).toBe(0);
      await button(p, "Reset calculator").click();
      expect(await results.textContent()).toContain(value);
      await fits(p);
    }
  });
}, 30000);

it("replays the recorded air fault after both decisions, replacing earlier station edits", async () => {
  await fixture(390, async p => {
    await p.goto(station);
    await p.getByRole("slider", { name: "Water flow" }).press("Home");
    await button(p, "Scenarios").click();
    const cases = p.locator(".dose-cases");
    const choices = cases.locator(".pl-scenarios button");
    await choices.first().waitFor();
    expect(await choices.count()).toBe(4);
    await choices.first().click();
    const answers = cases.locator("fieldset button");
    await answers.first().click();
    expect(await cases.locator(".pl-note").textContent()).toContain(
      "Best answer"
    );
    expect(await answers.nth(1).isDisabled()).toBe(true);
    await button(p, "Next reading").click();
    await answers.nth(2).click();
    await button(p, "Review case").click();
    expect(await cases.textContent()).toContain("1 of 2 decisions correct");
    await fits(p);
    await button(p, "Try in simulator").click();
    await readStation(p, "Low delivery", "2.43 L/h", "0.88");
    expect(await p.getByLabel("Simulate a condition").inputValue()).toBe("air");
  });
}, 30000);

it("round trips through the shared quiz with US course, product and component context", async () => {
  await fixture(390, async p => {
    await p.goto(
      "https://echelonpass.com/chem-calc?country=US&state=GA&step=alum&token=ignore"
    );
    expect(await p.locator(".dose-panel").textContent()).toContain("US gal/h");
    const selector = p.getByRole("combobox", { name: "Practice course" });
    const [chosen] = await selector.selectOption({ index: 1 });
    const pump = p.locator(".pl-poster button").nth(2);
    await pump.click();
    await p.locator(".pl-nav a").click();
    await p.locator(".qs-option").first().waitFor();
    const params = new URL(p.url()).searchParams;
    expect(params.get("course")).toBe(chosen);
    expect(params.get("state")).toBe("GA");
    expect(params.get("part")).toBe("2");
    expect(params.get("step")).toBe("alum");
    expect(params.has("token")).toBe(false);
    await p
      .getByText("Back to chemical feed", { exact: false })
      .first()
      .click();
    expect(await pump.getAttribute("aria-pressed")).toBe("true");
    expect(await selector.inputValue()).toBe(chosen);
    expect(await p.locator(".feed-output strong").textContent()).toContain(
      "30.00"
    );
    await fits(p);
    await p.locator(".pl-ask").click();
    const input = p.locator(".ai-tutor-composer input");
    await input.fill("How does the alum metering pump work?");
    await input.press("Enter");
    await p.getByText("Offline tutor reply.").waitFor();
    expect(
      await p.evaluate(
        () => (window as Window & { lastTurn?: unknown }).lastTurn
      )
    ).toMatchObject({
      examType: chosen,
      processLab: {
        unit: "laboratory",
        us: true,
        dosing: { chemical: "alum", index: 2, mode: "auto", dose: 30 },
      },
    });
  });
}, 30000);

it("compares jars, resumes after a shared quiz and transfers only the dry dose to the US station", async () => {
  await fixture(390, async p => {
    await p.goto(
      "https://echelonpass.com/lab?country=US&state=GA&token=discard"
    );
    await p.locator(".jt-diagram").waitFor();
    await button(p, "Save for comparison").click();
    await button(p, "Storm runoff").click();
    await button(p, "See results").click();
    expect(await p.locator(".jt-compare").innerText()).toContain("51 mg/L");
    await p.locator(".jt-reads button").nth(4).click();
    await p.locator(".jt-choice .pl-primary").click();
    expect(await p.locator(".jt-feedback").textContent()).toContain(
      "Try again"
    );
    await p.locator(".jt-reads button").nth(3).press("Enter");
    await p.locator(".jt-choice .pl-primary").click();
    await p.locator(".pl-nav .pl-primary").click();
    await p.locator(".qs-option").first().waitFor();
    await p.getByText("Back to the jar test", { exact: false }).first().click();
    expect(await p.locator(".jt-compare").innerText()).toContain("51 mg/L");
    await p.locator(".jt-feedback a").click();
    expect(await p.getByLabel("Dose target").inputValue()).toBe("51");
    expect(await p.locator(".dose-panel").innerText()).toContain("US gal/h");
    const query = new URL(p.url()).searchParams;
    expect(query.get("state")).toBe("GA");
    expect(query.has("token")).toBe(false);
    await fits(p);
  });
}, 30000);

it("can reject all jars and return a water quality learner to their own course", async () => {
  await fixture(320, async p => {
    await p.goto("https://guide.test/lab?course=wqa");
    await p.getByLabel("Slow mix").press("End");
    await button(p, "See results").click();
    await button(p, "No jar meets both targets").click();
    expect(await p.locator(".jt-feedback").textContent()).toContain("Correct");
    expect(await p.locator(".jt-feedback a").count()).toBe(0);
    await fits(p);
    await p.getByText("Alum feed station").click();
    expect(
      await p.locator(".guide-nav__course a").getAttribute("href")
    ).toMatch(/^\/wqa(\?|$)/);
  });
}, 30000);

const turbidityUrl =
  "https://echelonpass.com/lab?country=US&course=us-class1-water&tab=turbidity&state=GA&token=ignore";
it("reveals suspect and repeat measurements and keeps the result after a quiz on mobile", async () => {
  await fixture(320, async p => {
    await p.goto(turbidityUrl);
    await p.locator(".tb-diagram").waitFor();
    await button(p, "Marked vial").click();
    await button(p, "Sample A").click();
    expect(await button(p, "Read sample A").count()).toBe(0);
    await button(p, "Select standard").click();
    await button(p, "Verify meter").click();
    await button(p, "Select sample A").click();
    await button(p, "Inspect vial").click();
    await button(p, "Read sample A").click();
    await button(p, "Clean vial").click();
    await button(p, "Read again").click();
    await button(p, "Select duplicate B").click();
    await button(p, "Read duplicate B").click();
    expect(await p.locator(".tb-log li b").allTextContents()).toEqual([
      "1.00 NTU",
      "0.48 NTU",
      "0.12 NTU",
      "0.13 NTU",
    ]);
    expect(await p.locator(".tb-qc").innerText()).toContain("8.0% RPD");
    await p.locator(".tb-choice").last().click();
    expect(await p.locator(".tb-note").innerText()).toContain("Try again");
    await p.locator(".tb-choice").first().click();
    expect(await p.locator(".tb-note").innerText()).toContain("Correct");
    await fits(p);
    await p.locator(".pl-nav .pl-primary").click();
    await p.locator(".qs-option").first().waitFor();
    await p.getByText("Back to turbidity", { exact: false }).first().click();
    expect(await p.locator(".tb-note").innerText()).toContain("Correct");
    expect(await p.locator(".tb-log li").count()).toBe(4);
    const href = await p
      .getByText("Inspect the filter", { exact: true })
      .getAttribute("href");
    const params = new URL(href!, p.url()).searchParams;
    expect(params.get("course")).toBe("us-class1-water");
    expect(params.get("unit")).toBe("filters");
    expect(params.get("state")).toBe("GA");
    expect(params.has("token")).toBe(false);
    await fits(p);
  });
}, 30000);

it("guards failed meter checks and flags poor precision on a different pair", async () => {
  await fixture(1280, async p => {
    await p.goto(turbidityUrl);
    const time = p.getByLabel("Trend time");
    await time.press("Home");
    expect(await p.locator(".tb-values strong").nth(1).innerText()).toBe(
      "0.12"
    );
    expect(
      (await p.locator(".tb-trends>svg").boundingBox())!.width
    ).toBeGreaterThan(240);
    await button(p, "Meter check").click();
    await button(p, "Verify meter").click();
    await button(p, "Sample A").click();
    expect(await p.locator(".tb-qc").innerText()).toContain("Hold samples");
    expect(await button(p, "Read sample A").count()).toBe(0);
    await p.locator(".tb-choice").last().click();
    expect(await p.locator(".tb-note").innerText()).toContain("Correct");
    await button(p, "Split results").click();
    await button(p, "Verify meter").click();
    await button(p, "Duplicate B").click();
    await button(p, "Read duplicate B").click();
    await button(p, "Sample A").click();
    await button(p, "Read sample A").click();
    expect(await p.locator(".tb-qc").innerText()).toContain("25.0% RPD");
    expect(await p.locator(".tb-note").count()).toBe(0);
    await fits(p);
  });
}, 30000);
