import type { OperatorInventory } from "@shared/operatorInventory";
import { wastewaterProductKey } from "@shared/wastewaterPaths";
import { listedEdition } from "@/lib/wastewaterOffer";
import { nyStudyChoice, withNYGrade } from "@/lib/usGradeLinks";
import { waterPracticeFromQuery } from "@shared/usWaterPractice";
import { usPracticeNavigation } from "@/lib/usPracticeNavigation";
import { regionalDiscoverySearch, hostnameFromAuthority, countryEntry, isEmployerPath, marketingRegion, siteForHostname } from "@shared/sitePolicy";
import { LanguageSwitch, useSiteLanguage } from "@/lib/siteLanguage";
import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { Link, useSearch } from "wouter";
import {
  ArrowRight, BookOpen, ChevronDown, CircleUserRound, FileCheck2, FlaskConical, Gamepad2,
  Gauge, GraduationCap, LayoutDashboard, Menu,
  NotebookTabs, ShieldCheck, Sigma, Sparkles, Waves, X,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { getActiveWorkspaceTab, getCourseForPath, getCourseWorkspaceTabs, getMobileWorkspaceTabs, isSharedFormulaPath, regionalWpiStudySearch } from "@/lib/courseNavigation";
import { buildPricingHref, courseProvinceHref, signInHref } from "@shared/funnelNavigation";
import { resolveCourseKey, type CourseEntry } from "@shared/courseRegistry";
import { tradeMenuForPath, tradeOf } from "@shared/trades";
import { TRADE_ICONS } from "@/lib/tradeIcons";
import { frenchCodeList, quebecCourseCodes } from "@shared/quebecCourseCodes";
import { readUSStudyContext } from "@shared/usStudyContext";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { getStateByCode, selectedUSCatalogueCourse, usCatalogueCourses } from "@shared/usExamRouting";
import { hasNeweaPractice, neweaGrade } from "@/lib/newea";
import SiteHomeLink from "./SiteHomeLink";
import { usCataloguePassHref, usCatalogueProduct } from "@/lib/usCoursePass";

export const ECHELON_LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/echelon-icon-v2_5c9ed3a7.webp";

export const NAV_LINKS = [
  { label: "Courses", href: "/#courses" },
  { label: "Teams", href: "/teams" },
  { label: "Partnerships", href: "/partnerships" },
  { label: "Jobs", href: "/jobs" },
  { label: "Blog", href: "/blog" },
  { label: "US", href: "/us" },
];

// Operator courses first: they are what most visitors come for. The free trades course closes the list.
export const COURSE_LINKS = [
  { label: "Ontario courses", href: "/#courses", description: "Operator certification preparation" },
  { label: "Western Canada", href: "/wpi", description: "WPI and provincial preparation" },
  { label: "Red Seal Electrician", href: "/electrician-309a", description: "Red Seal exam prep. 309A in Ontario" },
  { label: "429A Machinist · Free", href: "/machinist-429a", description: "115 practice questions and a separate 135-question mock" },
];

export const RESOURCE_LINKS = [
  { label: "Continuing education", href: "/continuing-education", description: "Operator learning paths" },
  { label: "Study guides", href: "/guides", description: "Water and wastewater process guides" },
  { label: "Equipment Lab", href: "/equipment-lab", description: "Explore equipment and process flow" },
  { label: "Formula library", href: "/formulas", description: "Operator formulas and calculations" },
  { label: "Career map", href: "/career", description: "Plan your certification path" },
  { label: "Echelon Command", href: "/command", description: "Incident response practice" },
  { label: "About Echelon", href: "/about", description: "Our learning approach" },
];

/** French labels for the Quebec section. Same menu, same links, in French. */
const NAV_FR: Record<string, string> = {
  "Courses": "Cours", "Teams": "Équipes", "Partnerships": "Partenariats", "Jobs": "Emplois", "Blog": "Blogue",
  "Municipal solutions": "Solutions municipales", "Custom software and automation for utilities": "Logiciels sur mesure et automatisation pour les services publics",
  "Plant tours and training projects": "Visites d’installations et projets de formation",
  "Water and wastewater careers": "Carrières en eau potable et en eaux usées",
  "Resources": "Ressources", "Pricing": "Tarifs", "Dashboard": "Tableau de bord", "My account": "Mon compte",
  "Sign in": "Se connecter", "My courses": "Mes cours", "Team training": "Formation d'équipe",
  "Continuing education": "Formation continue", "Exam prep for skilled trades": "Préparation aux examens des métiers",
  "Operator learning paths": "Parcours d'apprentissage", "Study guides": "Guides d'étude",
  "Water and wastewater process guides": "Guides des procédés d'eau potable et d'eaux usées",
  "Equipment Lab": "Labo d'équipement", "Explore equipment and process flow": "Explorer l'équipement et les procédés",
  "Formula library": "Formules", "Operator formulas and calculations": "Formules et calculs pour opérateurs",
  "Career map": "Carte des carrières", "Plan your certification path": "Planifier votre parcours de certification",
  "Echelon Command": "Echelon Command", "Incident response practice": "Pratique d'intervention",
  "About Echelon": "À propos d'Echelon", "Our learning approach": "Notre approche",
  "Operator learning articles and updates": "Articles et nouvelles pour opérateurs",
  "Ontario courses": "Cours de l'Ontario (en anglais)", "Operator certification preparation": "Préparation à la certification",
  "Western Canada": "Ouest canadien (en anglais)", "WPI and provincial preparation": "Préparation WPI et provinciale",
  "429A Machinist · Free": "Machiniste 429A · Gratuit (en anglais)", "Red Seal Electrician": "Électricien, Sceau rouge (en anglais)",
  "Red Seal exam prep. 309A in Ontario": "Préparation à l’examen du Sceau rouge. 309A en Ontario",
  "115 practice questions and a separate 135-question mock": "115 questions de pratique et un examen blanc de 135 questions",
  "Practice": "Pratique", "Mock exam": "Examen blanc", "Mock Exam": "Examen blanc", "Flashcards": "Cartes mémoire",
  "Formulas": "Formules", "Games": "Jeux", "Notes": "Notes", "AI Tutor": "Tuteur IA", "Study notes": "Notes d'étude", "Progress": "Progrès", "More": "Plus",
  "More study tools": "Plus d’outils d’étude", "Close navigation menu": "Fermer le menu", "Open navigation menu": "Ouvrir le menu",
  "Explore Echelon": "Explorer Echelon", "Everything you need, in one place.": "Tout ce qu'il vous faut, au même endroit.",
  "Find my course": "Trouver mon cours", "Study resources": "Outils d’étude", "For employers": "Pour les employeurs",
  "Free guide": "Guide gratuit", "Switch country": "Changer de pays", "Language": "Langue", "United States": "États-Unis",
  "US study resources": "Ressources d’étude américaines", "Noncredit learning": "Formation non créditée",
  "Guides, formulas and exam references": "Guides, formules et documents d’examen",
  "Lessons without state CEU approval": "Cours sans approbation de crédits par l’État",
  "Course options": "Cours offerts", "Admin dashboard": "Tableau de bord admin", "Echelon Institute home": "Accueil Echelon Institute",
};
/** "OPA et ORD, en français", from the live Quebec courses in the registry. */
function quebecMenuDescription(): string {
  const list = frenchCodeList(quebecCourseCodes());
  return list ? `${list}, en français` : "Certificats de qualification, en français";
}
const QUEBEC_COURSE_LINKS = [
  { label: "Cours du Québec", href: "/quebec#qc-certificats", description: quebecMenuDescription() },
];

const MUNICIPAL_LINK = { label: "Municipal solutions", href: "/municipal-solutions", description: "Custom software and automation for utilities" };
const PUBLIC_RESOURCE_LINKS = [
  MUNICIPAL_LINK,
  ...RESOURCE_LINKS.filter(item => item.href !== "/continuing-education"),
  { label: "Partnerships", href: "/partnerships", description: "Plant tours and training projects" },
  { label: "Jobs", href: "/jobs", description: "Water and wastewater careers" },
  { label: "Blog", href: "/blog", description: "Operator learning articles and updates" },
];

const tabIcons = {
  practice: BookOpen,
  plan: NotebookTabs,
  case: FileCheck2,
  equipment: Gauge,
  mock: FileCheck2,
  flashcards: GraduationCap,
  games: Gamepad2,
  notes: NotebookTabs,
  formulas: Sigma,
  tutor: Sparkles,
  progress: Gauge,
};

/** Use the bank's own jurisdiction even when discovery left another state in the URL. */
function stateCourseIdentity(course: CourseEntry, bank: ReturnType<typeof statePracticeBank>) {
  const label = bank?.label ?? course.displayName;
  const state = bank?.stateName ?? (["us-texas-class-d-water", "tx-journeyman-electrician"].includes(course.courseKey) ? "Texas" : undefined);
  if (!state || !label.startsWith(state + " ")) {
    return { region: "United States", name: label, title: label };
  }
  const program = label.slice(state.length).trim();
  // Only move a standalone trailing grade. Keep compound qualifications intact.
  const grade = program.match(/^(.+?),? ((?:Grade|Level|Class) [A-Za-z0-9]+)$/);
  return {
    region: grade ? `${state} · ${grade[2]}` : state,
    name: grade ? grade[1] : program,
    title: `${state} / ${program}`,
  };
}

function CourseMark({ track }: { track?: CourseEntry["track"] }) {
  if (track === "water-distribution") {
    return (
      <svg width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m5 9 11-5 11 5M7 9h18v5l-4 4H11l-4-4z" />
        <path d="M8 12h16v2l-3 3H11l-3-3z" fill="currentColor" opacity=".22" stroke="none" />
        <path d="M11 18 9 28m12-10 2 10m-12-9 11 8m-1-8-11 8M16 4V2M7 28h4m10 0h4" />
      </svg>
    );
  }
  const trade = track && tradeOf({ track });
  const Icon = trade && trade !== "water" ? TRADE_ICONS[trade] : track?.includes("water") ? Waves : FlaskConical;
  return <Icon size={22} aria-hidden="true" />;
}

interface SiteNavProps {
  inventory?: OperatorInventory;
  currentPath: string;
  brandName?: string;
  rightSlot?: ReactNode;
  variant?: "auto" | "marketing" | "learning";
  authenticatedOverride?: boolean;
  /** Set false when the page has its own study tabs. */
  courseTools?: boolean;
  /** Keep an active quiz mounted when its own Notes tab is opened. */
  onQuizNotes?: () => void;
  /** Quick 10 uses the course returned by its active round, not the URL hint. */
  quick10CourseKey?: string;
  /** Open the course tabs without reloading the page, for a tool that is still saving answers. */
  softCourseTabs?: boolean;
}

/** US discovery links only; existing course workspaces keep their own context. */
function usCatalogueDestination(currentPath: string, search: string,
    hostname = typeof window === "undefined" ? undefined : hostnameFromAuthority(window.location.host),
    inventory?: OperatorInventory) {
  const [pathname, pathSearch] = currentPath.split("#")[0].split("?");
  const path = pathname.replace(/\/$/, "") || "/";
  const statePath = /^\/us\/states\/[^/]+$/.test(path);
  const discovery = statePath || ["/", "/us", "/us/states", "/us/courses", "/us/resources", "/us/jobs", "/us/formulas", "/us/blog"].includes(path) || path.startsWith("/us/blog/");
  if ((!discovery || marketingRegion(hostname, path) !== "US") && siteForHostname(hostname)?.region !== "US") return undefined;
  const source = new URLSearchParams(search || pathSearch);
  const context = new URLSearchParams(regionalDiscoverySearch(currentPath, search || pathSearch));
  const state = getStateByCode(context.get("state"));
  const stream = context.get("stream") ?? undefined;
  const choices = state && stream ? usCatalogueCourses(state, stream) : undefined;
  // Public detail pages remain marketing pages, but their catalogue links must
  // select the course being viewed, not a stale query-string product.
  const detailKey = /^\/courses\/([^/]+)$/.exec(path)?.[1];
  const detail = detailKey && resolveCourseKey(detailKey);
  if (detail && usCatalogueProduct(detail)) {
    const detailStream = choices?.some(item => item.courseKey === detail.courseKey) ? stream : detail.track;
    const lists = (candidate?: ReturnType<typeof getStateByCode>) => usCatalogueCourses(candidate, detailStream)
      .some(item => item.courseKey === detail.courseKey);
    const own = getStateByCode(statePracticeBank(detail.courseKey)?.stateCode);
    const detailState = state && lists(state) ? state : own && lists(own) ? own : undefined;
    if (lists(detailState)) {
      const href = usCataloguePassHref(detail, detailState, detailStream).split("#")[0];
      return { href: withNYGrade(href, detail.courseKey, nyStudyChoice(detailState?.code, source)), guideOnly: false };
    }
  }
  // The 35 wastewater editions have a separate inventory-backed offer.
  // A cached count or a course key in the URL cannot establish availability.
  const edition = inventory && listedEdition(inventory, state?.code, stream);
  const guideOnly = !edition && !!choices && choices.length === 0 && (stream === "wastewater-treatment" || stream === "wastewater-collection");
  // Carry only a single valid selection. A course key must belong to this exact catalogue.
  if (state && choices && (statePath || path === "/us/courses" || path === "/us" || path === "/")
      && (statePath || source.getAll("state").length === 1) && source.getAll("stream").length === 1) {
    const productKey = source.getAll("usProduct").length === 1 && !source.has("lesson") ? source.get("usProduct")
      : path === "/us/courses" && source.getAll("lesson").length === 1 && !source.has("usProduct")
        && !source.has("grade") && !source.has("province") && source.getAll("country").every(value => value === "US")
        && (stream?.startsWith("wastewater-") || waterPracticeFromQuery(source)) ? source.get("lesson") : null;
    const product = selectedUSCatalogueCourse(choices, productKey);
    const rawGrade = source.getAll("grade").length === 1 ? source.get("grade") : null;
    if (product) context.set("usProduct", product.courseKey);
    else if (edition && productKey === wastewaterProductKey(edition.stream) && !source.has("lesson"))
      context.set("usProduct", productKey);
    const ny = nyStudyChoice(state.code, source);
    if (ny) context.set("grade", ny.grade);
    else if (!product && rawGrade && hasNeweaPractice(state.code, stream)) {
      const grade = neweaGrade(rawGrade);
      if (grade) context.set("grade", grade);
    }
  }
  return { href: `/us/courses${context.size ? `?${context}` : ""}`, guideOnly };
}

export function usMarketingCatalogueHref(currentPath: string, search: string, hostname?: string, inventory?: OperatorInventory) {
  return usCatalogueDestination(currentPath, search, hostname, inventory)?.href;
}

function isPathActive(currentPath: string, href: string): boolean {
  const current = currentPath.split("?")[0];
  href = href.split("?")[0];
  if (href.startsWith("/#")) return current === "/";
  return href === "/" ? current === "/" : current === href || current.startsWith(`${href}/`);
}

function CoursesMenu({ currentPath, links, finderHref, label, options }: { currentPath: string; links: typeof COURSE_LINKS; finderHref: string; label: string; options: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const active = links.some((item) => isPathActive(currentPath, item.href));
  const closeWithFocus = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="echelon-courses" ref={rootRef} onKeyDown={(event) => { if (open && event.key === "Escape") { event.preventDefault(); closeWithFocus(); } }}>
      <a className={`echelon-nav-link${active ? " is-active" : ""}`} href={finderHref}>{label}</a>
      <button ref={triggerRef} type="button" className="echelon-nav-link" aria-label={options} onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls={open ? "echelon-courses-menu" : undefined}>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div id="echelon-courses-menu" className="echelon-courses-menu" aria-label={options}>
          {links.map((item) => (
            <a key={item.href} href={item.href} className="echelon-resource-link" aria-current={isPathActive(currentPath, item.href) ? "page" : undefined} onClick={() => setOpen(false)}>
              <span>{item.label}</span>
              <small>{item.description}</small>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

function ResourcesMenu({ currentPath, onNavigate, links = RESOURCE_LINKS, label = "Resources" }: { currentPath: string; onNavigate?: () => void; links?: typeof RESOURCE_LINKS; label?: string }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const active = links.some((item) => isPathActive(currentPath, item.href));
  const closeWithFocus = () => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <div className="echelon-resources" ref={rootRef} onKeyDown={(event) => { if (open && event.key === "Escape") { event.preventDefault(); closeWithFocus(); } }}>
      <button ref={triggerRef} type="button" className={`echelon-nav-link${active ? " is-active" : ""}`} onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls={open ? "echelon-resources-menu" : undefined}>
        {label} <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div id="echelon-resources-menu" className="echelon-resources-menu" aria-label="Resource options">
          {links.map((item) => (
            <Link key={item.href} href={item.href} className="echelon-resource-link" aria-current={isPathActive(currentPath, item.href) ? "page" : undefined} onClick={() => { setOpen(false); onNavigate?.(); }}>
              <span>{item.label}</span>
              <small>{item.description}</small>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SiteNav({
  currentPath, inventory,
  brandName = "Echelon Institute",
  rightSlot,
  variant = "auto",
  authenticatedOverride,
  courseTools = true,
  onQuizNotes,
  quick10CourseKey,
  softCourseTabs = false,
}: SiteNavProps) {
  const CourseTab = softCourseTabs ? Link : "a";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const menuDialog = useRef<HTMLDivElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);
  const globalNav = useRef<HTMLElement>(null);
  const restoreDesktopFocus = useRef(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const toolsContainer = useRef<HTMLDivElement>(null);
  const toolsTrigger = useRef<HTMLButtonElement>(null);
  // Resolve the server-backed role on a fresh page load, not only after a
  // learner route has populated the auth cache. Email verification alone
  // does not grant admin access.
  const { user, isAuthenticated } = useAuth();
  const isAdmin = user?.role === "admin";
  const dashboardMe = trpc.dashboardAuth.me.useQuery(undefined, { retry: false, staleTime: 5 * 60 * 1000 });
  const search = useSearch();
  const progressCourseKey = currentPath.split("?")[0] === "/dashboard" ? new URLSearchParams(search).get("course") : null;
  const course = getCourseForPath(currentPath, search) ?? (progressCourseKey ? resolveCourseKey(progressCourseKey) : undefined);
  const sharedFormula = !course && isSharedFormulaPath(currentPath);
  // The header follows the visitor's site language; a Quebec course is always French.
  const { language } = useSiteLanguage();
  const fr = language === "fr" || course?.examFamily === "qc-state";
  const t = (text: string) => fr ? NAV_FR[text] ?? text : text;
  const tl = <T extends { label: string; description?: string }>(items: readonly T[]): T[] => items.map(item => ({ ...item, label: t(item.label), ...(item.description ? { description: t(item.description) } : {}) }));
  const study = !course && variant !== "marketing"
    ? usPracticeNavigation(currentPath, search, typeof window === "undefined" ? "" : window.location.hash)
    : undefined;
  const learningMode = variant === "learning" || (variant === "auto" && !!(course || study));
  const hostname = typeof window === "undefined" ? undefined : hostnameFromAuthority(window.location.host);
  const usContext = readUSStudyContext(search);
  // Course Pass claiming is employer-funded access, not an individual plan sale.
  // Personal account, activation and normal course routes retain their own navigation.
  // A dedicated US course is always a US context. A shared WPI course only
  // counts as US when the learner actually carries US study context, so a
  // Canadian learner never sees US framing.
  const isDedicatedUSCourse = course?.examFamily === "us-wpi" || course?.examFamily === "us-state";
  const isSharedUSCourse = course?.examFamily === "western" && usContext.isUS;
  const isUSCourse = isDedicatedUSCourse || isSharedUSCourse;
  const path = currentPath.split(/[?#]/)[0];
  const usDiscovery = usContext.isUS && (path === "/guides" || path === "/pricing");
  const regionalUS = isUSCourse || usDiscovery || marketingRegion(hostname, currentPath) === "US";
  const isEmployerRoute = isEmployerPath(currentPath);
  const checkoutReturn = path === "/purchase-success" || path === "/subscription-success";
  const discoveryContext = regionalUS ? regionalDiscoverySearch(currentPath, search) : "";
  const teamsHref = regionalUS ? `/us/teams${discoveryContext}` : "/teams";
  // Use the same discovery links throughout the Canadian site. Employer
  // and US routes have their own eligibility and catalogue destinations.
  const standardMenu = !regionalUS && !isEmployerRoute;
  const onUSHost = siteForHostname(hostname)?.region === "US";
  const catalogue = usCatalogueDestination(currentPath, search, hostname, inventory);
  const regionalCoursesHref = catalogue?.href ?? (regionalUS ? `/us/courses${discoveryContext}` : undefined);
  const quebec = course?.examFamily === "qc-state" || (!regionalUS && (path === "/quebec" || path.startsWith("/quebec/") || new URLSearchParams(search).get("province")?.toUpperCase() === "QC"));
  // Filled in below for another US trade, whose course is not in the operator catalogue.
  const operatorFinderHref = quebec ? "/quebec#qc-certificats" : regionalCoursesHref ?? "/#find-course";
  const showCoursesMenu = !regionalCoursesHref || quebec;
  const resourcesHref = `/us/resources${discoveryContext}`;
  const usCommunity = [
    { label: "Jobs", href: `/us/jobs${discoveryContext}` },
    { label: "Blog", href: `/us/blog${discoveryContext}` },
  ];
  // Another trade's pages keep the site's menu but drop what is only for water operators.
  // On the dashboard the address names no course, so use the course that is open.
  const tradeMenu = isEmployerRoute ? undefined : tradeMenuForPath(course?.quizPath ?? currentPath);
  const otherTrade = tradeMenu?.us === regionalUS ? tradeMenu.trade : undefined;
  const usTrade = regionalUS ? otherTrade : undefined;
  const finderHref = usTrade ? onUSHost ? "/#find-course" : "/us#find-course" : operatorFinderHref;
  const aboutResource = RESOURCE_LINKS.find(item => item.href === "/about")!;
  const resourceLinks = otherTrade ? [
    ...otherTrade.links.map(link => ({ label: fr ? link.label.fr : link.label.en, href: link.href, description: fr ? link.detail.fr : link.detail.en })),
    aboutResource,
  ] : regionalUS ? [
    { label: "US study resources", href: resourcesHref, description: "Guides, formulas and exam references" },
    ...RESOURCE_LINKS.filter(item => item.href !== "/career").map(item => {
      if (item.href === "/continuing-education") return { ...item, label: "Noncredit learning", description: "Lessons without state CEU approval" };
      if (item.href === "/about" && onUSHost) return { ...item, href: `/about${discoveryContext}` };
      if (item.href === "/formulas") return { ...item, href: `/us/formulas${discoveryContext}` };
      if (item.href === "/guides") return { ...item, href: `/guides?country=US${discoveryContext.replace("?", "&")}` };
      return item;
    }),
  ] : standardMenu ? PUBLIC_RESOURCE_LINKS : [MUNICIPAL_LINK, ...RESOURCE_LINKS];
  const isSignedIn = authenticatedOverride ?? (isAuthenticated || !!dashboardMe.data?.email);
  const destinationPath = currentPath.split(/[?#]/)[0];
  const priceAnchor = destinationPath === "/us/courses" && typeof window !== "undefined" &&
    window.location.hash === "#course-prices" ? "#course-prices" : "";
  const destination = `${destinationPath}${search ? `?${search}` : ""}${priceAnchor}`;
  const accountContext = onUSHost && isSignedIn && regionalWpiStudySearch(course, search);
  const accountHref = isSignedIn ? (accountContext ? `/account?${accountContext}` : "/account") : signInHref(destination);
  const courseProvince = new URLSearchParams(search).get("province");
  const stateBank = course?.examFamily === "us-state" ? statePracticeBank(course.courseKey) : undefined;
  const identity = course?.examFamily === "us-state" ? stateCourseIdentity(course, stateBank) : undefined;
  const courseRegion = study?.subtitle ?? identity?.region ?? (
    isDedicatedUSCourse ? `${usContext.state?.name ?? "United States"} / US Class I`
    : isSharedUSCourse ? `${usContext.state?.name ?? "US"} / Shared WPI`
    : course?.examFamily === "qc-state" ? "Québec"
    : course?.examFamily === "western" ? "WPI / Western Canada" : course?.allProvinces ? "Canada" : "Ontario"
  );
  const courseName = study?.shortName ?? identity?.name ?? (
    course?.examFamily === "qc-state" ? course.shortName.replace(/^QC /, "") : course?.shortName
  );
  const dashboardHref = isEmployerRoute ? "/team" : course ? courseProvinceHref(`/dashboard?course=${encodeURIComponent(course.courseKey)}`, course.courseKey, courseProvince, search) : "/dashboard";
  // Translate the action, never the learner’s selected market or offer.
  const guideOnly = !course && catalogue?.guideOnly;
  const pricingLabel = t(guideOnly ? "Free guide" : "Pricing");
  const pricingHref = course ? buildPricingHref(course.courseKey, courseProvince, search)
    : usTrade ? `${usTrade.start}#exam-pass`
    : guideOnly ? `${regionalCoursesHref}#free-study`
    : regionalCoursesHref ? `${regionalCoursesHref}#course-prices`
    : quebec ? "/quebec#qc-certificats" : "/pricing";
  const courseMenuLinks = fr || quebec ? [...QUEBEC_COURSE_LINKS, ...tl(COURSE_LINKS)] : COURSE_LINKS;
  const mobileTools = regionalUS || otherTrade ? resourceLinks : RESOURCE_LINKS;
  const communityLinks = otherTrade ? [] : regionalUS ? usCommunity : NAV_LINKS.filter(item => item.href === "/jobs" || item.href === "/blog");
  const aboutLink = mobileTools.find(item => item.href.split("?")[0] === "/about")!;
  const PricingLink = !course && regionalCoursesHref ? "a" : Link;
  const workspaceTabs = course ? getCourseWorkspaceTabs(course).map(tab => ({ ...tab, label: t(tab.label), href: courseProvinceHref(tab.href, course.courseKey, courseProvince, search) })) : [];
  const tabs = study?.tabs ?? workspaceTabs;
  const tabTitle = study ? study.shortName + " · " + study.subtitle : course?.displayName;
  const { primaryTabs: mobilePrimaryTabs, secondaryTabs: mobileSecondaryTabs } = study
    ? { primaryTabs: study.tabs.slice(0, 2), secondaryTabs: study.tabs.slice(2) }
    : getMobileWorkspaceTabs(workspaceTabs);
  const activeTab = course ? getActiveWorkspaceTab(currentPath, course, search) : study?.active;
  const showBankUnits = stateBank && activeTab === "practice";

  function notesControl(tab: { kind: string; href: string }) {
    if (!onQuizNotes || !course || tab.kind !== "notes" || course.quizPath !== currentPath) return;
    const [path, query] = tab.href.split("?");
    if (path !== course.quizPath || new URLSearchParams(query).get("panel") !== "notes") return;
    const activePath = quick10CourseKey === course.courseKey ? "/quick-10" : path;
    return {
      "aria-haspopup": "dialog" as const,
      onClick(event: ReactMouseEvent<HTMLAnchorElement>) {
        // Preserve normal links for a new tab, another course or a different tool.
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
            event.shiftKey || event.altKey || window.location.pathname.replace(/\/$/, "") !== activePath) return;
        event.preventDefault();
        setMobileToolsOpen(false);
        onQuizNotes();
      },
    };
  }

  useEffect(() => {
    setMenuOpen(false);
    setMobileToolsOpen(false);
  }, [currentPath, search]);

  useEffect(() => {
    if (!mobileToolsOpen) return;
    const dismiss = (event: Event) => {
      if (!toolsContainer.current?.contains(event.target as Node)) setMobileToolsOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [mobileToolsOpen]);

  useEffect(() => {
    if (!menuOpen) {
      if (restoreDesktopFocus.current) {
        restoreDesktopFocus.current = false;
        globalNav.current?.querySelector<HTMLElement>(".echelon-brand")?.focus();
      }
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = menuDialog.current;
    if (!dialog) return () => { document.body.style.overflow = previousOverflow; };
    const focusable = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'a[href], summary, button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]'
    )).filter(element => element.tabIndex >= 0 && !element.closest('[inert]') &&
      element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden");
    menuClose.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenuOpen(false);
        requestAnimationFrame(() => menuTrigger.current?.focus());
      } else if (event.key === "Tab") {
        const controls = focusable();
        const first = controls[0] ?? dialog;
        const last = controls[controls.length - 1] ?? dialog;
        if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!dialog.contains(event.target as Node)) (focusable()[0] ?? dialog).focus();
    };
    const isDesktopLayout = () => {
      const desktopLinks = globalNav.current?.querySelector<HTMLElement>(".echelon-desktop-links");
      return !!desktopLinks && getComputedStyle(desktopLinks).display !== "none";
    };
    let wasDesktop = isDesktopLayout();
    const onResize = () => {
      const isDesktop = isDesktopLayout();
      const enteredDesktop = !wasDesktop && isDesktop;
      wasDesktop = isDesktop;
      if (enteredDesktop) {
        restoreDesktopFocus.current = true;
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  return (
    <header className={`echelon-site-header${learningMode ? " is-learning" : ""}`}>
      <nav ref={globalNav} inert={menuOpen} className="echelon-global-nav" aria-label={fr ? "Navigation principale" : "Global navigation"}>
        <SiteHomeLink currentPath={currentPath} search={search} className="echelon-brand" aria-label={t("Echelon Institute home")}>
          <img src={ECHELON_LOGO_URL} alt="Echelon Institute logo" width={42} height={40} />
          <span className="echelon-brand-copy">
            <strong>{brandName}</strong>
            <small>{t("Exam prep for skilled trades")}</small>
          </span>
        </SiteHomeLink>

        <div className="echelon-desktop-links">
          {isEmployerRoute ? <Link href={teamsHref} className="echelon-nav-link">{t("Team training")}</Link> : learningMode ? <Link href="/account" className="echelon-nav-link">{t("My courses")}</Link> : showCoursesMenu
            ? <CoursesMenu currentPath={currentPath} links={courseMenuLinks} finderHref={finderHref} label={t("Find my course")} options={t("Course options")} />
            : <a className="echelon-nav-link" href={finderHref}>{t("Find my course")}</a>}
          {standardMenu && !otherTrade && <Link href="/continuing-education" className={`echelon-nav-link${isPathActive(currentPath, "/continuing-education") ? " is-active" : ""}`} aria-current={isPathActive(currentPath, "/continuing-education") ? "page" : undefined}>{t("Continuing education")}</Link>}
          {!isEmployerRoute && !otherTrade && <Link href={teamsHref} className={`echelon-nav-link${isPathActive(currentPath, "/teams") ? " is-active" : ""}`} aria-current={isPathActive(currentPath, "/teams") ? "page" : undefined}>{t("Teams")}</Link>}
          {usTrade ? null : regionalUS ? usCommunity.map(item => {
            const active = isPathActive(currentPath, item.href.split("?")[0]);
            return <Link key={item.label} href={item.href} className={`echelon-nav-link${active ? " is-active" : ""}`} aria-current={active ? "page" : undefined}>{t(item.label)}</Link>;
          }) : isEmployerRoute && <>
            <Link href="/partnerships" className={`echelon-nav-link${isPathActive(currentPath, "/partnerships") ? " is-active" : ""}`} aria-current={isPathActive(currentPath, "/partnerships") ? "page" : undefined}>{t("Partnerships")}</Link>
            <Link href="/jobs" className={`echelon-nav-link${isPathActive(currentPath, "/jobs") ? " is-active" : ""}`} aria-current={isPathActive(currentPath, "/jobs") ? "page" : undefined}>{t("Jobs")}</Link>
            <Link href="/blog" className={`echelon-nav-link${isPathActive(currentPath, "/blog") ? " is-active" : ""}`} aria-current={isPathActive(currentPath, "/blog") ? "page" : undefined}>{t("Blog")}</Link>
          </>}
          <a href={countryEntry(onUSHost ? "CA" : "US", isEmployerRoute)} referrerPolicy="no-referrer" className="echelon-nav-link">{onUSHost ? "Canada" : "US"}</a>
          <ResourcesMenu currentPath={currentPath} links={fr ? tl(resourceLinks) : resourceLinks} label={t("Resources")} />
        </div>

        <div className="echelon-nav-actions">
          <LanguageSwitch className="echelon-language-switch-desktop" />
          {!isEmployerRoute && rightSlot}
          {!checkoutReturn && !isEmployerRoute && <PricingLink href={pricingHref} className={`echelon-pricing-link${isPathActive(currentPath, "/pricing") ? " is-active" : ""}`} aria-current={isPathActive(currentPath, "/pricing") ? "page" : undefined}>{pricingLabel}</PricingLink>}
          {isAdmin ? (
            <Link href="/admin" className="echelon-dashboard-link echelon-admin-link" aria-label="Admin dashboard" aria-current={isPathActive(currentPath, "/admin") ? "page" : undefined}>
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Admin</span>
            </Link>
          ) : (isEmployerRoute || learningMode || isSignedIn) && (
            <Link href={dashboardHref} className="echelon-dashboard-link" aria-label={t("Dashboard")}>
              <LayoutDashboard size={16} aria-hidden="true" />
              <span>{t("Dashboard")}</span>
            </Link>
          )}
          <Link href={accountHref} className="echelon-account-link" aria-label={t(isSignedIn ? "My account" : "Sign in")}>
            <CircleUserRound size={17} aria-hidden="true" />
            <span>{t(isSignedIn ? "My account" : "Sign in")}</span>
          </Link>
          <button type="button" className="echelon-menu-button" ref={menuTrigger} onClick={() => { if (menuOpen) { setMenuOpen(false); requestAnimationFrame(() => menuTrigger.current?.focus()); } else setMenuOpen(true); }} aria-expanded={menuOpen} aria-haspopup="dialog" aria-controls={menuOpen ? "echelon-mobile-navigation" : undefined} aria-label={t(menuOpen ? "Close navigation menu" : "Open navigation menu")}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </nav>

      {courseTools && (course || study) && (
        <div className="echelon-course-bar" inert={menuOpen}>
          <div className="echelon-course-identity" title={identity?.title ?? tabTitle}>
            <div className="echelon-course-mark"><CourseMark track={course?.track} /></div>
            <div className="echelon-course-copy">
              {/* With the site in French, say that this course itself is in English. A Quebec course is in French. */}
              <small>{courseRegion}{showBankUnits ? " · US units" : ""}{language === "fr" && course && course.examFamily !== "qc-state" ? " · cours en anglais" : ""}</small>
              <span>{courseName}</span>
            </div>
          </div>
          <nav className="echelon-course-tabs echelon-course-tabs-desktop" aria-label={fr ? `Outils d’étude · ${tabTitle}` : `${tabTitle} study tools`}>
            {tabs.map((tab) => {
              const Icon = tabIcons[tab.kind];
              return (
                <CourseTab key={tab.kind} href={tab.href} {...notesControl(tab)} className={`echelon-course-tab${activeTab === tab.kind ? " is-active" : ""}`} aria-current={activeTab === tab.kind ? "page" : undefined} data-tool={tab.kind}>
                  <Icon size={18} aria-hidden="true" />
                  <span>{tab.label}</span>
                </CourseTab>
              );
            })}
          </nav>
          <nav className="echelon-course-tabs-mobile" aria-label={fr ? `Outils d’étude · ${tabTitle}` : `${tabTitle} mobile study tools`}>
            {mobilePrimaryTabs.map((tab) => {
              const Icon = tabIcons[tab.kind];
              return (
                <CourseTab key={tab.kind} href={tab.href} className={`echelon-mobile-course-tab${activeTab === tab.kind ? " is-active" : ""}`} aria-current={activeTab === tab.kind ? "page" : undefined} data-tool={tab.kind}>
                  <Icon size={18} aria-hidden="true" />
                  <span>{tab.label}</span>
                </CourseTab>
              );
            })}
            {mobileSecondaryTabs.length > 0 && (
              <div className="echelon-mobile-tools" ref={toolsContainer} onKeyDown={(event) => {
                if (event.key === "Escape" && mobileToolsOpen) {
                  setMobileToolsOpen(false);
                  toolsTrigger.current?.focus();
                }
              }}>
                <button
                  type="button"
                  className={`echelon-mobile-course-tab echelon-mobile-tools-trigger${mobileSecondaryTabs.some((tab) => tab.kind === activeTab) ? " is-active" : ""}`}
                  onClick={() => setMobileToolsOpen((open) => !open)}
                  ref={toolsTrigger}
                  aria-expanded={mobileToolsOpen}
                  aria-label={t("More study tools")}
                >
                  <ChevronDown size={18} aria-hidden="true" />
                  <span>{t("More")}</span>
                </button>
                {mobileToolsOpen && (
                  <div className="echelon-mobile-tools-menu">
                    {mobileSecondaryTabs.map((tab) => {
                      const Icon = tabIcons[tab.kind];
                      return (
                        <CourseTab key={tab.kind} href={tab.href} {...notesControl(tab)} className={`echelon-mobile-tool-link${activeTab === tab.kind ? " is-active" : ""}`} aria-current={activeTab === tab.kind ? "page" : undefined} data-tool={tab.kind}>
                          <Icon size={18} aria-hidden="true" />
                          <span>{tab.label}</span>
                        </CourseTab>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </nav>
        </div>
      )}

      {sharedFormula && (
        <div className="echelon-course-bar" inert={menuOpen}>
          <div className="echelon-course-identity echelon-shared-formula-identity">
            <Sigma size={16} aria-hidden="true" />
            <span>Shared formula resource</span>
            <small>Open Formulas from your course to see its study tools.</small>
          </div>
        </div>
      )}

      {menuOpen && (
        <>
          <button type="button" className="echelon-menu-backdrop" tabIndex={-1} aria-hidden="true" onClick={() => { setMenuOpen(false); requestAnimationFrame(() => menuTrigger.current?.focus()); }} />
          <div id="echelon-mobile-navigation" ref={menuDialog} className="echelon-mobile-menu" role="dialog" aria-modal="true" aria-label={t("Explore Echelon")} tabIndex={-1} onClickCapture={(event) => { if ((event.target as Element).closest("a")) setMenuOpen(false); }}>
            <div className="echelon-mobile-menu-heading">
              <div><strong>{t("Explore Echelon")}</strong><span>{t("Everything you need, in one place.")}</span></div>
              <button ref={menuClose} type="button" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 40, height: 40, border: 0, background: "transparent", color: "inherit", cursor: "pointer" }} aria-label={t("Close navigation menu")} onClick={() => { setMenuOpen(false); requestAnimationFrame(() => menuTrigger.current?.focus()); }}><X size={20} aria-hidden="true" /></button>
            </div>
            <div className="echelon-mobile-actions">
              {isEmployerRoute
                ? <Link className="echelon-mobile-finder" href={teamsHref}>{t("Teams")} <ArrowRight size={16} aria-hidden="true" /></Link>
                : <a className="echelon-mobile-finder" href={finderHref}>{t("Find my course")} <ArrowRight size={16} aria-hidden="true" /></a>}
              {!checkoutReturn && !isEmployerRoute && <PricingLink href={pricingHref} className="echelon-mobile-pricing-link">{pricingLabel}</PricingLink>}
              <Link href={accountHref}><CircleUserRound size={17} aria-hidden="true" /> {t(isSignedIn ? "My account" : "Sign in")}</Link>
              {(isEmployerRoute || learningMode || isSignedIn || isAdmin) && <Link href={dashboardHref}><LayoutDashboard size={17} aria-hidden="true" /> {t("Dashboard")}</Link>}
              {isAdmin && <Link href="/admin" className="echelon-admin-link"><ShieldCheck size={17} aria-hidden="true" /> {t("Admin dashboard")}</Link>}
            </div>
            <div className="echelon-mobile-links">
              {!isEmployerRoute && showCoursesMenu && (
                <details>
                  <summary>{t("Course options")} <ChevronDown size={17} aria-hidden="true" /></summary>
                  <div className="echelon-mobile-resources">
                    {courseMenuLinks.map(item => <a key={item.href} href={item.href}>{item.label}</a>)}
                  </div>
                </details>
              )}
              <details>
                <summary>{t("Study resources")} <ChevronDown size={17} aria-hidden="true" /></summary>
                <div className="echelon-mobile-resources">
                  {mobileTools.filter(item => item !== aboutLink).map(item => <Link key={item.href} href={item.href}>{t(item.label)}</Link>)}
                </div>
              </details>
              {otherTrade ? null : regionalUS ? !isEmployerRoute && <Link href={teamsHref}>{t("For employers")} <ArrowRight size={16} aria-hidden="true" /></Link> : (
                <details>
                  <summary>{t("For employers")} <ChevronDown size={17} aria-hidden="true" /></summary>
                  <div className="echelon-mobile-resources">
                    {!isEmployerRoute && <Link href={teamsHref}>{t("Teams")}</Link>}
                    <Link href="/partnerships">{t("Partnerships")}</Link>
                    <Link href={MUNICIPAL_LINK.href}>{t(MUNICIPAL_LINK.label)}</Link>
                  </div>
                </details>
              )}
              <div className="echelon-mobile-community">
                {[...communityLinks, aboutLink].map(item => <Link key={item.href} href={item.href} aria-current={isPathActive(currentPath, item.href) ? "page" : undefined}>{t(item.label)}</Link>)}
              </div>
            </div>
            <div className="echelon-mobile-region">
              <span>{t("Switch country")}</span>
              <a className="echelon-mobile-country" href={countryEntry(onUSHost ? "CA" : "US", isEmployerRoute)} referrerPolicy="no-referrer">{onUSHost ? "Canada" : t("United States")} <ArrowRight size={15} aria-hidden="true" /></a>
              <span>{t("Language")}</span>
              <LanguageSwitch className="echelon-language-switch-mobile" />
            </div>
          </div>
        </>
      )}
    </header>
  );
}
