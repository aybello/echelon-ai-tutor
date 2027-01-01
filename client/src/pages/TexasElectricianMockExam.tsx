import { ArrowRight } from "lucide-react";
import { Link, useSearch } from "wouter";
import MockExamShell from "@/components/MockExamShell";
import QuizSkeleton from "@/components/QuizSkeleton";
import SiteNav from "@/components/SiteNav";
import { TEXAS_ELECTRICIAN_PASS_FEATURES, TEXAS_ELECTRICIAN_SECTIONS } from "@/components/texasElectrician/course";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import {
  TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_MOCK_POOL_SIZE, TEXAS_ELECTRICIAN_PART_KEYS, TEXAS_ELECTRICIAN_PARTS,
  texasElectricianPartForGrade, texasElectricianTargets,
} from "@shared/texasElectricianBlueprint";

const PATH = "/us/texas-electrician-mock";
const DESCRIPTION = "Timed mock exams for both parts of the Texas Journeyman Electrician exam, NEC Knowledge and Calculations, matched to the published question counts.";
const COLORS = Object.fromEntries(TEXAS_ELECTRICIAN_SECTIONS.map(({ name, bg, color }) => [name, { bg, color }]));
const partHref = (grade: string) => `${PATH}?country=US&state=TX&grade=${grade}`;

/** The real exam is two separate tests, so a learner picks one before anything is drawn or timed. */
function ChoosePart() {
  usePageMeta({ title: "Texas Journeyman Electrician Mock Exams", description: DESCRIPTION, path: PATH });
  return <div className="study-mock-workspace learning-redesign" style={{ minHeight: "100vh" }}>
    <SiteNav currentPath={PATH} />
    <main style={{ maxWidth: 860, margin: "0 auto", padding: "40px 20px 80px", color: "#0F172A" }}>
      <h1 style={{ margin: 0, fontSize: "clamp(26px, 5vw, 34px)", fontWeight: 900, letterSpacing: "-0.02em" }}>Choose a mock exam</h1>
      <p style={{ margin: "10px 0 0", fontSize: 17, lineHeight: 1.6, color: "#475569" }}>
        The Texas exam has two parts. You need {TEXAS_ELECTRICIAN.passMarkPercent}% on each one, so each has its own questions, clock and score.
      </p>
      <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))", gap: 16, margin: "28px 0 0", padding: 0, listStyle: "none" }}>
        {TEXAS_ELECTRICIAN_PART_KEYS.map(key => {
          const part = TEXAS_ELECTRICIAN_PARTS[key];
          return <li key={key}>
            <Link href={partHref(part.grade)} style={{
              display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box", padding: 24, borderRadius: 16,
              border: "1px solid #D9E3EF", background: "#fff", color: "inherit", textDecoration: "none", boxShadow: "0 2px 12px rgba(15,23,42,.05)",
            }}>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{part.name}</h2>
              <p style={{ margin: "8px 0 0", fontSize: 16, lineHeight: 1.55, color: "#475569" }}>
                {key === "knowledge" ? "Rules, safety, grounding and theory. Practice finding the answer in your code book." : "Loads, conductors, voltage drop, motors and box fill. Have a calculator ready."}
              </p>
              <dl style={{ display: "flex", gap: 24, margin: "18px 0 22px" }}>
                {[[String(part.questions), "questions"], [`${part.minutes} min`, "time limit"]].map(([value, label]) => <div key={label} style={{ display: "flex", flexDirection: "column-reverse" }}>
                  <dt style={{ fontSize: 14, color: "#475569" }}>{label}</dt>
                  <dd style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{value}</dd>
                </div>)}
              </dl>
              <span style={{
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 48, marginTop: "auto", borderRadius: 10,
                background: "#1757B8", color: "#fff", fontSize: 16, fontWeight: 700,
              }}>Open {part.name} <ArrowRight size={18} aria-hidden="true" /></span>
            </Link>
          </li>;
        })}
      </ul>
      <p style={{ margin: "24px 0 0", fontSize: 15, lineHeight: 1.6, color: "#475569" }}>
        If you leave during a mock exam, open the same part again to carry on. The clock keeps running, as it would in the test center.
        The {TEXAS_ELECTRICIAN_MOCK_POOL_SIZE} mock questions never appear in practice.
      </p>
      <p style={{ margin: "12px 0 0" }}>
        <Link href="/us/texas-electrician" style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: "#1757B8", fontSize: 15, fontWeight: 700 }}>Back to practice</Link>
      </p>
    </main>
  </div>;
}

export default function TexasElectricianMockExam() {
  const params = new URLSearchParams(useSearch());
  const { isLoading, dbUnavailable } = useMockExamMetadata(TEXAS_ELECTRICIAN.courseKey);
  if (!params.has("grade")) return <ChoosePart />;
  if (isLoading) return <QuizSkeleton />;
  if (dbUnavailable) return <QuizSkeleton dbUnavailable />;
  // A grade that is not one of the two parts reaches the shell, which explains it and offers the choice again.
  const key = texasElectricianPartForGrade(params.get("grade")) ?? "knowledge";
  const part = TEXAS_ELECTRICIAN_PARTS[key];
  return <MockExamShell
    title={`Texas ${part.name} Mock Exam`}
    badge="TEXAS · JOURNEYMAN ELECTRICIAN"
    metaDescription={DESCRIPTION}
    metaKeywords="Texas journeyman electrician mock exam, Texas electrician practice test, NEC 2026 practice exam, electrical calculations practice exam"
    examQuestions={part.questions}
    examDuration={part.minutes * 60}
    passThreshold={TEXAS_ELECTRICIAN.passMarkPercent / 100}
    moduleTargets={texasElectricianTargets(key)}
    moduleColors={COLORS}
    productKey="tx-journeyman-electrician"
    features={TEXAS_ELECTRICIAN_PASS_FEATURES}
    practicePath="/us/texas-electrician"
    practiceLabel="Texas Electrician Practice"
    currentPath={PATH}
    introNotice="The real exam is open book. Keep your own 2026 code book beside you, and practice finding each rule in it."
    formulaPath="/us/texas-electrician-formulas"
    formulaLabel="Texas Electrician Formula Sheet"
    accentColor="#0047AB"
    accentColor2="#087C99"
  />;
}
