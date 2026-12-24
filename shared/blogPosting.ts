import { SITE_ORIGINS } from "./sitePolicy";

const DEFAULT_OG_IMAGE =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/og-image-new-NPyJfV6kq45KpTXHZ5UW8N.png";
const PUBLISHER_LOGO =
  "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/favicon-512_1eb3c09e.png";

export function blogPosting(post: {
  title: string;
  excerpt: string;
  slug: string;
  author: string;
  publishedAt: Date | string;
  updatedAt?: Date | string;
  language?: "en" | "fr";
}, region: "CA" | "US" = "CA") {
  const SITE_URL = SITE_ORIGINS[region];
  const postUrl = `${SITE_URL}${region === "US" ? "/us" : ""}/blog/${post.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    inLanguage: region === "US" ? "en-US" : post.language === "fr" ? "fr-CA" : "en-CA",
    description: post.excerpt,
    url: postUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": postUrl,
    },
    datePublished: new Date(post.publishedAt).toISOString(),
    dateModified: new Date(post.updatedAt ?? post.publishedAt).toISOString(),
    author: {
      "@type": "Organization",
      name: post.author || "Echelon Institute",
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: "Echelon Institute",
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: PUBLISHER_LOGO,
      },
    },
    image: DEFAULT_OG_IMAGE,
  };
}
