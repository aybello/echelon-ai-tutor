import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

/**
 * Pages are code-split, so a browser used to download and run the main bundle
 * before it learned which files the page needs. The build records those files
 * for every route in App.tsx and the server names them in the document head, so
 * they download alongside the main bundle instead of after it.
 */
export type RoutePreloads = Record<string, { js: string[]; css: string[] }>;
export const ROUTE_PRELOAD_FILE = "route-preloads.json";

/**
 * Lazy page modules by the route that renders them, read from App.tsx itself.
 * A few routes render a different page on the US site; those get a second entry
 * keyed "US /path".
 */
export function lazyRoutes(app: string): Map<string, string> {
  const modules = new Map(Array.from(
    app.matchAll(/const (\w+) = lazy\(\(\) => import\("\.\/([^"]+)"\)\)/g), match => [match[1], match[2]] as const,
  ));
  const routes = new Map<string, string>();
  const add = (route: string, component: string | undefined) => {
    const module = component && modules.get(component);
    if (module && !routes.has(route)) routes.set(route, module);
  };
  for (const [, route, rest] of app.matchAll(/<Route path=\{"([^"]+)"\}(.*)/g)) {
    const regional = /=== "US" \? (\w+) : (\w+)\}/.exec(rest);
    if (regional) {
      add(`US ${route}`, regional[1]);
      add(route, regional[2]);
    } else add(route, (/^ component=\{(\w+)\}/.exec(rest) ?? /^>\{\(\) => <(\w+)/.exec(rest))?.[1]);
  }
  return routes;
}

// A dynamic page with shared exports can be emitted without a Rollup
// facade ID. Match its source module in the dynamic chunk, never a chunk
// name guessed from a URL. Exclude shared vendors and ordinary imports.
export function pageFiles(chunks: readonly {
  facadeModuleId: string | null;
  fileName: string;
  isDynamicEntry: boolean;
  moduleIds: readonly string[];
}[]) {
  const pages = new Map<string, string>();
  const normalize = (id: string) => id.replaceAll("\\", "/").replace(/\.tsx?$/, "");
  for (const chunk of chunks) {
    if (chunk.facadeModuleId) pages.set(normalize(chunk.facadeModuleId), chunk.fileName);
  }
  for (const chunk of chunks) {
    if (!chunk.isDynamicEntry || chunk.facadeModuleId) continue;
    const candidates = chunk.moduleIds.map(normalize).filter(id => id.includes("/src/pages/"));
    if (candidates.length === 1 && !pages.has(candidates[0])) pages.set(candidates[0], chunk.fileName);
  }
  return pages;
}

export function routePreloadManifest(): Plugin {
  let root = "";
  return {
    name: "echelon-route-preloads",
    apply: "build",
    configResolved(config) { root = config.root; },
    generateBundle: {
      // Vite drops the empty scripts of style-only chunks in its own hook. Read
      // the bundle after that, or a page would ask for a file that never ships.
      order: "post",
      handler(_options, bundle) {
        const chunks = Object.values(bundle).filter(item => item.type === "chunk");
        const byFile = new Map(chunks.map(chunk => [chunk.fileName, chunk]));
        const graph = (start: string[]) => {
          const seen = new Set<string>();
          for (const queue = [...start]; queue.length;) {
            const file = queue.pop()!;
            const chunk = byFile.get(file);
            if (!chunk || seen.has(file)) continue;
            seen.add(file);
            queue.push(...chunk.imports);
          }
          return seen;
        };
        const shell = graph(chunks.filter(chunk => chunk.isEntry).map(chunk => chunk.fileName));
        const pages = pageFiles(chunks);
        const src = path.join(root, "src").replaceAll("\\", "/");
        const manifest: RoutePreloads = {};
        for (const [route, module] of lazyRoutes(readFileSync(path.join(root, "src/App.tsx"), "utf8"))) {
          const file = pages.get(`${src}/${module}`);
          if (!file) continue;
          const files = [...graph([file])].filter(name => !shell.has(name));
          const css = new Set(files.flatMap(name => [...(byFile.get(name)!.viteMetadata?.importedCss ?? [])]));
          manifest[route] = { js: files, css: [...css] };
        }
        if (!Object.keys(manifest).length) this.error("No lazy routes were found in App.tsx");
        this.emitFile({ type: "asset", fileName: ROUTE_PRELOAD_FILE, source: JSON.stringify(manifest) });
      },
    },
  };
}

function matches(pattern: string, target: string): boolean {
  const parts = pattern.split("/");
  const wanted = target.split("/");
  return parts.length === wanted.length && parts.every((part, index) => part.startsWith(":") ? wanted[index] !== "" : part === wanted[index]);
}

export function preloadTags(manifest: RoutePreloads, url: string, us = false): string {
  const raw = url.split(/[?#]/, 1)[0];
  const target = raw !== "/" ? raw.replace(/\/$/, "") : raw;
  const entry = (us ? manifest[`US ${target}`] : undefined) ?? manifest[target] ?? Object.entries(manifest).find(([pattern]) => pattern.includes(":") && matches(pattern, target))?.[1];
  if (!entry) return "";
  return [
    ...entry.css.map(file => `<link rel="preload" as="style" crossorigin href="/${file}">`),
    ...entry.js.map(file => `<link rel="modulepreload" crossorigin href="/${file}">`),
  ].join("");
}

let cached: RoutePreloads | undefined;
/** Built sites only. Development serves unbundled modules, so there is nothing to name. */
export function withRoutePreloads(html: string, url: string, us = false): string {
  if (!cached) {
    const file = path.resolve(import.meta.dirname, "public", ROUTE_PRELOAD_FILE);
    try { cached = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) as RoutePreloads : {}; }
    catch { cached = {}; }
  }
  const tags = preloadTags(cached, url, us);
  return tags ? html.replace("</head>", () => `${tags}\n</head>`) : html;
}
