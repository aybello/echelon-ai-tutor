import ModuleOverviewPanel from "@/components/ModuleOverview";
import type { ModuleOverview } from "@/lib/questionTypes";
import { availableStudyNote, resolveStudyNotesTopics } from "@/lib/studyNotesTopics";
import React, { useRef, type ReactNode } from "react";
import { List } from "lucide-react";
import { useStudyText } from "@/lib/studyLocale";

type Props = {
  courseKey?: string;
  practiceModule: string | null;
  selectedTopic: string | null;
  overviews: Record<string, ModuleOverview>;
  modules: readonly { name: string; icon?: string; bg?: string; color?: string }[];
  onSelect: (topic: string) => void;
  renderSupplement?: (topic: string) => ReactNode;
};
export default function StudyNotesTopics({ courseKey, practiceModule, selectedTopic, overviews, modules, onSelect, renderSupplement }: Props) {
  const t = useStudyText();
  const resolution = resolveStudyNotesTopics(courseKey, practiceModule, Object.keys(overviews));
  // The workspace can open before the independent notes request settles.
  const active = availableStudyNote(selectedTopic ?? resolution.initialTopic, resolution.topics);
  const singleMatch = active && resolution.topics.length === 1;
  const style = modules.find(module => module.name === active);
  const selection = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLDetailsElement>(null);
  function readTopic(topic: string) {
    onSelect(topic);
    if (picker.current) picker.current.open = false;
    // A long topic list can put the new overview entirely below the fold.
    // Only move after an explicit choice, never when opening the reader.
    requestAnimationFrame(() => {
      const panel = selection.current;
      if (!panel) return;
      panel.focus({ preventScroll: true });
      panel.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }
  const topics = (
    <>
      <div style={{ fontSize: 14, color: "#455b74", marginBottom: 14 }}>
        {resolution.topics.length === 0
          ? t("notes.none")
          : practiceModule && resolution.recommendedTopics.length === 0
            ? t("notes.noMatch")
            : resolution.recommendedTopics.length > 1
              ? t("notes.related", { module: practiceModule ?? "" })
              : t("notes.choose")}
      </div>
      <div aria-label={t("notes.topicsAria")} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 200px), 1fr))", gap: 10 }}>
        {resolution.topics.map(topic => {
          const module = modules.find(module => module.name === topic);
          const recommended = resolution.recommendedTopics.includes(topic);
          return <button key={topic} type="button" aria-pressed={active === topic} onClick={() => readTopic(topic)} style={{
            padding: "12px 14px", background: module?.bg ?? "#DBEAFE", color: module?.color ?? "#1D4ED8",
            border: `1.5px solid ${module?.color ?? "#1D4ED8"}33`, borderRadius: 10,
            fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", textAlign: "left",
          }}>
            {module?.icon && <span aria-hidden style={{ marginRight: 6 }}>{module.icon}</span>}{topic}
            {recommended && <span style={{ display: "block", fontSize: 12, marginTop: 3 }}>{t("notes.relatedBadge")}</span>}
          </button>;
        })}
      </div>
    </>
  );
  return (
    <div style={{ padding: "20px 22px" }}>
      {!singleMatch && (active && resolution.topics.length > 3 ? (
        <details ref={picker} className="quiz-note-picker">
          <summary>
            <List size={18} aria-hidden />
            {t("notes.changeTopic", { count: resolution.topics.length })}
          </summary>
          {topics}
        </details>
      ) : topics)}
      {active && <div ref={selection} className="quiz-notes-selection" role="region" aria-label={active}
        tabIndex={-1} style={{ marginTop: singleMatch ? 0 : 14 }}>
        <ModuleOverviewPanel key={active + "-modal"} overview={overviews[active]} moduleName={active}
          moduleColor={style?.color} moduleBg={style?.bg} defaultExpanded={true}>
          {renderSupplement?.(active)}
        </ModuleOverviewPanel>
      </div>}
    </div>
  );
}
