import { chromium } from "@playwright/test";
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
