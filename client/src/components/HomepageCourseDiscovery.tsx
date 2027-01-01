import { inventoryDate } from "@shared/operatorInventory";
import { FinderInventory } from "@/hooks/useOperatorInventory";
import { useContext, useId, type KeyboardEvent } from "react";
import { ArrowUpRight, Cog, Droplets, Zap } from "lucide-react";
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
  const inventory = useContext(FinderInventory);
  const format = (value: number) => value.toLocaleString(t("en-CA", "fr-CA"));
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

      <p className="homepage-course-discovery__inventory">
        <strong>{format(inventory.questions)} {t("operator practice questions", "questions de pratique pour les opérateurs")}</strong>
        <span>{format(inventory.canada)} {t("for Canada", "pour le Canada")} · {format(inventory.us)} {t("for the US", "pour les États-Unis")}</span>
        {!inventory.live && <small>{t(`As of ${inventoryDate("en")}`, `Au ${inventoryDate("fr")}`)}</small>}
      </p>

      {/* Selections live in separate URL keys, so switching never discards either path. */}
      <div
        className="homepage-course-discovery__panel"
        role="tabpanel"
        id={`${id}-canada-panel`}
        aria-labelledby={`${id}-canada-tab`}
        hidden={country !== "canada"}
        tabIndex={0}
      >
        <div className="homepage-course-discovery__paths">
          <div className="homepage-course-discovery__water">
            <Droplets size={22} aria-hidden="true" />
            <div><strong>{t("Water & wastewater", "Eau potable et eaux usées")}</strong>
              <span>{t("Find an operator course below", "Choisissez un cours ci-dessous")}</span>
            </div>
          </div>
          <a className="homepage-course-discovery__trade" href="/electrician-309a">
            <Zap size={21} aria-hidden="true" />
            <div><strong>{t("Electrician", "Électricien")}</strong>
              <span>{t("Ontario 309A · Red Seal", "Ontario 309A · Sceau rouge (anglais)")}</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
          <a className="homepage-course-discovery__trade" href="/machinist-429a">
            <Cog size={22} aria-hidden="true" />
            <div><strong>{t("Machinist", "Machiniste")}</strong>
              <span>{t("Ontario 429A · Free", "Ontario 429A · Gratuit (anglais)")}</span>
            </div>
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>
        {country === "canada" && <CourseFinder initialProvince={initialProvince} onProvinceSelected={onProvinceSelected} onCourseSelected={onCourseSelected} />}
      </div>

      <div
        className="homepage-course-discovery__panel homepage-course-discovery__us"
        role="tabpanel"
        id={`${id}-us-panel`}
        aria-labelledby={`${id}-us-tab`}
        hidden={country !== "us"}
        tabIndex={0}
      >
        <p className="homepage-course-discovery__intro">{t("Choose where you write your operator exam, your system and your level.", "Choisissez où vous passez votre examen, votre domaine et votre niveau.")}</p>
        {country === "us" && <CourseFinder country="us" />}
      </div>

      <div className="homepage-course-discovery__team">
        <a href={country === "us" ? "/us/teams" : "/teams"}>{t("Training a team?", "Vous formez une équipe?")}</a>
      </div>
    </div>
  );
}
