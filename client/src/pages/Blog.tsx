import { Link } from "wouter";
import { ArrowUpRight, BookOpen, Building2, Clock3, GraduationCap, Search } from "lucide-react";
import { BlogFooter, BlogNextStep, useBlogNavigation } from "@/components/BlogLinks";
import BlogClarifier from "@/components/BlogClarifier";
import { articleTags, isUSArticle } from "@/lib/blogNavigation";
import "./Blog.css";
import { trpc } from "@/lib/trpc";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useJournalFilters } from "@/hooks/useJournalFilters";
import { useMemo } from "react";
import { currentSiteLanguage, useT } from "@/lib/siteLanguage";

function formatDate(d: Date | string) {
  return new Date(d).toLocaleDateString(currentSiteLanguage() === "fr" ? "fr-CA" : "en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

const categories = ["All", "Operator Guides", "Study Strategy", "Employer Resources", "US exams"] as const;
type Category = typeof categories[number];
const CATEGORY_FR: Record<Category, string> = {
  All: "Tous", "Operator Guides": "Guides pour opérateurs", "Study Strategy": "Stratégie d’étude",
  "Employer Resources": "Ressources pour employeurs", "US exams": "Examens américains",
};

export default function Blog() {
  const t = useT();
  usePageMeta({
    title: t("Water Operator Certification & Workforce Blog | Echelon Institute", "Blogue sur la certification des opérateurs | Echelon Institute"),
    description: t(
      "Official-source-backed certification guides, exam preparation, career advice, and municipal workforce resources for water and wastewater operators across Canada and the United States.",
      "Guides de certification fondés sur des sources officielles, préparation aux examens, conseils de carrière et ressources pour les services publics. Nouveaux articles en français et en anglais."),
    keywords:
      "water operator certification, wastewater operator exam, OIT exam, WPI exam prep, municipal operator training, utility workforce readiness",
  });

  const { data: posts, isPending, isLoading, fetchStatus, isError, isFetching, refetch } = trpc.blog.listPosts.useQuery({ language: currentSiteLanguage() }, { retry: 1 });
  const nav = useBlogNavigation();
  const { category, setCategory, query, setQuery } = useJournalFilters(categories, !!posts);
  const { results, hasUS } = useMemo(() => {
    const normalize = (value: string) => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const terms = normalize(query).trim().split(/\s+/);
    const items = (posts ?? []).map(post => {
      const tags = articleTags(post.tags);
      return { post, tags, us: isUSArticle(tags) };
    });
    const results = items.filter(({ post, tags, us }) => {
      const matches = category === "US exams" ? us : category === "All" || tags.includes(category);
      const text = normalize([post.title, post.excerpt, ...tags].join(" "));
      return matches && terms.every(term => text.includes(term));
    });
    // Keep chronological order within each group, including on Canadian pages.
    if (nav.usSite) results.sort((a, b) => Number(b.us) - Number(a.us));
    return { results, hasUS: items.some(item => item.us) };
  }, [posts, category, query, nav.usSite]);

  return (
    <div className="public-redesign public-redesign-blog">
      <SiteNav currentPath="/blog" />
      <main>
        <div className="journal-hero" data-searching={!!query.trim()}>
          <div className="journal-shell">
            <div>
              <span className="journal-kicker">{t("Echelon Institute Blog", "Blogue Echelon Institute")}</span>
              <h1>{t("The operator", "Le journal des")} <em>{t("journal.", "opérateurs.")}</em></h1>
              <p>{t("Explore water and wastewater operations, prepare for your exam and plan your next career move.", "Explorez les procédés de traitement, préparez votre examen et planifiez votre carrière. Les articles récents sont bilingues. Les archives sont en anglais.")}</p>
              <label className="journal-search">
                <span className="sr-only">{t("Search articles", "Chercher un article")}</span>
                <Search size={19} aria-hidden />
                <input type="search" value={query} onChange={event => setQuery(event.target.value)}
                  placeholder={t("Search by exam, location or topic", "Examen, lieu ou sujet")} />
              </label>
            </div>
            <BlogClarifier />
          </div>
        </div>
        <div className="journal-shell journal-list">
          <div className="journal-controls">
            <div role="group" aria-label={t("Filter blog articles", "Filtrer les articles")}>
              {categories.filter(item => item !== "US exams" || hasUS || category === item).map(item => (
                <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item}>
                  {t(item, CATEGORY_FR[item])}
                </button>
              ))}
            </div>
            <span role="status">{posts && t(`${results.length} article${results.length === 1 ? "" : "s"}`, `${results.length} article${results.length > 1 ? "s" : ""}`)}</span>
          </div>
          {fetchStatus === "paused" && <p role="status" className="mb-6 text-amber-900">{t("You are offline.", "Vous êtes hors ligne.")} {posts ? t("Showing previously loaded articles. Reconnect to check for updates.", "Articles chargés précédemment. Reconnectez-vous pour vérifier les mises à jour.") : t("Reconnect to load articles.", "Reconnectez-vous pour charger les articles.")}</p>}
          {posts === undefined && (isPending || isLoading) && fetchStatus !== "paused" && (
            <div className="space-y-6">
              {[1, 2, 3].map(i => (
                <div
                  key={i}
                  className="bg-white rounded-xl border border-slate-200 p-6 animate-pulse"
                >
                  <div className="h-4 bg-slate-200 rounded w-1/4 mb-3" />
                  <div className="h-6 bg-slate-200 rounded w-3/4 mb-3" />
                  <div className="h-4 bg-slate-200 rounded w-full mb-2" />
                  <div className="h-4 bg-slate-200 rounded w-2/3" />
                </div>
              ))}
            </div>
          )}

          {isError && (
            <div role="alert" className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5 text-amber-900">
              <p className="font-semibold">{posts ? t("Article updates are temporarily unavailable", "Les mises à jour des articles sont temporairement indisponibles") : t("Articles are temporarily unavailable", "Les articles sont temporairement indisponibles")}</p>
              <p className="mt-1 text-sm">{posts?.length ? t("Showing previously loaded articles. The latest list could not be checked.", "Articles chargés précédemment. La liste la plus récente n'a pas pu être vérifiée.") : t("We could not load articles. Please retry rather than changing your search.", "Nous n'avons pas pu charger les articles. Réessayez plutôt que de changer votre recherche.")}</p>
              <button type="button" disabled={isFetching} onClick={() => void refetch()} className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isFetching ? t("Retrying...", "Nouvel essai...") : t("Retry", "Réessayer")}</button>
            </div>
          )}

          {!isPending && !isLoading && !isError && posts && results.length === 0 && fetchStatus !== "paused" && (
            <div className="text-center py-20 text-slate-500">
              <p className="text-lg font-medium">{t("No matching articles", "Aucun article trouvé")}</p>
              <p className="text-sm mt-1">{t("Try another category or search term.", "Essayez une autre catégorie ou un autre terme.")}</p>
              <button type="button" className="journal-clear" onClick={() => { setQuery(""); setCategory("All"); }}>
                {t("Clear filters", "Effacer les filtres")}
              </button>
            </div>
          )}
          {results.length > 0 && (
            <div className="journal-grid">
              {results.map(({ post, tags }) => {
                const lane = categories.find(item => item !== "All" && tags.includes(item));
                const Icon = lane === "Employer Resources" ? Building2 : lane === "Study Strategy" ? GraduationCap : BookOpen;
                return (
                  <Link key={post.slug} href={`/blog/${post.slug}${nav.context}`} className="journal-story">
                    <div className="journal-label">
                      <Icon size={17} aria-hidden />
                      {lane ? t(lane, CATEGORY_FR[lane]) : (tags[0] || t("Field notes", "Sur le terrain"))}
                      <ArrowUpRight size={19} aria-hidden />
                    </div>
                    <h2 lang={post.language ?? "en"}>{post.title}</h2>
                    <p lang={post.language ?? "en"}>{post.excerpt}</p>
                    <div className="journal-byline">
                      {post.author && post.author !== "Echelon Institute" && <span>{post.author}</span>}
                      <time dateTime={new Date(post.publishedAt).toISOString()}>{formatDate(post.publishedAt)}</time>
                      <span><Clock3 size={14} aria-hidden />{t(`${post.readingTimeMinutes} min read`, `${post.readingTimeMinutes} min de lecture`)}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
          <BlogNextStep nav={nav} />
        </div>
      </main>
      <BlogFooter nav={nav} />
    </div>
  );
}
