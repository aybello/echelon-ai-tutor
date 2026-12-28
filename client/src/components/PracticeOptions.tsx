import { useId, type ReactNode } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import type { ModuleConfig } from "@/components/QuizShell";
import { useStudyText } from "@/lib/studyLocale";

export default function PracticeOptions({ modules, moduleLabels, focusLabel, selectedModule, onModuleChange, hasCalcOnly, calcOnly, onCalcOnlyToggle, filters, children }: {
  focusLabel?: string;
  moduleLabels?: Record<string, string>;
  modules: ModuleConfig[]; selectedModule: string | null; onModuleChange: (value: string | null) => void;
  hasCalcOnly: boolean; calcOnly: boolean; onCalcOnlyToggle: () => void; filters?: ReactNode; children?: ReactNode;
}) {
  const id = useId();
  const t = useStudyText();
  return <details className="practice-options" data-filtered={Boolean(focusLabel || selectedModule || calcOnly) || undefined}>
    <summary><SlidersHorizontal size={16} /><strong>{t("options.title")}</strong><span>{focusLabel ?? (selectedModule ? moduleLabels?.[selectedModule] ?? selectedModule : t("options.allModules"))}{calcOnly ? ` · ${t("options.calcOnly")}` : ""}</span><ChevronDown size={16} /></summary>
    <div className="practice-options-body">
      {filters}
      {modules.length > 0 && <label htmlFor={id}>Module<select aria-label="Module" id={id} value={selectedModule ?? ""} onChange={event => onModuleChange(event.target.value || null)}>
        <option value="">{t("options.allModules")}</option>{modules.map(module => <option key={module.name} value={module.name}>{moduleLabels?.[module.name] ?? module.name}</option>)}
      </select></label>}
      {hasCalcOnly && <label className="practice-calculations"><input type="checkbox" checked={calcOnly} onChange={onCalcOnlyToggle} /> {t("options.calcOnly")}</label>}
      {children && <div className="practice-session-options">{children}</div>}
    </div>
  </details>;
}
