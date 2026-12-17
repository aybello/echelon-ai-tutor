import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import { trpc } from "@/lib/trpc";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useMemo, useState } from "react";
import { currentSiteLanguage, useT } from "@/lib/siteLanguage";

function formatDate(d: Date | string) {
  return new Date(d).toLocaleDateString(currentSiteLanguage() === "fr" ? "fr-CA" : "en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function TagBadge({ tag }: { tag: string }) {
  return (
    <span className="inline-block bg-blue-50 text-blue-700 text-xs font-medium px-2 py-0.5 rounded-full border border-blue-100">
      {tag.trim()}
    </span>
  );
}

// Category values match the English post tags; only the button text is translated.
const CATEGORY_FR: Record<string, string> = { All: "Tous", "Operator Guides": "Guides pour opérateurs", "Study Strategy": "Stratégie d'étude", "Employer Resources": "Ressources pour employeurs" };

export default function Blog() {
  const t = useT();
  usePageMeta({
    title: t("Water Operator Certification & Workforce Blog | Echelon Institute", "Blogue sur la certification des opérateurs | Echelon Institute"),
    description: t(
      "Official-source-backed certification guides, exam preparation, career advice, and municipal workforce resources for water and wastewater operators across Canada and the United States.",
      "Guides de certification fondés sur des sources officielles, préparation aux examens, conseils de carrière et ressources pour les services publics. Articles en anglais."),
    keywords:
      "water operator certification, wastewater operator exam, OIT exam, WPI exam prep, municipal operator training, utility workforce readiness",
  });

  const { data: posts, isPending, isLoading, fetchStatus, isError, isFetching, refetch } = trpc.blog.listPosts.useQuery(undefined, { retry: 1 });
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const categories = [
    "All",
    "Operator Guides",
    "Study Strategy",
    "Employer Resources",
  ];
  const visiblePosts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return (posts ?? []).filter(post => {
      const tags = (post.tags ?? "").split(",").map(tag => tag.trim());
      const matchesCategory = category === "All" || tags.includes(category);
      const matchesQuery =
        !normalizedQuery ||
        `${post.title} ${post.excerpt} ${post.tags ?? ""}`
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [posts, category, query]);

  return (
    <div className="public-redesign public-redesign-blog min-h-screen bg-slate-50">
      <SiteNav currentPath="/blog" />

      {/* Hero */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-12">
          <div className="flex items-center gap-2 text-blue-600 text-sm font-medium mb-3">
            <span>📝</span>
            <span>{t("Echelon Institute Blog", "Blogue Echelon Institute")}</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-3">
            {t("Operator Certification, Careers & Workforce Readiness", "Certification, carrière et préparation du personnel")}
          </h1>
          <p className="text-slate-600 text-lg max-w-2xl">
            {t("Official-source-backed guides for operators preparing across Canada and WPI-aligned US jurisdictions, plus practical resources for utilities building certification-ready teams.", "Des guides fondés sur des sources officielles pour les opérateurs au Canada et aux États-Unis, et des ressources pratiques pour les services publics qui préparent leurs équipes. Les articles sont rédigés en anglais.")}
          </p>
        </div>
      </div>

      {/* Posts */}
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="mb-8 space-y-4" aria-label={t("Filter blog articles", "Filtrer les articles")}>
          <div className="flex flex-wrap gap-2">
            {categories.map(item => (
              <button
                key={item}
                type="button"
                onClick={() => setCategory(item)}
                aria-pressed={category === item}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors ${category === item ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"}`}
              >
                {t(item, CATEGORY_FR[item] ?? item)}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="sr-only">{t("Search articles", "Chercher un article")}</span>
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={t("Search certification, exam, career, or manager guides", "Chercher (en anglais) : certification, exam, career, manager")}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>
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

        {!isPending && !isLoading && !isError && posts && visiblePosts.length === 0 && (
          <div className="text-center py-20 text-slate-500">
            <div className="text-4xl mb-4">📝</div>
            <p className="text-lg font-medium">{t("No matching articles", "Aucun article trouvé")}</p>
            <p className="text-sm mt-1">{t("Try another category or search term.", "Essayez une autre catégorie ou un autre terme.")}</p>
          </div>
        )}

        {visiblePosts.length > 0 && (
          <div className="space-y-6">
            {visiblePosts.map(post => (
              <Link key={post.slug} href={`/blog/${post.slug}`}>
                <article className="bg-white rounded-xl border border-slate-200 p-6 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer group">
                  <div className="flex items-center gap-3 text-sm text-slate-500 mb-3">
                    <span>{formatDate(post.publishedAt)}</span>
                    <span>·</span>
                    <span>{t(`${post.readingTimeMinutes} min read`, `${post.readingTimeMinutes} min de lecture`)}</span>
                    {post.author && post.author !== "Echelon Institute" && (
                      <>
                        <span>·</span>
                        <span>{post.author}</span>
                      </>
                    )}
                  </div>

                  <h2 className="text-xl font-bold text-slate-900 mb-2 group-hover:text-blue-700 transition-colors">
                    {post.title}
                  </h2>

                  <p className="text-slate-600 text-sm leading-relaxed mb-4 line-clamp-3">
                    {post.excerpt}
                  </p>

                  {post.tags && (
                    <div className="flex flex-wrap gap-1.5">
                      {post.tags
                        .split(",")
                        .slice(0, 4)
                        .map(tag => (
                          <TagBadge key={tag} tag={tag} />
                        ))}
                    </div>
                  )}
                </article>
              </Link>
            ))}
          </div>
        )}

        {/* CTA */}
        <div className="mt-12 bg-blue-50 border border-blue-100 rounded-xl p-6 text-center">
          <p className="text-slate-700 font-medium mb-1">
            {t("Ready to start practising?", "Prêt à pratiquer?")}
          </p>
          <p className="text-slate-500 text-sm mb-4">
            {t("15 free questions on every course — no account required.", "15 questions gratuites pour chaque cours, sans compte.")}
          </p>
          <Link href={t("/quiz", "/quebec")}>
            <button className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-lg text-sm transition-colors">
              {t("Start Free Practice", "Voir les cours du Québec")}
            </button>
          </Link>
        </div>
      </div>

      {/* Footer */}
      <SiteFooter />
    </div>
  );
}
