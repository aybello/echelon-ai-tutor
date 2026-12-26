import { readFileSync } from "node:fs";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { details, views } from "@shared/pumpLessons";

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
    outdir: "/pump-fixture",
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
        import Page from "@/pages/PumpingSystems";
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

it("opens every inspection point without WebGL, checks the selected context and completes a topic", async () => {
  await fixture(1280, async p => {
    await p.goto("https://guide.test/pumping");
    expect(await p.locator('meta[name="robots"]').getAttribute("content")).toBe("index, follow");
    expect(await p.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://echeloninstitute.ca/pumping");
    const meters = p.locator(".rig-meters strong");
    expect(await meters.first().innerText()).toBe("64.5 L/s");
    await p.locator(".rig-modes button").nth(1).click();
    expect(await meters.first().innerText()).toBe("91.3 L/s");
    for (const [idx, v] of views.entries()) {
      await p.locator(".rig-views button").nth(idx).click();
      const poster = p.locator(".pl-view img");
      await poster.evaluate((im: HTMLImageElement) => im.decode());
      expect(await poster.getAttribute("src")).toBe(
        "/process-lab/rig" + v + ".webp"
      );
      const buttons = p.locator(".pl-poster button");
      // The image can decode before React mounts the no-WebGL controls.
      await buttons.first().waitFor({ state: "visible" });
      expect(await buttons.count()).toBe(details[v].length);
      for (const [i, line] of details[v].entries()) {
        await buttons.nth(i).press("Enter");
        expect(await p.locator(".rig-lesson h2").innerText()).toBe(line[0]);
        expect(
          await p.locator(".pl-tabs button").nth(i).getAttribute("aria-pressed")
        ).toBe("true");
      }
    }
    await p.getByRole("button", { name: "Bookmark topic" }).click();
    await p.getByRole("button", { name: "Mark complete" }).click();
    await p.locator(".pl-ask").click();
    const q = p.locator(".ai-tutor-composer input");
    await q.fill("Where is this?");
    await q.press("Enter");
    await p.getByText("Offline tutor reply.").waitFor();
    expect(
      await p.evaluate(
        () => (window as Window & { lastTurn?: unknown }).lastTurn
      )
    ).toMatchObject({
      processLab: {
        unit: "pump",
        pumping: { view: "valves", index: 4, mode: "parallel", staticHead: 20 },
      },
    });
    await p.goto("https://guide.test/pumping?step=cutaway");
    expect(
      await p
        .getByRole("button", { name: "Bookmark topic" })
        .getAttribute("aria-pressed")
    ).toBe("true");
    expect(await p.locator(".rig-track").innerText()).toContain("1 / 4");
  });
}, 30000);
it("keeps the exact point and local region on the standard quiz return", async () => {
  await fixture(390, async p => {
    await p.goto(
      "https://echelonpass.com/pumping?country=US&state=GA&view=impeller&step=cutaway&part=1&speed=90&fault=suction&token=ignore"
    );
    expect(await p.locator(".rig-meters").innerText()).toContain("gpm");
    const selector = p.getByRole("combobox", { name: "Practice course" });
    const [chosen] = await selector.selectOption({ index: 1 });
    await p.locator(".pl-nav a").click();
    await p.locator(".qs-option").first().waitFor();
    expect(await p.locator('meta[name="robots"]').getAttribute("content")).toBe("noindex, nofollow");
    expect(await p.locator('link[rel="canonical"]').count()).toBe(0);
    expect(p.url()).toContain("state=GA");
    expect(new URL(p.url()).searchParams.get("course")).toBe(chosen);
    expect(p.url()).not.toContain("token");
    await p
      .getByText("Back to pumping systems", { exact: false })
      .first()
      .click();
    await p.locator(".pl-poster").waitFor();
    expect(await selector.inputValue()).toBe(chosen);
    expect(await p.locator(".rig-lesson h2").innerText()).toBe("Impeller");
    expect(await p.locator('[aria-label="Speed command"]').inputValue()).toBe(
      "90"
    );
    expect(
      await p.locator(".rig-options button[aria-pressed=true]").innerText()
    ).toContain("Restricted inlet");
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBe(true);
  });
}, 20000);
it("distinguishes no delivery from a trip and compares simultaneous head, efficiency and NPSH with a cursor", async () => {
  await fixture(320, async p => {
    await p.goto("https://guide.test/pumping?step=curves");
    const menu = p.locator(".rig-curve-tabs button");
    for (let i = 0; i < 3; i++) {
      await menu.nth(i).click();
      const inspect = p.locator(".rig-curve-plot input");
      await inspect.press("ArrowRight");
      expect(await p.locator(".rig-curve").innerText()).toContain("Inspecting");
      await inspect.press("Escape");
      expect(await p.locator(".rig-curve").innerText()).toContain("Duty point");
    }
    await p.getByLabel("Speed command").press("Home");
    expect(await p.locator(".rig-signal").innerText()).toContain("No delivery");
    expect(await p.locator(".rig-meters strong").nth(2).innerText()).toBe("—");
    expect(await p.locator(".rig-curve-mark").count()).toBe(0);
    await p.locator(".rig-options button").last().click();
    expect(await p.locator(".rig-curve").innerText()).toContain(
      "Pumps stopped"
    );
    await p.locator(".pl-nav button").nth(2).click();
    await p.locator(".rig-control .pl-text").click();
    await p.locator(".rig-table button").nth(1).click();
    expect(await p.locator(".rig-meters").innerText()).toContain("91.3 L/s");
    expect(await p.locator(".rig-table").innerText()).toContain("+41.4%");
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBe(true);
    await p.locator(".pl-nav button").last().click();
    await p.locator(".rig-fields input").first().fill("");
    expect(await p.locator(".rig-results").innerText()).not.toMatch(
      /NaN|Infinity/
    );
    await p.locator(".rig-affinity button").click();
    expect(await p.locator(".rig-results").innerText()).toContain("96.6 L/s");
    await p.getByText("Practise this topic").click();
    await p.locator("#pump-check button").first().waitFor();
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
    ).toBe(true);
  });
}, 20000);
it("holds back scenario evidence, then loads the reviewed fault and preserves completion", async () => {
  await fixture(390, async p => {
    await p.goto("https://guide.test/pumping");
    for (const [i, pair] of [
      [1, 2],
      [0, 1],
      [2, 0],
      [1, 0],
    ].entries()) {
      await p.locator(".pump-diagnostics .pl-scenarios button").nth(i).click();
      const exercise = p.locator(".pump-diagnostics .pl-case");
      for (const c of pair) {
        expect(await exercise.locator(".pl-primary").count()).toBe(0);
        await exercise.locator("fieldset button").nth(c).click();
        await exercise.locator(".pl-primary").click();
      }
      expect(await exercise.innerText()).toContain("2 of 2");
      await exercise.getByText("Load in 3D").click();
      expect(await p.locator(".rig-lesson h2").innerText()).toBe(
        [
          "Impeller eye",
          "Check valve",
          "Variable-frequency drive",
          "Control valve",
        ][i]
      );
      await exercise.getByText("Exit scenario").click();
    }
    await p.reload();
    expect(await p.locator(".pump-diagnostics").innerText()).toContain("4 / 4");
  });
}, 30000);
