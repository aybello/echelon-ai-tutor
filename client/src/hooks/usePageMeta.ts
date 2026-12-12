import { useEffect } from "react";
import { useLocation } from "wouter";
import { canonicalPage, homeAlternates, hostnameFromAuthority } from "@shared/sitePolicy";
import { classifyAppRoute } from "@shared/appRoutes";

interface PageMetaOptions {
  title: string;
  description: string;
  keywords?: string;
  path?: string;
  noindex?: boolean;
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

export function usePageMeta({ title, description, keywords, path, noindex }: PageMetaOptions) {
  const [location] = useLocation();
  useEffect(() => {
    const fullTitle = title.toLowerCase().includes(BASE_TITLE.toLowerCase()) ? title : `${title} | ${BASE_TITLE}`;
    const route = classifyAppRoute(window.location.pathname);
    const blocked = noindex || route.kind !== "public" || /^\/courses\/[a-z0-9-]+\/interactive$/.test(route.path);
    const canonical = canonicalPage(hostnameFromAuthority(window.location.host), { indexable: !blocked, path: path ?? route.path });
    document.title = fullTitle;
    setMeta("description", description);
    if (keywords) setMeta("keywords", keywords); else document.querySelector('meta[name="keywords"]')?.remove();
    setMeta("og:title", fullTitle, true);
    setMeta("og:description", description, true);
    setMeta("og:image", OG_IMAGE, true);
    setMeta("og:type", "website", true);
    setMeta("og:site_name", BASE_TITLE, true);
    setMeta("og:locale", canonical?.locale ?? "en_CA", true);
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", fullTitle);
    setMeta("twitter:description", description);
    setMeta("twitter:image", OG_IMAGE);
    setMeta("robots", blocked ? "noindex, nofollow" : "index, follow");
    // Server-owned page schema must not describe the previous route after SPA navigation.
    if (route.path !== initialDocumentPath) document.head.querySelectorAll('script[type="application/ld+json"]').forEach(el => el.remove());
    document.querySelectorAll('link[rel="canonical"], link[hreflang]').forEach(el => el.remove());
    document.querySelectorAll('meta[property="og:url"]').forEach(el => el.remove());
    if (canonical) {
      setMeta("og:url", canonical.href, true);
      const link = document.createElement("link"); link.rel = "canonical"; link.href = canonical.href; document.head.appendChild(link);
      for (const alternate of homeAlternates(path ?? route.path)) {
        const el = document.createElement("link"); el.rel = "alternate"; el.hreflang = alternate.language; el.href = alternate.href; document.head.appendChild(el);
      }
    }
  }, [title, description, keywords, path, noindex, location]);
}
