import { Link, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import SiteNav from "@/components/SiteNav";
import { blogPosting } from "@shared/blogPosting";
import { useStructuredData } from "@/hooks/useStructuredData";
import { usePageMeta } from "@/hooks/usePageMeta";
import { marked } from "marked";
import DOMPurify from "dompurify";
import { useMemo } from "react";
import { BlogFooter, BlogNextStep, useBlogNavigation } from "@/components/BlogLinks";
import { currentSiteLanguage, useT } from "@/lib/siteLanguage";
import { articleBody, articleResources } from "@shared/articleResources";
import { articleTags } from "@/lib/blogNavigation";
import "./Blog.css";

// Configure marked for safe, clean output
marked.setOptions({ gfm: true, breaks: false });

/** Detect whether content is raw Markdown or already HTML */
function isMarkdown(content: string): boolean {
  // If it starts with a Markdown heading or contains ## it's Markdown
  return /^\s*#/.test(content) || /\n##\s/.test(content);
}

function renderContent(content: string, courses: string, teams: string, us: boolean): string {
  const html = isMarkdown(content) ? (marked.parse(content) as string) : content;
  // Blog content includes AI-generated posts: never render it unsanitized.
  // DOMPurify strips scripts, event handlers, and javascript: URLs while
  // preserving class attributes used by the prose styling above.
  if (!us) return DOMPurify.sanitize(html);
  // Older articles contain Canadian calls to action in the stored HTML.
  // Change only the exact generic destinations on the sanitized DOM.
  const body = DOMPurify.sanitize(html, { RETURN_DOM: true });
  body.querySelectorAll("a[href]").forEach(anchor => {
    const href = anchor.getAttribute("href");
    if (href === "/quiz" || href === "/pricing" || href === "/wpi") anchor.setAttribute("href", courses);
    if (href === "/teams") anchor.setAttribute("href", teams);
  });
  return DOMPurify.sanitize(body.innerHTML);
}

function formatDate(d: Date | string) {
  return new Date(d).toLocaleDateString(currentSiteLanguage() === "fr" ? "fr-CA" : "en-CA", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function TagBadge({ tag, language = "en" }: { tag: string; language?: "en" | "fr" }) {
  const labels: Record<string, string> = {
    "Study Strategy": "Stratégie d’étude",
    "Operator Guides": "Guides pour opérateurs",
    "Employer Resources": "Ressources pour employeurs",
  };
  return (
    <span lang={language} className="inline-block bg-blue-50 text-blue-700 text-xs font-medium px-2 py-0.5 rounded-full border border-blue-100">
      {language === "fr" ? labels[tag] ?? tag : tag}
    </span>
  );
}

export default function BlogPost() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug ?? "";
  const language = currentSiteLanguage();

  const { data: post, isPending, isLoading, fetchStatus, isError, isFetching, refetch } = trpc.blog.getPostBySlug.useQuery(
    { slug, language },
    { enabled: !!slug, retry: 1 }
  );
  const { data: related } = trpc.blog.getRelatedPosts.useQuery(
    { slug, language, limit: 3 },
    { enabled: !!slug, retry: 1 }
  );

  const t = useT();
  const nav = useBlogNavigation(post?.tags);
  const resources = articleResources(slug, nav.usSite, nav.context, post?.language);
  const content = useMemo(() => post ? renderContent(articleBody(post.content, post.title, post.slug, nav.usSite), nav.courses, nav.teams, nav.us) : "",
    [post, nav.courses, nav.teams, nav.us, nav.usSite]);

  usePageMeta({
    title:
      post?.metaTitle ??
      (post ? `${post.title} | Echelon Institute` : "Blog | Echelon Institute"),
    description:
      post?.metaDescription ??
      post?.excerpt ??
      "Water and wastewater operator certification study guides.",
    keywords:
      post?.tags ??
      "water operator exam, certification, wastewater operator",
  });

  useStructuredData(post ? [blogPosting(post)] : []);

  if (!post && fetchStatus === "paused") {
    return <div className="public-redesign public-redesign-blog-post min-h-screen bg-slate-50"><SiteNav currentPath={`/blog/${slug}`} /><div role="status" className="max-w-3xl mx-auto px-4 py-20">{t("You are offline. Reconnect to load this article.", "Vous êtes hors ligne. Reconnectez-vous pour charger cet article.")}</div></div>;
  }

  if (!post && (isPending || isLoading)) {
    return (
      <div className="public-redesign public-redesign-blog-post min-h-screen bg-slate-50">
        <SiteNav currentPath={`/blog/${slug}`} />
        <div className="max-w-3xl mx-auto px-4 py-12 animate-pulse">
          <div className="h-4 bg-slate-200 rounded w-1/4 mb-6" />
          <div className="h-8 bg-slate-200 rounded w-3/4 mb-4" />
          <div className="h-4 bg-slate-200 rounded w-full mb-2" />
          <div className="h-4 bg-slate-200 rounded w-2/3 mb-8" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-4 bg-slate-200 rounded w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError && !post) {
    return (
      <div className="public-redesign public-redesign-blog-post min-h-screen bg-slate-50">
        <SiteNav currentPath={`/blog/${slug}`} />
        <div role="alert" className="max-w-3xl mx-auto px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">{t("Article temporarily unavailable", "Article temporairement indisponible")}</h1>
          <p className="text-slate-500 mb-6">{t("We could not check this article. This does not mean it was removed.", "Nous ne pouvons pas vérifier cet article pour le moment.")}</p>
          <button type="button" disabled={isFetching} onClick={() => void refetch()} className="bg-blue-600 text-white font-semibold px-5 py-2 rounded-lg disabled:opacity-50">{isFetching ? t("Retrying...", "Nouvel essai...") : t("Retry", "Réessayer")}</button>
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="public-redesign public-redesign-blog-post min-h-screen bg-slate-50">
        <SiteNav currentPath={`/blog/${slug}`} />
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <div className="text-4xl mb-4">📄</div>
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            {t("Post not found", "Article introuvable")}
          </h1>
          <p className="text-slate-500 mb-6">
            {t("This article may have been moved or removed.", "Cet article a peut-être été déplacé ou supprimé.")}
          </p>
          <Link href={`/blog${nav.context}`} className="text-blue-600 font-semibold">
            {t("Back to Blog", "Retour au blogue")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="public-redesign public-redesign-blog-post min-h-screen bg-slate-50">
      <SiteNav currentPath={`/blog/${slug}`} />

      {(isError || fetchStatus === "paused") && <div role="status" className="max-w-3xl mx-auto px-4 py-4 text-amber-900">{t("Showing the previously loaded article.", "Article chargé précédemment.")} {fetchStatus === "paused" ? t("Reconnect to check for updates.", "Reconnectez-vous pour vérifier les mises à jour.") : t("The latest version could not be checked.", "Impossible de vérifier la dernière version.")} <button type="button" disabled={isFetching} onClick={() => void refetch()}>{t("Retry", "Réessayer")}</button></div>}

      <main>
        <div className="journal-heading">
          <div className="max-w-3xl mx-auto px-4 py-10">
            <Link href={`/blog${nav.context}`}>
              <span className="text-blue-600 text-sm font-medium hover:text-blue-800 cursor-pointer flex items-center gap-1 mb-5">
                ← {t("Blog", "Blogue")}
              </span>
            </Link>

            {post.tags && (
              <div className="flex flex-wrap gap-1.5 mb-4">
                {articleTags(post.tags).map(tag => (
                  <TagBadge key={tag} tag={tag} language={post.language} />
                ))}
              </div>
            )}

            <h1 lang={post.language ?? "en"} className="mb-4 leading-tight">
              {post.title}
            </h1>

            <p lang={post.language ?? "en"} className="text-slate-600 text-lg leading-relaxed mb-6">
              {post.excerpt}
            </p>

            <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500 border-t border-slate-100 pt-4">
              <span className="font-medium text-slate-700">{post.author}</span>
              <span>·</span>
              <span>{formatDate(post.publishedAt)}</span>
              <span>·</span>
              <span>{post.readingTimeMinutes} {t("min read", "min de lecture")}</span>
            </div>
          </div>
        </div>

        {/* Article body */}
        <div className="max-w-3xl mx-auto px-4 py-10">
          <article lang={post.language ?? "en"}
            className="journal-reading prose prose-slate prose-lg max-w-none
              prose-headings:font-bold prose-headings:text-slate-900
              prose-h2:text-2xl prose-h2:mt-10 prose-h2:mb-4
              prose-h3:text-xl prose-h3:mt-8 prose-h3:mb-3
              prose-p:text-slate-700 prose-p:leading-relaxed prose-p:mb-5
              prose-ul:text-slate-700 prose-ol:text-slate-700
              prose-li:mb-1.5
              prose-strong:text-slate-900
              prose-a:text-blue-600 prose-a:no-underline hover:prose-a:underline
              prose-blockquote:border-l-blue-400 prose-blockquote:bg-blue-50 prose-blockquote:rounded-r-lg prose-blockquote:py-1
              prose-table:text-sm prose-th:bg-slate-100 prose-th:text-slate-800
              prose-code:bg-slate-100 prose-code:text-slate-800 prose-code:rounded prose-code:px-1
              [&_.content-governance]:mt-12 [&_.content-governance]:rounded-xl [&_.content-governance]:border [&_.content-governance]:border-slate-200
              [&_.content-governance]:bg-white [&_.content-governance]:p-6 [&_.content-governance_h2]:mt-0 [&_.content-governance_h2]:text-lg
              [&_.content-governance_p]:text-sm [&_.content-governance_li]:text-sm"
            dangerouslySetInnerHTML={{ __html: content }}
          />

          {resources && (
            <section lang={post.language ?? "en"} className="journal-next journal-resources">
              <h2>{resources.heading}</h2>
              <ul>
                {resources.links.map(({ label, href }) => (
                  <li key={href}><a href={href}>{label}</a></li>
                ))}
              </ul>
            </section>
          )}
          {(!resources || (language === "fr" && post.language !== "fr")) && <BlogNextStep nav={nav} />}

          {/* Related posts */}
          {related && related.length > 0 && (
            <div className="mt-10">
              <h2 className="text-xl font-bold text-slate-900 mb-5">
                {t("More articles", "Autres articles")}
              </h2>
              <div className="space-y-4">
                {related.map(r => (
                  <Link key={r.slug} href={`/blog/${r.slug}${nav.context}`}>
                    <div className="bg-white rounded-xl border border-slate-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer group">
                      <div className="text-xs text-slate-500 mb-1">
                        {formatDate(r.publishedAt)} · {r.readingTimeMinutes} {t("min read", "min de lecture")}
                      </div>
                      <h3 lang={r.language ?? "en"} className="font-semibold text-slate-900 group-hover:text-blue-700 transition-colors">
                        {r.title}
                      </h3>
                      <p lang={r.language ?? "en"} className="text-slate-600 text-sm mt-1 line-clamp-2">
                        {r.excerpt}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

      </main>
      <BlogFooter nav={nav} />
    </div>
  );
}
