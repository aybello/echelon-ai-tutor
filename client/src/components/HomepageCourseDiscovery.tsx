import { useId, type KeyboardEvent } from "react";
import { useLocation, useSearch } from "wouter";
import type { ExamFamily } from "@shared/courseRegistry";
import CourseFinder from "./CourseFinder";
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
      <h2 className="homepage-course-discovery__title">Find your course</h2>
      <p className="homepage-course-discovery__intro">{country === "canada" ? "Choose where you write your exam. Our 35 standard Ontario and WPI course banks each include 1,000+ practice questions. Other course totals vary." : "Choose where you write your exam, your system and your level."}</p>
      <div
        className="homepage-course-discovery__countries"
        role="tablist"
        aria-label="Exam country"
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
            {item.label}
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
          <div><strong>Ontario 429A / Red Seal Machinist</strong><p>Eight lessons, 115 practice questions and a separate 135-question, four-hour mock.</p></div>
          <a href="/machinist-429a">Free machinist course <span aria-hidden="true">→</span></a>
        </div>
        <div className="homepage-course-discovery__trade">
          <div>
            <strong>Ontario 309A electrician</strong>
            <p>A different trade? Explore free practice and mock exams.</p>
          </div>
          <a href="/electrician-309a">Free 309A practice &amp; mock exams <span aria-hidden="true">→</span></a>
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
        <a href={country === "us" ? "/us/teams" : "/teams"}>Training a team?</a>
      </div>
    </div>
  );
}
