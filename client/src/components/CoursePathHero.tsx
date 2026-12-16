import type { ReactNode } from "react";
import { useT } from "@/lib/siteLanguage";

/** Homepage positioning while retaining the existing course-finder entry point. */
export default function CoursePathHero({ children }: { children?: ReactNode }) {
  const t = useT();
  return (
    <div className="course-path-hero">
      <span className="homepage-kicker">{t("AI-powered exam prep for skilled trades", "Préparation aux examens des métiers propulsée par l'IA")}</span>
      <h1 id="homepage-hero-title" className="landing-hero-reveal landing-hero-reveal-1">
        {t("Learn the material.", "Apprenez la matière.")} <span>{t("Build skills that last.", "Développez des compétences durables.")}</span>
      </h1>
      <p className="course-path-intro landing-hero-reveal landing-hero-reveal-2">
        {t("AI-powered exam prep, interactive learning and continuing education for the skilled-trades workforce. Start with water and wastewater courses in Canada and the United States.", "Préparation aux examens propulsée par l'IA, apprentissage interactif et formation continue pour les métiers spécialisés. Commencez avec nos cours en eau potable et en eaux usées au Canada et aux États-Unis, dont des cours en français pour le Québec.")}
      </p>
      {children}
    </div>
  );
}
