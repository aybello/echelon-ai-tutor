import { useEffect, useRef } from "react";
import { Link, useSearch } from "wouter";
import { ArrowRight } from "lucide-react";
import { ceuFinalEntry } from "@shared/ceuFinalEntry";
import type { CeuLearningRecord } from "@shared/ceuLearning";
import { scenarioUrl, scenarios } from "./scenarios";
import { InspectButton } from "./EquipmentStudy";
import { moduleEquipment } from "./moduleEquipment";

export function CoursePractice({
  courseKey,
  moduleIds,
}: {
  courseKey: string;
  moduleIds: string[];
}) {
  const scenario = scenarios.find(s => s.courseKey === courseKey);
  const models = Array.from(
    new Set(moduleIds.map(id => moduleEquipment[id]).filter(Boolean))
  );
  if (!models.length && !scenario) return null;
  return (
    <aside className="academy-course-practice">
      <div>
        <strong>Practice in the equipment lab</strong>
        <p>
          Inspect the parts in 3D or switch to a diagram. This activity is
          optional and ungraded.
        </p>
      </div>
      <div>
        {models.map(slug => (
          <InspectButton key={slug} slug={slug} />
        ))}
      </div>
      {scenario && (
        <Link href={scenarioUrl(scenario)}>
          Try a shift scenario · {scenario.title} <ArrowRight size={16} />
        </Link>
      )}
    </aside>
  );
}

// Opening a dashboard link may restore a saved view, never create an exam or
// mutate progress. The player itself restores the recorded module and slide.
export function useAcademyResume(
  record: CeuLearningRecord | null | undefined,
  complete: boolean,
  setView: (view: "lesson" | "exam" | "results" | "certificate") => void,
  setAttempt: (id: string) => void
) {
  const resume = new URLSearchParams(useSearch()).get("resume") === "1";
  const handled = useRef(false);
  useEffect(() => {
    if (!resume || !record || handled.current) return;
    handled.current = true;
    const target = ceuFinalEntry(record);
    if (target.view === "certificate") setView("certificate");
    else if (!complete) setView("lesson");
    else if (target.view === "results") {
      setAttempt(target.attemptId);
      setView("results");
    } else if (record.assessmentDraft) setView("exam");
  }, [record, complete, resume, setView, setAttempt]);
}
