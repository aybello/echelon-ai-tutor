import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { injectSeoIntoTemplate, META_MAP } from "./pageSsr";
import { prepareAppFallback } from "./staticHead";
import { PUBLIC_APP_PATHS } from "../shared/appRoutes";
const template = readFileSync("client/index.html", "utf8");
const app = readFileSync("client/src/App.tsx", "utf8");
const root = (html: string) => html.split('<div id="root">')[1]?.split('<script type="module"')[0] ?? "";

describe("initial application loading display", () => {
  it("does not flash a promotional navigation page before any registered app route", () => {
    for (const path of PUBLIC_APP_PATHS) {
      const result = prepareAppFallback(template, path);
      expect(result.status, path).toBe(200);
      expect(root(result.html), path).toContain('class="app-loading" role="status" aria-label="Loading page"');
      expect(root(result.html), path).not.toMatch(/<h1|<nav|ssr-brand|ssr-content/);
      expect(result.html, path).not.toContain("Course links and resources are available below");
      expect(result.html.match(/<div id="root">/g), path).toHaveLength(1);
      expect(result.html, path).toContain('<script type="module" src="/src/main.tsx"');
    }
  });
  it("uses the same quiet indicator before JavaScript and during route-bundle loading", () => {
    expect(root(template)).toContain('class="app-loading"');
    expect(root(template)).not.toMatch(/<h1|<nav|ssr-brand|ssr-content/);
    const loader = app.split("function PageLoader()")[1].split("function Router()")[0];
    expect(loader).toContain('className="app-loading"');
    expect(loader).not.toMatch(/<h1|<nav|<a /);
    expect(template).toContain("prefers-reduced-motion:no-preference");
    expect(template).toContain("JavaScript is needed to open the study tools");
  });
  it("shows the brand bar at once and, on a practice page, the course name and the outline of a question", () => {
    const practice = root(prepareAppFallback(template, "/us/practice/fl-water-treatment-c").html);
    expect(practice).toContain('<div class="app-shell--study"><div class="app-shell-bar" aria-hidden="true">Echelon Institute</div>');
    expect(practice).toContain("<p>Loading Florida Drinking Water Treatment Class C questions…</p>");
    expect(practice).toContain('<div class="app-shell-card" aria-hidden="true">');
    // Nothing in the frame can be clicked: the only link is the no-script way home.
    expect(practice.split("<noscript>")[0]).not.toMatch(/<a |<button|<nav|<h1/);
    for (const path of ["/account", "/us/mock/fl-water-treatment-c", "/dashboard"]) {
      const body = root(prepareAppFallback(template, path).html);
      expect(body, path).toContain('<div class="app-shell-bar" aria-hidden="true">Echelon Institute</div><div class="app-loading" role="status"');
      expect(body, path).not.toContain("app-shell-card");
    }
    expect(root(prepareAppFallback(template, "/quebec/pratique/qc-opa").html)).toContain('class="app-shell-bar"');
    // The frame is styled in the page itself, so it needs no stylesheet or script to appear.
    for (const rule of [".app-shell-bar {", ".app-shell--study .app-loading {", ".app-shell-card {"]) expect(template).toContain(rule);
    expect(root(template)).toContain('<div class="app-shell-bar" aria-hidden="true">Echelon Institute</div>');
  });
  it("keeps the same frame while the app and the questions load", () => {
    const loader = app.split("function PageLoader()")[1].split("function Router()")[0];
    expect(loader).toContain('className="app-shell-bar" aria-hidden="true"');
    expect(loader).toContain("<QuestionOutline />");
    const skeleton = readFileSync("client/src/components/QuizSkeleton.tsx", "utf8");
    expect(skeleton).toContain('className="app-shell--study"');
    expect(skeleton).toContain("<QuestionOutline />");
    expect(skeleton).toContain('"Loading questions…"');
    expect(readFileSync("client/src/components/QuestionOutline.tsx", "utf8")).toContain('className="app-shell-card" aria-hidden="true"');
  });
  it("preserves useful public server-rendered content and true missing-page navigation", () => {
    for (const html of [injectSeoIntoTemplate(template, META_MAP.get("/")!), prepareAppFallback(template, "/missing-page").html]) {
      expect(html).toContain('data-ssr-fallback="true"');
      expect(html).toContain("Echelon Institute");
      expect(html).toContain('href="/wpi"');
      expect(html).toContain('href="/oit"');
      expect(html).not.toMatch(/data-ssr-fallback[^}]*display:\s*none/);
      expect(html.match(/<div id="root">/g)).toHaveLength(1);
    }
    const missing = prepareAppFallback(template, "/missing-page");
    expect(missing.status).toBe(404);
    expect(root(missing.html)).toContain("Page Not Found");
    expect(missing.html).toContain('content="noindex, nofollow"');
    expect(missing.html).not.toContain('rel="canonical"');
    const privatePage = prepareAppFallback(template, "/account?email=synthetic%40example.test");
    expect(privatePage.html).toContain('content="noindex, nofollow"');
    expect(privatePage.html).not.toContain('rel="canonical"');
    expect(privatePage.html).not.toContain("synthetic");
  });
  it("links the About and platform updates fallbacks and keeps historical pricing qualified", () => {
    const about = injectSeoIntoTemplate(template, META_MAP.get("/about")!);
    const changelog = META_MAP.get("/changelog")!;
    const updates = injectSeoIntoTemplate(template, changelog);
    expect(about).toContain('href="https://echeloninstitute.ca/changelog"');
    expect(updates).toContain('<link rel="canonical" href="https://echeloninstitute.ca/changelog"');
    expect(updates).toContain(`<title>${changelog.title}</title>`);
    expect(updates).toContain('href="https://echeloninstitute.ca/about"');
    expect(updates).toContain("Older entries may describe retired products or prices.");
    expect(updates).toContain('href="https://echeloninstitute.ca/pricing"');
    expect(readFileSync("client/src/pages/Changelog.tsx", "utf8")).toContain(changelog.description);
  });
  it("serves direct Quick 10 sessions with private metadata and rejects extra paths", () => {
    for (const path of ["/quick-10", "/quick-10?course=class1-water", "/quick-10/"]) {
      const result = prepareAppFallback(template, path);
      expect(result.status).toBe(200);
      expect(result.html).toContain('content="noindex, nofollow"');
    }
    expect(prepareAppFallback(template, "/quick-10/extra").status).toBe(404);
  });
  it("serves canonical course activity routes with noindex before JavaScript", () => {
    const activity = prepareAppFallback(template, "/courses/class1-ww/interactive/?province=ON");
    expect(activity.status).toBe(200);
    expect(activity.html).toContain('<meta name="robots" content="noindex, nofollow"');
    expect(activity.html).not.toContain('rel="canonical"');
    expect(activity.html).not.toContain('content="index, follow"');
    const alias = prepareAppFallback(template, "/courses/class1-wastewater/interactive");
    expect(alias.status).toBe(404);
    expect(alias.html).toContain('<meta name="robots" content="noindex, nofollow"');
    expect(prepareAppFallback(template, "/interactive-learning").html).toContain('content="index, follow"');
  });
  it("serves the site's typefaces itself and asks for the common ones before the app script", () => {
    // Fonts from another host arrived after the page had drawn, so text was laid out
    // twice and the page jumped. They now come from the site, ahead of the app script.
    expect(template).not.toContain("fonts.googleapis.com");
    expect(template).not.toContain("fonts.gstatic.com");
    expect(template).not.toMatch(/\son[a-z]+\s*=/i);
    const preloads = Array.from(
      template.matchAll(/<link rel="preload" as="font" type="font\/woff2" crossorigin href="([^"]+)"/g), match => match[1]);
    expect(preloads).toEqual([
      "/src/assets/fonts/sora-latin-wght-normal.woff2",
      "/src/assets/fonts/manrope-latin-wght-normal.woff2",
      "/src/assets/fonts/source-sans-3-latin-wght-normal.woff2",
    ]);
    for (const file of preloads) expect(existsSync(`client${file}`), file).toBe(true);
    expect(template.indexOf('rel="preload" as="font"')).toBeLessThan(template.indexOf('<script type="module"'));

    const fonts = readFileSync("client/src/styles/fonts.css", "utf8");
    for (const family of ["Sora", "Manrope", "Source Sans 3", "IBM Plex Mono"]) expect(fonts).toContain(`font-family: "${family}"`);
    const files = Array.from(fonts.matchAll(/url\("\.\.\/assets\/fonts\/([^"]+)"\)/g), match => match[1]);
    expect(files.length).toBeGreaterThan(40);
    for (const file of files) expect(existsSync(`client/src/assets/fonts/${file}`), file).toBe(true);
    // One weight per rule, as Google served them. A range would change how bold text looks.
    expect(fonts).not.toMatch(/font-weight:\s*\d+\s+\d+/);
    expect(fonts.match(/font-display: swap;/g)).toHaveLength(files.length);
    expect(readFileSync("client/src/main.tsx", "utf8")).toContain('import "./styles/fonts.css";');
  });
  it("hides only the temporary server preview before app startup, not the app or route indicator", () => {
    expect(template).toContain('.echelon-boot-pending #root > [data-ssr-fallback="true"] { visibility:hidden; }');
    expect(template).not.toMatch(/\.echelon-boot-pending\s+#root\s*\{/);
    expect(template.indexOf('id="echelon-startup-handoff"')).toBeLessThan(template.indexOf('<body>'));
    expect(app).toContain('window.dispatchEvent(new Event("echelon:app-ready"))');
    expect(app).toContain('useLayoutEffect');
  });
  it("reveals the fallback on bounded startup failure and cancels that timer on actual app commit", () => {
    const script = template.match(/<script id="echelon-startup-handoff">([\s\S]*?)<\/script>/)?.[1];
    expect(script).toBeTruthy();
    const classes = new Set<string>();
    let timeout = 0;
    let reveal: (() => void) | undefined;
    let committed: (() => void) | undefined;
    let cleared = false;
    const context = {
      document: { documentElement: { classList: { add: (value: string) => classes.add(value), remove: (value: string) => classes.delete(value) } } },
      window: {
        setTimeout: (callback: () => void, ms: number) => { reveal = callback; timeout = ms; return 7; },
        clearTimeout: (id: number) => { expect(id).toBe(7); cleared = true; },
        addEventListener: (name: string, callback: () => void, options: { once: boolean }) => { expect(name).toBe("echelon:app-ready"); expect(options.once).toBe(true); committed = callback; },
      },
    };
    runInNewContext(script!, context);
    expect(classes.has("echelon-boot-pending")).toBe(true);
    expect(timeout).toBe(8000);
    reveal!();
    expect(classes.size).toBe(0);
    runInNewContext(script!, context);
    committed!();
    expect(cleared).toBe(true);
    expect(classes.size).toBe(0);
  });
});
