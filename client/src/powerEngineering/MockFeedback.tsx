import { ArrowRight, BookOpen } from "lucide-react";
import type { readMockFeedback } from "../../../server/powerEngineering/mockFeedback";
import { paperFormat, type Paper } from "./papers";
import { areaFor, practiceTopics } from "./practiceTopics";
import { paperLabel } from "./provinceSelection";
import { syllabus } from "./topics";
import "./tools.css";
import "./mockFeedback.css";

type Feedback = Awaited<ReturnType<typeof readMockFeedback>>;
type Props = {
  paper: Paper;
  feedback: Feedback;
  practice: Parameters<typeof practiceTopics>[1];
  onPractice: (
    focus: ReturnType<ReturnType<typeof practiceTopics>["select"]>
  ) => void;
};
type Counts = Pick<
  Feedback["topics"][number],
  "total" | "correct" | "unanswered"
>;

function Bar({ correct, total, unanswered }: Counts) {
  return (
    <div className="pe-outcomes" aria-hidden="true">
      <span style={{ flex: correct }} />
      <span style={{ flex: total - correct - unanswered }} />
      <span style={{ flex: unanswered }} />
    </div>
  );
}

// Render the server's submitted summary. The host supplies the current
// authorized practice list and must recheck access when starting practice.
export function MockFeedback({ paper, feedback, practice, onPractice }: Props) {
  const unavailable = (
    <p role="alert">Open the submitted result for this paper again.</p>
  );
  if (paper !== feedback.paper || !Object.hasOwn(syllabus, paper))
    return unavailable;
  const format = paperFormat(paper);
  if (format.kind !== "multiple-choice") return unavailable;
  const labels = syllabus[paper];
  if (
    feedback.topics.length !== labels.length ||
    feedback.topics.some(
      ({ code, area }, i) =>
        code !== labels[i][0] || areaFor(paper, code) !== area
    )
  )
    return unavailable;
  const topics = feedback.topics.map((row, i) => ({
    ...row,
    title: labels[i][1],
  }));
  const { correct, total, unanswered } = topics.reduce(
    (a, b) => ({
      correct: a.correct + b.correct,
      total: a.total + b.total,
      unanswered: a.unanswered + b.unanswered,
    }),
    { correct: 0, total: 0, unanswered: 0 }
  );
  if (total !== format.presented) return unavailable;
  const missed = total - correct - unanswered;
  const showSections =
    feedback.areas.length > 1 && feedback.areas.length < topics.length;
  const target =
    unanswered === total
      ? undefined
      : topics.find(t => t.code === feedback.weakestTopic);
  let choices: ReturnType<typeof practiceTopics>;
  try {
    choices = practiceTopics(paper, practice);
  } catch {
    // Paper and practice can change in different renders of the host.
    return unavailable;
  }
  const offer = target && choices.options.find(row => row.code === target.code);
  return (
    <section className="pe-tools pe-feedback" aria-label="Mock exam results">
      <div className="pe-wrap">
        <header>
          <div className="pe-mast">
            <span>Echelon</span>
            <span>Power engineering</span>
          </div>
          <strong>{paperLabel(paper)}</strong>
        </header>
        <h2>Mock exam results</h2>
        <div className="pe-outcome-head">
          <section className="pe-panel pe-summary" aria-label="Score">
            <div>
              <b>{Math.round((100 * correct) / total)}%</b>
              <span>Practice target {format.passPercent}%</span>
            </div>
            <Bar correct={correct} total={total} unanswered={unanswered} />
            <p>
              <span>{correct} correct</span>
              <span>{missed} incorrect</span>
              <span>{unanswered} skipped</span>
            </p>
          </section>
          <section className="pe-panel pe-next">
            <small>
              <BookOpen aria-hidden size={18} />{" "}
              {target ? "Suggested review" : "Review"}
            </small>
            {target ? (
              <>
                <h3>{target.title}</h3>
                <p>
                  {target.correct} of {target.total} correct ·{" "}
                  {target.unanswered} skipped
                </p>
                {offer ? (
                  <button
                    type="button"
                    aria-label={"Practice this topic, " + target.title}
                    onClick={() => onPractice(choices.select(target.code))}
                  >
                    Practice this topic <ArrowRight aria-hidden />
                  </button>
                ) : (
                  <p>This topic is outside your current practice set.</p>
                )}
              </>
            ) : (
              <p>
                {correct === total
                  ? "You answered every question correctly."
                  : unanswered === total
                    ? "You skipped every question. Try another mock to identify topics to review."
                    : "Review your scores by topic below."}
              </p>
            )}
          </section>
        </div>
        <div className="pe-panel pe-breakdown">
          <h3>Scores by topic</h3>
          {feedback.areas.map(part => {
            const rows = topics.filter(t => t.area === part.area);
            return (
              <div key={part.area}>
                {showSections && (
                  <h4>
                    Section {part.area} · {part.correct} of {part.total} correct
                  </h4>
                )}
                <ul>
                  {rows.map(t => (
                    <li key={t.code}>
                      <strong>{t.title}</strong>
                      <Bar {...t} />
                      <span>
                        {t.correct} of {t.total} correct · {t.unanswered}{" "}
                        skipped
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
