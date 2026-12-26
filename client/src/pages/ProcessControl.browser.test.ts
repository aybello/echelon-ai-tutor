import { readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { equipment } from "@shared/controlLesson";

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
    outdir: "/control-fixture",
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
        import Page from "@/pages/ProcessControl";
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

const station = "https://guide.test/instrumentation";
function button(p: Page, name: string) {
  return p.getByRole("button", { name, exact: true });
}
async function fits(p: Page) {
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
  ).toBe(true);
}

// Reduced motion holds the controller between deliberate ten-second steps.
// With a known starting level the feedback, alarms and trends are reproducible.
it("makes all seven station instruments keyboard inspectable offline and saves SCADA progress", async () => {
  await fixture(1280, async p => {
    await p.goto(station);
    const image = p.locator(".pl-view img");
    await image.evaluate((node: HTMLImageElement) => node.decode());
    expect(await image.getAttribute("src")).toBe("/process-lab/rigtwin.webp");
    const pins = p.locator(".pl-poster button");
    await pins.first().waitFor();
    expect(await pins.count()).toBe(7);
    for (const [i, [code, name]] of equipment.entries()) {
      const pin = pins.nth(i);
      expect(await pin.getAttribute("aria-label")).toBe(name);
      await pin.press("Enter");
      // Each selection moves focus to the detail panel on the next frame.
      // Wait for that handoff before moving the keyboard to the next pin.
      await p.locator(".ic-anchor:focus > .ic-note").waitFor();
      expect(await p.locator(".ic-note h2").innerText()).toBe(name);
      expect(await p.locator(".ic-note .ic-code").innerText()).toContain(code);
      expect(await pin.getAttribute("aria-pressed")).toBe("true");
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
    expect(await p.locator(".ic-study .ic-code").innerText()).toContain(
      "1/4 complete"
    );
  });
}, 30000);

it("inhibits filling at high-high in Manual and requires a safe reset even after acknowledgment", async () => {
  await fixture(390, async p => {
    await p.goto(station);
    await button(p, "Reset station").click();
    const advance = button(p, "Advance ten seconds");
    const read = p.locator(".ic-meters strong");
    expect(await read.nth(1).innerText()).toBe("40.0 L/s");
    await p.locator(".ic-modes").getByText("Manual", { exact: true }).click();
    const manual = p.getByRole("slider", { name: "Manual speed" });
    await p.locator("#ic-incident").selectOption("demand");
    expect(await p.locator(".ic-clear").innerText()).toContain("manual output stays fixed");
    await p.locator("#ic-incident").selectOption("normal");
    await button(p, "Event log").click();
    await button(p, "Controls ↓").click();
    await manual.press("End");
    expect(await p.locator(".ic-panel .ic-output b").innerText()).toBe(
      "100.0%"
    );
    expect(await read.nth(3).innerText()).toBe("40.0%");
    for (let i = 0; i < 6; i++) await advance.click();
    await p.locator(".ic-status").click();
    const trip = p.locator(".ic-alarm").filter({ hasText: "LSHH-101" });
    const reset = trip.getByRole("button", { name: "Reset trip" });
    expect(await reset.isDisabled()).toBe(true);
    expect(await read.nth(1).innerText()).toBe("0.0 L/s");
    await trip
      .getByRole("button", { name: "Acknowledge", exact: true })
      .click();
    expect(
      await trip.getByRole("button", { name: "Acknowledged" }).isDisabled()
    ).toBe(true);
    expect(await reset.isDisabled()).toBe(true);
    expect(await p.locator(".ic-status").innerText()).toContain(
      "1 unacknowledged"
    );
    await manual.press("Home");
    await advance.click();
    expect(await reset.isEnabled()).toBe(true);
    await reset.click();
    expect(await trip.count()).toBe(0);
    expect(await p.locator(".ic-alarm").innerText()).toContain("High level");
    await button(p, "Event log").click();
    const log = await p.locator(".ic-log").innerText();
    expect(log).toContain("High-high trip acknowledged");
    expect(log).toContain("High-high latch reset");
    await fits(p);
  });
}, 30000);

it("checks both calibration points before correction and preserves signal loss as a gap and an event", async () => {
  await fixture(320, async p => {
    await p.goto(station);
    await button(p, "Reset station").click();
    const fault = p.getByLabel("Simulate a condition");
    await fault.selectOption("bias");
    await p
      .locator(".ic-alarm")
      .getByText(/Check calibration/)
      .click();
    const panel = p.locator(".ic-cal");
    const apply = panel.getByRole("button", {
      name: "Apply simulated correction",
    });
    const points = panel.locator(".ic-cal-row strong");
    await panel.getByText("Test zero", { exact: true }).click();
    expect(await apply.isDisabled()).toBe(true);
    await panel.getByText("Test span", { exact: true }).click();
    expect(await points.allTextContents()).toEqual(["5.60 mA", "18.40 mA"]);
    expect(await panel.locator(".ic-span circle").count()).toBe(2);
    await apply.click();
    expect(await panel.locator(".ic-span circle").count()).toBe(0);
    expect(await fault.inputValue()).toBe("normal");
    await panel.getByText("Test zero", { exact: true }).click();
    await panel.getByText("Test span", { exact: true }).click();
    expect(await points.allTextContents()).toEqual(["4.00 mA", "20.00 mA"]);
    await fault.selectOption("signal");
    expect(await p.locator(".ic-indicator").innerText()).toContain(
      "Bad quality"
    );
    expect(await p.locator(".ic-meters strong").nth(1).innerText()).toBe(
      "0.0 L/s"
    );
    await button(p, "Advance ten seconds").click();
    await panel.getByText("Restore simulated signal").click();
    await button(p, "Advance ten seconds").click();
    expect(await p.locator(".ih-footer").innerText()).toContain(
      "Indicated gaps"
    );
    await button(p, "Event log").click();
    const history = p.locator(".ic-log");
    expect(await history.innerText()).toContain("LT-101 calibration restored");
    expect(
      await history
        .locator('[data-kind="alarm"]')
        .filter({ hasText: "Signal lost" })
        .count()
    ).toBe(1);
    expect(await history.innerText()).toContain("Signal lost cleared");
    await fits(p);
  });
}, 30000);

it("holds and releases a historic point during a PID step test and switches to flow at phone width", async () => {
  await fixture(320, async p => {
    await p.goto(station + "?step=pid");
    const chart = p.getByRole("slider", { name: "Inspect simulation time" });
    const gain = p.getByRole("slider", { name: "Proportional gain" });
    await gain.press("ArrowRight");
    expect(await gain.inputValue()).toBe("4.5");
    await button(p, "Reset gains").click();
    expect(await gain.inputValue()).toBe("4");
    await button(p, "Raise target by 10 points").click();
    expect(
      await p.getByRole("slider", { name: "Level setpoint" }).inputValue()
    ).toBe("70");
    await chart.press("Home");
    expect(await chart.getAttribute("aria-valuenow")).toBe("0");
    await button(p, "Advance ten seconds").click();
    expect(await chart.getAttribute("aria-valuenow")).toBe("0");
    await chart.press("Escape");
    expect(await chart.getAttribute("aria-valuenow")).toBe("70");
    await p.locator(".ih-tabs").getByText("Flow", { exact: true }).click();
    await button(p, "Inlet trace").click();
    expect(await button(p, "Outlet trace").isDisabled()).toBe(true);
    expect(await chart.getAttribute("aria-valuetext")).toContain("L/s");
    await fits(p);
  });
}, 20000);

it("keeps the US course and selected transmitter through shared quiz review and tutor context", async () => {
  await fixture(390, async p => {
    await p.goto(
      "https://echelonpass.com/instrumentation?country=US&state=GA&step=instruments&token=ignore"
    );
    expect(await p.locator(".ic-meters").innerText()).toContain("gpm");
    const selector = p.getByRole("combobox", { name: "Practice course" });
    const [chosen] = await selector.selectOption({ index: 1 });
    await p.locator(".pl-poster button").nth(2).click();
    await p.locator(".pl-nav a").click();
    await p.locator(".qs-option").first().waitFor();
    const params = new URL(p.url()).searchParams;
    expect(params.get("course")).toBe(chosen);
    expect(params.get("state")).toBe("GA");
    expect(params.get("part")).toBe("2");
    expect(params.get("step")).toBe("instruments");
    expect(params.has("token")).toBe(false);
    await p
      .getByText("Back to process control", { exact: false })
      .first()
      .click();
    expect(await p.locator(".ic-note h2").innerText()).toBe("Ultrasonic level");
    expect(await selector.inputValue()).toBe(chosen);
    await p.locator(".pl-ask").click();
    const input = p.locator(".ai-tutor-composer input");
    await input.fill("How does the level signal work?");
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
        control: { topic: "instruments", index: 2, mode: "auto", setpoint: 60 },
      },
    });
  });
}, 30000);

it("takes all four cases through both decisions and replays the matching fault from a fresh, paused controller", async () => {
  await fixture(390, async p => {
    await p.goto(station);
    const cases=p.locator(".inst-exercises");
    const conditions=["demand", "signal", "bias", "trip"];
    for (const [i, fault] of conditions.entries()){
      await cases.locator(".pl-scenarios button").nth(i).click();
      for (let stage=0;stage<2;stage++){
        expect(await cases.locator("fieldset button.right").count()).toBe(0);
        await cases.locator("fieldset button").nth(stage).click();
        expect(await cases.locator("fieldset button.right").count()).toBe(1);
        await cases.locator(".pl-primary").click();
      }
      expect(await cases.locator(".pl-note").count()).toBe(2);
      await cases.getByRole("button", { name: "Try in simulator" }).click();
      expect(await p.locator("#ic-incident").inputValue()).toBe(fault);
      expect(await p.locator(".ic-strip time").innerText()).toBe("00:00");
      expect(await p.locator(".ic-toggle").innerText()).toBe("Run");
      await button(p, "Advance ten seconds").click();
    }
    await p.reload();
    expect(await cases.locator(".pl-count").innerText()).toContain("4 / 4");
    await fits(p);
  });
},30000);
