import { useEffect } from "react";
import { useLocation } from "wouter";
import { canonicalPage, regionalAlternates, hostnameFromAuthority } from "@shared/sitePolicy";
import { classifyAppRoute } from "@shared/appRoutes";
import { HTML_LANG, type StudyLocale } from "@shared/studyLocale";
import { useSiteLanguage } from "@/lib/siteLanguage";

interface PageMetaOptions {
  title: string;
  description: string;
  keywords?: string;
  image?: string;
  path?: string;
  usOnly?: boolean;
  noindex?: boolean;
  /**
   * Language of this page's own content. A Quebec course is French, so the
   * document must say so: screen readers pick their pronunciation from it, and
   * a French page claiming to be English reads as gibberish. Defaults to
   * English, which is what index.html already declares.
   */
  locale?: StudyLocale;
}
const BASE_TITLE = "Echelon Institute";
const OG_IMAGE = "https://echeloninstitute.ca/og-image.png";
const initialDocumentPath = typeof window === "undefined" ? undefined : window.location.pathname;
function setMeta(name: string, content: string, property = false) {
  const attr = property ? "property" : "name";
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!el) { el = document.createElement("meta"); el.setAttribute(attr, name); document.head.appendChild(el); }
  el.setAttribute("content", content);
}

export function usePageMeta({ title, description, keywords, path, usOnly, noindex, image = OG_IMAGE, locale: pageLocale }: PageMetaOptions) {
  const [location] = useLocation();
  // A page whose content has a fixed language (a Quebec course) says so; every
  // other page follows the visitor's chosen site language.
  const { language } = useSiteLanguage();
  const locale: StudyLocale = pageLocale ?? language;
  useEffect(() => {
    const fullTitle = title.toLowerCase().includes(BASE_TITLE.toLowerCase()) ? title : `${title} | ${BASE_TITLE}`;
    const route = classifyAppRoute(window.location.pathname);
    const quebecStudyPage = /^\/quebec\/(?:pratique|examen|cartes)\//.test(route.path);
    const blocked = noindex || route.kind !== "public" || quebecStudyPage || /^\/courses\/[a-z0-9-]+\/interactive$/.test(route.path);
    // While staged, the landing page keeps its Canadian canonical and noindex, follow.
    const stagedQuebecLanding = route.kind === "public" && route.path === "/quebec" && noindex === true;
    const foreignQuebecLanding = route.path === "/quebec" && ["echelonpass.com", "www.echelonpass.com"].includes(window.location.hostname);
    const canonical = canonicalPage(hostnameFromAuthority(window.location.host), { indexable: !blocked || stagedQuebecLanding, path: path ?? route.path, usOnly });
    document.title = fullTitle;
    document.documentElement.lang = HTML_LANG[locale];
    // A page with a language of its own (a Quebec course) keeps it. The site
    // language provider sets the tag for every other page, including the few
    // that never call this hook, and must not overwrite this one.
    if (pageLocale) document.documentElement.dataset.fixedLang = pageLocale;
    else delete document.documentElement.dataset.fixedLang;
    setMeta("description", description);
    if (keywords) setMeta("keywords", keywords); else document.querySelector('meta[name="keywords"]')?.remove();
    setMeta("og:title", fullTitle, true);
    setMeta("og:description", description, true);
    setMeta("og:image", image, true);
    setMeta("og:type", "website", true);
    setMeta("og:site_name", BASE_TITLE, true);
    // A French page must not advertise an English locale to a crawler either.
    setMeta("og:locale", locale === "fr" ? "fr_CA" : canonical?.locale ?? "en_CA", true);
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", fullTitle);
    setMeta("twitter:description", description);
    setMeta("twitter:image", image);
    setMeta("robots", stagedQuebecLanding || foreignQuebecLanding ? "noindex, follow" : blocked ? "noindex, nofollow" : "index, follow");
    // Server-owned page schema must not describe the previous route after SPA navigation.
    if (route.path !== initialDocumentPath) document.head.querySelectorAll('script[type="application/ld+json"]:not([data-structured-data])').forEach(el => el.remove());
    document.querySelectorAll('link[rel="canonical"], link[hreflang]').forEach(el => el.remove());
    document.querySelectorAll('meta[property="og:url"]').forEach(el => el.remove());
    if (canonical) {
      setMeta("og:url", canonical.href, true);
      const link = document.createElement("link"); link.rel = "canonical"; link.href = canonical.href; document.head.appendChild(link);
      for (const alternate of regionalAlternates(path ?? route.path)) {
        const el = document.createElement("link"); el.rel = "alternate"; el.hreflang = alternate.language; el.href = alternate.href; document.head.appendChild(el);
      }
    }
    return () => { delete document.documentElement.dataset.fixedLang; };
  }, [title, description, keywords, path, usOnly, noindex, image, locale, pageLocale, location]);
}
