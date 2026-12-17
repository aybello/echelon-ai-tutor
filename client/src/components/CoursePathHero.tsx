import type { ReactNode } from "react";
import { useT } from "@/lib/siteLanguage";

export default function CoursePathHero({ children }: { children?: ReactNode }) {
  const t = useT();
  return (
    <div className="course-path-hero">
      <span className="homepage-kicker">{t("Exam prep for skilled trades", "Préparation aux examens des métiers")}</span>
      <h1 id="homepage-hero-title" className="landing-hero-reveal landing-hero-reveal-1">
        {t("See how it works.", "Comprenez le métier.")} <span>{t("Master the exam.", "Préparez l’examen.")}</span>
      </h1>
      <p className="course-path-intro landing-hero-reveal landing-hero-reveal-2">
        {t("Explore equipment in 3D, practise exam questions and get step-by-step help from your AI Tutor.", "Explorez l’équipement en 3D, exercez-vous avec des questions d’examen et obtenez de l’aide étape par étape du Tuteur IA.")}
      </p>
      {children}
    </div>
  );
}
