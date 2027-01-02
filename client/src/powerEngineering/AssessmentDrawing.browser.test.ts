import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

let browser: Browser;
let html: string;
beforeAll(async () => {
  const assets = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
        import { flushSync } from "react-dom";
        import { createRoot } from "react-dom/client";
        import { AssessmentDrawing } from "./client/src/powerEngineering/AssessmentDrawing";

        const root = createRoot(document.querySelector("main"));
        const live = new Set();
        const create = URL.createObjectURL.bind(URL);
        const revoke = URL.revokeObjectURL.bind(URL);
        URL.createObjectURL = blob => {
          const url = create(blob);
          live.add(url);
          return url;
        };
        URL.revokeObjectURL = url => {
          live.delete(url);
          revoke(url);
        };

        function drawing(side) {
          const canvas = document.createElement("canvas");
          canvas.width = 2400;
          canvas.height = side === "tall" ? 3200 : 600;
          canvas.getContext("2d").fillRect(side === "left" ? 100 : 2100, 200, 200, 200);
          const bytes = atob(canvas.toDataURL("image/png").split(",")[1]);
          return {
            image: Uint8Array.from(bytes, c => c.charCodeAt(0)),
            description: "A square on the " + side + ".",
          };
        }

        // Deliberately allow an aborted request to finish after the next one.
        const requests = [];
        function load(signal) {
          return new Promise((resolve, reject) => requests.push({ signal, resolve, reject }));
        }
        function show(scopeKey) {
          flushSync(() => root.render(
            <AssessmentDrawing scopeKey={scopeKey} load={signal => load(signal)}>
              <button type="button">Continue exercise</button>
            </AssessmentDrawing>
          ));
        }
        function answer(index, kind) {
          const { resolve, reject } = requests[index];
          if (kind === "reject") return reject(new Error("Fixture unavailable"));
          if (kind === "broken") return resolve({
            image: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
            description: "An incomplete drawing.",
          });
          resolve(drawing(kind));
        }
        window.fixture = { show, answer, requests, live, unmount: () => root.unmount() };
        show("first");`,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const css = assets.outputFiles.find(f => f.path.endsWith(".css"))?.text ?? "";
  const js = assets.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  html = `<!doctype html><style>*{box-sizing:border-box}body{margin:0}${css}</style><main></main><script>${js.replaceAll("</script", "<\\/script")}</script>`;
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

async function withDrawing(
  width: number,
  check: (page: Page) => Promise<void>,
  clock = false
) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  const problems: string[] = [];
  try {
    page.setDefaultTimeout(1800);
    page.on("pageerror", error => problems.push(error.message));
    await page.route("**/*", route => {
      problems.push(route.request().resourceType());
      return route.abort();
    });
    if (clock) await page.clock.install();
    await page.setContent(html);
    await page.waitForFunction("fixture.requests.length === 1");
    await check(page);
    await page.evaluate("fixture.unmount()");
    expect(await page.evaluate("fixture.live.size")).toBe(0);
    expect(problems).toEqual([]);
  } finally {
    await page.close();
  }
}

function controls(page: Page) {
  const viewport = page.getByRole("region", {
    name: "Drawing viewport",
    exact: true,
  });
  const image = viewport.getByRole("img", {
    name: "Assessment drawing",
    exact: true,
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const summary = page
    .locator("details > summary")
    .filter({ hasText: /^Drawing description$/ });
  const imageWidth = () =>
    image.evaluate(async el => {
      await (el as HTMLImageElement).decode();
      return el.getBoundingClientRect().width;
    });
  return { viewport, image, button, summary, imageWidth };
}

it.each([320, 390, 1440])(
  "fits and zooms the drawing without widening the page at %d px",
  async width => {
    await withDrawing(width, async page => {
      const { viewport, image, button, summary, imageWidth } = controls(page);
      await page.evaluate('fixture.answer(0, "left")');
      const fitted = await imageWidth();
      expect(fitted).toBeGreaterThan(0);
      expect(fitted).toBeLessThanOrEqual(
        await viewport.evaluate(el => el.clientWidth)
      );
      expect(await image.getAttribute("alt")).toBe("Assessment drawing");
      expect(await viewport.evaluate(el => el.tabIndex)).toBe(0);
      const description = page.getByText("A square on the left.", {
        exact: true,
      });
      expect(await description.isVisible()).toBe(false);
      await summary.press("Enter");
      expect(await description.isVisible()).toBe(true);

      await button("Zoom in").click();
      expect(await imageWidth()).toBeGreaterThan(fitted);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
      await viewport.evaluate(el => el.scrollTo(0, 0));
      await viewport.press("ArrowRight");
      await page.waitForFunction("document.activeElement.scrollLeft > 0");
      expect(await viewport.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
      await button("Zoom out").click();
      expect(await imageWidth()).toBe(fitted);
      await button("Zoom in").press("Enter");
      expect(await imageWidth()).toBeGreaterThan(fitted);
      await button("Fit drawing").click();
      expect(await imageWidth()).toBe(fitted);
      expect(await viewport.evaluate(el => el.scrollLeft)).toBe(0);
      expect(await page.evaluate("fixture.requests.length")).toBe(1);
    });
  }
);

it("clears the previous scope and ignores a late drawing after a second switch", async () => {
  await withDrawing(390, async page => {
    const { viewport, image, button, summary, imageWidth } = controls(page);
    await page.evaluate('fixture.answer(0, "left")');
    const fitted = await imageWidth();
    await summary.click();
    await button("Zoom in").click();
    await viewport.evaluate(el => el.scrollTo(50, 0));
    // A parent render with a new callback but the same scope preserves the view.
    await page.evaluate('fixture.show("first")');
    expect(await page.evaluate("fixture.requests.length")).toBe(1);
    expect(await viewport.evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    expect(await page.locator("details[open]").count()).toBe(1);
    expect(await page.evaluate("fixture.live.size")).toBe(1);

    await page.evaluate('fixture.show("second")');
    await page.waitForFunction("fixture.requests.length === 2");
    expect(await page.locator("img").count()).toBe(0);
    expect(await page.getByRole("main").textContent()).not.toContain(
      "A square"
    );
    expect(await page.evaluate("fixture.live.size")).toBe(0);
    await page.evaluate('fixture.show("third")');
    await page.waitForFunction("fixture.requests.length === 3");
    expect(await page.evaluate("fixture.requests[1].signal.aborted")).toBe(
      true
    );
    await page.evaluate('fixture.answer(2, "right")');
    expect(await imageWidth()).toBe(fitted);
    expect(await viewport.evaluate(el => el.scrollLeft)).toBe(0);
    expect(await page.locator("details[open]").count()).toBe(0);
    const current = await image.getAttribute("src");
    await page.evaluate('fixture.answer(1, "left")');
    await summary.click();
    expect(
      await page
        .getByText("A square on the right.", { exact: true })
        .isVisible()
    ).toBe(true);
    expect(await page.getByRole("main").textContent()).not.toContain(
      "on the left"
    );
    expect(await image.getAttribute("src")).toBe(current);
    expect(await page.evaluate("[...fixture.live]")).toEqual([current]);
  });
});

it.each(["reject", "broken"])(
  "offers a fresh request after a failed load (%s)",
  async failure => {
    await withDrawing(390, async page => {
      const { image, button, imageWidth } = controls(page);
      const alert = page.getByRole("alert");
      await page.evaluate(`fixture.answer(0, "${failure}")`);
      await alert.waitFor();
      expect(await image.count()).toBe(0);
      expect(await page.getByRole("main").textContent()).not.toContain(
        "An incomplete drawing."
      );
      expect(await page.evaluate("fixture.live.size")).toBe(0);
      await button("Try again").click();
      await page.waitForFunction("fixture.requests.length === 2");
      await page.evaluate('fixture.answer(1, "right")');
      expect(await imageWidth()).toBeGreaterThan(0);
      expect(await alert.count()).toBe(0);
      expect(await page.evaluate("fixture.requests.length")).toBe(2);
    });
  }
);

it("fits a portrait drawing in both dimensions and resets both axes", async () => {
  await withDrawing(1440, async page => {
    const { image, viewport, button, imageWidth } = controls(page);
    await page.evaluate('fixture.answer(0, "tall")');
    const width = await imageWidth();
    const box = () =>
      viewport.evaluate(el => [
        el.scrollLeft,
        el.scrollTop,
        el.scrollWidth - el.clientWidth,
        el.scrollHeight - el.clientHeight,
      ]);
    expect(await box()).toEqual([0, 0, 0, 0]);
    expect(
      await image.evaluate(el => el.getBoundingClientRect().height)
    ).toBeLessThanOrEqual(490);
    await button("Zoom in").press("Enter");
    await viewport.evaluate(el => (el.scrollTop = 120));
    expect((await box())[1]).toBeGreaterThan(0);
    await button("Fit drawing").press("Enter");
    expect(await imageWidth()).toBe(width);
    expect(await box()).toEqual([0, 0, 0, 0]);
    await page.evaluate('fixture.show("  ")');
    expect(await image.count()).toBe(0);
    expect(await page.evaluate("fixture.live.size")).toBe(0);
  });
});

it("retains keyboard focus on reaching either zoom limit", async () => {
  await withDrawing(390, async page => {
    const { button, imageWidth } = controls(page);
    await page.evaluate('fixture.answer(0, "left")');
    const fitted = await imageWidth();
    for (const direction of ["Zoom in", "Zoom out"]) {
      const control = button(direction);
      await control.focus();
      for (let i = 0; i < 4; i++) await page.keyboard.press("Enter");
      expect(await control.evaluate(el => el === document.activeElement)).toBe(
        true
      );
      expect(await control.isDisabled()).toBe(true);
      await page.keyboard.press("Enter");
      expect(await imageWidth()).toBe(
        fitted * (direction === "Zoom in" ? 4 : 1)
      );
    }
  });
});

it("recovers from a stalled drawing and gates the exercise until decode", async () => {
  await withDrawing(
    390,
    async page => {
      const { button, image, summary } = controls(page);
      const next = button("Continue exercise");
      expect(await next.count()).toBe(0);
      await page.clock.fastForward(15001);
      await page.getByRole("alert").waitFor();
      expect(await page.evaluate("fixture.requests[0].signal.aborted")).toBe(
        true
      );
      expect(await next.count()).toBe(0);
      await button("Try again").click();
      await page.waitForFunction("fixture.requests.length === 2");
      await page.evaluate('fixture.answer(0, "left")');
      expect(await image.count()).toBe(0);
      expect(await next.count()).toBe(0);
      await page.evaluate('fixture.answer(1, "right")');
      await next.waitFor();
      await summary.click();
      expect(
        await page
          .getByText("A square on the right.", { exact: true })
          .isVisible()
      ).toBe(true);
      await page.clock.fastForward(16000);
      expect(await next.isVisible()).toBe(true);
      await page.evaluate('fixture.show("next")');
      expect(await next.count()).toBe(0);
      expect(await image.count()).toBe(0);
      expect(await page.evaluate("fixture.live.size")).toBe(0);
    },
    true
  );
});

it("removes the exercise and offers retry if the displayed drawing fails", async () => {
  await withDrawing(390, async page => {
    const { image, button } = controls(page);
    const next = button("Continue exercise");
    await page.evaluate('fixture.answer(0, "left")');
    await next.waitFor();
    await image.dispatchEvent("error");
    await page.getByRole("alert").waitFor();
    expect(await next.count()).toBe(0);
    expect(await page.evaluate("fixture.live.size")).toBe(0);
    await button("Try again").click();
    await page.waitForFunction("fixture.requests.length === 2");
    await page.evaluate('fixture.answer(1, "right")');
    await next.waitFor();
    expect(await page.evaluate("fixture.live.size")).toBe(1);
  });
});

it("expires a stalled decode and ignores its late completion after retry", async () => {
  await withDrawing(
    390,
    async page => {
      const { button, image } = controls(page);
      const next = button("Continue exercise");
      await page.evaluate(`
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function() {
        HTMLImageElement.prototype.decode = decode;
        return new Promise(done => fixture.resume = done);
      };
      fixture.answer(0, "left")
    `);
      await page.waitForFunction("!!fixture.resume");
      expect(await next.count()).toBe(0);
      await page.clock.fastForward(15001);
      await page.getByRole("alert").waitFor();
      expect(await page.evaluate("fixture.live.size")).toBe(0);
      await button("Try again").click();
      await page.waitForFunction("fixture.requests.length === 2");
      await page.evaluate('fixture.answer(1, "right")');
      await next.waitFor();
      const current = await image.getAttribute("src");
      await page.evaluate("fixture.resume()");
      await page.clock.fastForward(16000);
      expect(await image.getAttribute("src")).toBe(current);
      expect(await page.evaluate("[...fixture.live]")).toEqual([current]);
      expect(await next.isVisible()).toBe(true);
    },
    true
  );
});
