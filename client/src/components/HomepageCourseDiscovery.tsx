import { inventoryDate } from "@shared/operatorInventory";
import { FinderInventory } from "@/hooks/useOperatorInventory";
import { useContext, useId, type KeyboardEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { useLocation, useSearch } from "wouter";
import type { ExamFamily } from "@shared/courseRegistry";
import { TRADES, US_TRADES, type Trade } from "@shared/trades";
import { TRADE_ICONS } from "@/lib/tradeIcons";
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

/** One card for each trade. Each country lists only the trades it has a course for. */
function TradePaths({ trades }: { trades: readonly Trade[] }) {
  const t = useT();
  return (
    <div className="homepage-course-discovery__paths">
      {trades.map(trade => {
        const Icon = TRADE_ICONS[trade.id];
        const label = <div><strong>{t(trade.name.en, trade.name.fr)}</strong>
          <span>{t(trade.detail.en, trade.detail.fr)}</span>
        </div>;
        // Water's course finder is already open just below.
        return trade.id === "water"
          ? <div key={trade.id} className="homepage-course-discovery__water"><Icon size={22} aria-hidden="true" />{label}</div>
          : <a key={trade.id} className="homepage-course-discovery__trade" href={trade.start}>
            <Icon size={22} aria-hidden="true" />{label}<ArrowUpRight size={16} aria-hidden="true" />
          </a>;
      })}
    </div>
  );
}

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
        <TradePaths trades={TRADES} />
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
        <TradePaths trades={US_TRADES} />
        <p className="homepage-course-discovery__intro">{t("Choose where you write your operator exam, your system and your level.", "Choisissez où vous passez votre examen, votre domaine et votre niveau.")}</p>
        {country === "us" && <CourseFinder country="us" />}
      </div>

      <div className="homepage-course-discovery__team">
        <a href={country === "us" ? "/us/teams" : "/teams"}>{t("Training a team?", "Vous formez une équipe?")}</a>
      </div>
    </div>
  );
}
