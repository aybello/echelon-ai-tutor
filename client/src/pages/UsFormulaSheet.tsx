// ECHELON AI TUTOR — US state formula sheet (generic, data-driven)
// One page serves every US state practice bank; formula content is chosen by the
// bank's stream from shared/usFormulaSheets. US customary units. Mirrors the
// Ontario formula-sheet UI for visual consistency.
import { useState } from "react";
import { Link, useParams, useSearch } from "wouter";
import { getFormulaStudyLinks } from "@/lib/courseNavigation";
import { usePageMeta } from "@/hooks/usePageMeta";
import SiteNav from "@/components/SiteNav";
import { getCourseByKey, type CourseEntry } from "@shared/courseRegistry";
import { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { getUsFormulaCategories, type UsFormulaCategory } from "@shared/usFormulaSheets";
import { getStateByCode } from "@shared/usExamRouting";
import { readUSStudyContext } from "@shared/usStudyContext";
import { localStudyLesson, wastewaterLesson } from "@/lib/usWastewaterLesson";

type StudyLinks = ReturnType<typeof getFormulaStudyLinks>;

// Shared WPI pages serve two streams. Only select US formulas after the
// registered sheet, original course and local program all agree.
export function useWastewaterReference(path: string) {
  const search = useSearch();
  const study = getFormulaStudyLinks(path, search);
  const { course } = study;
  const params = new URLSearchParams(search);
  const state = getStateByCode(readUSStudyContext(search).state?.code);
  const lesson = wastewaterLesson(state, course);
  if (!course || !state || lesson?.kind !== "wpi" || params.has("province") ||
      params.getAll("state").length !== 1 || params.getAll("country").length !== 1) return { study };
  const href = path + "?" + new URLSearchParams({ country: "US", state: state.code, course: course.courseKey });
  if (params.get("units") === "metric") return { study, usHref: href };
  return {
    study,
    reference: <UsFormulaReference key={course.courseKey} course={course} study={study} path={path}
      stateName={state.name} lessonHref={lesson.href} sharedHref={href + "&units=metric"} />,
  };
}

export default function UsFormulaSheet() {
  const { courseKey = "" } = useParams<{ courseKey: string }>();
  const search = useSearch();
  const study = getFormulaStudyLinks(`/us/formula/${courseKey}`, search);
  const bank = statePracticeBank(courseKey);
  const course = getCourseByKey(courseKey);

  usePageMeta({
    title: bank ? `${course?.displayName ?? bank.label} Formula Sheet — Echelon Institute` : "Formula Sheet",
    description: bank
      ? `US customary formula reference for the ${bank.stateName} ${bank.track.replace(/-/g, " ")} operator practice bank. Practice material, not an official exam document.`
      : "Formula sheet.",
    path: `/us/formula/${courseKey}`,
    noindex: true,
  });

  if (!bank || !course?.isActive) {
    return (
      <div style={{ minHeight: "100vh", background: "#F8FAFC" }}>
        <SiteNav currentPath={`/us/formula/${courseKey}`} />
        <main style={{ maxWidth: 720, margin: "0 auto", padding: "64px 16px" }}>
          <h1 style={{ fontFamily: "'Sora', sans-serif" }}>Formula sheet not found</h1>
          <p><Link href="/us/states">Browse US state preparation</Link></p>
        </main>
      </div>
    );
  }

  const context = readUSStudyContext(search);
  const lesson = localStudyLesson(getStateByCode(context.state?.code), course);
  return <UsFormulaReference key={courseKey} course={course} study={study} path={`/us/formula/${courseKey}`}
    stateName={lesson && context.state ? context.state.name : bank.stateName} lessonHref={lesson?.href} />;
}

export function UsFormulaReference({ course, study, path, stateName, lessonHref, sharedHref, categories, note }: {
  course: CourseEntry;
  study: StudyLinks;
  path: string;
  stateName: string;
  lessonHref?: string;
  sharedHref?: string;
  /** Set when a course has its own sheet. Other courses use the one for their stream. */
  categories?: UsFormulaCategory[];
  note?: string;
}) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const courseKey = course.courseKey;
  // Combined water-supply banks (IL/KS/MN) carry track water-treatment but cover
  // treatment + distribution, so route them to the combined set.
  const stream = courseKey.endsWith("-water-supply") ? "water-supply" : course.track;
  const CATEGORIES = categories ?? getUsFormulaCategories(stream);

  const filtered = CATEGORIES.map(cat => ({
    ...cat,
    formulas: cat.formulas.filter(f => {
      const q = search.toLowerCase();
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.formula.toLowerCase().includes(q) ||
        (f.tip ?? "").toLowerCase().includes(q) ||
        (f.variables ?? []).some(v => `${v.sym} ${v.desc}`.toLowerCase().includes(q))
      );
    }),
  })).filter(cat => (!activeCategory || cat.id === activeCategory) && cat.formulas.length > 0);

  const totalFormulas = CATEGORIES.reduce((sum, c) => sum + c.formulas.length, 0);

  return (
    <div className="legacy-formula-page" style={{ minHeight: "100vh", background: "#F8FAFC", fontFamily: "'Sora', sans-serif" }}>
      <style>{`
        @media (max-width: 640px) {
          .us-formula-content { padding: 16px 14px 60px !important; }
        }
      `}</style>
      <SiteNav currentPath={path} />

      <div style={{ background: "linear-gradient(135deg, #1D4ED8 0%, #0369A1 60%, #1757B8 100%)", padding: "48px 24px 40px", color: "#fff" }}>
        <div style={{ maxWidth: 900, margin: "0 auto" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <Link href={study.practiceHref}>
              <span style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 20, padding: "4px 14px", fontSize: 13, cursor: "pointer", color: "#fff" }}>← Practice</span>
            </Link>
            <Link href={study.mockHref}>
              <span style={{ background: "rgba(255,255,255,0.15)", border: "1px solid rgba(255,255,255,0.3)", borderRadius: 20, padding: "4px 14px", fontSize: 13, cursor: "pointer", color: "#fff" }}>📋 Mock Exam →</span>
            </Link>
          </div>
          <h1 style={{ fontSize: "clamp(24px, 5vw, 36px)", fontWeight: 800, margin: 0, letterSpacing: "-0.02em", color: "#fff" }}>
            📐 {course.displayName}
          </h1>
          <p style={{ fontSize: 16, opacity: 0.85, marginTop: 8, marginBottom: 0 }}>
            Formula Sheet — {totalFormulas} formulas across {CATEGORIES.length} categories · US customary units
          </p>
          <p style={{ fontSize: 14, marginTop: 6, marginBottom: 0 }}>
            Echelon study reference. Check the current exam materials for {stateName}.{note && ` ${note}`}
          </p>
        </div>
      </div>

      <div className="us-formula-content" style={{ overflowWrap: "anywhere", maxWidth: 900, margin: "0 auto", padding: "32px 16px 64px" }}>
        {lessonHref && <nav aria-label="More study resources" style={{display:"flex", gap:"4px 20px", flexWrap:"wrap", marginBottom:16}}>
          <Link href={lessonHref} style={{color:"#1757B8", fontWeight:700, paddingBlock:12, textDecoration:"underline"}}>{stateName} study plan and free exercises</Link>
          {sharedHref && <Link href={sharedHref} style={{color:"#1757B8", fontWeight:700, paddingBlock:12, textDecoration:"underline"}}>Shared WPI sheet with metric examples</Link>}
        </nav>}
        <input
          type="text"
          aria-label="Search formulas"
          placeholder="Search formulas, variables, or topics…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ width: "100%", padding: "12px 16px", borderRadius: 10, border: "1.5px solid #E2E8F0", fontSize: 15, boxSizing: "border-box", marginBottom: 20, fontFamily: "inherit", background: "#fff" }}
        />

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 28 }}>
          <button onClick={() => setActiveCategory(null)} style={{ padding: "6px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer", border: "1.5px solid " + (activeCategory === null ? "#1D4ED8" : "#E2E8F0"), background: activeCategory === null ? "#EFF6FF" : "#fff", color: activeCategory === null ? "#1D4ED8" : "#64748B", fontWeight: activeCategory === null ? 700 : 400 }}>All</button>
          {CATEGORIES.map(cat => (
            <button key={cat.id} onClick={() => setActiveCategory(activeCategory === cat.id ? null : cat.id)} style={{ padding: "6px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer", border: "1.5px solid " + (activeCategory === cat.id ? cat.color : "#E2E8F0"), background: activeCategory === cat.id ? cat.bg : "#fff", color: activeCategory === cat.id ? cat.color : "#64748B", fontWeight: activeCategory === cat.id ? 700 : 400 }}>{cat.icon} {cat.label}</button>
          ))}
        </div>

        {filtered.map(cat => (
          <div key={cat.id} id={cat.id} style={{ marginBottom: 40, scrollMarginTop: 80 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16, paddingBottom: 10, borderBottom: `2px solid ${cat.color}22` }}>
              <span style={{ fontSize: 22 }}>{cat.icon}</span>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: cat.color }}>{cat.label}</h2>
              <span style={{ marginLeft: "auto", flexShrink: 0, whiteSpace: "nowrap", fontSize: 12, color: cat.color, background: cat.bg, padding: "2px 10px", borderRadius: 12, border: `1px solid ${cat.color}33` }}>{cat.formulas.length} formula{cat.formulas.length !== 1 ? "s" : ""}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {cat.formulas.map((f, i) => (
                <div key={i} style={{ background: "#fff", borderRadius: 12, padding: "20px 24px", border: "1px solid #E2E8F0", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
                  <div style={{ fontWeight: 700, fontSize: 16, color: "#1E293B", marginBottom: 10 }}>{f.name}</div>
                  <div style={{ background: cat.bg, border: `1px solid ${cat.color}33`, borderRadius: 8, padding: "10px 14px", marginBottom: 12, fontFamily: "monospace", fontSize: 15, color: cat.color, fontWeight: 600, wordBreak: "break-word", whiteSpace: "pre-line" }}>
                    {f.formula}
                    {f.units && <span style={{ fontSize: 12, fontWeight: 500, marginLeft: 8 }}>({f.units})</span>}
                  </div>
                  {f.variables && f.variables.length > 0 && (
                    <div style={{ marginBottom: 12 }}>
                      {f.variables.map((v, vi) => (
                        <div key={vi} style={{ fontSize: 13, color: "#475569", marginBottom: 3 }}>
                          <span style={{ fontWeight: 600, color: "#1E293B", fontFamily: "monospace" }}>{v.sym}</span>{" — "}{v.desc}
                        </div>
                      ))}
                    </div>
                  )}
                  {f.example && (
                    <div style={{ background: "#F8FAFC", borderRadius: 8, padding: "12px 14px", marginBottom: 10, border: "1px solid #E2E8F0" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: "#5B6B82", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>Worked Example</div>
                      <div style={{ fontSize: 13, color: "#334155", marginBottom: 4 }}>{f.example.problem}</div>
                      <div style={{ fontSize: 13, color: "#475569", marginBottom: 4, fontFamily: "monospace", overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{f.example.solution}</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: "#15803D" }}>✓ {f.example.answer}</div>
                    </div>
                  )}
                  {f.tip && (
                    <div style={{ fontSize: 13, color: "#0369A1", background: "#F0F9FF", borderRadius: 6, padding: "8px 12px", borderLeft: "3px solid #0369A1" }}>
                      💡 <strong>Exam tip:</strong> {f.tip}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div style={{ textAlign: "center", padding: "60px 20px", color: "#5B6B82" }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
            <div style={{ fontSize: 16 }}>No formulas match your search. Try a different keyword.</div>
          </div>
        )}
      </div>
    </div>
  );
}
