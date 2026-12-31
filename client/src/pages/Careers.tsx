import { jobsEntry, useJobsReturn } from "@/hooks/useJobsReturn";
import JobQualificationCheck from "@/components/JobQualificationCheck";
import { jobsQueryHref, readJobsQuery } from "@/lib/jobsSearchUrl";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { useSearch } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogClose, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { tr, currentSiteLanguage, useT } from "@/lib/siteLanguage";
import {
  AlertTriangle, ArrowRight, ArrowUpRight, Banknote, Building2, Calendar,
  ChevronLeft, ChevronRight, Clock, ExternalLink, Globe, Info, MapPin, Route,
  Search, SearchX, X,
} from "lucide-react";
import "./Careers.css";

const PROVINCES = [
  { value: null, label: "All Provinces", fr: "Toutes les provinces" },
  { value: "ON", label: "Ontario", fr: "Ontario" },
  { value: "BC", label: "British Columbia", fr: "Colombie-Britannique" },
  { value: "AB", label: "Alberta", fr: "Alberta" },
  { value: "SK", label: "Saskatchewan", fr: "Saskatchewan" },
  { value: "MB", label: "Manitoba", fr: "Manitoba" },
  { value: "other", label: "Other", fr: "Autre" },
] as const;

function provinceName(value: Province): string {
  const entry = PROVINCES.find(p => p.value === value);
  return entry ? tr(entry.label, entry.fr) : "";
}

type Province = "ON" | "BC" | "AB" | "SK" | "MB" | "other" | null;

type Job = {
  id: number;
  title: string;
  company: string | null;
  location: string | null;
  province: string | null;
  salary: string | null;
  jobType: string | null;
  sourceUrl: string;
  sourceName: string | null;
  description: string | null;
  postedAt: Date | string | null;
  isFeatured: number | null;
};

function formatDate(date: Date | string | null, withTime = false) {
  if (!date || !Number.isFinite(new Date(date).getTime())) return "";
  // A source's calendar date must not move to the prior day in Canada.
  const value = new Date(date);
  const locale = currentSiteLanguage() === "fr" ? "fr-CA" : "en-CA";
  return withTime
    ? value.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })
    : value.toLocaleDateString(locale, { dateStyle: "medium", timeZone: "UTC" });
}

function salaryText(value: string) {
  return /^\d/.test(value) && !value.includes("$") ? `$${value}` : value;
}

// Legacy importers default unspecified schedules to full-time.
function schedule(value: string | null) {
  if (value === "part-time") return tr("Part-time", "Temps partiel");
  if (value === "contract") return tr("Contract", "Contrat");
  return null;
}

function locationText(job: Job) {
  const region = PROVINCES.find(p => p.value === job.province);
  const name = region?.value && region.value !== "other" ? provinceName(region.value) : "";
  if (!job.location) return name;
  if (!name || !region?.value || job.location.toLowerCase().includes(region.label.toLowerCase()) ||
    job.location.endsWith(" " + region.value)) return job.location;
  return `${job.location}, ${region.value}`;
}

// ─── Job Detail Modal ─────────────────────────────────────────────────────────

