// Server-only projection for the New York grade study candidate. Leave the
// activation inputs, ordinary course reads and database correction tools alone.
import { createHash } from "node:crypto";
import clarifications from "../../content/ny-operator-review-2026-12/clarifications.json";
import questions from "../../content/ny-operator-review-2026-12/corrections.json";
import notes from "../../content/ny-operator-review-2026-12/notes.json";

// SHA-256 of the parsed JSON, in release order. The original packages do not
// pin overviews.json. Pin both versions here so a partial edit, a reordered
// bank or drift outside a reviewed field cannot enter the grade candidate.
const snapshots = {
  "ny-water-treatment": {
    questions: {
      before: "a916ee449a34b3b01813a7f978fe1385077fd2db916f29b240afd417e3d9648d",
      after: "2a4bd91dc41b695c1a091afa5512f377a5084f6c77ed9af31207814cebf85242",
    },
    notes: {
      before: "51ebffd4774c40192152ff04dd15576df51660f2201eab8276acc0dcd531e077",
      after: "85e957f7f48986a7a82e09c8c781b1613c772e3b5829411322425fba10fe5124",
    },
  },
  "ny-water-distribution": {
    questions: {
      before: "2e3b195344f148b77c20c75f4f8856d5cbaf9d42cbab602e62b0433043990015",
      after: "5876b2d580e9726697fe6f5e35f0b29ee841b22e09bc0848de5ead06a90ee0c9",
    },
    notes: {
      before: "670311fc1c45ccd45ec065f23e85e97629b4d6eede8a7614a4de00d308b99b19",
      after: "12f69d0b0af99f65cfc8599b3ea215131dd124714fe3937da90558f63d1b9e27",
    },
  },
};

export type NYWaterKey = keyof typeof snapshots;

type WaterQuestion = {
  bankKey: string;
  questionNum: number;
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
};

type Overview = {
  keyPoints: { body: string }[];
  examTips: string[];
};

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function project<T>(
  key: NYWaterKey,
  kind: "questions" | "notes",
  source: T,
  edit: (copy: T) => void
): T {
  if (!Object.hasOwn(snapshots, key)) throw new Error("Unsupported NY water bank");
  const { before, after } = snapshots[key][kind];
  const stamp = digest(source);
  if (stamp === after) return structuredClone(source);
  if (stamp !== before) throw new Error(`${key} ${kind} are stale or partially corrected`);
  const copy = structuredClone(source);
  edit(copy);
  if (digest(copy) !== after) throw new Error(`${key} ${kind} failed projected snapshot verification`);
  return copy;
}

/** Use complete bank-250.json rows before filtering for a grade or a mode. */
export function projectNYWaterQuestions<T extends WaterQuestion>(
  key: NYWaterKey, rows: readonly T[]
): T[] {
  return project(key, "questions", [...rows], copy => {
    // Each clarification is guarded against the exact prior correction.
    for (const edit of [...questions, ...clarifications]) {
      if (edit.bankKey !== key) continue;
      const row = copy[edit.questionNum - 1];
      const { expected, set } = edit;
      if (row?.bankKey !== key || row.questionNum !== edit.questionNum ||
          row.question !== expected.question || row.explanation !== expected.explanation ||
          row.correctIndex !== expected.correctIndex ||
          JSON.stringify(row.options) !== JSON.stringify(expected.options)) {
        throw new Error(`${key}#${edit.questionNum} differs from the reviewed question`);
      }
      // Keep every alias in the source format consistent, including changed
      // answers whose position stayed the same. Never share the review array.
      const next = { ...expected, ...set };
      const options = [...next.options];
      const [optionA, optionB, optionC, optionD] = options;
      Object.assign(row, next, {
        options, optionA, optionB, optionC, optionD, correctAnswer: options[next.correctIndex],
      });
    }
  });
}

/** All eleven reviewed replacements cover a whole key point or exam tip. */
export function projectNYWaterNotes<T extends Record<string, Overview>>(
  key: NYWaterKey, overviews: T
): T {
  return project(key, "notes", overviews, copy => {
    for (const edit of notes) {
      if (edit.bankKey !== key) continue;
      const module = copy[edit.module];
      let hits = 0;
      const replace = (text: string) => {
        if (text !== edit.old) return text;
        hits++;
        return edit.new;
      };
      for (const point of module.keyPoints) point.body = replace(point.body);
      module.examTips = module.examTips.map(replace);
      if (hits !== 1) throw new Error(`${key} expected one matching note in ${edit.module}`);
    }
  });
}
