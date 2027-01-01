// The formula sheet screen used by every electrician course. Each course supplies its own formulas and wording.
// The worked steps are stored as arithmetic, so each course's test can recompute every one.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Search, type LucideIcon } from "lucide-react";
import { Link } from "wouter";
import SiteNav from "@/components/SiteNav";
import { useT } from "@/lib/siteLanguage";

// ── TYPES ────────────────────────────────────────────────────────────────────
export interface WorkedStep {
  find: string;
  /** Arithmetic only, so the test can evaluate it. */
  work: string;
  result: string;
  /** True when the result shown is rounded. */
  rounded?: boolean;
}
export interface ElectricianFormula {
  name: string;
  formula: string;
  variables: { sym: string; desc: string }[];
  when: string;
  example: { problem: string; steps: WorkedStep[]; answer: string };
  mistake: string;
  /** Names of the matching entries on the sheet handed out in the exam. Empty means the learner has to remember it. */
  official?: string[];
  /** Where the rule or table value is in the code book, when the course may name it. */
  lookUp?: string;
  /** Where the printed wording on the official sheet can mislead. */
  trap?: string;
}
export interface ElectricianFormulaCategory {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  bg: string;
  formulas: ElectricianFormula[];
}

export type SheetFilter = "all" | "supplied" | "remember";

const isSupplied = (formula: ElectricianFormula) => Boolean(formula.official?.length);

/** Lower-case text and drop spaces so "E=I×R", "e = i x r" and "kva" all match. */
const searchable = (text: string) => text.toLowerCase().replace(/[×*]/g, "x").replace(/\s+/g, "");

export function filterFormulas(categories: readonly ElectricianFormulaCategory[], search: string, sheet: SheetFilter, categoryId: string | null) {
  const query = searchable(search);
  return categories
    .filter(category => !categoryId || category.id === categoryId)
    .map(category => ({
      ...category,
      formulas: category.formulas.filter(formula => {
        if (sheet !== "all" && isSupplied(formula) !== (sheet === "supplied")) return false;
        if (!query) return true;
        return [
          category.label, formula.name, formula.formula, formula.when, formula.mistake, formula.trap ?? "",
          ...(formula.official ?? []), formula.lookUp ?? "", ...formula.variables.map(variable => `${variable.sym} ${variable.desc}`),
        ].some(text => searchable(text).includes(query));
      }),
    }))
    .filter(category => category.formulas.length > 0);
}

const stepText = (step: WorkedStep) => `${step.find} = ${step.work} ${step.rounded ? "≈" : "="} ${step.result}`;

type Props = {
  categories: readonly ElectricianFormulaCategory[];
  path: string;
  practice: { href: string; label: string };
  mock: { href: string; label: string };
  title: string;
  intro: string;
  /** What to know about the exam's own reference, shown above the search. */
  notice: ReactNode;
  /** What the sheet is not. Shown last. */
  limits: string;
};

