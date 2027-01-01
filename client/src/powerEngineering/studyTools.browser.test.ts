import { build } from "esbuild";
import { chromium, type Browser } from "@playwright/test";
import { beforeAll, afterAll, it, expect } from "vitest";

let browser: Browser;
let html: string;
beforeAll(async () => {
  const assets = await build({
    stdin: {
      contents: `import {createRoot} from "react-dom/client";
    import {StudyTools} from "./client/src/powerEngineering/StudyTools";
    createRoot(document.querySelector("main")).render(<StudyTools/>);`,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    write: false,
    bundle: true,
    jsx: "automatic",
    outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const source = (ext: string) =>
    assets.outputFiles.find(f => f.path.endsWith(ext))!.text;
  html = `<!doctype html><style>body{margin:0}${source(".css")}</style><main></main><script>${source(".js").replaceAll("</script", "<\\/script")}</script>`;
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

it.each([390, 1440])(
  "keeps study tools readable and preserves the lookup at %d px",
  async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    try {
      await page.route("**/*", r => r.abort());
      await page.setContent(html);
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const report = page.getByRole("status");
      const pressure = page.locator("input").first();
      expect(await report.innerText()).toContain("825 kPa");
      expect(await page.locator(".pe-set").innerText()).toContain(
        "1–16529 kPa"
      );
      await pressure.fill("16529");
      expect(await report.innerText()).toContain("16529 kPa");
      await pressure.fill("101.325");
      expect(await report.innerText()).toContain("99.97");
      await button("Boiler diagram").click();
      await button("Heated risers").click();
      expect(await page.locator(".pe-steps p").innerText()).toContain(
        "bubbles"
      );
      expect(await page.getByRole("img").isVisible()).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
      await button("Steam tables").click();
      expect(await pressure.inputValue()).toBe("101.325");
      await button("Superheated").click();
      const temp = page.locator("input").last();
      await temp.fill("75");
      expect(await page.getByRole("alert").innerText()).toContain("saturation");
      expect(await page.getByRole("table").count()).toBe(0);
      await temp.fill("201");
      expect(await report.innerText()).toContain("201 °C");
      expect(await page.getByRole("table").isVisible()).toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
    } finally {
      await page.close();
    }
  }
);

it("keeps each paper and province distinct while switching study tools", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  try {
    await page.route("**/*", r => r.abort());
    await page.setContent(html);
    const btn = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const selector = page.locator(".pe-reference select:visible");
    await btn("Study notes").click();
    for (const paper of ["4A", "4B"]) {
      await btn("Paper " + paper).click();
      expect(await selector.locator("option").count()).toBe(12);
      for (const i of [0, 1, 6, 11]) {
        await selector.selectOption(String(i));
        expect(await page.locator(".pe-reference:visible h3").innerText()).toBe(
          await selector.locator("option:checked").innerText()
        );
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth)
        ).toBe(390);
      }
    }
    await btn("Exam rules").click();
    expect(await selector.locator("option").count()).toBe(13);
    await selector.selectOption("ON");
    const info = page.locator(".pe-reference:visible");
    expect(await info.innerText()).toContain("TSSA");
    await selector.selectOption("QC");
    expect(await info.getAttribute("lang")).toBe("fr");
    expect(await info.innerText()).toContain("Québec");
    expect(await info.innerText()).not.toContain("TSSA");
    await btn("Study notes").click();
    expect(await selector.inputValue()).toBe("11");
    expect(await btn("Paper 4B").getAttribute("aria-pressed")).toBe("true");
  } finally {
    await page.close();
  }
});
