import changes from "../content/il-oh-exam-review-2026-12/corrections.json";

type ExamItem = {
  question: string;
  options: string | readonly string[];
  correctIndex: number;
  explanation: string;
  steps?: unknown;
};

const edits = new Map(changes.map(edit => [edit.bankKey + ":" + edit.questionNum, edit]));

/** Project only reviewed text on a fresh learner read. A newer edit, even a
 * reordered distractor, takes precedence. Never rewrite issued mock snapshots. */
export function clarifyExamFormat(bankKey: string, questionNum: number, row: ExamItem) {
  const original = { question: row.question, explanation: row.explanation };
  const edit = edits.get(bankKey + ":" + questionNum);
  if (!edit || row.steps != null) return original;
  const { expected, set } = edit;
  if (row.question !== expected.question || row.explanation !== expected.explanation ||
      row.correctIndex !== expected.correctIndex) return original;

  let options: unknown = row.options;
  if (typeof options === "string") {
    try { options = JSON.parse(options); } catch { return original; }
  }
  if (!Array.isArray(options) || options.length !== expected.options.length ||
      expected.options.some((option, index) => option !== options[index])) return original;

  return { question: set.question ?? row.question, explanation: set.explanation };
}

/** Keep the common path allocation-free and leave the original database row intact. */
export function reviewedExamRow<T extends ExamItem>(bankKey: string, questionNum: number, row: T): T {
  if (!bankKey?.startsWith("oh-") && !bankKey?.startsWith("il-")) return row;
  const text = clarifyExamFormat(bankKey, questionNum, row);
  return text.question === row.question && text.explanation === row.explanation ? row : { ...row, ...text };
}