export function JobModal({ job, onClose, returnFocusTo }: { job: Job; onClose: () => void; returnFocusTo: HTMLButtonElement | null }) {
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
      <DialogPortal>
        <DialogOverlay className="z-[9998] bg-black/40 backdrop-blur-sm" onClick={onClose} />
        {/* Compose the existing primitives directly to retain the bottom sheet
            and keep both overlay and content above the shared site navigation. */}
        <DialogPrimitive.Content
          aria-modal="true"
          aria-describedby={undefined}
          onCloseAutoFocus={event => {
            event.preventDefault();
            // The original button is recreated when reloading an open posting.
            const trigger = returnFocusTo?.isConnected === false || !returnFocusTo
              ? document.querySelector<HTMLButtonElement>(`button[data-job-focus="${job.id}"]`)
              : returnFocusTo;
            trigger?.focus({ preventScroll: true });
          }}
          className="public-redesign-dialog jobs-modal fixed bottom-0 left-1/2 z-[9999] w-full -translate-x-1/2 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:max-w-2xl max-h-[92vh] sm:max-h-[85vh] bg-white sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            {/* Header */}
            <div className="shrink-0 flex items-start justify-between gap-3 p-5 border-b border-slate-100">
              <div className="min-w-0">
                {job.isFeatured ? (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 mb-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" />
                    {tr("Featured", "En vedette")}
                  </div>
                ) : null}
                <DialogTitle className="text-xl font-bold text-slate-900 leading-snug">
                  {job.title}
                </DialogTitle>
                {job.company && (
                  <div className="flex items-center gap-1.5 mt-1 text-sm text-slate-600">
                    <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>{job.company}</span>
                  </div>
                )}
              </div>
              <DialogClose
                className="shrink-0 p-2.5 rounded-lg text-slate-600 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                aria-label={tr("Close", "Fermer")}
              >
                <X className="w-5 h-5" />
              </DialogClose>
            </div>

            {/* Meta row */}
            <div className="shrink-0 flex flex-wrap gap-x-4 gap-y-2 px-5 py-3 bg-slate-50 border-b border-slate-100">
              {locationText(job) && (
                <span className="flex items-center gap-1.5 text-sm text-slate-600">
                  <MapPin className="w-4 h-4 text-slate-500" />
                  {locationText(job)}
                </span>
              )}
              {job.salary && (
                <span className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Banknote className="w-4 h-4 text-slate-500" />
                  {salaryText(job.salary)}
                </span>
              )}
              {schedule(job.jobType) && (
                <span className="flex items-center gap-1.5 text-sm text-slate-600">
                  <Clock className="w-4 h-4 text-slate-500" />
                  {schedule(job.jobType)}
                </span>
              )}
              {formatDate(job.postedAt) && (
                <span className="flex items-center gap-1.5 text-sm text-slate-500">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  {tr("Posted", "Publié le")} {formatDate(job.postedAt)}
                </span>
              )}
            </div>

            <JobQualificationCheck key={job.id} description={job.description} province={job.province} />
            {/* Body — description */}
            <div className="px-5 py-5">
              {job.description ? (
                <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                  {job.description}
                </div>
              ) : (
                <div className="text-center py-10 text-slate-500">
                  <Globe className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  <p className="text-sm font-medium text-slate-500">
                    {tr("Full description on the employer's site", "Description complète sur le site de l'employeur")}
                  </p>
                  <p className="text-xs mt-1 max-w-xs mx-auto">
                    {tr("Click \"View Full Posting\" below to see the complete job description, requirements, and how to apply.", "Cliquez sur « Voir l'offre complète » ci-dessous pour lire la description, les exigences et la façon de postuler.")}
                  </p>
                </div>
              )}
            </div>
          </div>
          {/* Footer — source + apply CTA */}
          <div className="shrink-0 border-t border-slate-100 px-5 py-4 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-500">
              <span className="font-medium text-slate-500">
                {job.sourceName || tr("Original posting", "Offre originale")}
              </span>
            </div>
            <a
              href={job.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors w-full sm:w-auto justify-center"
            >
              {tr("View Full Posting", "Voir l'offre complète")}
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </DialogPrimitive.Content>
      </DialogPortal>
    </Dialog>
  );
}

