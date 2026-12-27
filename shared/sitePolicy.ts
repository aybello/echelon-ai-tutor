import { US_SHARED_WPI_PRICES } from "./usStatePricing";
import { US_STATE_NAMES, usStateIdentity } from "./usStateNames";
import { getAllCourses, resolveCourseKey } from "./courseRegistry";
export const SITE_ORIGINS = {
  CA: "https://echeloninstitute.ca",
  US: "https://echelonpass.com",
} as const;
export type SiteRegion = keyof typeof SITE_ORIGINS;

const SITES = [
  { host: "echeloninstitute.ca", region: "CA", origin: SITE_ORIGINS.CA },
  { host: "www.echeloninstitute.ca", region: "CA", origin: "https://www.echeloninstitute.ca" },
  { host: "echelonpass.com", region: "US", origin: SITE_ORIGINS.US },
  { host: "www.echelonpass.com", region: "US", origin: "https://www.echelonpass.com" },
] as const;

export function siteForHostname(hostname?: string) {
  return SITES.find(site => site.host === hostname?.toLowerCase());
}

/** Raw HTTP authority only; forwarded headers never select a public region. */
export function hostnameFromAuthority(authority?: string): string | undefined {
  const hostname = authority?.toLowerCase().replace(/:443$/, "");
  return siteForHostname(hostname)?.host;
}

