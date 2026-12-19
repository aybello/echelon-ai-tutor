import { ArrowRight } from "lucide-react";
import { Link, useSearch } from "wouter";
import { useT } from "@/lib/siteLanguage";
import { blogNavigation } from "@/lib/blogNavigation";
import SiteFooter from "@/components/SiteFooter";

export function useBlogNavigation(tags?: string | null) {
  const search = useSearch();
  return blogNavigation(typeof window === "undefined" ? undefined : window.location.hostname, search, tags);
}

type Navigation = ReturnType<typeof blogNavigation>;

export function BlogNextStep({ nav }: { nav: Navigation }) {
  const t = useT();
  const label = nav.employer ? t("Explore team training", "Formation d’équipe")
    : nav.state ? t(`Explore ${nav.state.name} exams`, `Examens · ${nav.state.name}`)
    : nav.us ? t("Find a US course", "Trouver un cours aux États-Unis")
    : t("Find your course", "Voir les cours du Québec");
  const href = nav.employer ? nav.teams : nav.us ? nav.courses : t(nav.courses, "/quebec#qc-certificats");
  return <section className="journal-next">
    <div>
      <h2>{nav.employer ? t("Preparing a team for certification?", "Votre équipe prépare un examen?") : t(nav.us ? "Ready to practice?" : "Ready to practise?", "Prêt à vous exercer?")}</h2>
      <p>{nav.employer
        ? t("Plan training around your operators’ roles and certification goals.", "Planifiez la formation selon les rôles et les objectifs de vos opérateurs.")
        : nav.us
          ? t("Check the local exam name and grade before you choose a course.", "Vérifiez le nom et le niveau de votre examen local avant de choisir un cours.")
          : t("Choose your province and exam to try free practice questions.", "Choisissez votre examen pour essayer des questions gratuites.")}</p>
    </div>
    <a href={href}>{label}<ArrowRight size={18} aria-hidden /></a>
  </section>;
}

export function BlogFooter({ nav }: { nav: Navigation }) {
  const t = useT();
  if (!nav.usSite) return <SiteFooter />;
  return <footer className="journal-footer">
    <Link href="/">© {new Date().getFullYear()} Echelon Institute</Link>
    <nav aria-label={t("Footer navigation", "Navigation du pied de page")}>
      <Link href={`/us/courses${nav.context}`}>{t("US courses", "Cours américains")}</Link>
      <Link href={`/us/resources${nav.context}`}>{t("Study resources", "Ressources d’étude")}</Link>
      <Link href="/us/teams">{t("Team training", "Formation d’équipe")}</Link>
      <Link href="/privacy">{t("Privacy", "Confidentialité")}</Link>
      <Link href="/terms">{t("Terms", "Conditions")}</Link>
    </nav>
  </footer>;
}
