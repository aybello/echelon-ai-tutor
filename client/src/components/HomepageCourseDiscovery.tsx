import { useId, type KeyboardEvent } from "react";
import { useLocation, useSearch } from "wouter";
import type { ExamFamily } from "@shared/courseRegistry";
import CourseFinder from "./CourseFinder";
import { useT } from "@/lib/siteLanguage";
import "./HomepageCourseDiscovery.css";

export type HomepageCourseDiscoveryProps = {
  defaultCountry?: Country;
  initialProvince?: string | null;
  onProvinceSelected?: (province: string) => void;
  onCourseSelected?: (selection: { courseKey: string; examFamily: ExamFamily }) => void;
};

const COUNTRIES = [
  { id: "canada", label: "Canada" },
  { id: "us", label: "United States" },
] as const;

type Country = (typeof COUNTRIES)[number]["id"];

export default function HomepageCourseDiscovery({
  defaultCountry = "canada",
  initialProvince,
  onProvinceSelected,
  onCourseSelected,
}: HomepageCourseDiscoveryProps) {
  const id = useId();
  const t = useT();
  const [location, navigate] = useLocation();
  const search = useSearch();
  const requestedCountry = new URLSearchParams(search).get("finderCountry");
  const country: Country = requestedCountry === "canada" || requestedCountry === "us" ? requestedCountry : defaultCountry;
  const setCountry = (nextCountry: Country) => {
    if (nextCountry === country) return;
    const next = new URLSearchParams(search);
    next.set("finderCountry", nextCountry);
    navigate(`${location.split("?")[0]}?${next}`);
  };

  const handleCountryKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const index = COUNTRIES.findIndex(item => item.id === country);
    let nextIndex: number;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % COUNTRIES.length;
        break;
      case "ArrowLeft":
        nextIndex = (index + COUNTRIES.length - 1) % COUNTRIES.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = COUNTRIES.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    setCountry(COUNTRIES[nextIndex].id);
    event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus();
  };

  return (
    <div className="homepage-course-discovery">
      <h2 className="homepage-course-discovery__title">{t("Find your course", "Trouvez votre cours")}</h2>
      <p className="homepage-course-discovery__intro">{country === "canada" ? t("Choose where you write your exam. Our 35 standard Ontario and WPI course banks each include 1,000+ practice questions. Other course totals vary.", "Choisissez où vous passez votre examen. Nos 35 banques de cours de l'Ontario et WPI comptent chacune plus de 1 000 questions (en anglais). Au Québec, les cours sont en français. Les totaux varient selon le cours.") : t("Choose where you write your exam, your system and your level.", "Choisissez où vous passez votre examen, votre domaine et votre niveau.")}</p>
      <div
        className="homepage-course-discovery__countries"
        role="tablist"
        aria-label={t("Exam country", "Pays de l'examen")}
        onKeyDown={handleCountryKeyDown}
      >
        {COUNTRIES.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`${id}-${item.id}-tab`}
            aria-controls={`${id}-${item.id}-panel`}
            aria-selected={country === item.id}
            tabIndex={country === item.id ? 0 : -1}
            onClick={() => setCountry(item.id)}
          >
            {item.id === "us" ? t("United States", "États-Unis") : item.label}
          </button>
        ))}
      </div>

      {/* Selections live in separate URL keys, so switching never discards either path. */}
      <div
        className="homepage-course-discovery__panel"
        role="tabpanel"
        id={`${id}-canada-panel`}
        aria-labelledby={`${id}-canada-tab`}
        hidden={country !== "canada"}
        tabIndex={0}
      >
        {country === "canada" && <CourseFinder initialProvince={initialProvince} onProvinceSelected={onProvinceSelected} onCourseSelected={onCourseSelected} />}
        <div className="homepage-course-discovery__trade">
          <div><strong>{t("Ontario 429A / Red Seal Machinist", "Machiniste 429A / Sceau rouge (Ontario)")}</strong><p>{t("Eight lessons, 115 practice questions and a separate 135-question, four-hour mock.", "Huit leçons, 115 questions de pratique et un examen blanc distinct de 135 questions, en quatre heures. En anglais.")}</p></div>
          <a href="/machinist-429a">{t("Free machinist course", "Cours de machiniste gratuit")} <span aria-hidden="true">→</span></a>
        </div>
        <div className="homepage-course-discovery__trade">
          <div>
            <strong>{t("Ontario 309A electrician", "Électricien 309A (Ontario)")}</strong>
            <p>{t("A different trade? Explore free practice and mock exams.", "Un autre métier? Découvrez la pratique et les examens blancs gratuits. En anglais.")}</p>
          </div>
          <a href="/electrician-309a">{t("Free 309A practice & mock exams", "Pratique et examens blancs 309A gratuits")} <span aria-hidden="true">→</span></a>
        </div>
      </div>

      <div
        className="homepage-course-discovery__panel homepage-course-discovery__us"
        role="tabpanel"
        id={`${id}-us-panel`}
        aria-labelledby={`${id}-us-tab`}
        hidden={country !== "us"}
        tabIndex={0}
      >
        {country === "us" && <CourseFinder country="us" />}
      </div>

      <div className="homepage-course-discovery__team">
        <a href={country === "us" ? "/us/teams" : "/teams"}>{t("Training a team?", "Vous formez une équipe?")}</a>
      </div>
    </div>
  );
}
