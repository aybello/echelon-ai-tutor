import type { ReactNode } from "react";
import { Link } from "wouter";
import { useSiteLanguage } from "@/lib/siteLanguage";
import { countryEntry, regionalDiscoverySearch, hostnameFromAuthority, isEmployerPath, siteForHostname } from "@shared/sitePolicy";
import { tradeMenuForPath } from "@shared/trades";
import SiteHomeLink from "./SiteHomeLink";
import "./SiteFooter.css";

// Same mark as the header. Kept local so pages that stub the navigation in tests still render a footer.
const ECHELON_LOGO_URL = "https://d2xsxph8kpxj0f.cloudfront.net/310519663446228701/9KAR7mkGo7x7xavTEeEpiA/echelon-icon-v2_5c9ed3a7.webp";

/** Where the US links go. A page can pass its own state and stream along. */
export type USFooterLinks = { courses?: string; states?: string; resources?: string };

const US_DISCLAIMER = "Independent exam preparation. Not affiliated with or endorsed by WPI, ABC or a state certification authority. State rules, exam versions and local grade names can differ. Confirm your exam before choosing a course.";

/** The home page's footer, shared by the other public pages so every page ends the same way. */
export default function SiteFooter({ note, locale: fixedLocale, us, currentPath, search }: {
  note?: ReactNode;
  locale?: "en" | "fr";
  /** Set on US pages of the Canadian domain. The US domain always gets the US links. */
  us?: USFooterLinks | true;
  currentPath?: string;
  search?: string;
}) {
  const { language } = useSiteLanguage();
  const onUSHost = siteForHostname(hostnameFromAuthority(globalThis.window?.location?.host))?.region === "US";
  const employer = isEmployerPath(currentPath ?? globalThis.window?.location?.pathname ?? "/");
  const tradeMenu = employer ? undefined : tradeMenuForPath(currentPath ?? globalThis.window?.location?.pathname ?? "/");
  if (us || onUSHost) {
    const usTrade = tradeMenu?.us ? tradeMenu.trade : undefined;
    const links: USFooterLinks = us && us !== true ? us : {};
    // Employer pages arrange team training. They never point at learner prices.
    const context = regionalDiscoverySearch(currentPath ?? globalThis.window?.location?.pathname ?? "/", search ?? globalThis.window?.location?.search);
    return (
      <footer className="site-footer">
        <div className="site-footer-main">
          <SiteHomeLink currentPath={currentPath} search={search} className="site-footer-brand" aria-label="Echelon Institute home">
            <img className="site-footer-logo" src={ECHELON_LOGO_URL} alt="" width={30} height={30} />
            <div><strong>Echelon Institute</strong><p>{usTrade ? "AI-powered exam preparation for the skilled trades." : "AI-powered exam preparation and interactive learning for water and wastewater operators."}</p></div>
          </SiteHomeLink>
          <nav className="site-footer-links" aria-label="Footer navigation">
            {usTrade && <div><strong>{usTrade.name.en}</strong>{usTrade.links.map(link => <Link key={link.href} href={link.href}>{link.label.en}</Link>)}<a href={onUSHost ? "/#find-course" : "/us#find-course"}>Find your course</a></div>}
            {!employer && !usTrade && <div><strong>Explore</strong><Link href={links.states ?? "/us/states"}>Find your state</Link><Link href={links.courses ?? "/us/courses"}>US courses</Link><Link href={links.resources ?? "/us/resources"}>Study resources</Link><Link href={`/us/formulas${context}`}>Formula library</Link></div>}
            <div><strong>{usTrade ? "Country" : "Teams"}</strong>{!usTrade && <><Link href={`/us/teams${context}`}>Team training</Link><Link href="/team/login">Manager sign-in</Link></>}<a href={countryEntry("CA", employer)} referrerPolicy="no-referrer">Canada</a>{!onUSHost && <a href={countryEntry("US", employer)} referrerPolicy="no-referrer">US site</a>}</div>
            <div><strong>{usTrade ? "Support" : "Resources"}</strong>{!usTrade && <><Link href={`/us/jobs${context}`}>Operator jobs</Link><Link href={`/us/blog${context}`}>US blog</Link></>}<Link href={onUSHost ? `/about${context}` : "/about"}>About Echelon</Link><Link href="/refund">Refund policy</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
          </nav>
        </div>
        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} Echelon Institute. All rights reserved.</span>
          <span>{note ?? (usTrade ? "Independent exam preparation. Not affiliated with or endorsed by any licensing agency or exam company." : US_DISCLAIMER)}</span>
        </div>
      </footer>
    );
  }
  const locale = fixedLocale ?? language;
  const trade = tradeMenu?.us ? undefined : tradeMenu?.trade;
  if (trade) {
    const fr = locale === "fr";
    return (
      <footer className="site-footer" lang={fr ? "fr" : undefined}>
        <div className="site-footer-main">
          <SiteHomeLink className="site-footer-brand" aria-label={fr ? "Accueil Echelon Institute" : "Echelon Institute home"}>
            <img className="site-footer-logo" src={ECHELON_LOGO_URL} alt="" width={30} height={30} />
            <div><strong>Echelon Institute</strong><p>{fr ? "Préparation aux examens propulsée par l'IA pour les métiers spécialisés." : "AI-powered exam preparation for the skilled trades."}</p></div>
          </SiteHomeLink>
          <nav className="site-footer-links" aria-label={fr ? "Navigation du pied de page" : "Footer navigation"}>
            <div><strong>{fr ? trade.name.fr : trade.name.en}</strong>{trade.links.map(link => <Link key={link.href} href={link.href}>{fr ? link.label.fr : link.label.en}</Link>)}<Link href={fr ? "/quebec#qc-certificats" : "/#find-course"}>{fr ? "Trouver mon cours" : "Find your course"}</Link></div>
            <div><strong>{fr ? "Aide" : "Support"}</strong><Link href="/about">{fr ? "À propos d'Echelon" : "About Echelon"}</Link><Link href="/refund">{fr ? "Politique de remboursement" : "Refund policy"}</Link><Link href="/privacy">{fr ? "Confidentialité" : "Privacy"}</Link><Link href="/terms">{fr ? "Conditions" : "Terms"}</Link></div>
          </nav>
        </div>
        <div className="site-footer-bottom">
          <span>© {new Date().getFullYear()} Echelon Institute. {fr ? "Tous droits réservés." : "All rights reserved."}</span>
          {note && <span>{note}</span>}
        </div>
      </footer>
    );
  }
  if (locale === "fr") return (
    <footer className="site-footer" lang="fr">
      <div className="site-footer-main">
        <SiteHomeLink className="site-footer-brand" aria-label="Accueil Echelon Institute">
          <img className="site-footer-logo" src={ECHELON_LOGO_URL} alt="" width={30} height={30} />
          <div><strong>Echelon Institute</strong><p>Préparation aux examens propulsée par l'IA, apprentissage interactif et formation continue pour les métiers spécialisés, à commencer par l'eau potable et les eaux usées.</p></div>
        </SiteHomeLink>
        <nav className="site-footer-links" aria-label="Navigation du pied de page">
          {!employer && <div><strong>Explorer</strong><Link href="/quebec#qc-certificats">Trouver mon cours</Link><Link href="/continuing-education">Formation continue</Link><Link href="/guides">Guides d'étude</Link><Link href="/formulas">Formules</Link></div>}
          <div><strong>Équipes</strong><Link href="/teams">Formation d'équipe</Link><Link href="/municipal-solutions">Solutions municipales</Link><Link href="/partnerships">Partenariats</Link><Link href="/jobs">Emplois</Link></div>
          <div><strong>Aide</strong><Link href="/about">À propos d'Echelon</Link><Link href="/refund">Politique de remboursement</Link><Link href="/privacy">Confidentialité</Link><Link href="/terms">Conditions</Link></div>
        </nav>
      </div>
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} Echelon Institute. Tous droits réservés.</span>
        {note && <span>{note}</span>}
      </div>
    </footer>
  );
  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        <SiteHomeLink className="site-footer-brand" aria-label="Echelon Institute home">
          <img className="site-footer-logo" src={ECHELON_LOGO_URL} alt="" width={30} height={30} />
          <div><strong>Echelon Institute</strong><p>AI-powered exam preparation, interactive learning and continuing education for the skilled-trades workforce, starting with water and wastewater.</p></div>
        </SiteHomeLink>
        <nav className="site-footer-links" aria-label="Footer navigation">
          {!employer && <div><strong>Explore</strong><Link href="/#find-course">Find your course</Link><Link href="/continuing-education">Continuing education</Link><Link href="/guides">Study guides</Link><Link href="/formulas">Formula library</Link></div>}
          <div><strong>Teams</strong><Link href="/teams">Team training</Link><Link href="/municipal-solutions">Municipal solutions</Link><Link href="/partnerships">Partnerships</Link><Link href="/jobs">Jobs</Link></div>
          <div><strong>Support</strong><Link href="/about">About Echelon</Link><Link href="/refund">Refund policy</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></div>
        </nav>
      </div>
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} Echelon Institute. All rights reserved.</span>
        {note && <span>{note}</span>}
      </div>
    </footer>
  );
}
