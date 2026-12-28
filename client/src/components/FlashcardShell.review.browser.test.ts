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
        import WpiCards from "./client/src/pages/WpiClass1WastewaterFlashcards";
        import { useQuestionBank } from "@/hooks/useQuestionBank";
        import { Route, Switch } from "wouter";
        function Practice() {
          const { questions } = useQuestionBank("wpi-class1-wastewater");
          return <output data-testid="practice-bank">{questions[0].question}</output>;
        }
        const exam = location.pathname.slice(1);
        const cards = [11, 12, 13].map(id => ({
          id, module: "Sampling", question: "Question " + id,
          options: ["Sample", "Blank"], correct: 0, explanation: "Test explanation"
        }));
        createRoot(document.getElementById("root")).render(
          <Switch>
          <Route path="/wpi-class1-wastewater-flashcards" component={WpiCards} />
          <Route path="/wpi-class1-wastewater" component={Practice} />
          <Route><FlashcardShell questions={cards} modules={["Sampling"]} examName="Study"
            examType={exam} backPath={"/" + exam} /></Route>
          </Switch>
        );
      `,
    },
    plugins: [{
      name: "isolated-flashcard-session",
      setup(builder) {
        builder.onResolve({ filter: /^@\/components\/PurchaseGate$/ },
          args => ({ path: args.path, namespace: "gate" }));
        builder.onLoad({ filter: /.*/, namespace: "gate" }, () => ({
          contents: "export default function Purchased({children}) { return children; }",
        }));
        builder.onResolve({ filter: /^@\/(components\/SiteNav|hooks\/usePageMeta|_core\/hooks\/useAuth|hooks\/useLearningActivitySession|lib\/trpc)$/ },
          args => ({ path: args.path, namespace: "session" }));
        builder.onLoad({ filter: /.*/, namespace: "session" }, () => ({
          contents: `
            export default function SiteNav() { return null; }
            export function useAuth() {
              return { user: location.search === "?signed" ? { email: "study@example.invalid" } : null };
            }
            export function useLearningActivitySession() {}
            export function usePageMeta() {}
            const progress = { knownIds: [] };
            export const trpc = {
              useUtils: () => ({}),
              dashboardAuth: { me: { useQuery: () => ({ data: null }) } },
              quiz: {
                getQuestions: { useQuery: ({bankKey, usPractice}) => ({ data: { questions: [{
                  id: 1, question: bankKey + (usPractice ? " US" : " CA"), module: "Sampling",
                  options: location.search.includes("malformed=1") ? null : ["Sample", "Blank"],
                  correctIndex: 0, explanation: "Synthetic explanation",
                }] } }) },
                getBankMeta: { useQuery: () => ({ data: { modules: ["Sampling"], totalQuestions: 1 } }) },
                getModuleOverviews: { useQuery: () => ({ data: {} }) },
              },
              flashcard: {
                getProgress: { useQuery: () => ({ data: progress }) },
                updateProgress: { useMutation: () => ({
                  mutateAsync: async () => { throw new Error("Offline"); }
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

async function openDeck(path: string, width: number, host = "study.example.invalid") {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  const url = "https://" + host + "/" + path;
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

it.each([
  ["country=CA", "country=CA", "CA", 390],
  ["country=CA&province=AB", "province=AB", "CA", 1280],
  ["province=BC", "province=BC", "CA", 390],
  ["country=US&state=AK", "country=US&state=AK", "US", 1280],
  ["country=US&state=AK&province=NS", "province=NS", "CA", 390],
] as const)("returns from the shared WPI deck to the same practice pool for %s", async (search, hint, market, width) => {
  const page = await openDeck("wpi-class1-wastewater-flashcards?" + search + "&token=discard", width, "echelonpass.com");
  try {
    const card = page.getByTestId("flashcard-study-card");
    const expected = "wpi-class1-wastewater " + market;
    await browserExpect(card).toHaveAccessibleDescription(expected);
    const href = await page.getByRole("link", { name: "Back", exact: true }).getAttribute("href");
    await card.press("Enter");
    await page.getByRole("button", { name: "Got It!", exact: true }).press("Enter");
    const back = page.getByRole("link", { name: "Back to WPI Class I Wastewater", exact: true });
    await back.click();
    expect(await page.getByTestId("practice-bank").innerText()).toBe(expected);
    expect(href).toBe("/wpi-class1-wastewater?" + hint);
    expect(page.url()).toBe("https://echelonpass.com" + href);
  } finally {
    await page.close();
  }
});

it.each(["country=US&state=AK", "province=AB"])("retains the shared practice selection after a deck error for %s", async search => {
  const page = await openDeck("wpi-class1-wastewater-flashcards?" + search + "&malformed=1", 390, "echelonpass.com");
  try {
    const back = page.getByRole("link", { name: /Back to Quiz/ });
    expect(await back.getAttribute("href")).toBe("/wpi-class1-wastewater?" + search);
  } finally {
    await page.close();
  }
});
