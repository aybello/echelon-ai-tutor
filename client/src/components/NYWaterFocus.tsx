import NYPracticeLink from "./NYPracticeLink";
import { nySelection } from "@shared/nyGradePractice";
import { nyWaterGrade, nyWaterGrades, nyWaterQuizGrade } from "@shared/nyExamPrep";
import { useState } from "react";
import { Link, useSearch } from "wouter";

type WaterStream = keyof typeof nyWaterGrades;

// Recommended technical chapters, not official weights. Only offer modules
// available in the current course and always use the existing session filter.
export const nyWaterChapters: {
  [S in WaterStream]: Record<typeof nyWaterGrades[S][number], readonly string[]>;
} = {
  "water-treatment": {
    C: ["Source water and water quality", "Disinfection and CT", "Laboratory", "Safety"],
    IIB: ["Source water and water quality", "Chemical feed and process control", "Iron, manganese and specialized treatment", "Disinfection and CT"],
    IB: ["Safety", "Chemical feed and process control", "Corrosion control, fluoridation and softening", "Laboratory"],
    IIA: ["Source water and water quality", "Coagulation, flocculation and sedimentation", "Filtration", "Laboratory"],
    IA: ["Chemical feed and process control", "Coagulation, flocculation and sedimentation", "Filtration", "Disinfection and CT"],
  },
  "water-distribution": {
    C: ["Distribution system components and hydraulics", "Storage facilities", "Disinfection and water quality in distribution", "Backflow and cross-connection control"],
    D: ["Pumping and pressure", "Mains, pipe and installation", "Valves and hydrants", "Distribution system components and hydraulics"],
  },
};

export default function NYWaterFocus({ stream, modules, unlocked, current, onModuleChange }: {
  stream: WaterStream; modules: readonly string[]; unlocked: boolean;
  current: string | null; onModuleChange: (name: string | null) => void;
}) {
  const query = new URLSearchParams(useSearch());
  const [choice, setChoice] = useState<string>();
  const grade = choice === undefined ? nyWaterQuizGrade(stream, query) : nyWaterGrade(stream, choice);
  const options: Record<string, readonly string[]> = nyWaterChapters[stream];
  const available = grade ? options[grade].filter(name => modules.includes(name)) : [];
  return <section className="my-4 grid min-w-0 gap-3 rounded-xl bg-blue-50 p-4 text-sm text-slate-900" aria-label="New York water study">
    <label>New York study grade
      <select value={grade ?? ""} onChange={e => setChoice(e.target.value)}>
        <option value="">Choose your grade</option>
        {nyWaterGrades[stream].map(g => <option value={g} key={g}>Grade {g}</option>)}
      </select>
    </label>
    {grade && <>
      {unlocked && <NYPracticeLink selection={nySelection(stream, grade)!} />}
      {unlocked && available.length > 0 ? <>
        <p>Suggested chapters for Grade {grade}. Choose one to practice. The full bank covers the wider stream.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {available.map(name => <button type="button" key={name} aria-pressed={current === name}
            className="min-h-11 rounded-lg border border-blue-200 bg-white px-3 py-2 text-left font-semibold text-blue-900 aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white"
            onClick={() => onModuleChange(current === name ? null : name)}>{name}</button>)}
        </div>
      </> : <p>{unlocked ? "Use the module list for this course." : "This preview uses a fixed sample. The free grade plan has 12 more questions."}</p>}
      <Link className="font-semibold text-blue-800 underline" href={"/us/courses?state=NY&stream=" + stream + "&grade=" + grade + "#free-study"}>
        Open the free Grade {grade} study plan
      </Link>
    </>}
  </section>;
}
