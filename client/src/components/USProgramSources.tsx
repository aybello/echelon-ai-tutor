import { useState } from "react";
import { resolveUSProgram, type USProgramEvidence } from "@shared/usExamRouting";

type Source = USProgramEvidence["sources"][number];
const complete = (sources: readonly Source[]) => sources.every(source => source.title && source.url);

/**
 * The quoted evidence for all 200 state programs is about half a megabyte, so
 * the browser bundle carries only what routing needs (see clientDataSlices).
 * The full citations load when a learner opens this list.
 */
export default function USProgramSources({ stateCode, program }: { stateCode: string; program: USProgramEvidence }) {
  const [loaded, setLoaded] = useState<USProgramEvidence | null>(null);
  const full = complete(program.sources) ? program : loaded && resolveUSProgram(loaded);
  const review = full?.systemReview;
  const sources = full?.sources;
  const [failed, setFailed] = useState(false);
  if (!program.sources.length) return null;
  const load = async () => {
    if (sources) return;
    setFailed(false);
    try {
      const { US_EXAM_RESEARCH } = await import("@shared/usExamResearch");
      const found = US_EXAM_RESEARCH.find(state => state.code === stateCode)?.streams.find(item => item.stream === program.stream);
      if (!found?.sources.length || !complete(found.sources)) throw new Error("No program citations");
      setLoaded(found);
    } catch { setFailed(true); }
  };
  return <details onToggle={event => { if (event.currentTarget.open) void load(); }}>
    <summary>Sources and exam scope</summary>
    {review && <div className="my-3 grid gap-2 rounded-xl bg-slate-50 p-4 text-sm leading-6">
      <p><strong className="text-slate-950">Exam requirements</strong></p>
      <p>{review.basis}</p>
      <p>{review.unresolved}</p>
      <a className="us-text-link w-fit" target="_blank" rel="noopener noreferrer" href={review.source}>View supporting source</a>
    </div>}
    {sources ? <ul>{sources.map((source, index) => <li key={`${source.url}-${index}`}>
      <a href={source.url} target="_blank" rel="noopener noreferrer">{source.title}</a><p>{source.evidence}</p>
    </li>)}</ul>
      : failed ? <p role="alert">The sources did not load. <button type="button" className="us-text-link" onClick={() => void load()}>Try again</button></p>
      : <p role="status">Loading sources…</p>}
  </details>;
}
