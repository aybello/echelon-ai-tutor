import { lazy, Suspense, useRef, useState } from "react";
import { ArrowRight, MessageCircle } from "lucide-react";
import { useSearch } from "wouter";
import { equipmentChecks } from "@shared/equipmentChecks";
import { planLink, studyRoute } from "@shared/equipmentStudy";
import type { EquipmentPart } from "@shared/equipmentRegistry";

const Tutor = lazy(() => import("./AITutor"));

export function useEquipmentLesson(
  slug: string,
  practiceRoute: string,
  parts: readonly EquipmentPart[]
) {
  const search = useSearch();
  const requested = new URLSearchParams(search).get("part");
  const initialPart = parts.find(part => part.id === requested) ?? parts[0];
  const route = studyRoute(slug, practiceRoute, search);
  return { slug, initialPart, ...route, search };
}

type Lesson = ReturnType<typeof useEquipmentLesson>;

export function LessonStart({ lesson }: { lesson: Lesson }) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950">
      <div>
        <strong>{lesson.topic || "Guided lesson"} · 5 min</strong>
        <p className="mt-1">
          Start with {lesson.initialPart.label}. Follow the flow, then try the
          quick check.
        </p>
      </div>
      <a
        href="#lab-check"
        className="inline-flex min-h-10 items-center font-bold underline underline-offset-4"
      >
        Quick check and AI Tutor ↓
      </a>
    </div>
  );
}

export default function EquipmentLesson({
  lesson,
  part,
  title,
}: {
  lesson: Lesson;
  part: EquipmentPart;
  title: string;
}) {
  const [answer, setAnswer] = useState<number | null>(null);
  const [chat, setChat] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { course, topic, slug, practice, search } = lesson;
  const check = equipmentChecks[slug];
  if (!course || !check) return null;
  return (
    <section
      id="lab-check"
      aria-labelledby="lab-check-heading"
      className="mt-6 grid scroll-mt-24 overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-[1fr_1.45fr]"
    >
      <div className="bg-slate-900 p-5 text-white sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-teal-200">
          Explore with your tutor
        </p>
        <h2 className="mt-2 text-xl font-semibold" style={{ color: "white" }}>
          Study {part.label}
        </h2>
        <p className="mt-3 text-sm leading-6 text-slate-200">
          {part.examConnection}
        </p>
        <button
          type="button"
          ref={trigger}
          onClick={() => setChat(true)}
          aria-expanded={chat}
          className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-white px-4 text-sm font-bold text-slate-900"
        >
          <MessageCircle size={17} aria-hidden="true" />
          Ask AI Tutor about this part
        </button>
        <p className="mt-3 text-xs text-slate-300">
          {course.shortName} · Your usual tutor allowance applies.
        </p>
        {chat && (
          <Suspense fallback={<p role="status">Opening tutor…</p>}>
            <Tutor
              key={slug + part.id + course.courseKey}
              examType={course.courseKey}
              question={null}
              userAnswer={null}
              history={[]}
              patternMode={false}
              equipment={{
                slug,
                partId: part.id,
                title,
                label: part.label,
                introduction: part.function + " " + part.operatorLens,
              }}
              onClose={() => {
                setChat(false);
                trigger.current?.focus();
              }}
            />
          </Suspense>
        )}
      </div>
      <div className="p-5 sm:p-6">
        <h2
          id="lab-check-heading"
          className="text-xs font-bold uppercase tracking-wider text-teal-800"
        >
          Quick check · Ungraded
        </h2>
        <fieldset className="mt-2 min-w-0">
          <legend className="mb-3 font-semibold leading-6 text-slate-900">
            {check.question}
          </legend>
          {check.choices.map((choice, i) => (
            <button
              key={choice}
              type="button"
              aria-pressed={answer === i}
              onClick={() => setAnswer(i)}
              className={
                "mb-2 flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm " +
                (answer !== i
                  ? "border-slate-200 text-slate-700 hover:bg-slate-50"
                  : i === check.answer
                    ? "border-teal-600 bg-teal-50 text-teal-950"
                    : "border-amber-600 bg-amber-50 text-amber-950")
              }
            >
              <strong>{String.fromCharCode(65 + i)}</strong>
              {choice}
            </button>
          ))}
        </fieldset>
        <div role="status" className="text-sm leading-6 text-slate-700">
          {answer !== null && (
            <p>
              <strong>
                {answer === check.answer ? "Correct. " : "Try again. "}
              </strong>
              {check.explanation}
            </p>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <a
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-800 px-4 text-sm font-bold text-white hover:bg-teal-900"
            href={practice}
          >
            {topic
              ? "Practise " + topic
              : "Open " + course.shortName + " practice"}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
          {topic && (
            <a
              className="text-sm font-semibold text-teal-800 underline"
              href={planLink(course.courseKey, null, search)}
            >
              My study plan
            </a>
          )}
        </div>
        <p className="mt-2 text-xs leading-5 text-slate-600">
          Saved course practice answers update your study plan. This quick check
          is for self‑study.
        </p>
      </div>
    </section>
  );
}
