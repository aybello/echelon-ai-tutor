import { regionalDiscoverySearch, canonicalPage, countryEntry, isEmployerPath, marketingRegion, siteForHostname } from "../shared/sitePolicy";
import { replaceAppRoot } from "./replaceAppRoot";
import { classifyAppRoute } from "../shared/appRoutes";
import { getAllCourses, resolveCourseKey } from "../shared/courseRegistry";
import { tradeMenuForPath } from "../shared/trades";
import { frenchCodeList, quebecCourseCodes } from "../shared/quebecCourseCodes";

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Replace only server-owned head fields. Analytics and application scripts are untouched. */
export function replaceStaticHead(template: string, head: string, title: string): string {
  return template
    .replace(/<title>[^<]*<\/title>/g, () => `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta (?:name="(?:description|robots|twitter:[^"]+)"|property="og:[^"]+")[^>]*>/g, "")
    .replace(/<link rel="canonical"[^>]*>/g, "")
    .replace(/<link[^>]*hreflang=[^>]*>/g, "")
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")
    .replace("</head>", () => `${head}\n</head>`);
}

export function brandedShell(body: string, hostname?: string, path = "/"): string {
  const us = marketingRegion(hostname, path) === "US";
  const employer = isEmployerPath(path);
  const context = regionalDiscoverySearch(path);
  const catalogue = `/us/courses${context}`;
  const tradeMenu = employer ? undefined : tradeMenuForPath(path);
  // A Canadian course read on the US site keeps the US links, as it always has.
  const trade = tradeMenu && (tradeMenu.us || !us) ? tradeMenu.trade : undefined;
  const finder = tradeMenu?.us && siteForHostname(hostname)?.region !== "US" ? "/us#find-course" : "/#find-course";
  const prices = trade && tradeMenu?.us ? `${trade.start}#exam-pass` : "/pricing";
  const community = trade ? "" : us
    ? `<a href="${escapeHtml(`/us/jobs${context}`)}">Jobs</a><a href="${escapeHtml(`/us/blog${context}`)}">Blog</a>`
    : '<a href="/blog">Blog</a>';
  const links = trade
    ? trade.links.map(link => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.label.en)}</a>`).join("") + `<a href="${finder}">All courses</a><a href="${escapeHtml(prices)}">Pricing</a>`
    : employer
    ? `<a href="${us ? "/us/teams" : "/teams"}">Team training</a><a href="/team/login">Manager sign-in</a>`
    : us ? `<a href="${escapeHtml(catalogue)}">US courses</a><a href="${escapeHtml(`/us/states${context}`)}">Find your state</a><a href="${escapeHtml(`/us/resources${context}`)}">Resources</a><a href="${escapeHtml(`/us/teams${context}`)}">Team training</a><a href="${escapeHtml(catalogue)}#course-prices">Pricing</a>`
    : `<a href="/oit">Ontario OIT</a><a href="/canada/ontario">Ontario courses</a><a href="/wpi">WPI-aligned courses</a><a href="/electrician-309a">Red Seal Electrician prep</a><a href="/pricing">Pricing</a>`;
  return `<div data-ssr-fallback="true" id="ssr-page-shell">
    <header class="ssr-brand"><a href="${employer ? us ? "/us/teams" : "/teams" : "/"}">Echelon Institute</a><span>${trade ? "Exam prep for the skilled trades" : "Exam prep for water and wastewater operators"}</span></header>
    <div class="ssr-content">${body}</div>
    <nav class="ssr-nav" aria-label="Site navigation">${links}${community}<a href="${countryEntry(siteForHostname(hostname)?.region === "US" ? "CA" : "US", employer)}" referrerpolicy="no-referrer">${siteForHostname(hostname)?.region === "US" ? "Canada" : "US"}</a><a href="/account">Sign in</a></nav>
  </div>`;
}

/**
 * A practice page opens on its question, so the course page at /courses/… is the
 * one offered to search engines. The practice link still has to name its course:
 * this title is what a shared link, a bookmark and a browser tab show.
 */
const practiceCourses = new Map(getAllCourses().filter(course => course.isActive).map(course => [course.quizPath, course]));

/**
 * What a reader sees before the app has loaded: the brand bar where the site
 * header will sit and, on a practice page, the outline of a question. It is a
 * quiet frame with nothing to click, so no navigation flashes past.
 */
const SHELL_BAR = '<div class="app-shell-bar" aria-hidden="true">Echelon Institute</div>';
const QUESTION_OUTLINE = '<div class="app-shell-card" aria-hidden="true"><i></i><i></i><i></i><b></b><b></b><b></b><b></b></div>';

/** Existence is based on route knowledge, never on a failed database read. */
export function prepareAppFallback(template: string, url: string, hostname?: string): { html: string; status: 200 | 404 } {
  const route = classifyAppRoute(url);
  const missing = route.kind === "not-found";
  const privatePage = route.kind === "private";
  const activityPage = route.kind === "public" && /^\/courses\/[a-z0-9-]+\/interactive$/.test(route.path);
  const quebecStudyPage = route.kind === "public" && /^\/quebec\/(?:pratique|examen|cartes)\//.test(route.path);
  // A study page names its own certificate (/quebec/pratique/qc-opa → OPA).
  const quebecCourse = quebecStudyPage ? resolveCourseKey(route.path.split("/")[3] ?? "") : undefined;
  const quebecCodes = (quebecCourse ? quebecCourseCodes([quebecCourse])[0] : undefined) ?? (frenchCodeList(quebecCourseCodes()) || "Québec");
  const practice = route.kind === "public" && !quebecStudyPage ? practiceCourses.get(route.path) : undefined;
  const hidden = missing || privatePage || activityPage || quebecStudyPage || Boolean(practice);
  const title = practice ? `${practice.displayName} Practice Questions | Echelon Institute` : quebecStudyPage ? `Pratique ${quebecCodes} | Echelon Institute` : missing ? "Page Not Found | Echelon Institute" : "Skilled Trades Study Resources | Echelon Institute";
  const description = practice ? `Try free ${practice.displayName} practice questions with an explanation for every answer. No account or credit card needed.` : quebecStudyPage ? `Questions de pratique, examen blanc et cartes de révision en français pour ${quebecCourse ? `le certificat ${quebecCodes}` : `les certificats ${quebecCodes}`} du Québec.` : missing ? "The requested page does not exist. Browse Echelon courses and study resources." : "AI-powered exam prep for the skilled-trades workforce, starting with water and wastewater. Canadian courses and supported US preparation, plus Red Seal Construction Electrician preparation (309A in Ontario).";
  const canonical = !hidden ? canonicalPage(hostname, { indexable: true, path: route.path })?.href : null;
  const head = `<meta name="description" content="${escapeHtml(description)}" />
    <meta name="robots" content="${practice ? "noindex, follow" : hidden ? "noindex, nofollow" : "index, follow"}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    ${canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}" /><meta property="og:url" content="${escapeHtml(canonical)}" />` : ""}`;
  const body = missing
    ? brandedShell(`<h1>Page Not Found</h1><p>The page you are looking for does not exist.</p><p><a href="${isEmployerPath(route.path) ? marketingRegion(hostname, route.path) === "US" ? "/us/teams" : "/teams" : "/"}">Return home</a>.</p>`, hostname, route.path)
    : quebecStudyPage ? `${SHELL_BAR}<div class="app-loading" role="status" aria-label="Chargement de la page"><span class="app-loading-spinner" aria-hidden="true"></span></div><noscript><p>JavaScript est nécessaire pour ouvrir les outils d'étude. <a href="/quebec">Retour aux cours du Québec</a>.</p></noscript>`
    : practice ? `<div class="app-shell--study">${SHELL_BAR}<div class="app-loading" role="status" aria-label="Loading page"><span class="app-loading-spinner" aria-hidden="true"></span><p>Loading ${escapeHtml(practice.displayName)} questions…</p></div>${QUESTION_OUTLINE}</div><noscript><p>JavaScript is needed to open the study tools. <a href="/">Return home</a>.</p></noscript>`
    : `${SHELL_BAR}<div class="app-loading" role="status" aria-label="Loading page"><span class="app-loading-spinner" aria-hidden="true"></span></div><noscript><p>JavaScript is needed to open the study tools. <a href="/">Return home</a>.</p></noscript>`;
  const html = replaceAppRoot(replaceStaticHead(template, head, title), body);
  return { html: quebecStudyPage ? html.replace(/<html\b([^>]*)\blang="[^"]*"/, '<html$1lang="fr-CA"') : html, status: missing ? 404 : 200 };
}
