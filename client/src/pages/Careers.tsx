import { useEffect, useRef, useState, type MouseEvent } from "react";
import SiteFooter from "@/components/SiteFooter";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Dialog, DialogClose, DialogOverlay, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { tr, currentSiteLanguage, useT } from "@/lib/siteLanguage";
import {
  Briefcase,
  MapPin,
  Clock,
  Building2,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  X,
  DollarSign,
  Calendar,
  Globe,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";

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

function formatDate(date: Date | string | null) {
  if (!date) return "";
  return new Date(date).toLocaleDateString(currentSiteLanguage() === "fr" ? "fr-CA" : "en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function timeAgo(date: Date | string | null) {
  if (!date) return "";
  const diff = Date.now() - new Date(date).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return tr("Today", "Aujourd'hui");
  if (days === 1) return tr("Yesterday", "Hier");
  if (days < 7) return tr(`${days} days ago`, `il y a ${days} jours`);
  if (days < 30) return tr(`${Math.floor(days / 7)}w ago`, `il y a ${Math.floor(days / 7)} sem.`);
  return formatDate(date);
}

function ProvinceBadge({ province }: { province: string | null }) {
  const colors: Record<string, string> = {
    ON: "bg-blue-50 text-blue-700 border-blue-100",
    BC: "bg-blue-50 text-blue-700 border-blue-100",
    AB: "bg-amber-50 text-amber-700 border-amber-100",
    SK: "bg-green-50 text-green-700 border-green-100",
    MB: "bg-purple-50 text-purple-700 border-purple-100",
    other: "bg-slate-50 text-slate-600 border-slate-200",
  };
  const labels: Record<string, string> = {
    ON: "Ontario",
    BC: tr("British Columbia", "Colombie-Britannique"),
    AB: "Alberta",
    SK: "Saskatchewan",
    MB: "Manitoba",
    other: "Canada",
  };
  const key = province ?? "other";
  return (
    <span
      className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full border ${colors[key] ?? colors.other}`}
    >
      {labels[key] ?? key}
    </span>
  );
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
            returnFocusTo?.focus({ preventScroll: true });
          }}
          className="public-redesign-dialog fixed bottom-0 left-1/2 z-[9999] w-full -translate-x-1/2 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:max-w-2xl max-h-[92vh] sm:max-h-[85vh] bg-white sm:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden"
        >
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-3 p-5 border-b border-slate-100">
          <div className="min-w-0">
            {job.isFeatured ? (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 mb-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" />
                {tr("Featured", "En vedette")}
              </div>
            ) : null}
            <DialogTitle className="text-xl font-bold text-slate-900 leading-snug capitalize">
              {job.title}
            </DialogTitle>
            {job.company && (
              <div className="flex items-center gap-1.5 mt-1 text-sm text-slate-600">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{job.company}</span>
              </div>
            )}
          </div>
          <DialogClose
            className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            aria-label={tr("Close", "Fermer")}
          >
            <X className="w-5 h-5" />
          </DialogClose>
        </div>

        {/* Meta row */}
        <div className="shrink-0 flex flex-wrap gap-x-4 gap-y-2 px-5 py-3 bg-slate-50 border-b border-slate-100">
          {job.location && (
            <span className="flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin className="w-4 h-4 text-slate-400" />
              {job.location}
            </span>
          )}
          {job.salary && (
            <span className="flex items-center gap-1.5 text-sm text-slate-600">
              <DollarSign className="w-4 h-4 text-slate-400" />
              {job.salary}
            </span>
          )}
          {job.jobType && (
            <span className="flex items-center gap-1.5 text-sm text-slate-600">
              <Clock className="w-4 h-4 text-slate-400" />
              {job.jobType}
            </span>
          )}
          <ProvinceBadge province={job.province} />
          {job.postedAt && (
            <span className="flex items-center gap-1.5 text-sm text-slate-500">
              <Calendar className="w-4 h-4 text-slate-400" />
              {tr("Posted", "Publié le")} {formatDate(job.postedAt)}
            </span>
          )}
        </div>

        {/* Body — description */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
          {job.description ? (
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {job.description}
            </div>
          ) : (
            <div className="text-center py-10 text-slate-400">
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

        {/* Footer — source + apply CTA */}
        <div className="shrink-0 border-t border-slate-100 px-5 py-4 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-400">
            <span className="font-medium text-slate-500">
              {job.sourceName ?? "Job Bank Canada"}
            </span>
            {job.postedAt && <span> · {timeAgo(job.postedAt)}</span>}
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

// ─── Job Card ─────────────────────────────────────────────────────────────────

function JobCard({ job, onClick }: { job: Job; onClick: (event: MouseEvent<HTMLButtonElement>) => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left bg-white rounded-xl border transition-all group ${
        job.isFeatured
          ? "border-blue-300 shadow-sm ring-1 ring-blue-100"
          : "border-slate-200 hover:border-blue-300 hover:shadow-sm"
      }`}
    >
      <div className="p-5">
        {job.isFeatured ? (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-600 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 inline-block" />
            {tr("Featured", "En vedette")}
          </div>
        ) : null}

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug capitalize">
              {job.title}
            </h2>
            {job.company && (
              <div className="flex items-center gap-1.5 mt-1 text-sm text-slate-600">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{job.company}</span>
              </div>
            )}
          </div>
          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-blue-400 transition-colors shrink-0 mt-0.5" />
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-3">
          {job.location && (
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {job.location}
            </span>
          )}
          {job.salary && (
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <span className="text-slate-400">$</span>
              {job.salary}
            </span>
          )}
          {job.jobType && (
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              {job.jobType}
            </span>
          )}
          <ProvinceBadge province={job.province} />
        </div>

        {job.description && (
          <p className="mt-3 text-xs text-slate-500 leading-relaxed line-clamp-2">
            {job.description}
          </p>
        )}

        <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
          <span className="text-xs text-slate-400">
            {job.sourceName ?? "Job Bank Canada"}{job.postedAt ? tr(` · Posted ${timeAgo(job.postedAt)}`, ` · Publié ${timeAgo(job.postedAt)}`) : tr(" · Source date unavailable", " · Date de la source non disponible")}
          </span>
          <span className="text-xs font-semibold text-blue-600 group-hover:text-blue-700">
            {tr("View details →", "Voir les détails →")}
          </span>
        </div>
      </div>
    </button>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function Careers() {
  const t = useT();
  usePageMeta({
    title: t("Water & Wastewater Operator Jobs in Canada | Echelon Institute", "Emplois d'opérateur en eau potable et eaux usées au Canada | Echelon Institute"),
    description: t(
      "Browse live water and wastewater operator job postings across Canada — Ontario, BC, Alberta, Saskatchewan, and Manitoba. Updated daily from Job Bank Canada and OWWA.",
      "Consultez les offres d'emploi d'opérateur en eau potable et en eaux usées au Canada : Ontario, Colombie-Britannique, Alberta, Saskatchewan et Manitoba. Mises à jour chaque jour à partir du Guichet-Emplois et de l'OWWA."),
    keywords:
      "water operator jobs Canada, wastewater operator jobs, water treatment operator employment, Ontario water operator jobs, BC water operator jobs, Alberta water operator jobs",
  });

  const [province, setProvince] = useState<Province>(null);
  const [page, setPage] = useState(1);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const jobTriggerRef = useRef<HTMLButtonElement | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = trpc.jobs.listJobs.useQuery(
    { page, province },
    { retry: 1 }
  );
  const { data: stats, isError: statsError, refetch: refetchStats } = trpc.jobs.stats.useQuery(undefined, { retry: 1 });

  const jobs = data?.jobs ?? [];
  const totalPages = data?.totalPages ?? 1;
  const total = data?.total ?? 0;

  useEffect(() => {
    if (data && !isError && !isFetching && page > Math.max(1, data.totalPages)) {
      setPage(Math.max(1, data.totalPages));
    }
  }, [data, isError, isFetching, page]);

  function handleProvinceChange(p: Province) {
    setProvince(p);
    setPage(1);
  }

  return (
    <div className="public-redesign public-redesign-careers min-h-screen bg-slate-50">
      <SiteNav currentPath="/jobs" />

      {/* Job detail modal */}
      {selectedJob && (
        <JobModal job={selectedJob} onClose={() => setSelectedJob(null)} returnFocusTo={jobTriggerRef.current} />
      )}

      {/* Hero */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-12">
          <div className="flex items-center gap-2 text-blue-600 text-sm font-medium mb-3">
            <Briefcase className="w-4 h-4" />
            <span>{t("Operator Job Board", "Emplois pour opérateurs")}</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-3">
            {t("Water & Wastewater Operator Jobs in Canada", "Emplois d'opérateur en eau potable et eaux usées au Canada")}
          </h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            {t("Live job postings for certified water and wastewater operators across Ontario, BC, Alberta, Saskatchewan, and Manitoba. Refreshed automatically from Job Bank Canada, OWWA, and municipal employers.", "Offres d'emploi en cours pour les opérateurs certifiés en eau potable et en eaux usées en Ontario, en Colombie-Britannique, en Alberta, en Saskatchewan et au Manitoba. Mises à jour automatiquement à partir du Guichet-Emplois, de l'OWWA et d'employeurs municipaux. Les offres sont affichées dans leur langue d'origine.")}
          </p>
          {stats && !statsError && !stats.isStale && stats.total > 0 && (
            <div className="mt-4 inline-flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-full px-4 py-1.5 text-sm text-blue-700 font-medium">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              {t(`${stats.total} active posting${stats.total !== 1 ? "s" : ""} right now`, `${stats.total} offre${stats.total !== 1 ? "s" : ""} active${stats.total !== 1 ? "s" : ""} en ce moment`)}
              {stats.lastRefreshedAt && (
                <span className="font-normal text-blue-500">
                  {" "}· {t("refreshed", "mise à jour")} {timeAgo(stats.lastRefreshedAt).toLowerCase()}
                </span>
              )}
            </div>
          )}
          {(statsError || stats?.isStale) && (
            <div className="mt-4 inline-flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2.5 text-sm text-amber-800">
              <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>
                {statsError ? t("Refresh status is temporarily unavailable.", "L'état de la mise à jour est temporairement indisponible.") : t("The latest refresh did not verify complete source coverage or is overdue.", "La dernière mise à jour n'a pas vérifié toutes les sources ou est en retard.")}
                {stats && !statsError && <> {t(`Verified sources in the latest run: ${stats.refreshedSourceCount} of ${stats.expectedSourceCount}.`, `Sources vérifiées lors de la dernière mise à jour : ${stats.refreshedSourceCount} sur ${stats.expectedSourceCount}.`)}</>}
                {" "}{t("Retained listings are not proof of a successful refresh. Please verify availability on the employer's site.", "Les offres conservées ne prouvent pas que la mise à jour a réussi. Vérifiez la disponibilité sur le site de l'employeur.")}
                {statsError && <button type="button" onClick={() => void refetchStats()} className="ml-2 font-semibold underline">{t("Retry status", "Réessayer")}</button>}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Province filter */}
        <div className="flex flex-wrap gap-2 mb-6">
          {PROVINCES.map(p => (
            <button
              key={String(p.value)}
              type="button"
              aria-pressed={province === p.value}
              onClick={() => handleProvinceChange(p.value as Province)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium border transition-all ${
                province === p.value
                  ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-700"
              }`}
            >
              {t(p.label, p.fr)}
            </button>
          ))}
        </div>

        {/* Results count */}
        {!isLoading && total > 0 && (
          <p className="text-sm text-slate-500 mb-4">
            {t(`Showing ${jobs.length} of ${total} posting${total !== 1 ? "s" : ""}`, `${jobs.length} offre${jobs.length !== 1 ? "s" : ""} sur ${total}`)}
            {province
              ? t(` in ${provinceName(province)}`, ` – ${provinceName(province)}`)
              : ""}
          </p>
        )}

        {/* Loading skeleton */}
        {isLoading && (
          <div className="space-y-4">
            {[1, 2, 3, 4].map(i => (
              <div
                key={i}
                className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse"
              >
                <div className="h-5 bg-slate-200 rounded w-2/3 mb-2" />
                <div className="h-4 bg-slate-200 rounded w-1/3 mb-3" />
                <div className="h-3 bg-slate-200 rounded w-full mb-1" />
                <div className="h-3 bg-slate-200 rounded w-4/5" />
              </div>
            ))}
          </div>
        )}

        {isError && (
          <div role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
            <p className="font-semibold">{t("Jobs are temporarily unavailable", "Les offres sont temporairement indisponibles")}</p>
            <p className="mt-1 text-sm">{jobs.length ? t("Showing previously loaded postings. Availability has not been rechecked.", "Offres chargées précédemment. Leur disponibilité n'a pas été revérifiée.") : t("We could not load postings. This is not an empty search result.", "Nous n'avons pas pu charger les offres. Ce n'est pas un résultat de recherche vide.")}</p>
            <button type="button" disabled={isFetching} onClick={() => void refetch()} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isFetching ? t("Retrying...", "Nouvel essai...") : t("Retry", "Réessayer")}</button>
          </div>
        )}

        {/* Empty state */}
        {!isLoading && !isError && data && jobs.length === 0 && (
          <div className="text-center py-20 text-slate-500">
            <div className="text-5xl mb-4">🔍</div>
            <p className="text-lg font-medium text-slate-700">
              {t("No postings found", "Aucune offre trouvée")}
            </p>
            <p className="text-sm mt-1 max-w-sm mx-auto">
              {stats?.isStale
                ? t("Job updates are delayed. Please check back later or visit the source job boards linked below.", "Les mises à jour sont en retard. Revenez plus tard ou consultez les sites d'emploi indiqués ci-dessous.")
                : province
                  ? t(`No active postings in ${provinceName(province)} right now. Try "All Provinces" or check back soon.`, `Aucune offre active en ce moment pour ${provinceName(province)}. Essayez « Toutes les provinces » ou revenez bientôt.`)
                  : t("No active postings right now. New verified listings will appear automatically.", "Aucune offre active en ce moment. Les nouvelles offres vérifiées s'afficheront automatiquement.")}
            </p>
            {province && (
              <button
                onClick={() => handleProvinceChange(null)}
                className="mt-4 text-blue-600 text-sm font-medium hover:underline"
              >
                {t("View all provinces", "Voir toutes les provinces")}
              </button>
            )}
          </div>
        )}

        {/* Job cards */}
        {!isLoading && jobs.length > 0 && (
          <div className="space-y-4">
            {jobs.map(job => (
              <JobCard
                key={job.id}
                job={job}
                onClick={event => {
                  jobTriggerRef.current = event.currentTarget;
                  setSelectedJob(job);
                }}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {!isLoading && totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-8">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all bg-white"
            >
              <ChevronLeft className="w-4 h-4" />
              {t("Previous", "Précédent")}
            </button>
            <span className="text-sm text-slate-500">
              {t(`Page ${page} of ${totalPages}`, `Page ${page} sur ${totalPages}`)}
            </span>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-600 hover:border-blue-300 hover:text-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-all bg-white"
            >
              {t("Next", "Suivant")}
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* CTA */}
        <div className="mt-12 bg-gradient-to-br from-blue-600 to-blue-700 rounded-xl p-6 text-white">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <p className="font-bold text-lg">
                {t("Need your certification first?", "Vous devez d'abord obtenir votre certificat?")}
              </p>
              <p className="text-blue-100 text-sm mt-0.5">
                {t("Prepare for your operator exam with Echelon's AI-powered practice questions.", "Préparez votre examen d'opérateur avec les questions de pratique d'Echelon, appuyées par l'IA.")}
              </p>
            </div>
            <a
              href={t("/quiz", "/quebec")}
              className="shrink-0 bg-white text-blue-700 font-semibold px-5 py-2.5 rounded-lg text-sm hover:bg-blue-50 transition-colors"
            >
              {t("Start Free Practice", "Voir les cours du Québec")}
            </a>
          </div>
        </div>

        {/* Source note */}
        <p className="mt-6 text-xs text-slate-400 text-center">
          <RefreshCw className="w-3 h-3 inline mr-1 -mt-0.5" />
          {t("Job postings sourced from", "Offres provenant du")}{" "}
          <a
            href={t("https://www.jobbank.gc.ca", "https://www.guichetemplois.gc.ca")}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-slate-600"
          >
            {t("Government of Canada Job Bank", "Guichet-Emplois du gouvernement du Canada")}
          </a>
          ,{" "}
          <a
            href="https://owwa.ca/job-board/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-slate-600"
          >
            OWWA
          </a>
          {t(", and municipal employers. Echelon Institute is not affiliated with any employer. Always verify postings directly.", " et d'employeurs municipaux. Echelon Institute n'est affilié à aucun employeur. Vérifiez toujours les offres directement.")}
        </p>
      </div>

      {/* Footer */}
      <SiteFooter />
    </div>
  );
}
