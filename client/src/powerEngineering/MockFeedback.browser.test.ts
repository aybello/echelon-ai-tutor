import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import type { readMockFeedback } from "../../../server/powerEngineering/mockFeedback";
import { syllabus } from "./topics";

type Feedback = Awaited<ReturnType<typeof readMockFeedback>>;
const paper = "4A";
const titles = syllabus[paper];
const chemistry = titles.find(([code]) => code === "A2")![1];
const practice = ["A2", "A1", "A2"].map((topic, i) => ({
  id: "PE-4A-P-" + (9001 + i),
  area: topic,
  topic,
}));

// Aggregate scores only. A2 has 12 places and the other 11 topics have 8 each.
function report(result: "mixed" | "perfect" | "blank"): Feedback {
  const topics = titles.map(([code]) => {
    const total = code === "A2" ? 12 : 8;
    const row = { code, area: code, total, correct: total, unanswered: 0 };
    if (result === "blank") return { ...row, correct: 0, unanswered: total };
    if (result === "mixed" && code === "A2")
      return { ...row, correct: 6, unanswered: 2 };
    if (result === "mixed" && code === "A1") return { ...row, correct: 7 };
    return row;
  });
  return {
    paper,
    topics,
    areas: topics.map(({ area, total, correct, unanswered }) => ({
      area,
      total,
      correct,
      unanswered,
    })),
    // The server breaks an all-blank tie in syllabus order.
    ...(result === "perfect"
      ? {}
      : { weakestTopic: result === "blank" ? "A1" : "A2" }),
  };
}

let browser: Browser;
let html: string;
beforeAll(async () => {
  const mixed = { paper, feedback: report("mixed"), practice };
  const groupedTopics = syllabus["3B-2"].map(([code], i) => {
    const total = i < 12 ? 5 : 4;
    return {
      code,
      area: code.slice(0, 2),
      total,
      correct: total,
      unanswered: 0,
    };
  });
  const grouped: Feedback = {
    paper: "3B-2",
    topics: groupedTopics,
    areas: ["19", "20", "21", "22", "23", "24", "25"].map(area => {
      const total = groupedTopics
        .filter(t => t.area === area)
        .reduce((n, t) => n + t.total, 0);
      return { area, total, correct: total, unanswered: 0 };
    }),
  };
  const cases = {
    groups: { paper: grouped.paper, feedback: grouped, practice: [] },
    mixed,
    restricted: { ...mixed, practice: practice.filter(p => p.topic === "A1") },
    perfect: { ...mixed, feedback: report("perfect") },
    blank: { ...mixed, feedback: report("blank") },
    stale: { ...mixed, practice: [{ ...practice[0], id: "PE-4B-P-9001" }] },
    mismatch: { ...mixed, paper: "4B", practice: [] },
  };
  const assets = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
        import { flushSync } from "react-dom";
        import { createRoot } from "react-dom/client";
        import { MockFeedback } from "./client/src/powerEngineering/MockFeedback";
        const root = createRoot(document.querySelector("main"));
        const cases = ${JSON.stringify(cases)};
        window.calls = [];
        function onPractice(focus) {
          if (!(focus.practiceFocus instanceof Set)) throw Error("Expected a practice set");
          window.calls.push({ ...focus, practiceFocus: [...focus.practiceFocus] });
        }
        window.showReport = name => flushSync(() => {
          root.render(<MockFeedback {...cases[name]} onPractice={onPractice} />);
        });
        window.showReport("mixed");`,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const css = assets.outputFiles.find(f => f.path.endsWith(".css"))?.text ?? "";
  const js = assets.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  html = `<!doctype html><style>body{margin:0}${css}</style><main></main><script>${js.replaceAll("</script", "<\\/script")}</script>`;
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

it.each([390, 1440])(
  "shows named scores and offers only authorized weak-topic practice at %d px",
  async width => {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const problems: string[] = [];
    page.on("pageerror", error => problems.push(error.message));
    try {
      page.setDefaultTimeout(1800);
      await page.route("**/*", route => {
        problems.push(route.request().resourceType());
        return route.abort();
      });
      await page.setContent(html);
      const main = page.getByRole("main");
      const buttons = main.getByRole("button");
      const score = main.getByRole("region", { name: "Score", exact: true });
      const topics = main.getByRole("listitem");
      const rows = await topics.allInnerTexts();
      expect(rows).toHaveLength(titles.length);
      titles.forEach(([, title], i) => expect(rows[i]).toContain(title));
      expect(await topics.filter({ hasText: chemistry }).innerText()).toContain(
        "6 of 12 correct · 2 skipped"
      );
      expect(await main.innerText()).not.toContain("A2");
      for (const value of ["93%", "93 correct", "5 incorrect", "2 skipped"])
        expect(await score.getByText(value, { exact: true }).isVisible()).toBe(
          true
        );
      expect(await buttons.count()).toBe(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(width);
      expect(await page.evaluate("window.calls")).toEqual([]);
      const action = main.getByRole("button", {
        name: "Practice this topic, " + chemistry,
        exact: true,
      });
      if (width === 390) await action.click();
      else await action.press("Enter");
      const expected = [
        { topic: "A2", practiceFocus: ["PE-4A-P-9001", "PE-4A-P-9003"] },
      ];
      expect(await page.evaluate("window.calls")).toEqual(expected);

      for (const [state, value] of [
        ["restricted", "93 correct"],
        ["perfect", "100 correct"],
        ["blank", "100 skipped"],
      ]) {
        await page.evaluate(`window.showReport("${state}")`);
        expect(await score.getByText(value, { exact: true }).isVisible()).toBe(
          true
        );
        expect(await main.innerText()).toContain(chemistry);
        expect(await buttons.count(), state).toBe(0);
      }
      for (const state of ["mismatch", "stale"]) {
        await page.evaluate(`window.showReport("${state}")`);
        expect(await main.getByRole("alert").isVisible()).toBe(true);
        expect(await score.count()).toBe(0);
        expect(await topics.count()).toBe(0);
        expect(await main.innerText()).not.toContain(chemistry);
        expect(await main.innerText()).not.toMatch(/\b(?:93|100)\b|%/);
        expect(await buttons.count()).toBe(0);
        expect(await page.evaluate("window.calls")).toEqual(expected);
      }
      await page.evaluate('window.showReport("groups")');
      const headings = main.getByRole("heading", { level: 4 });
      expect(
        (await headings.allInnerTexts()).map(v => v.split(" · ")[0])
      ).toEqual(
        ["19", "20", "21", "22", "23", "24", "25"].map(n => "Section " + n)
      );
      expect(
        await headings.nth(1).locator("..").getByRole("listitem").innerText()
      ).toContain("Cogeneration");
      expect(problems).toEqual([]);
    } finally {
      await page.close();
    }
  }
);
