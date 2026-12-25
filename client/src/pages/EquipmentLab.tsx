import { useT } from "@/lib/siteLanguage";
import { equipmentCourse } from "@shared/equipmentStudy";
import { labLink } from "@/lib/processLabLinks";
import EquipmentLesson, { LessonStart, useEquipmentLesson } from "@/components/EquipmentLesson";
import { CLARIFIER_PARTS } from "@/lib/clarifierLab";
import GuideStudyRecording from "@/components/GuideStudyRecording";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useLocation } from "wouter";
import { ArrowRight, Box, Info, Monitor } from "lucide-react";
import ClarifierLab from "@/components/ClarifierLab";
import ErrorBoundary from "@/components/ErrorBoundary";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import EquipmentCatalogue from "@/components/EquipmentCatalogue";

import { supportsWebGL2 } from "@/lib/webglSupport";

import { createLazyClarifierThreeLab } from "@/components/LazyClarifierThreeLab";

// Keep this lazy wrapper route-local. React caches a rejected lazy import, so
// sharing one instance with the Process Guide would poison this page after a
// transient guide-only chunk failure.
const ClarifierThreeLab = createLazyClarifierThreeLab("equipment");

export default function EquipmentLab() {
  const t = useT();
  const [, navigate] = useLocation();
  const lesson = useEquipmentLesson("circular-clarifier", "/class1-ww", CLARIFIER_PARTS);
  const origins = new URLSearchParams(lesson.search).getAll("course");
  const origin = origins.length === 1 ? equipmentCourse(origins[0]) : undefined;
  const [selected, select] = useState(lesson.initialPart.id);
  const part = CLARIFIER_PARTS.find(item => item.id === selected) ?? CLARIFIER_PARTS[0];
  const selection = { partId: part.id, onSelectPart: select };
  useEffect(() => {
    if (window.location.hash === "#clarifier") document.getElementById("clarifier")?.scrollIntoView();
  }, []);
  const [available, setAvailable] = useState(supportsWebGL2);
  const [renderMode, setRenderMode] = useState<"three" | "diagram">(available ? "three" : "diagram");
  const showFallback = useCallback(() => {
    setAvailable(false);
    setRenderMode("diagram");
  }, []);
  const [aboutOpen, setAboutOpen] = useState(false);
  usePageMeta({
    title: "Equipment Lab | Echelon Institute",
    description:
      "Interactive 3D models of water and wastewater treatment equipment, with operator context, worked exam calculations and troubleshooting.",
  });

  return (
    <div className="learning-redesign equipment-lab-page min-h-screen bg-slate-50 font-sans text-slate-900">
      <SiteNav currentPath="/equipment-lab" />
      <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <EquipmentCatalogue />
        <GuideStudyRecording topic="Equipment Lab - circular clarifier" />
        <section id="clarifier" className="flex flex-wrap items-end justify-between gap-5 border-t border-slate-200 pt-8 pb-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-teal-700">Equipment Lab · Module 01</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-[32px] sm:leading-9">Inside a circular clarifier</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">Inspect the equipment, follow the conceptual separation sequence, and connect each assembly to operator decisions that protect effluent quality.</p>
            {aboutOpen && <p id="model-description" className="mt-3 border-l-2 border-teal-700 pl-3 text-sm leading-6 text-slate-600">This is a generalized learning illustration, not manufacturer CAD, a hydraulic simulation, a site-specific drawing, a maintenance procedure, or a calibrated training simulator. Flow paths, motion, and separation distances are illustrative.</p>}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => setAboutOpen((value) => !value)} aria-expanded={aboutOpen} aria-controls="model-description" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 transition-colors hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700">About this model <Info size={15} aria-hidden="true" /></button>
            <button onClick={() => navigate("/wastewater")} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">Wastewater process guide <ArrowRight size={15} aria-hidden="true" /></button>
          </div>
        </section>

        <LessonStart lesson={lesson}/>
        <section className="mt-6" aria-labelledby="clarifier-heading">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">Circular clarifier · centre feed</p>
              <h3 id="clarifier-heading" className="mt-1 text-lg font-semibold text-slate-900">Explore the assembly</h3>
            </div>
            <div className="flex rounded-md border border-slate-300 bg-white p-1" role="group" aria-label="Equipment Lab render mode">
              <button disabled={!available} onClick={() => setRenderMode("three")} aria-pressed={renderMode === "three"} className={`inline-flex min-h-9 items-center gap-1.5 rounded px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${renderMode === "three" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}><Box size={14} aria-hidden="true" /> 3D model</button>
              <button onClick={() => setRenderMode("diagram")} aria-pressed={renderMode === "diagram"} className={`inline-flex min-h-9 items-center gap-1.5 rounded px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${renderMode === "diagram" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}><Monitor size={14} aria-hidden="true" /> Diagram view</button>
            </div>
          </div>

          {!available && <p role="status" className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-950">3D is unavailable in this browser. The interactive Diagram view is ready to use.</p>}
          {renderMode === "three" ? (
            <Suspense fallback={<div className="flex min-h-[360px] items-center justify-center rounded-xl border border-slate-300 bg-white p-8 text-sm font-semibold text-slate-600">Preparing the interactive 3D model…</div>}>
              <ErrorBoundary onError={showFallback} fallback={<ClarifierLab {...selection} onStudyLink={() => navigate("/wastewater")} />}>
                <ClarifierThreeLab {...selection} onUnavailable={showFallback} onStudyLink={() => navigate("/wastewater")} />
              </ErrorBoundary>
            </Suspense>
          ) : <ClarifierLab {...selection} onStudyLink={() => navigate("/wastewater")} />}
        </section>

        <EquipmentLesson lesson={lesson} part={part} title="Circular clarifier" />
        <section className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 py-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500">Continue learning</p>
            <p className="mt-1 text-sm text-slate-600">Move from this conceptual model to the wastewater process guide and related practice.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={labLink(lesson.search, { unit: origin?.track === "water-treatment" ? "settling" : "secondary",
              course: origin?.courseKey })}
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-blue-800 hover:underline"
              target="_blank" rel="noopener noreferrer">
              <Box size={16} aria-hidden />{t("3D process lab", "Laboratoire 3D (en anglais)")} ↗
            </a>
            <button onClick={() => navigate("/wastewater")} className="min-h-10 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">Study wastewater</button>
            <button onClick={() => navigate(lesson.practice)} className="min-h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">Course practice</button>
          </div>
        </section>
      </main>
    </div>
  );
}
