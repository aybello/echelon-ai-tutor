import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";

let browser: Browser;
let script: string;
let styles: string;

beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, outdir: "/virtual", format: "iife", jsx: "automatic",
    alias: { "@": resolve("client/src"), "@shared": resolve("shared") },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {CIRCUIT_DRAWINGS, CircuitDrawing} from './client/src/components/electrician309a/CircuitDrawings';
      createRoot(document.getElementById('root')).render(CIRCUIT_DRAWINGS.map(({id}) => <CircuitDrawing key={id} id={id} />));
    ` },
  });
  script = result.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  styles = result.outputFiles.find(file => file.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ headless: true,
    ...(process.env.UI_TEST_CHROMIUM_PATH ? { executablePath: process.env.UI_TEST_CHROMIUM_PATH } : {}) });
}, 30_000);
afterAll(async () => { await browser?.close(); });

/** Opens every drawing on a page with a 16px margin. `card` adds the padding of a question card. */
async function open(width: number, card = 18) {
  const page = await browser.newPage({ viewport: { width, height: 800 } });
  await page.setContent(`<style>*{box-sizing:border-box}body{margin:16px}${styles}</style><div id="root" style="padding:${card}px"></div>`);
  await page.addScriptTag({ content: script });
  await page.locator('[data-circuit-drawing="E22"]').waitFor();
  return page;
}

describe("circuit drawings on real screens", () => {
  // At 390px the card leaves 320px for a drawing. At 320px only the page margin is allowed for.
  for (const [width, card] of [[320, 0], [390, 18], [1280, 18]]) {
    it(`shows every whole drawing with readable, separate labels and no sideways scrolling at ${width}px`, async () => {
      const page = await open(width, card);
      try {
        const report = await page.evaluate(() => {
          const problems: string[] = [];
          if (document.documentElement.scrollWidth > window.innerWidth) problems.push("page scrolls sideways");
          const drawings = [...document.querySelectorAll<SVGSVGElement>("[data-circuit-drawing] svg")];
          for (const svg of drawings) {
            const id = svg.closest<HTMLElement>("[data-circuit-drawing]")!.dataset.circuitDrawing;
            const frame = svg.getBoundingClientRect();
            const scroller = svg.closest<HTMLElement>(".circuit-drawing-scroll")!;
            const view = scroller.getBoundingClientRect();
            if (scroller.scrollWidth > scroller.clientWidth || frame.left < view.left || frame.right > view.right)
              problems.push(`${id} needs ${scroller.scrollWidth}px and has ${scroller.clientWidth}px`);
            if (scroller.hasAttribute("tabindex")) problems.push(`${id} has a scrolling tab stop`);
            if (frame.width > 360) problems.push(`${id} is blown up to ${frame.width}px`);
            const scale = frame.width / svg.viewBox.baseVal.width;
            const labels = [...svg.querySelectorAll("text")].map(node => ({
              text: node.textContent, size: parseFloat(getComputedStyle(node).fontSize) * scale, box: node.getBoundingClientRect(),
            }));
            labels.forEach((label, index) => {
              const { box } = label;
              if (label.size < 12) problems.push(`${id} ${label.text} is ${label.size}px`);
              if (box.left < frame.left || box.right > frame.right || box.top < frame.top || box.bottom > frame.bottom)
                problems.push(`${id} ${label.text} is clipped`);
              // Line boxes include empty space above and below the letters.
              const trim = 4 * scale;
              for (const other of labels.slice(index + 1)) {
                if (box.left < other.box.right && other.box.left < box.right &&
                  box.top + trim < other.box.bottom - trim && other.box.top + trim < box.bottom - trim)
                  problems.push(`${id} ${label.text} overlaps ${other.text}`);
              }
            });
          }
          return { count: drawings.length, problems };
        });
        expect(report).toEqual({ count: 22, problems: [] });
      } finally { await page.close(); }
    });
  }

  it("scrolls in a named region from the keyboard when the space is too narrow", async () => {
    const page = await open(320);
    try {
      const region = page.getByRole("region", { name: "Circuit drawing: Forward-reverse control, 120 V" });
      expect(await region.getAttribute("tabindex")).toBe("0");
      await region.focus();
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => region.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);

      // The tab stop goes away once the drawing fits.
      await page.setViewportSize({ width: 390, height: 800 });
      await expect.poll(() => region.getAttribute("tabindex")).toBeNull();
    } finally { await page.close(); }
  });
});