// ── RENDER ────────────────────────────────────────────────────────────────────
export default function ElectricianFormulaSheet({ categories, path, practice, mock, title, intro, notice, limits }: Props) {
  const t = useT();
  const [search, setSearch] = useState("");
  const [sheet, setSheet] = useState<SheetFilter>("all");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  const searchBox = useRef<HTMLInputElement>(null);

  // The page loads after the browser has looked for the anchor, so a link to a group has to be followed here.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (categories.some(category => category.id === id)) document.getElementById(id)?.scrollIntoView();
  }, []);

  const filtered = filterFormulas(categories, search, sheet, activeCategory);
  const shown = filtered.reduce((sum, category) => sum + category.formulas.length, 0);
  const all = categories.flatMap(category => category.formulas);
  const suppliedCount = all.filter(isSupplied).length;
  const sheetOptions: { value: SheetFilter; label: string }[] = [
    { value: "all", label: t(`All ${all.length}`, `Toutes (${all.length})`) },
    { value: "supplied", label: t(`Given in the exam (${suppliedCount})`, `Fournies à l'examen (${suppliedCount})`) },
    { value: "remember", label: t(`Remember these (${all.length - suppliedCount})`, `À retenir (${all.length - suppliedCount})`) },
  ];
  // Some exams hand out no sheet. Then every formula is one to know, so the filter and the badges would say nothing.
  const hasSheet = suppliedCount > 0;
  const clearFilters = () => { setSearch(""); setSheet("all"); setActiveCategory(null); searchBox.current?.focus(); };

  const chip = (active: boolean, color = "#1757B8", bg = "#EFF6FF") => ({
    display: "inline-flex", alignItems: "center", gap: 6, minHeight: 44,
    padding: "6px 14px", borderRadius: 20, fontSize: 14, cursor: "pointer",
    border: `1.5px solid ${active ? color : "#CBD5E1"}`,
    background: active ? bg : "#fff", color: active ? color : "#475569", fontWeight: active ? 700 : 500,
  });
  const headerLink = {
    display: "inline-flex", alignItems: "center", minHeight: 44, padding: "4px 16px", borderRadius: 20,
    background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.45)", color: "#fff", fontSize: 14,
    textDecoration: "none",
  };

  return (
    <div className="legacy-formula-page electrician-formulas" style={{ minHeight: "100vh", background: "#F8FAFC", fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        .electrician-formulas a:focus-visible, .electrician-formulas button:focus-visible, .electrician-formulas input:focus-visible {
          outline: 3px solid #1757B8; outline-offset: 2px;
        }
        .electrician-formulas .electrician-formulas-hero a:focus-visible { outline-color: #fff; }
        .electrician-formulas-card { padding: 20px 24px; }
        .electrician-formulas-sheet { padding: 20px 24px; }
        @media (max-width: 640px) {
          .electrician-formulas-hero { padding: 28px 16px !important; }
          .electrician-formulas-card, .electrician-formulas-sheet { padding: 16px; }
        }
      `}</style>

      <SiteNav currentPath={path} />

      {/* Header */}
      <div className="electrician-formulas-hero" style={{
        background: "linear-gradient(135deg, #1D4ED8 0%, #0369A1 60%, #1757B8 100%)",
        padding: "48px 24px 40px", color: "#fff",
      }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <Link href={practice.href} style={headerLink}>← {practice.label}</Link>
            <Link href={mock.href} style={headerLink}>{mock.label} →</Link>
          </div>
          <h1 style={{ fontSize: "clamp(24px, 5vw, 36px)", fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>
            {title}
          </h1>
          <p style={{ fontSize: 16, marginTop: 8, marginBottom: 0 }}>
            {intro}
          </p>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "32px 16px 64px" }}>

        {notice}

        {/* Search */}
        <label htmlFor="electrician-formula-search" style={{ display: "block", fontSize: 14, fontWeight: 600, color: "#1E293B", marginBottom: 8 }}>
          {t("Search formulas, symbols or topics", "Chercher une formule, un symbole ou un sujet (en anglais)")}
        </label>
        <input
          id="electrician-formula-search"
          ref={searchBox}
          type="search"
          value={search}
          onChange={event => setSearch(event.target.value)}
          style={{
            width: "100%", minHeight: 48, padding: "12px 16px", borderRadius: 10, border: "1.5px solid #CBD5E1",
            fontSize: 16, boxSizing: "border-box", marginBottom: 16, fontFamily: "inherit", background: "#fff",
          }}
        />

        {/* Given in the exam or not */}
        {hasSheet && <div role="group" aria-label={t("Show by exam sheet", "Filtrer selon la feuille d'examen")} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          {sheetOptions.map(option => (
            <button key={option.value} type="button" aria-pressed={sheet === option.value}
              onClick={() => setSheet(option.value)} style={chip(sheet === option.value)}>{option.label}</button>
          ))}
        </div>}

        {/* Group filter chips */}
        <div role="group" aria-label={t("Show by topic", "Filtrer par sujet")} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
          <button type="button" aria-pressed={activeCategory === null} onClick={() => setActiveCategory(null)}
            style={chip(activeCategory === null)}>{t("All topics", "Tous les sujets")}</button>
          {categories.map(category => {
            const active = activeCategory === category.id;
            return (
              <button key={category.id} type="button" lang="en" aria-pressed={active}
                onClick={() => setActiveCategory(active ? null : category.id)}
                style={chip(active, category.color, category.bg)}>
                <category.icon aria-hidden="true" size={16} />{category.label}
              </button>
            );
          })}
        </div>
        <p role="status" style={{ margin: "0 0 28px", fontSize: 14, color: "#475569" }}>
          {t(`Showing ${shown} of ${all.length} formulas`, `${shown} formules affichées sur ${all.length}`)}
        </p>

        {/* Formula groups */}
        {filtered.map(category => (
          <section key={category.id} id={category.id} aria-labelledby={`${category.id}-heading`} lang="en" style={{ marginBottom: 40, scrollMarginTop: 80 }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 10, marginBottom: 16,
              paddingBottom: 10, borderBottom: `2px solid ${category.color}22`,
            }}>
              <category.icon aria-hidden="true" size={22} color={category.color} style={{ flexShrink: 0 }} />
              <h2 id={`${category.id}-heading`} style={{ margin: 0, fontSize: 20, fontWeight: 700, color: category.color }}>{category.label}</h2>
              <span style={{
                marginLeft: "auto", fontSize: 13, color: category.color, background: category.bg, whiteSpace: "nowrap",
                padding: "2px 10px", borderRadius: 12, border: `1px solid ${category.color}33`,
              }}>{category.formulas.length} formula{category.formulas.length !== 1 ? "s" : ""}</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {category.formulas.map(formula => {
                const supplied = isSupplied(formula);
                return (
                  <article key={formula.name} className="electrician-formulas-card" style={{
                    background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
                  }}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                      <h3 style={{ margin: 0, fontWeight: 700, fontSize: 17, color: "#1E293B" }}>{formula.name}</h3>
                      {hasSheet && <span style={{
                        fontSize: 13, fontWeight: 700, padding: "2px 10px", borderRadius: 12,
                        border: `1px ${supplied ? "solid #86EFAC" : "dashed #B45309"}`,
                        background: supplied ? "#F0FDF4" : "#FFFBEB", color: supplied ? "#166534" : "#92400E",
                      }}>{supplied ? "Given in the exam" : "Remember this one"}</span>}
                    </div>
                    <div style={{
                      background: category.bg, border: `1px solid ${category.color}33`, borderRadius: 8, padding: "10px 14px",
                      marginBottom: 12, fontFamily: "'IBM Plex Mono', monospace", fontSize: 16, lineHeight: 1.5, color: category.color, fontWeight: 600,
                      overflowWrap: "anywhere",
                    }}>{formula.formula}</div>
                    {supplied && (
                      <div style={{ fontSize: 13, color: "#475569", marginBottom: 12 }}>
                        On the official sheet: {formula.official?.join("; ")}
                      </div>
                    )}
                    {formula.lookUp && (
                      <div style={{ fontSize: 14, color: "#475569", marginBottom: 12 }}>
                        <strong style={{ color: "#1E293B" }}>Look it up:</strong> {formula.lookUp}
                      </div>
                    )}

                    <ul style={{ listStyle: "none", margin: "0 0 12px", padding: 0 }}>
                      {formula.variables.map(variable => (
                        <li key={variable.sym} style={{ fontSize: 14, lineHeight: 1.5, color: "#475569", marginBottom: 3 }}>
                          <span style={{ fontWeight: 600, color: "#1E293B", fontFamily: "'IBM Plex Mono', monospace" }}>{variable.sym}</span>
                          {": "}{variable.desc}
                        </li>
                      ))}
                    </ul>

                    <p style={{ fontSize: 14, lineHeight: 1.55, color: "#334155", margin: "0 0 12px" }}>
                      <strong>Use it when:</strong> {formula.when}
                    </p>

                    {formula.trap && (
                      <p style={{
                        fontSize: 14, lineHeight: 1.55, color: "#92400E", background: "#FFFBEB", margin: "0 0 12px",
                        borderRadius: 6, padding: "10px 12px", borderLeft: "3px solid #B45309",
                      }}>
                        <strong>Trap on the official sheet:</strong> {formula.trap}
                      </p>
                    )}

                    <div style={{
                      background: "#F8FAFC", borderRadius: 8, padding: "12px 14px", marginBottom: 12, border: "1px solid #E2E8F0",
                    }}>
                      <h4 style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700, color: "#475569" }}>Worked example</h4>
                      <p style={{ fontSize: 14, lineHeight: 1.55, color: "#334155", margin: "0 0 6px" }}>{formula.example.problem}</p>
                      <ol style={{ listStyle: "none", margin: "0 0 6px", padding: 0 }}>
                        {formula.example.steps.map(step => (
                          <li key={step.find} style={{
                            fontSize: 14, lineHeight: 1.55, color: "#475569", fontFamily: "'IBM Plex Mono', monospace", overflowWrap: "anywhere",
                          }}>{stepText(step)}</li>
                        ))}
                      </ol>
                      <p style={{ fontSize: 15, fontWeight: 700, color: "#166534", margin: 0 }}>Answer: {formula.example.answer}</p>
                    </div>

                    <p style={{
                      fontSize: 14, lineHeight: 1.55, color: "#0C4A6E", background: "#F0F9FF", margin: 0,
                      borderRadius: 6, padding: "10px 12px", borderLeft: "3px solid #0369A1",
                    }}>
                      <strong>Common mistake:</strong> {formula.mistake}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 20px", color: "#475569" }}>
            <Search aria-hidden="true" size={32} style={{ margin: "0 auto 12px" }} />
            <p style={{ fontSize: 16, margin: "0 0 16px" }}>
              {t("No formulas match. Try a shorter word or clear the filters.", "Aucune formule trouvée. Essayez un mot plus court ou effacez les filtres.")}
            </p>
            <button type="button" onClick={clearFilters} style={chip(true)}>{t("Clear filters", "Effacer les filtres")}</button>
          </div>
        )}

        <p lang="en" style={{ fontSize: 14, lineHeight: 1.55, color: "#475569", margin: 0, borderTop: "1px solid #D9E3EF", paddingTop: 20 }}>
          {limits}
        </p>
      </div>
    </div>
  );
}
