import { existsSync } from "node:fs";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";

// Real page components, session hooks, query cache and client transport. Keep
// unrelated widgets outside this fixture. Every request is synthetic and local.
let browser: Browser;
let html: string;
const modules: Record<string, string> = {
  "@/const": 'export const getLoginUrl = () => "/login/otp";',
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/components/SiteNav": "export default ()=>null",
  "@/components/CommandFeedback":
    "export const EmailCapturePanel=()=>null; export const FeedbackPanel=()=>null;",
  "@/lib/anonymousAnalytics":
    "export const getAnonymousAnalyticsId=()=> 'example';",
};

beforeAll(async () => {
  const bundle = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    outfile: "command.js",
    define: { "process.env.NODE_ENV": '"production"' },
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
      import {createRoot} from 'react-dom/client';
      import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
      import {trpc} from '@/lib/trpc';
      import {createAppTrpcLinks} from '@/lib/trpcLinks';
      import Page from '@/pages/IncidentCommand';
      const client = trpc.createClient({links:createAppTrpcLinks()});
      const cache = new QueryClient({defaultOptions:{queries:{staleTime:Infinity}}});
      createRoot(document.getElementById("root")).render(
        <trpc.Provider queryClient={cache} client={client}>
          <QueryClientProvider client={cache}><Page /></QueryClientProvider>
        </trpc.Provider>);
    `,
    },
    alias: {
      "@": process.cwd() + "/client/src",
      "@shared": process.cwd() + "/shared",
    },
    plugins: [
      {
        name: "command-fixture",
        setup(b) {
          b.onResolve({ filter: /^@\// }, args =>
            Object.hasOwn(modules, args.path)
              ? { path: args.path, namespace: "fixture" }
              : undefined
          );
          b.onLoad({ filter: /.*/, namespace: "fixture" }, args => ({
            loader: "tsx",
            contents: modules[args.path],
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
  });
  const js = bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text;
  html = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script>${js.replace(/<\/script/gi, "<\\/script")}</script>`;
  const executablePath =
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
    process.env.UI_TEST_CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined);
  browser = await chromium.launch({ executablePath });
}, 30000);
afterAll(async () => {
  await browser?.close();
});

it.each([true, false])(
  "keeps the Command leaderboard anonymous when signed in is %s",
  async signedIn => {
    const page = await browser.newPage({
      viewport: { width: 320, height: 840 },
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(3500);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(auth => {
      const w = window as any;
      w.calls = [];
      w.fetch = async (url: string) => {
        const paths = decodeURIComponent(
          new URL(url, location.href).pathname.split("/").pop()!
        ).split(",");
        w.calls.push(...paths);
        const data = paths.map(p => ({
          result: {
            data: {
              json:
                p === "access.auditMyEntitlements"
                  ? { identityType: auth ? "otp" : "anonymous" }
                  : p === "incidentCommand.getLeaderboard"
                    ? [
                        {
                          rank: 1,
                          bestScore: 93,
                          totalRuns: 5,
                          userName: "Confidential",
                        },
                      ]
                    : p === "incidentCommand.getMyHistory"
                      ? []
                      : null,
            },
          },
        }));
        return new Response(JSON.stringify(data), {
          headers: { "content-type": "application/json" },
        });
      };
    }, signedIn);
    await page.route("**/*", r =>
      r.request().isNavigationRequest()
        ? r.fulfill({ body: html, contentType: "text/html" })
        : r.abort()
    );
    try {
      await page.goto("https://echelonpass.com/command");
      if (signedIn) {
        await page.getByText("No runs yet.", { exact: false }).waitFor();
        expect(await page.evaluate(() => (window as any).calls)).not.toContain(
          "incidentCommand.getLeaderboard"
        );
        await page.getByRole("button", { name: "Leaderboard" }).click();
        await page.getByText("5 runs", { exact: true }).waitFor();
        expect(await page.locator("body").innerText()).not.toContain(
          "Confidential"
        );
        expect(await page.getByText("Rank 1", { exact: true }).count()).toBe(1);
      } else {
        await page.getByText("Sign in to track", { exact: false }).waitFor();
        expect(await page.evaluate(() => (window as any).calls)).not.toContain(
          "incidentCommand.getLeaderboard"
        );
        expect(
          await page.getByRole("button", { name: "Leaderboard" }).count()
        ).toBe(0);
      }
    } finally {
      await page.close();
      expect(errors).toEqual([]);
    }
  }
);