function JobCard({ job, onClick }: { job: Job; onClick: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const date = formatDate(job.postedAt);
  const location = locationText(job);
  const type = schedule(job.jobType);
  return (
    <li>
      <button type="button" aria-haspopup="dialog" data-job-focus={job.id} className="jobs-card" onClick={onClick}>
        {job.isFeatured ? <span className="jobs-featured">{tr("Featured", "En vedette")}</span> : null}
        <span className="jobs-title">{job.title}</span>
        {job.company && <span className="jobs-company">{job.company}</span>}
        <span className="jobs-facts">
          {location && <span><MapPin />{location}</span>}
          {job.salary && <span><Banknote />{salaryText(job.salary)}</span>}
          {type && <span><Clock />{type}</span>}
        </span>
        <span className="jobs-card-foot">
          <span>
            {job.sourceName && <>{job.sourceName} · </>}
            {date ? tr(`Posted ${date}`, `Publié le ${date}`) : tr("Posting date unavailable", "Date de publication inconnue")}
          </span>
          <span>{tr("View details", "Voir les détails")} <ArrowRight /></span>
        </span>
      </button>
    </li>
  );
}

function BoardStatus() {
  const t = useT();
  const { data: stats, isError, refetch, isFetching } = trpc.jobs.stats.useQuery(undefined, { retry: 1 });
  if (isError) return (
    <div role="status" className="jobs-notice">
      <AlertTriangle />
      <span>{t("Refresh status is temporarily unavailable.", "L’état de la mise à jour est temporairement indisponible.")}{" "}
        <button type="button" disabled={isFetching} onClick={() => void refetch()}>{t("Retry status", "Réessayer")}</button>
      </span>
    </div>
  );
  if (!stats) return null;
  const lastCheck = formatDate(stats.lastRefreshedAt, true);
  if (!stats.isStale) return lastCheck ? (
    <p className="jobs-checked">{t("Last checked", "Dernière vérification")} · {lastCheck}</p>
  ) : null;
  // Say what happened and what to do about it. The listings below are still worth reading,
  // so this is information, not an alarm.
  const partial = stats.expectedSourceCount > 0 && stats.refreshedSourceCount < stats.expectedSourceCount;
  return (
    <div className="jobs-notice jobs-notice-calm" role="status">
      <Info />
      <div>
        {partial
          ? t("Some employer sites could not be checked in the latest update.", "Certains sites d’employeurs n’ont pas pu être vérifiés lors de la dernière mise à jour.")
          : t("These postings have not been checked in the last few hours.", "Ces offres n’ont pas été vérifiées au cours des dernières heures.")}{" "}
        {t("Before you apply, confirm on the employer’s site that the job is still open.", "Avant de postuler, confirmez sur le site de l’employeur que le poste est toujours offert.")}
        <details>
          <summary>{t("Source status", "État des sources")}</summary>
          {stats.expectedSourceCount > 0 && <p>{t(
            `Verified sources in the latest run: ${stats.refreshedSourceCount} of ${stats.expectedSourceCount}.`,
            `Sources vérifiées lors de la dernière mise à jour : ${stats.refreshedSourceCount} sur ${stats.expectedSourceCount}.`,
          )}</p>}
          {lastCheck && <p>{t("Last check", "Dernière vérification")} · {lastCheck}</p>}
          <p>{t("Retained listings are not proof that a position is still open.", "Une offre conservée ne garantit pas que le poste est toujours vacant.")}</p>
        </details>
      </div>
    </div>
  );
}

function JobResources({ province }: { province: Province }) {
  const t = useT();
  const regional = province && province !== "other" ? province : null;
  const map = regional ? `/career?province=${regional.toLowerCase()}` : "/career";
  const [board, url] = regional ? {
    ON: [t("OWWA job board", "Emplois de l’OWWA"), "https://owwa.ca/job-board/"],
    BC: [t("CivicInfo BC careers", "Emplois de CivicInfo BC"), "https://www.civicinfo.bc.ca/careers"],
    AB: [t("AWWOA job board", "Emplois de l’AWWOA"), "https://www.awwoa.ca/careers/career-posting"],
    SK: [t("SWWA job board", "Emplois de la SWWA"), "https://www.swwa.ca/careers"],
    MB: [t("Manitoba government jobs", "Emplois du Manitoba"), "https://www.gov.mb.ca/govjobs/"],
  }[regional] : [t("CWRA job board", "Emplois de l’ACRH"), t("https://cwra.org/job-board/", "https://cwra.org/fr/job-board/")];
  return (
    <aside className="jobs-resources" aria-label={t("Career resources", "Ressources pour votre carrière")}>
      <section>
        <Route aria-hidden="true" />
        <h2>{t("Which certificate do I need?", "Quel certificat me faut-il?")}</h2>
        <p>{t("Compare operator levels, training and experience requirements by province.", "Comparez les niveaux, la formation et l’expérience exigés selon la province.")}</p>
        {province !== "other" && <a href={map}>{t("Explore the career map", "Voir la carte des carrières")} <ArrowRight /></a>}
        <a href={regional ? `/?province=${regional}#find-course` : "/#find-course"}>{t("Find an exam prep course", "Trouver un cours préparatoire")} <ArrowRight /></a>
      </section>
      <section>
        <h2>{t("Other places to look", "D’autres offres")}</h2>
        <p>{t("Employers may post openings on other boards before they appear here.", "D’autres sites peuvent publier des offres avant qu’elles apparaissent ici.")}</p>
        <a href={url} target="_blank" rel="noopener noreferrer">{board} <ArrowUpRight /></a>
        <a href={t("https://www.canada.ca/en/services/jobs.html", "https://www.canada.ca/fr/services/emplois.html")} target="_blank" rel="noopener noreferrer">
          {t("Canada.ca job search", "Emplois sur Canada.ca")} <ArrowUpRight />
        </a>
      </section>
    </aside>
  );
}

const emptySearch = { keyword: "", location: "" };
const PROVINCE_VALUES = PROVINCES.map(place => place.value);

function readAddress() {
  const query = readJobsQuery(typeof window === "undefined" ? "" : window.location.search, PROVINCE_VALUES);
  return { ...query, province: query.province as Province };
}

// A shared URL owns the filters. Restore focus and a posting only for the
// exact search and page recorded in this history entry.
function matchingJobsEntry(query: ReturnType<typeof readAddress>) {
  const entry = jobsEntry("CA");
  return entry && entry.page === query.page && entry.region === (query.province ?? "") &&
    entry.search.keyword === query.keyword && entry.search.location === query.location ? entry : undefined;
}

/** A new search is a new step for Back. A correction replaces the current one. */
function writeAddress(query: { keyword: string; location: string; province: Province; page: number }, mode: "push" | "replace" = "push") {
  const { pathname, search, hash } = window.location;
  const href = jobsQueryHref(pathname, search, query) + hash;
  if (href === pathname + search + hash) return;
  const { jobs: _jobs, jobDetail: _detail, ...state } = window.history.state ?? {};
  if (mode === "push") window.history.pushState(state, "", href);
  else window.history.replaceState(state, "", href);
}

export default function Careers() {
  const t = useT();
  usePageMeta({
    title: t("Water & Wastewater Operator Jobs in Canada | Echelon Institute", "Emplois d'opérateur en eau potable et eaux usées au Canada | Echelon Institute"),
    description: t(
      "Search Canadian water and wastewater jobs by role, employer, city and province. Check the original posting for requirements and how to apply.",
      "Cherchez un emploi en eau potable et en eaux usées au Canada par poste, employeur, ville et province. Consultez les exigences et postulez sur le site d’origine.",
    ),
    keywords: "water operator jobs Canada, wastewater operator jobs, water treatment jobs, operator in training",
  });

  // The search lives in the page address: it can be bookmarked or shared, and Back returns to it.
  const [initial] = useState(() => readAddress());
  const [province, setProvince] = useState<Province>(initial.province);
  const [draft, setDraft] = useState({ keyword: initial.keyword, location: initial.location });
  const [search, setSearch] = useState({ keyword: initial.keyword, location: initial.location });
  const [page, setPage] = useState(initial.page);
  const [saved, setSaved] = useState(() => matchingJobsEntry(initial));
  const [selectedId, setSelectedId] = useState<number | null>(() => saved ? history.state?.jobDetail ?? null : null);
  const jobTriggerRef = useRef<HTMLButtonElement | null>(null);
  const closing = useRef(false);
  const resultsRef = useRef<HTMLHeadingElement>(null);
  const keywordRef = useRef<HTMLInputElement>(null);

  const { data, isLoading, isError, isFetching, refetch } = trpc.jobs.listJobs.useQuery(
    { page, province, ...search },
    { retry: 1 },
  );
  const jobs = data?.jobs ?? [];
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const total = data?.total ?? 0;
  const correctingPage = data && !isError && page > totalPages;
  const loading = isLoading || correctingPage;
  const filtered = Boolean(province || search.keyword || search.location);
  const scope = [search.keyword, search.location, province ? provinceName(province) : ""].filter(Boolean);

  useEffect(() => {
    if (!correctingPage || isFetching) return;
    // An address can ask for a page that no longer exists. Correct it in place, not as a new step.
    setPage(totalPages);
    writeAddress({ ...search, province, page: totalPages }, "replace");
  }, [correctingPage, isFetching, totalPages, search, province]);

  // The address decides what is on screen. Back, Forward and links to another
  // search all land here, and a posting opened from the previous one is closed.
  const address = useSearch();
  const shownAddress = useRef(address);
  useEffect(() => {
    if (shownAddress.current === address) return;
    shownAddress.current = address;
    const next = readAddress();
    setProvince(next.province);
    setDraft({ keyword: next.keyword, location: next.location });
    setSearch({ keyword: next.keyword, location: next.location });
    setPage(next.page);
    const entry = matchingJobsEntry(next);
    setSaved(entry);
    setSelectedId(entry ? history.state?.jobDetail ?? null : null);
  }, [address]);

  useJobsReturn(saved, { board: "CA", region: province ?? "", page, search }, !!data && !loading);
  const selectedJob = jobs.find(job => job.id === selectedId);
  useEffect(() => {
    // A listing may have expired between opening the detail and returning.
    if (selectedId == null || selectedJob || loading || !data) return;
    if (history.state?.jobDetail === selectedId) {
      const { jobDetail: _expired, ...state } = history.state;
      history.replaceState(state, "");
    }
    setSelectedId(null);
  }, [selectedId, selectedJob, data, loading]);
  useEffect(() => {
    function restoreDetail() {
      closing.current = false;
      const entry = matchingJobsEntry(readAddress());
      setSaved(entry);
      setSelectedId(entry ? history.state?.jobDetail ?? null : null);
    }
    window.addEventListener("popstate", restoreDetail);
    return () => window.removeEventListener("popstate", restoreDetail);
  }, []);

  function openJob(job: Job, trigger: HTMLButtonElement) {
    jobTriggerRef.current = trigger;
    try {
      if (!history.state?.jobDetail && matchingJobsEntry(readAddress())) {
        history.pushState({ ...history.state, jobDetail: job.id }, "");
      }
    } catch { /* In restricted browsers the normal close action still works. */ }
    setSelectedId(job.id);
  }

  function closeJob() {
    if (closing.current) return;
    if (history.state?.jobDetail === selectedId) {
      // Radix can dispatch both an outside dismissal and an overlay click.
      closing.current = true;
      history.back();
    } else {
      setSelectedId(null);
    }
  }

  function apply(nextProvince: Province) {
    const next = { keyword: draft.keyword.trim(), location: draft.location.trim() };
    setProvince(nextProvince);
    setSearch(next);
    setPage(1);
    writeAddress({ ...next, province: nextProvince, page: 1 });
  }

  function reset() {
    setDraft(emptySearch);
    setSearch(emptySearch);
    setProvince(null);
    setPage(1);
    writeAddress({ ...emptySearch, province: null, page: 1 });
    keywordRef.current?.focus();
  }

  function showPage(next: number) {
    setPage(next);
    writeAddress({ ...search, province, page: next });
    resultsRef.current?.focus({ preventScroll: true });
    resultsRef.current?.scrollIntoView({ block: "start" });
  }

  return (
    <div className="public-redesign public-redesign-careers">
      <SiteNav currentPath="/jobs" />
      {selectedJob && (
        <JobModal job={selectedJob} onClose={closeJob} returnFocusTo={jobTriggerRef.current} />
      )}
      <main className="jobs-board">
        <header className="jobs-hero">
          <img src="/images/about-operator.webp" alt="" width={1942} height={809} fetchPriority="high" />
          <div className="jobs-wrap">
            <p className="jobs-kicker">{t("Canadian job board", "Emplois au Canada")}</p>
            <h1>{t("Water & wastewater", "Eau potable et eaux usées")}<br />
              <span>{t("operator jobs", "Emplois en exploitation")}</span>
            </h1>
            <p>{t("Find your next role and apply on the original posting.", "Postulez sur le site d’origine. Les offres sont dans leur langue de publication.")}</p>
          </div>
        </header>

        <div className="jobs-wrap jobs-content">
          <form className="jobs-search" role="search" aria-label={t("Search jobs", "Recherche d’emploi")}
            onSubmit={event => { event.preventDefault(); apply(province); }}>
            <label>
              {t("Job title or employer", "Poste ou employeur")}
              <span><Search /><input type="search" ref={keywordRef} maxLength={100}
                placeholder={t("e.g. Treatment operator", "Ex. Opérateur")}
                value={draft.keyword} onChange={event => setDraft({ ...draft, keyword: event.target.value })} /></span>
            </label>
            <label>
              {t("City or region", "Ville ou région")}
              <span><MapPin /><input type="search" maxLength={100}
                placeholder={t("Any location", "Tous les lieux")}
                value={draft.location} onChange={event => setDraft({ ...draft, location: event.target.value })} /></span>
            </label>
            <label className="jobs-mobile-province">
              {t("Province", "Province")}
              <select value={province ?? ""} onChange={e => apply((e.target.value || null) as Province)}>
                {PROVINCES.map(p => <option key={p.value ?? "all"} value={p.value ?? ""}>{t(p.label, p.fr)}</option>)}
              </select>
            </label>
            <button type="submit" className="jobs-primary">{t("Search jobs", "Rechercher")} <ArrowRight /></button>
            <div className="jobs-provinces" role="group" aria-label={t("Province", "Province")}>
              {PROVINCES.map(p => (
                <button key={p.value ?? "all"} type="button" aria-pressed={province === p.value} onClick={() => apply(p.value)}>
                  {t(p.label, p.fr)}
                </button>
              ))}
            </div>
          </form>

          <div className="jobs-grid">
            <section aria-labelledby="jobs-results" className={loading ? "is-loading" : undefined}>
              <div className="jobs-results-heading">
                <h2 tabIndex={-1} ref={resultsRef} id="jobs-results" aria-live="polite">
                  {loading || !data ? t("Job postings", "Offres d’emploi")
                    : t(`${total} posting${total !== 1 ? "s" : ""}`, `${total} offre${total !== 1 ? "s" : ""}`)}
                  {filtered && <span> · {scope.join(" · ")}</span>}
                </h2>
                {filtered && <button type="button" onClick={reset}><X />{t("Clear filters", "Effacer les filtres")}</button>}
              </div>

              <BoardStatus />

              {loading && (
                <div className="jobs-message" role="status">{t("Loading postings…", "Chargement des offres…")}</div>
              )}
              {isError && (
                <div role="alert" className="jobs-message">
                  <h3>{t("Jobs are temporarily unavailable", "Les offres sont temporairement indisponibles")}</h3>
                  <p>{jobs.length ? t("Showing previously loaded postings. Availability has not been rechecked.", "Offres chargées précédemment. Leur disponibilité n’a pas été revérifiée.") : t("We could not load postings. Please try again.", "Impossible de charger les offres. Veuillez réessayer.")}</p>
                  <button type="button" className="jobs-primary" disabled={isFetching} onClick={() => void refetch()}>
                    {isFetching ? t("Retrying...", "Nouvel essai...") : t("Retry", "Réessayer")}
                  </button>
                </div>
              )}
              {!loading && !isError && data && jobs.length === 0 && (
                <div className="jobs-message">
                  <SearchX />
                  <h3>{t("No postings found", "Aucune offre trouvée")}</h3>
                  <p>{filtered
                    ? t("Try a shorter job title, a nearby city or a different province.", "Essayez un titre plus court, une ville voisine ou une autre province.")
                    : t("Check the other job boards or come back later.", "Consultez les autres sites d’emploi ou revenez plus tard.")}</p>
                  {filtered && <button type="button" className="jobs-primary" onClick={reset}>{t("View all postings", "Voir toutes les offres")}</button>}
                </div>
              )}

              {!loading && jobs.length > 0 && (
                <ul className="jobs-list">
                  {jobs.map(job => (
                    <JobCard key={job.id} job={job} onClick={event => openJob(job, event.currentTarget)} />
                  ))}
                </ul>
              )}
              {!loading && totalPages > 1 && (
                <nav className="jobs-pages" aria-label={t("Job posting pages", "Pages des offres")}>
                  <button type="button" disabled={page === 1} onClick={() => showPage(page - 1)}>
                    <ChevronLeft />{t("Previous", "Précédent")}
                  </button>
                  <span>{t(`Page ${page} of ${totalPages}`, `Page ${page} sur ${totalPages}`)}</span>
                  <button type="button" disabled={page === totalPages} onClick={() => showPage(page + 1)}>
                    {t("Next", "Suivant")}<ChevronRight />
                  </button>
                </nav>
              )}
            </section>
            <JobResources province={province} />
          </div>
          <p className="jobs-note">{t(
            "Echelon Institute is independent of the employers listed here. Confirm schedules, qualifications and closing dates on the original posting.",
            "Echelon Institute n’est affilié à aucun employeur affiché. Vérifiez l’horaire, les qualifications et la date limite dans l’offre originale.",
          )}</p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