function pathOnly(raw: string): string | null {
  const path = raw.split(/[?#]/, 1)[0];
  if (!path?.startsWith("/") || path.startsWith("//") || /[\\\s\x00-\x1f\x7f]/.test(path)) return null;
  return path.replace(/\/+$/, "") || "/";
}

export function marketingRegion(hostname: string | undefined, path: string): SiteRegion {
  const clean = pathOnly(path)?.toLowerCase();
  return siteForHostname(hostname)?.region === "US" || clean === "/us" || clean?.startsWith("/us/") ? "US" : "CA";
}

/** These Canadian employer pages share the US team enquiry page on the US host. */
export const US_TEAM_ALIASES: readonly string[] = ["/teams", "/partnerships", "/municipal-solutions"];
const EMPLOYER_PATHS = [...US_TEAM_ALIASES, "/team", "/us/teams", "/course-pass/claim"];

export function isEmployerPath(raw: string): boolean {
  const path = pathOnly(raw)?.toLowerCase();
  return !!path && EMPLOYER_PATHS.some(root => path === root || path.startsWith(root + "/"));
}

/** Only validated state/stream context crosses regional discovery pages. */
export function regionalDiscoverySearch(rawPath: string, search = ""): string {
  const [raw, embeddedSearch] = rawPath.split("#")[0].split("?");
  const path = raw.replace(/\/+$/, "") || "/";
  const slug = /^\/us\/states\/([^/]+)$/i.exec(path)?.[1];
  const query = new URLSearchParams(search || embeddedSearch);
  // Match the jobs directory. An ambiguous filter must not override a
  // single valid selection on the other axis or the state page's slug.
  const state = slug ? US_STATE_NAMES.find(item => item.slug === slug.toLowerCase())
    : query.getAll("state").length === 1 ? usStateIdentity(query.get("state")) : undefined;
  const context = new URLSearchParams();
  if (state) context.set("state", state.code);
  const stream = query.getAll("stream").length === 1 ? query.get("stream") : null;
  if (["water-treatment", "water-distribution", "wastewater-treatment", "wastewater-collection"].includes(stream ?? "")) context.set("stream", stream!);
  return context.size ? `?${context}` : "";
}

/** A country switch is a clean entry link, never a token/session continuation. */
export function countryEntry(region: SiteRegion, employer = false): string {
  return SITE_ORIGINS[region] + (employer ? region === "US" ? "/us/teams" : "/partnerships" : "/");
}

/** This classifies a known document, not whether a route exists. */
export function canonicalPage(hostname: string | undefined, document: { indexable: boolean; path: string; usOnly?: boolean }) {
  if (!document.indexable) return null;
  const path = pathOnly(document.path);
  if (!path) return null;
  const courseSlug = /^\/courses\/([a-z0-9-]+)$/.exec(path)?.[1];
  const course = courseSlug ? resolveCourseKey(courseSlug) : getAllCourses().find(item => [item.quizPath, item.mockExamPath, item.flashcardPath, item.formulaPath].includes(path));
  const usCourse = course?.examFamily === "us-wpi" || course?.examFamily === "us-state";
  const usHost = siteForHostname(hostname)?.region === "US";
  const sharedOffer = document.usOnly !== false && usHost && courseSlug && course?.isActive && Object.hasOwn(US_SHARED_WPI_PRICES, courseSlug);
  const employerAlias = usHost && US_TEAM_ALIASES.includes(path);
  const region: SiteRegion = document.usOnly || usCourse || sharedOffer || path === "/us" || path.startsWith("/us/") || employerAlias || (usHost && path === "/") ? "US" : "CA";
  const canonicalPath = path === "/us" ? "/" : employerAlias ? "/us/teams" : path;
  return { region, path: canonicalPath, href: SITE_ORIGINS[region] + canonicalPath, locale: region === "US" ? "en_US" : "en_CA" };
}

/** Exact authority only. Origin is a consistency check, never the authority. */
/**
 * Production base is the deployment's configured public origin (ENV.appBaseUrl). It is used only when the raw Host
 * is not one of our public hosts, which happens when the hosting proxy forwards requests under an internal name.
 * Then the browser's Origin must itself be one of our public site origins, and the deployment must be configured as
 * a public site, so preview deployments (configured with their own base) still get no checkout authority.
 */
export function checkoutOrigin(hostname: string | undefined, authority: string | undefined, origin: string | readonly string[] | undefined, localBase?: string, productionBase?: string): string | null {
  const site = siteForHostname(hostname);
  const host = authority?.toLowerCase();
  let expected: string | undefined;
  if (site) {
    if (host !== site.host && host !== `${site.host}:443`) return null;
    expected = site.origin;
  } else if (productionBase !== undefined) {
    const configured = productionBase.replace(/\/+$/, "");
    if (!SITES.some(s => s.origin === configured)) return null;
    if (typeof origin !== "string") return null;
    return SITES.find(s => s.origin === origin)?.origin ?? null;
  } else if (localBase) {
    try {
      const url = new URL(localBase);
      if (["http:", "https:"].includes(url.protocol) && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
          (localBase === url.origin || localBase === url.origin + "/") && url.hostname === hostname?.toLowerCase() && url.host === host) expected = url.origin;
    } catch { return null; }
  }
  return expected !== undefined && (origin === undefined || origin === expected) ? expected : null;
}

export function courseEmailOrigin(examFamily?: string): string {
  return examFamily === "us-wpi" || examFamily === "us-state" ? SITE_ORIGINS.US : SITE_ORIGINS.CA;
}

export const US_DOCUMENTS = {
  home: {
    title: "US Water & Wastewater Operator Exam Prep | Echelon Institute",
    description: "Find water and wastewater operator preparation by state and stream. Explore US courses, shared WPI preparation and independent state practice banks.",
  },
  formulas: {
    title: "US Water & Wastewater Operator Formulas | Echelon Institute",
    description: "Find your course formula sheet by state and stream. Review US customary units, worked examples and calculations for water and wastewater operators.",
  },
  resources: {
    title: "US Operator Study Resources | Echelon Institute",
    description: "Explore operator process guides, equipment walkthroughs, formula references and state exam information. Check the requirements for your own exam.",
  },
  blog: {
    title: "US Water & Wastewater Operator Blog | Echelon Institute",
    description: "Read practical guides to US operator certification, state exam outlines, treatment math and starting a career in water or wastewater.",
  },
  jobs: {
    title: "US Water & Wastewater Operator Jobs | Echelon Institute",
    description: "Find water treatment, distribution, wastewater and collection jobs by state. Check current requirements and apply directly with the employer.",
  },
  teams: {
    title: "US Operator Team Training | Echelon Institute",
    description: "Plan US water and wastewater exam prep by state. Assign courses to operators and follow their progress from one manager dashboard.",
  },
} as const;

/** Reciprocal language links only for pages with equivalents on both sites. */
export function regionalAlternates(rawPath: string) {
  const path = pathOnly(rawPath);
  const key = path?.match(/^\/courses\/([a-z0-9-]+)$/)?.[1];
  const shared = key && Object.hasOwn(US_SHARED_WPI_PRICES, key) && resolveCourseKey(key)?.isActive;
  if (path !== "/" && path !== "/us" && !shared) return [];
  const suffix = shared ? path! : "/";
  return [
    { language: "en-CA", href: SITE_ORIGINS.CA + suffix },
    { language: "en-US", href: SITE_ORIGINS.US + suffix },
    { language: "x-default", href: SITE_ORIGINS.CA + suffix },
  ];
}

export function regionalRobots(hostname?: string): string {
  const origin = siteForHostname(hostname)?.region === "US" ? SITE_ORIGINS.US : SITE_ORIGINS.CA;
  return `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /quiz\nDisallow: /dashboard\nDisallow: /account\nDisallow: /login\nDisallow: /auth/\nDisallow: /purchase-success\nDisallow: /subscription-success\nDisallow: /preview\nDisallow: /team$\nDisallow: /team/\nDisallow: /activate/\nDisallow: /course-pass/\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`;
}
