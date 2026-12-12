import type { ReactNode } from "react";
import { Link, useLocation, useSearch } from "wouter";
import LandingNav from "./LandingNav";
import { ECHELON_LOGO_URL, usMarketingCatalogueHref } from "./SiteNav";
import "./USPageLayout.css";

const SECTIONS = [
  ["US overview", "/us"],
  ["Find your state", "/us/states"],
  ["Courses", "/us/courses"],
] as const;

export default function USPageLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const search = useSearch();
  const path = location.split(/[?#]/)[0].replace(/\/$/, "");
  const coursesHref = usMarketingCatalogueHref(path, search) ?? "/us/courses";

  return (
    <div className="us-page">
      <LandingNav currentPath={path} />
      <nav className="us-subnav" aria-label="US course navigation">
        <div className="us-main">
          {SECTIONS.map(([label, href]) => (
            <Link key={href} href={href === "/us/courses" ? coursesHref : href} aria-current={
              path === href ? "page" : href === "/us/states" && path.startsWith("/us/states/") ? "location" : undefined
            }>{label}</Link>
          ))}
        </div>
      </nav>
      {children}
      <footer className="us-footer">
        <div className="us-main">
          <div className="us-footer-row">
            <Link href="/" className="us-footer-brand"><img src={ECHELON_LOGO_URL} alt="" width={32} height={32} /><strong>Echelon Institute</strong></Link>
            <nav aria-label="Footer navigation">
              {[["Canada", "/"], ["Find a US course", coursesHref], ["Team training", "/teams"], ["Partnerships", "/partnerships"], ["Privacy", "/privacy"], ["Terms", "/terms"]].map(([label, href]) => <Link key={label} href={href}>{label}</Link>)}
            </nav>
          </div>
          <p className="us-disclaimer">Independent exam preparation. Not affiliated with or endorsed by WPI, ABC or a state certification authority. State rules, exam versions and local grade names can differ. Confirm your exam before choosing a course.</p>
        </div>
      </footer>
    </div>
  );
}

export function USHero({ title, children }: { title: string; children: ReactNode }) {
  return <section className="us-hero"><div className="us-main"><h1>{title}</h1>{children}</div></section>;
}
