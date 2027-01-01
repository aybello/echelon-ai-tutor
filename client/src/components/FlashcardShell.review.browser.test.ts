import { chromium, expect as browserExpect, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

let browser: Browser;
let script: string;

beforeAll(async () => {
  const bundle = await build({
    bundle: true,
    write: false,
    minify: true,
    jsx: "automatic",
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import FlashcardShell from "./client/src/components/FlashcardShell";
        const exam = location.pathname.slice(1);
        const cards = [11, 12, 13].map(id => ({
          id, module: "Sampling", question: "Question " + id,
          options: ["Sample", "Blank"], correct: 0, explanation: "Test explanation"
        }));
        createRoot(document.getElementById("root")).render(
          <FlashcardShell questions={cards} modules={["Sampling"]} examName="Study"
            examType={exam} backPath={"/" + exam} />
        );
      `,
    },
    plugins: [{
      name: "isolated-flashcard-session",
      setup(builder) {
        builder.onResolve({ filter: /^@\/(components\/SiteNav|_core\/hooks\/useAuth|hooks\/useLearningActivitySession|lib\/trpc)$/ },
          args => ({ path: args.path, namespace: "session" }));
        builder.onLoad({ filter: /.*/, namespace: "session" }, () => ({
          resolveDir: process.cwd(),
          contents: `
            import { useState } from "react";
            window.updates = [];
            const delayed = location.search === "?delayed";
            function useOtp() {
              const [ready, setReady] = useState(!delayed);
              window.finishSignIn = () => setReady(true);
              return { data: delayed && ready ? {email: "learner@example.invalid"} : null, isPending: !ready };
            }
            export default function SiteNav() { return null; }
            export function useAuth() {
              return { user: location.search === "?signed" ? { email: "study@example.invalid" } : null };
            }
            export function useLearningActivitySession() {}
            const progress = { knownIds: [] };
            export const trpc = {
              useUtils: () => ({flashcard:{getProgress:{cancel(){},setData(){}},getAllProgress:{invalidate(){}}}}),
              dashboardAuth: { me: { useQuery: useOtp } },
              flashcard: {
                getProgress: { useQuery: () => ({ data: progress }) },
                updateProgress: { useMutation: () => ({
                  mutateAsync: async input => {
                    if (!delayed) throw new Error("Offline");
                    window.updates.push(input);
                    return { success: true, knownIds: [input.changes[0].id] };
                  }
                }) }
              }
            };
          `,
        }));
      },
    }],
  });
  script = bundle.outputFiles[0].text;
  browser = await chromium.launch({ executablePath: process.env.UI_TEST_CHROMIUM_PATH });
});

afterAll(async () => { await browser?.close(); });

async function openDeck(path: string, width: number) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  const url = "https://study.example.invalid/" + path;
  await page.route("**/*", route => route.request().isNavigationRequest() && route.request().url() === url
    ? route.fulfill({ contentType: "text/html", body: `<!doctype html><meta name="viewport" content="width=device-width"><div id="root"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script>` })
    : route.abort());
  await page.goto(url);
  return page;
}

it("counts cards mastered during review, excluding previously known cards and repeat attempts", async () => {
  const page = await openDeck("us-class1-water?country=US&state=CA", 390);
  const rate = async (name: string) => {
    await page.getByTestId("flashcard-study-card").press("Enter");
    await page.getByRole("button", { name, exact: true }).press("Enter");
  };
  try {
    await rate("Got It!");
    await rate("Still Learning");
    await rate("Still Learning");
    const knownCount = page.getByText("Known", { exact: true }).locator("..");
    expect(await knownCount.innerText()).toMatch(/^1\s*Known$/);
    await page.getByRole("button", { name: "Review 2 Missed Cards" }).click();
    await rate("Still Learning");
    await rate("Got It!");
    await rate("Got It!");
    expect(await page.getByText("You reviewed all 2 cards").isVisible()).toBe(true);
    expect(await knownCount.innerText()).toMatch(/^2\s*Known$/);
    expect(await page.getByText("Review Again", { exact: true }).locator("..").innerText()).toMatch(/^0\s*Review Again$/);
    await page.getByRole("button", { name: "Study This Deck Again" }).click();
    expect(await page.locator(".fc-header").innerText()).toContain("3 got it");
  } finally {
    await page.close();
  }
});

it("never labels a failed flashcard change as saved", async () => {
  const page = await openDeck("class1-water?signed", 1280);
  try {
    const header = page.locator(".fc-header");
    await page.getByText("· saved", { exact: true }).waitFor();
    await page.getByTestId("flashcard-study-card").press("Enter");
    await page.getByRole("button", { name: "Got It!", exact: true }).click();
    await page.getByRole("status").waitFor();
    expect(await header.innerText()).not.toContain("· saved");
    expect(await page.getByRole("status").innerText()).toContain("waiting to save");
  } finally {
    await page.close();
  }
});

it("restores saved mastery on reload and reviews only cards still outstanding", async () => {
  const page = await openDeck("class1-water", 1280);
  try {
    await page.locator(".fc-options > summary").click();
    await page.getByRole("button", { name: "Review 3 still-learning" }).click();
    await page.getByTestId("flashcard-study-card").press("Enter");
    await page.getByRole("button", { name: "Got It!", exact: true }).click();
    await page.reload();
    await page.locator(".fc-options > summary").click();
    await page.getByRole("button", { name: "Review 2 still-learning" }).click();
    for (let i = 0; i < 2; i++) {
      await page.getByTestId("flashcard-study-card").press("Enter");
      await page.getByRole("button", { name: "Got It!", exact: true }).click();
    }
    expect(await page.getByText("Known", { exact: true }).locator("..").innerText()).toMatch(/^2\s*Known$/);
  } finally {
    await page.close();
  }
});

it("describes just the visible side when a keyboard user flips a card", async () => {
  const page = await openDeck("us-class1-water", 390);
  try {
    const card = page.getByTestId("flashcard-study-card");
    await card.focus();
    await browserExpect(card).toHaveAccessibleDescription(/^Question 1[123]$/, { timeout: 1000 });
    await card.press("Space");
    await browserExpect(card).toHaveAccessibleDescription("Sample Test explanation", { timeout: 1000 });
    await card.press("Enter");
    await browserExpect(card).toHaveAccessibleDescription(/^Question 1[123]$/, { timeout: 1000 });
  } finally {
    await page.close();
  }
});

it.each(["class1-water", "us-class1-water"])("holds %s ratings for the verified deck", async course => {
  const page = await openDeck(course + "?delayed", 390);
  try {
    await page.getByRole("status").waitFor();
    expect(await page.getByTestId("flashcard-study-card").count()).toBe(0);
    await page.evaluate(() => (window as any).finishSignIn());
    await page.getByTestId("flashcard-study-card").press("Enter");
    await page.getByRole("button", { name: "Got It!", exact: true }).click();
    await page.getByText("· saved", { exact: true }).waitFor();
    await browserExpect(page.locator(".fc-header")).toContainText("1 got it");
    expect(await page.evaluate(() => (window as any).updates)).toEqual([
      expect.objectContaining({ expectedEmail: "learner@example.invalid", examType: course }),
    ]);
    expect(await page.evaluate(key => localStorage.getItem(key),
      "echelon_flashcard_progress:guest:" + course)).toBeNull();
  } finally {
    await page.close();
  }
});

it("announces card position under one deck heading without exposing the answer before a flip", async () => {
  const page = await openDeck("class1-water", 390);
  try {
    const heading = page.getByRole("heading", {level:1, name:"Flashcards: Study"});
    await browserExpect(heading).toBeVisible();
    await browserExpect(page.getByRole("heading",{level:1})).toHaveCount(1);
    const current = page.locator(".fc-progress-row [aria-live=polite]");
    await browserExpect(current).toHaveText("Card 1 of 3");
    const card = page.getByTestId("flashcard-study-card");
    await browserExpect(card).toHaveAccessibleDescription(/Question/);
    await browserExpect(card).not.toHaveAccessibleDescription(/Test explanation/);
    await card.press("Enter");
    await browserExpect(card).toHaveAccessibleDescription(/Test explanation/);
    await page.getByRole("button", {name:"Got It!",exact:true}).press("Enter");
    await browserExpect(current).toHaveText("Card 2 of 3");
    await browserExpect(card).not.toHaveAccessibleDescription(/Test explanation/);
  } finally { await page.close(); }
});
