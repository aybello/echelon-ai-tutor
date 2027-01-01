import { lazy, Suspense } from "react";
import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import {
  ELECTRICIAN_309A_EXAM_FACTS, ELECTRICIAN_309A_EXAM_SECTIONS, ELECTRICIAN_309A_EXAM_SOURCE, ELECTRICIAN_309A_FAQ,
  ELECTRICIAN_309A_FREE_TOOLS, ELECTRICIAN_309A_SAMPLE_DRAWING,
} from "@shared/electrician309aPage";
import type { CourseSeoContent } from "@shared/courseSeoContent";

// All 22 drawings are in one file, and a visitor sees one of them.
const CircuitDrawing = lazy(() => import("./CircuitDrawings").then(module => ({ default: module.CircuitDrawing })));

const eyebrow = "text-sm font-bold uppercase tracking-[0.14em] text-blue-700";
const most = Math.max(...ELECTRICIAN_309A_EXAM_SECTIONS.map(section => section.questions));

/** The exam itself, then what studying here looks like. */
export function Electrician309AExam({ example }: { example: CourseSeoContent }) {
  return <>
    <section aria-labelledby="exam-309a-heading" className="mx-auto max-w-6xl px-6 pt-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className={eyebrow}>The exam at a glance</p>
        <h2 id="exam-309a-heading" className="mt-2 text-2xl font-bold tracking-tight text-slate-950">What you'll face on exam day</h2>
        <dl className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">
          {ELECTRICIAN_309A_EXAM_FACTS.map(fact => <div key={fact.label} className="flex flex-col-reverse justify-end rounded-xl bg-slate-50 p-3 sm:p-5">
            <dt className="mt-1 text-sm leading-5 text-slate-600 sm:text-base">{fact.label}</dt>
            <dd className="text-xl font-black text-slate-950 sm:text-3xl">{fact.value}</dd>
          </div>)}
        </dl>
        <h3 className="mt-8 text-lg font-bold text-slate-950">Where the questions come from</h3>
        <ul className="mt-4 space-y-4">
          {ELECTRICIAN_309A_EXAM_SECTIONS.map(section => <li key={section.code} className="grid gap-x-6 gap-y-1 sm:grid-cols-[1fr_minmax(0,14rem)] sm:items-center">
            <div>
              <strong className="text-slate-950">{section.name}</strong>
              <p className="leading-6 text-slate-600">{section.covers}</p>
            </div>
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="h-2.5 flex-1 rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-blue-700" style={{ width: `${(section.questions / most) * 100}%` }} />
              </span>
              <span className="w-28 text-sm font-semibold text-slate-700">{section.questions} questions</span>
            </div>
          </li>)}
        </ul>
        <p className="mt-6 text-sm text-slate-600">
          Source: <a className="font-semibold text-blue-700 underline" href={ELECTRICIAN_309A_EXAM_SOURCE.href}>{ELECTRICIAN_309A_EXAM_SOURCE.label}</a>, checked January 2027.
        </p>
      </div>
    </section>

    <section aria-labelledby="circuits-309a-heading" className="mx-auto max-w-6xl px-6 pt-8">
      <div className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <p className={eyebrow}>Practise on real circuits</p>
          <h2 id="circuits-309a-heading" className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Read the circuit, then work the numbers</h2>
          <p className="mt-3 leading-7 text-slate-700">{example.focus}</p>
          <div className="mt-6 rounded-xl bg-blue-50 p-5 sm:p-6">
            <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-blue-800">Worked example</h3>
            <p className="mt-3 text-lg font-semibold leading-7 text-slate-950">{example.question}</p>
            <p className="mt-4 border-t border-blue-200 pt-4 leading-7 text-slate-700">{example.explanation}</p>
          </div>
        </div>
        <div className="mx-auto min-h-[30rem] w-full max-w-sm">
          <Suspense fallback={null}><CircuitDrawing id={ELECTRICIAN_309A_SAMPLE_DRAWING} /></Suspense>
        </div>
      </div>
    </section>
  </>;
}

/** What a visitor can use right now, and the questions people ask before paying. */
export function Electrician309AFreeAndFaq({ example }: { example: CourseSeoContent }) {
  const questions = [...ELECTRICIAN_309A_FAQ, { question: example.faqQuestion, answer: example.faqAnswer }];
  return <section aria-labelledby="free-309a-heading" className="mx-auto max-w-6xl px-6 pb-16">
    <p className={eyebrow}>Free to use now</p>
    <h2 id="free-309a-heading" className="mt-2 text-3xl font-black tracking-tight">Start without an account</h2>
    <ul className="mt-7 grid gap-4 md:grid-cols-3">
      {ELECTRICIAN_309A_FREE_TOOLS.map(tool => <li key={tool.href}>
        <Link href={tool.href} className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-blue-300">
          <strong className="flex items-center justify-between gap-3 text-lg text-blue-800">{tool.label} <ArrowRight size={18} aria-hidden="true" className="shrink-0" /></strong>
          <span className="mt-2 leading-6 text-slate-600">{tool.text}</span>
        </Link>
      </li>)}
    </ul>
    <h2 className="mt-14 text-3xl font-black tracking-tight">Common questions</h2>
    <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-6 shadow-sm">
      {questions.map(item => <details key={item.question} className="py-4">
        <summary className="min-h-11 cursor-pointer py-2 text-lg font-semibold leading-7 text-slate-950">{item.question}</summary>
        <p className="mt-2 max-w-3xl pb-2 leading-7 text-slate-700">{item.answer}</p>
      </details>)}
    </div>
  </section>;
}
