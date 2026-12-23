import type { ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import LandingNav from "./LandingNav";
import SiteFooter from "./SiteFooter";
import { usMarketingCatalogueHref } from "./SiteNav";
import { regionalDiscoverySearch } from "@shared/sitePolicy";
import "./USPageLayout.css";
import "./USPageLayoutPresentation.css";
import "./USCourseCatalogue.css";

/**
 * The shared site header and footer around US content. They sit outside
 * `.us-page` so its older header and footer rules cannot restyle them and the
 * US pages keep the same frame as every other page.
 */
export default function USPageLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const search = useSearch();
  const path = location.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  const context = regionalDiscoverySearch(path, search);
  return <>
    <LandingNav currentPath={path} />
    <div className="us-page">{children}</div>
    <SiteFooter currentPath={path} search={search} us={{
      courses: usMarketingCatalogueHref(path, search) ?? "/us/courses",
      states: `/us/states${context}`,
      resources: `/us/resources${context}`,
    }} />
  </>;
}

export function USHero({ title, children }: { title: string; children: ReactNode }) {
  return <section className="us-hero"><div className="us-main"><h1>{title}</h1>{children}</div></section>;
}
