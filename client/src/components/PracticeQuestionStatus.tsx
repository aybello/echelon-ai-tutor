import React, { type ReactNode } from "react";
import { useStudyText } from "@/lib/studyLocale";

interface PracticeQuestionStatusProps {
  status: "loading" | "error" | "empty";
  error?: string;
  answerCount: number;
  modules: readonly { name: string }[];
  selectedModule: string | null;
  calcOnly: boolean;
  hasCalcOnly: boolean;
  onModuleChange: (module: string | null) => void;
  onCalcOnlyToggle: () => void;
  onRetry?: () => void;
  onRestart: () => void;
  children?: ReactNode;
}

const buttonStyle = "rounded-lg border px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";

/** Keep filter recovery available even when there is no question to render. */
export default function PracticeQuestionStatus({
  status, error, answerCount, modules, selectedModule, calcOnly, hasCalcOnly,
  onModuleChange, onCalcOnlyToggle, onRetry, onRestart, children,
}: PracticeQuestionStatusProps) {
  const t = useStudyText();
  const filterStyle = (active: boolean) => `${buttonStyle} ${active
    ? "border-blue-700 bg-blue-700 text-white"
    : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100"}`;

  return <>
    <section className="my-6 rounded-xl border border-slate-200 bg-white p-5 text-slate-900">
      <p role={status === "error" ? "alert" : "status"} className="font-semibold">
        {status === "loading" ? t("status.loading") : status === "error"
          ? error || t("status.error")
          : t("status.empty")}
      </p>
      {status === "error" && onRetry && <button type="button" onClick={onRetry}
        className={`${buttonStyle} mt-4 border-blue-700 bg-blue-700 text-white`}>{t("status.retry")}</button>}
      {status === "empty" && <>
        {answerCount > 0 && <p className="mt-3 text-sm">
          {t(answerCount === 1 ? "status.answersRemainOne" : "status.answersRemainMany", { count: answerCount })}
        </p>}
        <p className="mt-3 text-sm text-slate-600">
          {t(hasCalcOnly && calcOnly ? "status.chooseAnotherCalc" : "status.chooseAnother")}
          {" "}{t("status.restartKeeps")}
        </p>
        <button type="button" onClick={onRestart} className={`${buttonStyle} mt-4 border-slate-300 bg-white text-slate-800 hover:bg-slate-100`}>
          {t("status.restart")}
        </button>
      </>}
    </section>
    <p className="mb-3 text-sm text-slate-700">{t("status.selectedModule", { module: selectedModule ?? t("options.allModules") })}</p>
    <div role="group" aria-label={t("status.filterAria")} className="mb-5 flex flex-wrap gap-2">
      <button type="button" aria-pressed={selectedModule === null} onClick={() => onModuleChange(null)} className={filterStyle(selectedModule === null)}>{t("options.allModules")}</button>
      {modules.map(module => <button type="button" key={module.name} aria-pressed={selectedModule === module.name}
        onClick={() => onModuleChange(module.name)} className={filterStyle(selectedModule === module.name)}>{module.name}</button>)}
      {hasCalcOnly && <button type="button" aria-pressed={calcOnly} onClick={onCalcOnlyToggle} className={filterStyle(calcOnly)}>
        {calcOnly ? t("status.calcOff") : t("status.calcOnly")}
      </button>}
    </div>
    {/* These controls are also used in the dark quiz header and have white text. */}
    {children && <section aria-label={t("status.settingsAria")} className="rounded-xl p-4 text-white" style={{ backgroundColor: "#0F172A" }}>{children}</section>}
  </>;
}
