import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import type { TrpcContext } from "../../../server/_core/context";
import { wastewaterCourseRouter } from "../../../server/routers/wastewaterCourseRouter";
import { banks } from "../../../server/wastewaterCourses/banks";
import { wastewaterReviewRoot } from "@shared/wastewaterPaths";

let browser: Browser, script: string, css: string;

// Use real draft sources and the server grader. The browser gets a synthetic
// identity and a private RPC bridge, never a copy of the graded question bank.
beforeAll(async () => {
  vi.stubEnv("JWT_SECRET", "synthetic-course-browser-test-secret-2026");
  const result = await build({
    write: false, bundle: true, outfile: "course.js", format: "iife", jsx: "automatic",
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import {createRoot} from "react-dom/client";
      import Course from "./client/src/pages/WastewaterCourse";
      createRoot(document.getElementById("root")).render(<Course/>);
    ` },
    alias: { "@": process.cwd() + "/client/src", "@shared": process.cwd() + "/shared" },
    plugins: [{ name: "course-test", setup(builder) {
      builder.onResolve({ filter: /(?:lib\/trpc|_core\/hooks\/useAuth)$/ }, args => ({ path: args.path, namespace: "review" }));
      builder.onLoad({ filter: /.*/, namespace: "review" }, args => ({
        contents: args.path.endsWith("useAuth")
          ? "export const useAuth=()=>({user:{role:'admin',id:17},loading:false})"
          : `const names=['open','practiceAnswer','start','resume','finish','review','tutor'];
             const wastewaterCourse=Object.fromEntries(names.map(method=>[method,{mutate:input=>window.reviewRpc(method,input)}]));
             const client={wastewaterCourse};
             export const trpc={useUtils:()=>({client})};`,
      }));
    }}],
  });
  script = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  css = result.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args: ["--no-sandbox"] });
}, 30000);

afterAll(async () => { await browser?.close(); vi.unstubAllEnvs(); });

for (const [code, stream, width] of [["md", "treatment", 1280], ["ma", "collection", 390]] as const) {
  it(`studies, resumes and grades the ${code} course at ${width}px`, async () => {
    const key = `us-ww-${code}-${stream}`;
    expect(script).not.toContain(banks[key]!.mock[0]!.stem);
    const rpc = wastewaterCourseRouter.createCaller({ user: { id: 17, role: "admin" }, res: { setHeader() {} } } as unknown as TrpcContext);
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    const errors: string[] = [];
    page.on("pageerror", e => errors.push(e.message));
    page.setDefaultTimeout(6000);
    await page.exposeFunction("reviewRpc", (method: string, input: unknown) => {
      if (!["open", "practiceAnswer", "start", "resume", "finish", "review"].includes(method)) throw new Error("Unexpected service");
      return (rpc[method as keyof typeof rpc] as (arg: unknown) => Promise<unknown>)(input);
    });
    const preview = "https://course.example.test" + wastewaterReviewRoot;
    await page.route("**/*", r => r.request().isNavigationRequest() && r.request().url().startsWith(preview)
      ? r.fulfill({ contentType: "text/html", body: '<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div>' })
      : r.abort());
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const load = async () => {
      await page.goto(preview + "/" + key + "?grade=III");
      await page.addStyleTag({ content: "body{margin:0}*{box-sizing:border-box}" + css });
      await page.addScriptTag({ content: script });
    };
    try {
      await load();
      await page.getByTestId("ww-course-notes").waitFor();
      expect(await page.getByRole("link", { name: "Free guide" }).getAttribute("href")).toBe(
        `/us/courses?state=${code.toUpperCase()}&stream=wastewater-${stream}${code === "ma" ? "&grade=III" : ""}`
      );
      expect(await page.locator(".section-notes-card").count()).toBe(11);
      await page.locator(".section-notes-card").nth(4).click();
      const detail = page.locator(".ww-lesson-detail");
      const first = await detail.innerText();
      await button("Next diagram label").click();
      expect(await detail.innerText()).not.toBe(first);
      await button("All sections").click();
      await page.locator(".section-notes-card").first().click();
      await page.getByRole("button", { name: /Practise Section 1 / }).click();
      // Regress the 390px tab/stats collision in the real course frame.
      const practice = page.locator(".focused-practice");
      const progress = practice.getByRole("progressbar");
      await practice.getByRole("heading", { name: "Question 1 of 6" }).waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("0");
      expect(await page.evaluate(() => {
        const tabs = document.querySelector(".suite-tools")!.getBoundingClientRect();
        const stats = document.querySelector(".practice-session-stats")!.getBoundingClientRect();
        const options = document.querySelector(".practice-options")!.getBoundingClientRect();
        return tabs.bottom <= stats.top && tabs.bottom <= options.top
          && (stats.right <= options.left || stats.bottom <= options.top)
          && document.documentElement.scrollWidth <= window.innerWidth;
      })).toBe(true);
      expect(await practice.locator(".practice-choices .qs-option").count()).toBe(4);
      const firstItem = banks[key]!.practice[0]!;
      await practice.getByRole("radio").nth(firstItem.key).check();
      expect(await practice.locator("[data-result], .practice-explanation").count()).toBe(0);
      await button("Confirm Answer").click();
      await button("AI Tutor").waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("1");
      expect(await practice.locator(".practice-score").last().innerText()).toContain("100%");
      await button("Next Question").click();
      await practice.getByRole("heading", { name: "Question 2 of 6" }).waitFor();
      expect(await button("AI Tutor").count()).toBe(0);
      await practice.locator(".practice-action-buttons button").first().click();
      await practice.getByRole("radio").nth((firstItem.key + 1) % 4).check();
      await button("Confirm Answer").click();
      await button("AI Tutor").waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("1");
      expect(await practice.locator(".practice-score").first().innerText()).toMatch(/^0\s+correct/);
      await load();
      await practice.getByRole("heading", { name: "Question 1 of 6" }).waitFor();
      expect(await progress.getAttribute("aria-valuenow")).toBe("1");
      expect(await practice.locator(".practice-explanation, [data-result]").count()).toBe(0);
      await button("Flashcards").click();
      await button("Reveal answer").click();
      await button("Games").click();
      await page.getByTestId("ww-course-match-game").waitFor();
      await button("Mock Exam").click();
      await button("Start three-hour mock now").click();
      await page.getByRole("radio").first().check();
      expect(await button("AI Tutor").count()).toBe(0);
      await load();
      await button("Resume existing attempt").click();
      expect(await page.getByRole("radio").first().isChecked()).toBe(true);
      await button("Finish mock…").click();
      await button("Submit final answers").click();
      await button("AI Tutor").waitFor();
      await button("Notes").click();
      await page.getByText("1 / 156 practice questions answered.", { exact: true }).waitFor();
      expect(errors).toEqual([]);
    } finally { await page.close(); }
  }, 35000);
}
