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
    const province = page.getByRole("combobox", { name: /Province/ });
    expect(await province.locator("option").count()).toBe(13);
    await province.selectOption("ON");
    const info = page.locator(".pe-reference:visible");
    expect(await info.innerText()).toContain("TSSA");
    await province.selectOption("QC");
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

it.each([320, 390, 1440])(
  "keeps the calculator separate from the lookup at %d px",
  async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    try {
      const calls: string[] = [];
      await page.route("**/*", r => {
        calls.push(r.request().resourceType());
        return r.abort();
      });
      await page.setContent(html);
      const key = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const screen = page.getByRole("textbox", { name: "Expression" });
      const result = page.getByRole("status", { name: "Result" });
      const pressure = page.locator("input").first();
      await pressure.fill("450");
      await key("Calculator").click();
      await screen.fill("2+3");
      await screen.press("Enter");
      expect(await result.innerText()).toBe("5");
      await screen.evaluate(el =>
        (el as HTMLInputElement).setSelectionRange(2, 3)
      );
      await key("4").click();
      expect(await screen.inputValue()).toBe("2+4");
      await key("Calculate").click();
      expect(await result.innerText()).toBe("6");
      await key("Multiply").click();
      await key("7").click();
      await key("Calculate").click();
      expect(await result.innerText()).toBe("42");
      await key("Close").click();
      const toggle = key("Calculator");
      expect(await toggle.evaluate(el => el === document.activeElement)).toBe(
        true
      );
      await key("Exam rules").click();
      await toggle.click();
      expect(await result.innerText()).toBe("42");
      await page.keyboard.press("Escape");
      expect(await toggle.isVisible()).toBe(true);
      await key("Steam tables").click();
      expect(await pressure.inputValue()).toBe("450");
      expect(calls).toEqual([]);
    } finally {
      await page.close();
    }
  }
);

it.each([320, 390, 1440])(
  "keeps scientific controls usable in landscape at %d px",
  async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    try {
      const calls: string[] = [];
      await page.route("**/*", r => {
        calls.push(r.request().resourceType());
        return r.abort();
      });
      await page.setContent(html);
      const key = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const screen = page.getByRole("textbox", { name: "Expression" });
      const result = page.getByRole("status", { name: "Result" });
      const pressure = page.locator("input").first();
      await pressure.fill("450");
      await key("Calculator").click();
      const toggle = key("Calculator");
      await key("Scientific").click();
      await key("Radians").click();
      await screen.fill("sin(pi/2)");
      await screen.press("Enter");
      expect(await result.innerText()).toBe("1");
      await screen.press("+");
      await screen.press("3");
      await screen.press("Enter");
      expect(await result.innerText()).toBe("4");
      await screen.fill("2/0");
      await screen.press("Enter");
      expect(await page.getByRole("alert").innerText()).toMatch(/divide/);
      expect(await result.innerText()).toBe("");
      await key("Delete").click();
      await key("2").click();
      await key("Calculate").click();
      expect(await result.innerText()).toBe("1");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
      await page.setViewportSize({ width, height: 320 });
      await key("Calculate").click();
      const bounds = await result.boundingBox();
      expect(bounds!.y).toBeGreaterThanOrEqual(0);
      expect(bounds!.y + bounds!.height).toBeLessThan(320);
      await page.keyboard.press("Escape");
      expect(await toggle.isVisible()).toBe(true);
      await key("Steam tables").click();
      expect(await pressure.inputValue()).toBe("450");
      expect(calls).toEqual([]);
    } finally {
      await page.close();
    }
  }
);

it("keeps Ans stable while editing and refreshes it for new calculations", async () => {
  const page = await browser.newPage();
  try {
    await page.route("**/*", r => r.abort());
    await page.setContent(html);
    const key = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const screen = page.getByRole("textbox", { name: "Expression" });
    const result = page.getByRole("status", { name: "Result" });
    await key("Calculator").click();
    await screen.fill("6");
    await screen.press("Enter");
    await screen.press("+");
    await screen.press("3");
    await screen.press("Enter");
    await screen.press("Enter");
    expect(await result.innerText()).toBe("9");
    await screen.press("Backspace");
    await screen.press("4");
    await screen.press("Enter");
    expect(await result.innerText()).toBe("10");
    await screen.fill("Ans*3");
    await screen.press("Enter");
    expect(await result.innerText()).toBe("30");
    await screen.press("2");
    expect(await screen.inputValue()).toBe("2");
    await screen.fill("1.7976931348623157E308");
    await screen.press("Enter");
    expect(Number(await result.innerText())).toBe(Number.MAX_VALUE);
    await screen.fill("2".repeat(161));
    await screen.press("Enter");
    expect(await page.getByRole("alert").innerText()).toContain("Shorten");
    await screen.fill("Ans/2");
    await screen.press("Enter");
    expect(Number(await result.innerText()) / Number.MAX_VALUE).toBeCloseTo(
      0.5
    );
  } finally {
    await page.close();
  }
});

it.each([390, 1440])(
  "shows local paper guidance without carrying it into Québec at %d",
  async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    try {
      await page.route("**/*", r => r.abort());
      await page.setContent(html);
      await page.getByRole("button", { name: "Exam rules" }).click();
      const province = page.getByRole("combobox", { name: /Province/ });
      const paper = page.getByRole("combobox", { name: "Exam paper" });
      const panel = page.locator(".pe-reference:visible");
      await province.selectOption("ON");
      expect(await paper.locator("option[value='5th']").count()).toBe(0);
      await paper.selectOption("1A1");
      expect(await panel.innerText()).toContain("210 minutes");
      expect(await panel.innerText()).toContain("reinstatement exam");
      await province.selectOption("BC");
      await paper.selectOption("3A-1");
      const notice = panel.getByRole("complementary", {
        name: "Source notice",
      });
      expect(await notice.isVisible()).toBe(true);
      expect(await notice.innerText()).toContain("NOT AN OFFICIAL VERSION");
      expect(await panel.innerText()).toContain("12, 24 or 36 months");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
      await province.selectOption("SK");
      expect(await notice.count()).toBe(0);
      expect(await paper.inputValue()).toBe("");
      await paper.selectOption("3A-1");
      expect(await panel.innerText()).toMatch(/optional/i);
      await province.selectOption("NU");
      expect(await paper.count()).toBe(0);
      expect(await panel.innerText()).toContain("70%");
      await province.selectOption("QC");
      expect(await panel.getAttribute("lang")).toBe("fr");
      expect(await panel.innerText()).not.toContain("National study guidance");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
    } finally {
      await page.close();
    }
  }
);
