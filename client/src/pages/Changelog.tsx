import { useRef, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ChevronDown, Search } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import LandingNav from "@/components/LandingNav";
import SiteFooter from "@/components/SiteFooter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { formatChangelogTimestamp, latestChangelogTimestamp } from "@shared/changelog";
import type { ChangelogEntry } from "../../../drizzle/schema";
import "@/styles/Changelog.css";

function ChangelogList({ entries, isLoading, error, onRetry }: {
  entries: ChangelogEntry[] | undefined;
  isLoading: boolean;
  error: { message: string } | null;
  onRetry: () => void;
}) {
  const t = useT();
  const [search, setSearch] = useState("");
  const searchInput = useRef<HTMLInputElement>(null);
  if (isLoading) return <p role="status">{t("Loading updates…", "Chargement des nouveautés…")}</p>;
  if (error && !entries?.length) return (
    <p role="status">
      {t("We couldn’t load the latest updates.", "Impossible de charger les nouveautés.")}{" "}
      <button type="button" onClick={onRetry}>{t("Try again", "Réessayer")}</button>
    </p>
  );
  if (!entries?.length) return <p>{t("No updates have been published yet.", "Aucune nouveauté publiée pour le moment.")}</p>;

  const query = search.trim().toLowerCase();
  const results = query ? entries.filter(entry =>
    [entry.title, entry.body, entry.date, entry.badge].some(value => value?.toLowerCase().includes(query))
  ) : entries;

  return (
    <>
      {error && <p role="status">{t("Showing saved updates. Refresh failed.", "Échec de l’actualisation. Les nouveautés enregistrées restent visibles.")}</p>}
      <div className="changelog-tools">
        <label className="changelog-search">
          <span className="sr-only">{t("Search updates", "Rechercher une nouveauté")}</span>
          <Search aria-hidden="true" />
          <input type="search" ref={searchInput} value={search} onChange={event => setSearch(event.target.value)}
            placeholder={t("Search updates", "Rechercher une nouveauté")} />
        </label>
        <p role="status">
          {results.length === 1
            ? t("1 update", "1 nouveauté")
            : t(`${results.length} updates`, `${results.length} nouveautés`)}
        </p>
      </div>
      {!results.length && (
        <p>
          {t("No matching updates.", "Aucune nouveauté ne correspond à votre recherche.")}{" "}
          <button type="button" onClick={() => { setSearch(""); searchInput.current?.focus(); }}>{t("Clear search", "Effacer la recherche")}</button>
        </p>
      )}
      {results.map(entry => (
        <details key={entry.id} lang="en">
          <summary>
            <span className="changelog-date">{entry.date}</span>
            <strong>{entry.title}</strong>
            {entry.badge && <span className="changelog-kind">{entry.badge}</span>}
            <ChevronDown aria-hidden="true" />
          </summary>
          <p>{entry.body}</p>
        </details>
      ))}
    </>
  );
}

export default function Changelog() {
  const t = useT();
  usePageMeta({
    title: t("Platform updates — Echelon Institute", "Nouveautés de la plateforme — Echelon Institute"),
    description: t("Search Echelon Institute’s release notes for new courses, changes to study tools and bug fixes.",
      "Parcourez les annonces d’Echelon Institute sur les nouveaux cours, les changements aux outils d’étude et les correctifs."),
    path: "/changelog",
  });
  const { isAuthenticated } = useAuth({ lazy: true });
  const changelogQuery = trpc.changelog.list.useQuery(undefined, {
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });
  const lastUpdate = latestChangelogTimestamp(changelogQuery.data ?? []);
  const changelogUpdatedAt = lastUpdate && t(
    formatChangelogTimestamp(lastUpdate),
    lastUpdate.toLocaleDateString("fr-CA", { dateStyle: "medium" }),
  );

  return (
    <>
      <LandingNav isAuthenticated={isAuthenticated} currentPath="/changelog" />
      <article className="changelog-page" aria-labelledby="changelog-title">
        <header>
          <div className="changelog-wrap">
            <Link href="/about"><ArrowLeft aria-hidden="true" />{t("About Echelon Institute", "À propos d’Echelon Institute")}</Link>
            <h1 id="changelog-title">{t("Platform updates", "Nouveautés de la plateforme")}</h1>
            <p>{t("New courses, study tools and fixes, with the latest changes first.",
              "Nouveaux cours, outils d’étude et correctifs, du plus récent au plus ancien. Les annonces sont en anglais.")}</p>
            {/* The date of the newest announcement, not of the site. The line keeps its
                place while the list loads, so the page does not jump when the date arrives. */}
            <p className="changelog-updated" aria-hidden={changelogUpdatedAt ? undefined : true}>
              {changelogUpdatedAt ? <>{t("Latest entry:", "Dernière annonce :")} {changelogUpdatedAt}</> : "\u00a0"}
            </p>
          </div>
        </header>
        <div className={`changelog-wrap changelog-feed${changelogQuery.isLoading ? " is-loading" : ""}`}>
          <p>
            {t("Older entries may describe retired products or prices.", "Certains produits ou tarifs annoncés ont pu changer.")}{" "}
            <Link href="/pricing">{t("See current pricing and terms", "Voir les tarifs et conditions en vigueur")}</Link>
          </p>
          <ChangelogList entries={changelogQuery.data} isLoading={changelogQuery.isLoading}
            error={changelogQuery.error} onRetry={() => void changelogQuery.refetch()} />
        </div>
      </article>
      <SiteFooter />
    </>
  );
}
