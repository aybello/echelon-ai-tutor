import { getStateByCode, getUSProgramCoverage, resolveUSProgram, US_STREAMS } from "@shared/usExamRouting";
import { teamTierForStream } from "@/lib/usTeamCoverage";

/** Keep the same credential limits visible while planning, buying or assigning.
 * A manager can open the state reference without losing an unfinished form. */
export function USTeamCredentialNotes({ code, tier }: { code: string; tier: string }) {
  const state = getStateByCode(code);
  if (!state) return null;
  const streams = US_STREAMS.filter(s => tier === "all-access" || teamTierForStream[s.key] === tier);
  if (!streams.length) return null;
  const query = streams.length === 1 ? "?stream=" + streams[0].key : "";
  return <div className="mt-3 grid gap-2 text-sm leading-relaxed">
    {streams.map(({ key, label }) => {
      const evidence = state.programs.find(p => p.stream === key);
      if (!evidence) return null;
      const program = resolveUSProgram(evidence);
      const coverage = getUSProgramCoverage(program);
      if (coverage.kind !== "no-separate-state-class" && coverage.kind !== "exam-not-offered") return null;
      return <div key={key} className="rounded-lg bg-amber-50 p-3 text-amber-950">
        <strong>{label} · {coverage.label}. </strong>
        {coverage.kind === "exam-not-offered" && program.note ? program.note : coverage.note}
      </div>;
    })}
    <a className="w-fit py-2 font-semibold text-blue-700 underline underline-offset-4" target="_blank" rel="noopener noreferrer"
      href={"/us/states/" + state.slug + query + "#exam-details"}>
      Check {state.name} exam requirements <span className="sr-only">(opens in a new tab)</span>
    </a>
  </div>;
}
