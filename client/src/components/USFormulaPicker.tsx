import { Link, useLocation } from "wouter";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { getStateByCode, US_STREAMS, usCatalogueCourses, usCourseChoiceLabel, usCourseHref } from "@shared/usExamRouting";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { getUsFormulaCategories } from "@shared/usFormulaSheets";

// Use the same data as the state sheets. Shared categories (conversions) and
// formulas (pipe volume) only need one searchable entry in the full library.
export function usLibraryCategories() {
  const seen = new Set<string>();
  return US_STREAMS.flatMap(({ key }) => getUsFormulaCategories(key)).map(category => ({
    ...category, formulas: category.formulas.filter(({ name }) => {
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    }),
  })).filter(category => category.formulas.length);
}

export function matchingFormulaSheets(code: string, stream: string) {
  const state = getStateByCode(code);
  if (!state || !US_STREAMS.some(item => item.key === stream)) return [];
  return usCatalogueCourses(state, stream).flatMap(course => {
    const href = usCourseHref(course, "formula", state.code);
    return href ? [{ href, name: usCourseChoiceLabel(state, course) }] : [];
  });
}

export default function USFormulaPicker({ context }: { context: string }) {
  const params = new URLSearchParams(context);
  const [, navigate] = useLocation();
  const code = params.get("state") ?? "";
  const stream = params.get("stream") ?? "";
  function select(key: "state" | "stream", value: string) {
    const next = new URLSearchParams(context);
    if (value) next.set(key, value);
    else next.delete(key);
    navigate("/us/formulas" + (next.size ? "?" + next : ""), { replace: true });
  }
  const state = getStateByCode(code);
  useUSExamSchedule(state?.code);
  const sheets = matchingFormulaSheets(code, stream);
  const reference = state ? "/us/states/" + state.slug + (stream ? "?stream=" + stream : "") + "#exam-details" : "/us/states";
  return <section aria-labelledby="sheet-finder" className="us-sheet-finder">
    <h2 id="sheet-finder">Find your course sheet</h2>
    <div className="us-sheet-fields">
      <label>State
        <select value={code} onChange={event => select("state", event.target.value)}>
          <option value="">Choose a state</option>
          {US_STATE_NAMES.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </label>
      <label>Certification stream
        <select value={stream} onChange={event => select("stream", event.target.value)}>
          <option value="">Choose a stream</option>
          {US_STREAMS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
        </select>
      </label>
    </div>
    <div className="us-sheet-links" aria-live="polite">
      {sheets.map(sheet => <Link key={sheet.href} href={sheet.href}>{sheet.name}</Link>)}
      {state && stream && !sheets.length && <p>This selection has no separate course sheet. Use the examples below and check the references your exam allows.</p>}
    </div>
    <div className="us-sheet-links">
      <Link href={reference}>Check exam references</Link>
      <Link href={"/us/courses" + context}>Find practice questions</Link>
    </div>
  </section>;
}
