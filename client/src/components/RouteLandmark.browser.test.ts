import { chromium, expect as browserExpect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { build } from "esbuild";
import { expect, it } from "vitest";

it("keeps a single main landmark as a page loads and a different route takes over", async () => {
  const bundle = await build({
    bundle: true, write: false, minify: true, jsx: "automatic",
    stdin: {
      loader: "tsx", resolveDir: process.cwd(),
      contents: `
        import { StrictMode, useState } from "react";
        import { createRoot } from "react-dom/client";
        import RouteLandmark from "./client/src/components/RouteLandmark";
        function Page() {
          const [step, setStep] = useState(0);
          return <>
            <button onClick={() => setStep(i => i + 1)}>Visit</button>
            {step === 0 ? <p>Loading</p>
              : step === 1 ? <div><nav>Menu</nav><main>Guides</main></div>
              : step === 2 ? <section role="main">Study</section>
              : <article>Continuing education</article>}
          </>;
        }
        createRoot(document.body).render(<StrictMode><RouteLandmark><Page /></RouteLandmark></StrictMode>);
      `,
    },
  });
  const browser = await chromium.launch({ executablePath: process.env.UI_TEST_CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    await page.route("**/*", route => route.abort());
    await page.setContent("<!doctype html><body></body>");
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const main = page.getByRole("main");
    const next = page.getByRole("button", { name: "Visit" });
    await next.waitFor();
    expect(await main.count()).toBe(1);
    expect(await main.textContent()).toBe("VisitLoading");
    for (const expected of ["Guides", "Study", "VisitContinuing education"]) {
      await next.press("Enter");
      expect(await main.count()).toBe(1);
      expect(await main.textContent()).toBe(expected);
    }
  } finally {
    await browser.close();
  }
});

it.each(["with", "without"])("keeps one accessible main through Suspense resolving to a page %s its own main", async (landmarkOwnership) => {
  // Exercise App's actual fallback without importing its routes and providers.
  const appSource = readFileSync("client/src/App.tsx", "utf8");
  const pageLoader = appSource.match(/^function PageLoader\(\) \{[\s\S]*?^\}/m)?.[0];
  expect(pageLoader).toBeDefined();
  const bundle = await build({
    bundle: true, write: false, minify: true, jsx: "automatic",
    stdin: {
      loader: "tsx", resolveDir: process.cwd(),
      contents: `
        import { StrictMode, Suspense, lazy, useState } from "react";
        import { createRoot } from "react-dom/client";
        import RouteLandmark from "./client/src/components/RouteLandmark";
        // This page has no practice address, so the loader shows its plain form.
        const practiceCourseAt = () => undefined;
        const QuestionOutline = () => null;
        const tr = english => english;
        ${pageLoader}
        function ResolvedPage() {
          return ${landmarkOwnership === "with"
            ? "<main>Resolved page</main>"
            : "<article>Resolved page</article>"};
        }
        let resolvePage;
        const LazyPage = lazy(() => new Promise(resolve => {
          resolvePage = () => resolve({ default: ResolvedPage });
        }));
        function Page() {
          const [visiting, setVisiting] = useState(false);
          return <>
            <button onClick={() => setVisiting(true)}>Visit</button>
            <button onClick={() => resolvePage()}>Resolve page</button>
            <RouteLandmark>
              <Suspense fallback={<PageLoader />}>
                {visiting ? <LazyPage /> : <main data-testid="old-page">Old page</main>}
              </Suspense>
            </RouteLandmark>
          </>;
        }
        createRoot(document.body).render(<StrictMode><Page /></StrictMode>);
      `,
    },
  });
  const browser = await chromium.launch({ executablePath: process.env.UI_TEST_CHROMIUM_PATH });
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    await page.route("**/*", route => route.abort());
    await page.setContent("<!doctype html><body></body>");
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const main = page.getByRole("main");
    const oldPage = page.getByTestId("old-page");
    await browserExpect(main).toHaveCount(1);
    await browserExpect(main).toHaveText("Old page");

    await page.getByRole("button", { name: "Visit", exact: true }).click();
    const status = page.getByRole("status", { name: "Loading page", exact: true });
    await browserExpect(status).toHaveCount(1);
    // Suspense must retain the old main, not synchronously replace the page.
    await browserExpect(oldPage).toHaveCount(1);
    await browserExpect(oldPage).toHaveCSS("display", "none");
    await browserExpect(page.getByRole("main", { includeHidden: true })).toHaveCount(2);
    await browserExpect(main).toHaveCount(1);
    await browserExpect(main.getByRole("status", { name: "Loading page", exact: true })).toHaveCount(1);

    await page.getByRole("button", { name: "Resolve page", exact: true }).click();
    await browserExpect(page.getByText("Resolved page", { exact: true })).toBeVisible();
    await browserExpect(oldPage).toHaveCount(0);
    await browserExpect(status).toHaveCount(0);
    await browserExpect(main).toHaveCount(1);
    await browserExpect(main).toHaveText("Resolved page");
  } finally {
    await browser.close();
  }
});
