import { ArrowDown, ArrowUpRight, Activity, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { useT } from "@/lib/siteLanguage";
import { scenarioUrl, scenarios } from "./scenarios";
import { getCeuCourseByKey } from "@shared/ceuCourses";

export default function AcademyHero({ browse }: { browse: () => void }) {
  const t = useT();
  return (
    <header className="academy-hero">
      <img
        src={getCeuCourseByKey("ceu-basic-math")?.cover?.src}
        className="academy-panorama"
        fetchPriority="high"
        alt=""
      />
      <div className="academy-bound">
        <div>
          <p className="academy-overline">
            {t("Continuing education", "Formation continue")}
          </p>
          <h1>{t("Operator Academy", "Académie des opérateurs")}</h1>
          <p className="academy-lead">
            {t(
              "Build water and wastewater skills with self-paced courses, interactive equipment and decisions from the plant floor.",
              "Développez vos compétences en eau potable et eaux usées avec des cours à votre rythme, des modèles interactifs et des mises en situation en anglais."
            )}
          </p>
          <button onClick={browse}>
            {t("Browse courses", "Parcourir les cours")}
            <ArrowDown size={17} />
          </button>
        </div>
        <Link className="academy-signal" href={scenarioUrl(scenarios[0])}>
          <span className="academy-overline">
            <Activity size={16} /> {t("Practice scenario", "Mise en situation")}
          </span>
          <strong>
            {t("Filter 2 · Rising turbidity", "Filtre 2 · Turbidité en hausse")}
          </strong>
          <div className="academy-trend">
            <span>
              0.18 <small>NTU</small>
            </span>
            <svg viewBox="0 0 162 40" aria-hidden="true">
              <path
                d="M4 34H158M4 20H158M4 6H158"
                stroke="currentColor"
                opacity=".2"
                strokeDasharray="3 4"
              />
              <path
                d="M4 34L20 32 34 33 46 30 60 26 73 27 85 22 99 21 111 15 124 17 139 11 158 5"
                stroke="currentColor"
                fill="none"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <circle cx="4" cy="34" r="3.5" fill="currentColor" />
              <circle cx="158" cy="5" r="4" fill="currentColor" />
            </svg>
            <span>
              0.31 <small>NTU</small>
            </span>
          </div>
          <span>
            {t(
              "20 minutes later. What do you check first?",
              "20 minutes plus tard. Que vérifier en premier?"
            )}
          </span>
          <b>
            {t("Try the scenario", "Essayer le scénario")}
            <ArrowUpRight size={17} />
          </b>
        </Link>
      </div>
      <div className="academy-policy">
        <div className="academy-bound">
          <ShieldCheck size={17} />
          <p>
            <strong>
              {t("Non-credit pilot", "Projet pilote sans crédits")}
            </strong>{" "}
            ·{" "}
            {t(
              "No approved CEUs, accreditation or regulatory recognition are awarded.",
              "Aucune UEC approuvée, accréditation ou reconnaissance réglementaire n’est accordée."
            )}
          </p>
        </div>
      </div>
    </header>
  );
}
