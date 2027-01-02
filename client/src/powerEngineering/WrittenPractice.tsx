import { useState } from "react";
import { Calculator } from "./Calculator";
import { SketchPad } from "./SketchPad";
import {
  selfMarkWrittenAttempt,
  WRITTEN_RULES as rules,
  type WrittenAttempt,
} from "./writtenAttempt";
import type { WrittenHost, WrittenSnapshot } from "./writtenHost";
import { writtenSections } from "./writtenSections";
import { useWritten } from "./useWritten";
import "./tools.css";
import "./written.css";

type Props = {
  /** Rotate on any change of learner, paper or attempt. */
  scopeKey: string;
  attemptId: string;
  host: WrittenHost;
  nunavut?: boolean;
};

export function WrittenPractice(props: Props) {
  return (
    <Workspace
      key={JSON.stringify([props.scopeKey, props.attemptId])}
      {...props}
    />
  );
}
function clock(seconds: number) {
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map(n => String(n).padStart(2, "0"))
    .join(":");
}
function Review({
  state,
  guides,
  nunavut,
}: {
  state: WrittenAttempt;
  guides: WrittenSnapshot["guides"];
  nunavut?: boolean;
}) {
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [graded, grade] = useState(false);
  const invalid = state.work.some(
    w =>
      !/^\d{1,2}(\.\d{1,2})?$/.test(marks[w.id] ?? "") ||
      Number(marks[w.id]) > rules.marksPerProblem
  );
  const score =
    graded && !invalid
      ? selfMarkWrittenAttempt(
          state,
          state.work.map(w => ({ id: w.id, points: Number(marks[w.id]) }))
        )
      : null;
  const feedback = writtenSections(score, guides);
  return (
    <section className="pe-panel pe-grade">
      <h3>Self-assessment</h3>
      <p>
        Enter up to 20 marks per attempt. The practice score counts missing
        attempts as zero.
      </p>
      <div>
        {state.work.map(w => (
          <label key={w.id}>
            Question {state.prompts.findIndex(p => p.id === w.id) + 1}
            <input
              inputMode="decimal"
              value={marks[w.id] ?? ""}
              onChange={e => {
                setMarks({ ...marks, [w.id]: e.target.value });
                grade(false);
              }}
            />
          </label>
        ))}
      </div>
      <button type="button" className="pe-action" onClick={() => grade(true)}>
        Check my score
      </button>
      {graded && invalid && (
        <p role="alert">
          Give every attempt a mark from 0 to 20, with up to two decimal places.
        </p>
      )}
      {score && (
        <p role="status">
          <strong>
            {score.total} / {score.maximum}
          </strong>{" "}
          · {score.meetsNationalMark ? "Reached" : "Below"} the national 65%
          benchmark.
          {nunavut &&
            " " +
              (score.meetsNunavutPracticeTarget ? "Reached" : "Below") +
              " the Nunavut 70% study target. Confirm the applicable mark with the chief inspector."}
        </p>
      )}
      {feedback && (
        <section className="pe-breakdown" aria-label="Syllabus results">
          <h4>Marks by section</h4>
          {feedback.revisit && (
            <p className="pe-tip">
              <strong>Review first</strong> · {feedback.revisit.title}
            </p>
          )}
          {feedback.rows.length > 0 && (
            <dl>
              {feedback.rows.map(row => (
                <div key={row.code}>
                  <dt>
                    <strong>{row.code}</strong> · {row.title}
                  </dt>
                  <dd>
                    {row.points} / {row.maximum}
                  </dd>
                </div>
              ))}
            </dl>
          )}
          {feedback.missing > 0 && (
            <p>
              You started {rules.limit - feedback.missing} of {rules.limit}.
              Each missing attempt counts as zero in the total.
            </p>
          )}
          <p>Section marks cover attempted questions only.</p>
        </section>
      )}
      <small>Self-assessment stays on this page and is lost on reload.</small>
    </section>
  );
}

