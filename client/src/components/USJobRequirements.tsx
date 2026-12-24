import { useId, useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, ListChecks } from "lucide-react";
import { excerptLimit, usJobExamReference, usJobRequirements, type Timing } from "@/lib/usJobRequirements";

const labels: Record<Timing, string> = {
  now: "Required now",
  preferred: "Preferred",
  later: "Obtain after hire",
  confirm: "Ask the employer",
};
type Response = "have" | "prepare" | "ask";
type Props = { stateCode?: string; streamKey?: string | null; listing?: boolean };

export default function USJobRequirements(props: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <div className={props.listing ? "usj-check usj-check-inline" : "usj-check usj-check-any"}>
    <button type="button" className="usj-check-toggle" aria-controls={id} aria-expanded={open} onClick={() => setOpen(!open)}>
      <ListChecks size={19} aria-hidden="true" />
      {props.listing ? "Check qualifications" : "Check a job description"}
      <ChevronDown size={17} aria-hidden="true" />
    </button>
    <div id={id} hidden={!open}>
      {open && <Checklist {...props} key={`${props.stateCode}-${props.streamKey}`} />}
    </div>
  </div>;
}

// This subtree unmounts on close or context change. Never put its contents in
// requests, URLs, persisted drafts or analytics. Keep button labels static.
function Checklist({ stateCode, streamKey, listing }: Props) {
  const id = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  const [results, setResults] = useState<ReturnType<typeof usJobRequirements>>();
  const [answers, setAnswers] = useState<Record<number, Response | "">>({});
  const [length, setLength] = useState(0);
  const reference = usJobExamReference(stateCode, streamKey);
  const reset = (size: number) => {
    setLength(size);
    setResults(undefined);
    setAnswers({});
  };
  const review = () => {
    const value = input.current?.value ?? "";
    if (!value.trim() || value.length > excerptLimit) return;
    setResults(usJobRequirements(value));
  };
  const clear = () => {
    if (input.current) input.current.value = "";
    reset(0);
    input.current?.focus();
  };
  const counts = (status: Response) => Object.values(answers).filter(value => value === status).length;
  const outstanding = (results?.items.length ?? 0) - counts("have") - counts("prepare") - counts("ask");
  const tooLong = length > excerptLimit;

  return <div className="usj-check-body ph-no-capture" data-clarity-mask="true" data-hj-suppress="" translate="no">
    <p id={id + "-hint"}>Paste the qualifications section from {listing ? "the employer’s posting" : "any US operator posting"}. We’ll flag wording about licenses, education and experience. Leave out personal information.</p>
    <label htmlFor={id}>Job requirements</label>
    <textarea ref={input} id={id} aria-describedby={id + "-hint " + id + "-privacy"}
      rows={4} autoComplete="off" autoCorrect="off" spellCheck={false}
      placeholder="Example: Must obtain a water treatment license within six months of hire."
      onChange={event => reset(event.target.value.trim() ? event.target.value.length : 0)} />
    <p id={id + "-privacy"} className="usj-private">Text and answers stay in this tab. Closing this checker clears them.</p>
    {tooLong && <p role="alert">Choose a shorter excerpt, up to 16,000 characters.</p>}
    <div className="usj-check-actions">
      <button type="button" disabled={!length || tooLong} onClick={review}>Review requirements</button>
      <button type="button" onClick={clear}>Clear text</button>
    </div>
    {results && <div className="usj-check-results">
      {results.items.length ? <>
        <p>Check these suggestions against the full posting. Confirm deadlines and accepted credentials with the employer, who decides eligibility.</p>
        <p role="status">{outstanding} to review · {counts("prepare")} to prepare · {counts("ask")} to ask about</p>
        {results.truncated && <p>Showing the first 12 matches. Review the remaining lines separately.</p>}
        <ol>{results.items.map((item, index) => <li key={index}>
          <strong data-timing={item.timing}>{labels[item.timing]}</strong>
          <p>{item.text}</p>
          <select aria-label={`My response to requirement ${index + 1}`} value={answers[index] ?? ""}
            onChange={event => setAnswers({ ...answers, [index]: event.target.value as Response | "" })}>
            <option value="">Choose my next step</option>
            <option value="have">I have this</option>
            <option value="prepare">I need to prepare</option>
            <option value="ask">I’ll ask the employer</option>
          </select>
        </li>)}</ol>
      </> : <p role="status">We couldn’t identify a clear license, education or experience statement. Read the full posting and confirm the requirements with the employer.</p>}
    </div>}
    <div className="usj-check-reference">
      <p>{listing ? "Based on the job location and title." : "Based on your filters."} Verify the exact state license and grade with the employer.</p>
      <a target="_blank" rel="noopener noreferrer" href={reference.href}>
        {reference.state ? `View ${reference.state} exam details` : "Find state exam details"}
        {reference.stream && " · " + reference.stream} <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </div>
  </div>;
}
