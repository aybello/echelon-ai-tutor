import type { ReactNode } from "react";
import { Link, useLocation, useSearch } from "wouter";
import LandingNav from "./LandingNav";
import { ECHELON_LOGO_URL, usMarketingCatalogueHref } from "./SiteNav";
import { regionalDiscoverySearch, hostnameFromAuthority, countryEntry, isEmployerPath, siteForHostname } from "@shared/sitePolicy";
import SiteHomeLink from "./SiteHomeLink";
import "./USPageLayout.css";
import "./USPageLayoutPresentation.css";
import "./USCourseCatalogue.css";
import "./USPageLayoutPhone.css";

const SECTIONS = [
  ["US overview", "/us"],
  ["Find your state", "/us/states"],
  ["Courses", "/us/courses"],
  ["Resources", "/us/resources"],
] as const;

export default function USPageLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const search = useSearch();
  const path = location.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  const coursesHref = usMarketingCatalogueHref(path, search) ?? "/us/courses";
  const context = regionalDiscoverySearch(path, search);
  const resourcesHref = `/us/resources${context}`;
  const statesHref = `/us/states${context}`;
  const employer = isEmployerPath(path);
  const home = siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US" ? "/" : "/us";
  const sections = employer ? [["Team training", "/us/teams"], ["Manager sign-in", "/team/login"]] : SECTIONS;
  const footerLinks = employer
    ? [["Team training", "/us/teams"], ["Manager sign-in", "/team/login"], ["Privacy", "/privacy"], ["Terms", "/terms"]]
    : [["Find a US course", coursesHref], ["Resources", resourcesHref], ["Team training", "/us/teams"], ["Partnerships", "/us/teams"], ["Privacy", "/privacy"], ["Terms", "/terms"]];

  return <div className="us-page">
    <LandingNav currentPath={path} />
    <nav className="us-subnav" aria-label={employer ? "US team navigation" : "US course navigation"}><div className="us-main">
      {sections.map(([label, href]) => <Link key={href} href={href === "/us/resources" ? resourcesHref : href === "/us/states" ? statesHref : href === "/us/courses" ? coursesHref : href === "/us" ? home : href} aria-current={
        path === href || (href === "/us" && path === "/") ? "page" : href === "/us/states" && path.startsWith("/us/states/") ? "location" : undefined
      }>{label}</Link>)}
    </div></nav>
    {children}
    <footer className="us-footer"><div className="us-main">
      <div className="us-footer-row">
        <SiteHomeLink currentPath={path} search={search} className="us-footer-brand" aria-label="Echelon Institute home"><img src={ECHELON_LOGO_URL} alt="" width={32} height={32} /><strong>Echelon Institute</strong></SiteHomeLink>
        <nav aria-label="Footer navigation"><a href={countryEntry("CA", employer)} referrerPolicy="no-referrer">Canada</a>{siteForHostname(hostnameFromAuthority(window.location.host))?.region !== "US" && <a href={countryEntry("US", employer)} referrerPolicy="no-referrer">US</a>}{footerLinks.map(([label, href]) => <Link key={label} href={href}>{label}</Link>)}</nav>
      </div>
      <p className="us-disclaimer">Independent exam preparation. Not affiliated with or endorsed by WPI, ABC or a state certification authority. State rules, exam versions and local grade names can differ. Confirm your exam before choosing a course.</p>
    </div></footer>
  </div>;
}

export function USHero({ title, children }: { title: string; children: ReactNode }) {
  return <section className="us-hero"><div className="us-main"><h1>{title}</h1>{children}</div></section>;
}