function Workspace({ attemptId, host, nunavut }: Props) {
  const {
    snapshot,
    state,
    selected,
    pick,
    closed,
    seconds,
    error,
    pending,
    conflict,
    locked,
    entry,
    shown,
    edit,
    draft,
    send,
    resume,
    save,
    resolve,
  } = useWritten(attemptId, host);
  const [confirm, setConfirm] = useState<number>();
  const confirming =
    confirm !== undefined && confirm === state?.revision && !conflict;
  const prompt = state?.prompts.find(p => p.id === selected);
  const used = state?.work.some(w => w.id === selected);
  const remaining =
    state?.prompts.filter(
      p => p.compulsory && !state.work.some(w => w.id === p.id)
    ).length ?? 0;
  const slots = rules.limit - (state?.work.length ?? 0);
  const allowed = slots > 0 && (prompt?.compulsory || slots > remaining);
  const index = state?.prompts.findIndex(p => p.id === selected) ?? -1;
  const guide = closed
    ? snapshot?.guides?.find(g => g.id === selected)
    : undefined;
  return (
    <section className="pe-tools pe-written">
      <div className="pe-wrap">
        <header>
          <div className="pe-mast">
            <span>Echelon</span>
            <span>First Class</span>
          </div>
        </header>
        <div className="pe-bar">
          {state && !closed && (
            <div className="pe-time" role="timer" aria-label="Time remaining">
              {clock(seconds)}
            </div>
          )}
          {state && <Calculator />}
        </div>
        {error && (
          <div className="pe-warning">
            <p role="alert">
              Couldn’t confirm the latest saved work. Check your connection and
              retry. The timer continues.
            </p>
            <button type="button" onClick={resume}>
              Retry
            </button>
          </div>
        )}
        {!snapshot || !state || !prompt || !shown ? (
          !error && <p role="status">Loading saved work…</p>
        ) : (
          <>
            <h2>{closed ? "Review your work" : "Written practice"}</h2>
            <p>
              {closed
                ? state.submission?.reason === "deadline"
                  ? "Time elapsed. Only confirmed work is included."
                  : "Submitted. Compare each attempt with its marking guide."
                : "Choose five of seven questions. Each is worth 20 marks. Starting a question uses one place permanently."}
            </p>
            {!closed && remaining > 0 && (
              <p className="pe-tip">
                {remaining} {remaining === 1 ? "place is" : "places are"}{" "}
                reserved for compulsory work.
              </p>
            )}
            {closed && draft && (
              <details className="pe-warning">
                <summary>
                  Unconfirmed work for question{" "}
                  {state.prompts.findIndex(p => p.id === draft.edit.id) + 1} was
                  excluded. View a local copy.
                </summary>
                <p className="pe-text">{draft.edit.typed}</p>
                <SketchPad
                  value={draft.edit.sketch}
                  readOnly
                  onChange={() => {}}
                />
              </details>
            )}
            <div className="pe-workspace">
              <aside className="pe-panel">
                <h3>{state.work.length} of 5 started</h3>
                <nav aria-label="Questions">
                  {state.prompts.map((p, i) => {
                    const place = state.work.findIndex(w => p.id === w.id);
                    return (
                      <button
                        type="button"
                        key={p.id}
                        aria-label={[
                          "Question " + (i + 1),
                          p.compulsory ? "compulsory" : "",
                          place === -1 ? "" : "attempt " + (place + 1),
                        ]
                          .filter(Boolean)
                          .join(", ")}
                        disabled={
                          (!!draft && !closed) ||
                          pending ||
                          error ||
                          conflict ||
                          confirming
                        }
                        aria-pressed={selected === p.id}
                        onClick={() => pick(p.id)}
                      >
                        <span>
                          {i + 1}
                          {p.compulsory ? "*" : ""}
                        </span>
                        {place !== -1 && <span aria-hidden>✓</span>}
                      </button>
                    );
                  })}
                </nav>
                <small>
                  ✓ Started{" "}
                  {state.prompts.some(p => p.compulsory)
                    ? " · * Compulsory"
                    : ""}
                </small>
                {!closed && (
                  <>
                    <p className="pe-save" role="status">
                      {error
                        ? "Save unconfirmed"
                        : conflict
                          ? "Review changes"
                          : pending
                            ? "Checking saved work…"
                            : draft
                              ? "Unsaved changes"
                              : state.revision
                                ? "Saved"
                                : "Ready"}
                    </p>
                    {draft && !conflict && (
                      <button
                        type="button"
                        onClick={save}
                        disabled={locked || error || pending}
                      >
                        Save now
                      </button>
                    )}
                  </>
                )}
              </aside>
              <article className="pe-panel">
                <h3>
                  Question {index + 1}
                  {prompt.compulsory ? " · Compulsory" : ""}
                </h3>
                <p className="pe-text">
                  {snapshot.prompts.find(p => p.id === selected)?.text}
                </p>
                {conflict && !closed && (
                  <div className="pe-warning">
                    <p role="alert">
                      The saved version changed in another tab. Review it before
                      continuing.
                    </p>
                    {draft && entry && (
                      <>
                        <p className="pe-text">{entry.typed}</p>
                        <SketchPad
                          value={entry.sketch}
                          readOnly
                          onChange={() => {}}
                        />
                      </>
                    )}
                    <button type="button" onClick={() => resolve(false)}>
                      Use saved version
                    </button>
                    {draft && entry && (
                      <button type="button" onClick={() => resolve(true)}>
                        Replace with my draft
                      </button>
                    )}
                  </div>
                )}
                {used ? (
                  <>
                    <label>
                      Your answer
                      <textarea
                        value={shown.typed}
                        readOnly={locked}
                        onChange={e => edit({ typed: e.target.value })}
                        maxLength={20000}
                        rows={6}
                        autoComplete="off"
                      />
                    </label>
                    <h4>Your sketch</h4>
                    <SketchPad
                      key={selected}
                      value={shown.sketch}
                      onChange={sketch => edit({ sketch })}
                      readOnly={locked}
                    />
                    {closed &&
                      (guide ? (
                        <>
                          <h4>Marking guide</h4>
                          <p className="pe-text">{guide.text}</p>
                        </>
                      ) : (
                        <p role="alert">Marking guide unavailable.</p>
                      ))}
                  </>
                ) : !closed && allowed ? (
                  <button
                    type="button"
                    className="pe-action"
                    disabled={locked || error}
                    onClick={() =>
                      void send({
                        type: "attempt",
                        attemptId,
                        id: selected,
                        expectedRevision: state.revision,
                      })
                    }
                  >
                    Start question {index + 1}
                  </button>
                ) : (
                  <p className="pe-tip">
                    {closed
                      ? "Not attempted."
                      : slots === 0
                        ? "You’ve started all five questions."
                        : "Complete the compulsory selection first."}
                  </p>
                )}
              </article>
            </div>
            {closed ? (
              <Review
                state={state}
                guides={snapshot?.guides}
                nunavut={nunavut}
              />
            ) : (
              slots === 0 && (
                <section className="pe-panel pe-grade">
                  {confirming && (
                    <>
                      <h3>Finish this paper?</h3>
                      <p>
                        Your five attempts will be locked, including any blank
                        answers.
                      </p>
                      <button
                        type="button"
                        onClick={() => setConfirm(undefined)}
                        disabled={pending}
                      >
                        Keep working
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="pe-action"
                    disabled={locked || error || pending || !!draft}
                    onClick={() =>
                      confirming
                        ? void send({
                            type: "submit",
                            attemptId,
                            expectedRevision: state.revision,
                          })
                        : setConfirm(state.revision)
                    }
                  >
                    {confirming ? "Confirm submission" : "Submit paper"}
                  </button>
                </section>
              )
            )}
            <footer>
              Exam practice · Check local rules for permitted aids and sketch
              arrangements.
            </footer>
          </>
        )}
      </div>
    </section>
  );
}
