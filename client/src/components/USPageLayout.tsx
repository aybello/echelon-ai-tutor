import type { OperatorInventory } from "@shared/operatorInventory";
import type { ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import LandingNav from "./LandingNav";
import SiteFooter from "./SiteFooter";
import { usFooterLinks } from "@/lib/usFooterLinks";
import "./USPageLayout.css";
import "./USPageLayoutPresentation.css";
import "./USCourseCatalogue.css";

/**
 * The shared site header and footer around US content. They sit outside
 * `.us-page` so its older header and footer rules cannot restyle them and the
 * US pages keep the same frame as every other page.
 */
export default function USPageLayout({ children, inventory }: { children: ReactNode; inventory?: OperatorInventory }) {
  const [location] = useLocation();
  const search = useSearch();
  const path = location.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  return <>
    <LandingNav currentPath={path} inventory={inventory} />
    <div className="us-page">{children}</div>
    <SiteFooter currentPath={path} search={search} us={usFooterLinks(path, search, inventory)} />
  </>;
}

export function USHero({ title, children }: { title: string; children: ReactNode }) {
  return <section className="us-hero"><div className="us-main"><h1>{title}</h1>{children}</div></section>;
}
