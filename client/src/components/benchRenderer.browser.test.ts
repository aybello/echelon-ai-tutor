import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Reuse the ProcessLab.browser.test.ts offline esbuild/Chromium harness:
// actual lab parents, benches, diagrams and controls; only GPU code is synthetic.
let browser: Browser;
let html: string;
const scripts = new Map<string, string>();
type Lab = "jar" | "meter";
type Probe = {
  armed: boolean;
  cleanupThrows: boolean;
  renders: number;
  disposals: number;
  disconnects: number;
  mounts: number;
  resize: () => void;
};
declare global {
  interface Window {
    benchProbe: Probe;
    unmountBenchFixture: () => void;
  }
}

beforeAll(async () => {
  const result = await build({
    bundle: true,
    write: false,
    format: "esm",
    splitting: true,
    jsx: "automatic",
    outdir: "/bench-fixture",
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
        import JarTest, {useJarTrial} from "@/components/jarTest/JarTest";
        import TurbidityLab, {useTurbidity} from "@/components/turbidity/TurbidityLab";
        import "@/components/jarTest/JarTest.css";
        const params = new URLSearchParams(location.search);
        window.benchProbe = {
          armed: params.has("initialFailure"), cleanupThrows: params.has("cleanupThrows"),
          renders: 0, disposals: 0, disconnects: 0, mounts: 0,
        };
        window.ResizeObserver = class {
          constructor(callback) { window.benchProbe.resize = () => callback([], this); }
          observe() {}
          disconnect() {
            window.benchProbe.disconnects++;
            if (window.benchProbe.cleanupThrows) throw Error("Synthetic disconnect failure");
          }
        };
        function Jar() {
          const session = useJarTrial(true);
          return <div className="jt-lab"><div className="pl-body"><JarTest session={session} link={route => route}/></div></div>;
        }
        function Meter() {
          const session = useTurbidity();
          return <div className="jt-lab tb-lab"><div className="pl-body"><TurbidityLab session={session} quiz="/quiz" filterLink="/filters"/></div></div>;
        }
        const root = createRoot(document.getElementById("root"));
        window.unmountBenchFixture = () => root.unmount();
        root.render(params.get("lab") === "jar" ? <Jar/> : <Meter/>);
      `,
    },
    plugins: [
      {
        name: "synthetic-gpu-only",
        setup(b) {
          b.onResolve({ filter: /\/(webglSupport|bench3d|meter)$/ }, args => ({
            path: args.path.split("/").pop()!,
            namespace: "fixture",
          }));
          b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
            loader: "js",
            contents:
              args.path === "webglSupport"
                ? "export const supportsWebGL2 = () => true"
                : `
              export function ${args.path === "bench3d" ? "mountBench" : "mountMeter"}(canvas) {
                const p = window.benchProbe;
                p.mounts++;
                return {
                  render() { p.renders++; if (p.armed) throw Error("Synthetic late renderer failure"); },
                  pick() { return "sample"; },
                  dispose() {
                    p.disposals++;
                    // Disposal can synchronously lose context as well as throw.
                    canvas.dispatchEvent(new Event("webglcontextlost"));
                    if (p.cleanupThrows) throw Error("Synthetic disposal failure");
                  },
                };
              }
            `,
          }));
        },
      },
    ],
  });
  for (const file of result.outputFiles) {
    if (file.path.endsWith(".js"))
      scripts.set("/" + file.path.split("/").pop(), file.text);
  }
  const css = result.outputFiles.find(file =>
    file.path.endsWith("/stdin.css")
  )!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>body{margin:0}${css}</style><div id="root"></div><script type="module" src="/stdin.js"></script>`;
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

async function fixture(
  lab: Lab,
  query: string,
  run: (page: Page) => Promise<void>
) {
  const context = await browser.newContext({
    viewport: { width: 1100, height: 900 },
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.route("**/*", route => {
    const req = route.request();
    const url = new URL(req.url());
    const script = scripts.get(url.pathname);
    if (
      url.origin === "https://bench.test" &&
      script &&
      req.resourceType() === "script"
    )
      return route.fulfill({ contentType: "text/javascript", body: script });
    if (
      url.origin === "https://bench.test" &&
      req.resourceType() === "document"
    )
      return route.fulfill({ contentType: "text/html", body: html });
    unexpected.push(req.url());
    return route.abort();
  });
  try {
    await page.goto(`https://bench.test/?lab=${lab}${query}`);
    await run(page);
    expect(errors).toEqual([]);
    expect(unexpected).toEqual([]);
  } finally {
    await context.close();
  }
}

async function diagram(page: Page, lab: Lab) {
  await page
    .locator(lab === "jar" ? ".jt-diagram" : ".tb-diagram")
    .waitFor({ state: "visible" });
  const canvas = page.locator("canvas");
  expect(await canvas.getAttribute("tabindex")).toBe("-1");
  if (lab === "jar") {
    expect(await canvas.evaluate(el => getComputedStyle(el).opacity)).toBe("0");
    expect(await page.locator(".jt-toolbar").innerText()).toContain(
      "Bench diagram"
    );
  } else {
    expect(await canvas.evaluate(el => getComputedStyle(el).visibility)).toBe(
      "hidden"
    );
    expect(await page.locator(".tb-visual").getAttribute("data-view")).toBe(
      "diagram"
    );
  }
}

async function publicControls(page: Page, lab: Lab) {
  if (lab === "jar") {
    const jar = page
      .getByRole("group", { name: "Jar readings" })
      .getByRole("button")
      .nth(2);
    await jar.press("Enter");
    expect(await jar.getAttribute("aria-pressed")).toBe("true");
    await page
      .getByRole("button", { name: "Storm runoff", exact: true })
      .click();
    expect(
      await page.getByRole("slider", { name: "Jar 3 alum dose" }).inputValue()
    ).toBe("39");
    await page
      .getByRole("button", { name: "See results", exact: true })
      .click();
    expect(
      await page
        .getByRole("progressbar", { name: "Simulation progress" })
        .getAttribute("value")
    ).toBe("16");
  } else {
    await page
      .getByRole("button", { name: "Inspect selected vial", exact: true })
      .press("Enter");
    expect(await page.locator(".tb-diagram").getAttribute("viewBox")).toBe(
      "0 0 220 320"
    );
    await page
      .getByRole("button", { name: "Show full bench", exact: true })
      .click();
    expect(await page.locator(".tb-diagram").getAttribute("viewBox")).toBe(
      "0 0 800 345"
    );
    const sample = page
      .getByRole("group", { name: "Select a vial" })
      .getByRole("button")
      .nth(1);
    await sample.press("Enter");
    expect(await sample.getAttribute("aria-pressed")).toBe("true");
    const duplicate = page
      .getByRole("group", { name: "Select a vial" })
      .getByRole("button")
      .nth(2);
    await duplicate.click();
    await page
      .getByRole("button", { name: "Read duplicate B", exact: true })
      .click();
    expect(await page.getByRole("status").innerText()).not.toContain("—");
    expect(
      await page
        .getByRole("button", { name: "Make a decision", exact: true })
        .isEnabled()
    ).toBe(true);
  }
}

for (const lab of ["jar", "meter"] as const) {
  for (const trigger of ["update", "resize"] as const) {
    for (const cleanupThrows of [false, true]) {
      it(`${lab}: falls back after successful mount and ${trigger} failure (cleanup throws: ${cleanupThrows})`, async () => {
        await fixture(
          lab,
          cleanupThrows ? "&cleanupThrows" : "",
          async page => {
            const rotate = page.getByRole("button", {
              name: lab === "jar" ? "Turn bench right" : "Rotate meter right",
            });
            await rotate.waitFor();
            expect(await page.locator("canvas").getAttribute("tabindex")).toBe(
              "0"
            );
            expect(
              await page
                .locator(lab === "jar" ? ".jt-diagram" : ".tb-diagram")
                .count()
            ).toBe(0);
            expect(
              await page.evaluate(() => window.benchProbe.renders)
            ).toBeGreaterThan(0);
            await page.evaluate(() => {
              window.benchProbe.armed = true;
            });
            if (trigger === "update") await rotate.click();
            else await page.evaluate(() => window.benchProbe.resize());
            await diagram(page, lab);
            const rendered = await page.evaluate(
              () => window.benchProbe.renders
            );
            // Queued observer deliveries and repeated context loss must be no-ops.
            await page.evaluate(() => {
              window.benchProbe.resize();
              document
                .querySelector("canvas")!
                .dispatchEvent(new Event("webglcontextlost"));
              window.benchProbe.resize();
            });
            await publicControls(page, lab);
            await diagram(page, lab);
            await page.evaluate(() => window.unmountBenchFixture());
            expect(
              await page.evaluate(() => ({
                renders: window.benchProbe.renders,
                disposals: window.benchProbe.disposals,
                disconnects: window.benchProbe.disconnects,
                mounts: window.benchProbe.mounts,
              }))
            ).toEqual({
              renders: rendered,
              disposals: 1,
              disconnects: 1,
              mounts: 1,
            });
            await page.evaluate(() => window.benchProbe.resize());
          }
        );
      }, 20000);
    }
  }
  it(`${lab}: initial render failure cannot restore 3D over fallback even when cleanup throws`, async () => {
    await fixture(lab, "&initialFailure&cleanupThrows", async page => {
      await page.waitForFunction(() => window.benchProbe.disposals === 1);
      await diagram(page, lab);
      await publicControls(page, lab);
    });
  }, 15000);
  it(`${lab}: unmount disposes a healthy renderer once despite throwing cleanup and stale resize`, async () => {
    await fixture(lab, "&cleanupThrows", async page => {
      await page.locator("canvas[tabindex='0']").waitFor();
      const renders = await page.evaluate(() => window.benchProbe.renders);
      await page.evaluate(() => {
        window.unmountBenchFixture();
        window.benchProbe.resize();
      });
      expect(
        await page.evaluate(() => ({
          renders: window.benchProbe.renders,
          disposals: window.benchProbe.disposals,
          disconnects: window.benchProbe.disconnects,
        }))
      ).toEqual({ renders, disposals: 1, disconnects: 1 });
    });
  }, 15000);
}
