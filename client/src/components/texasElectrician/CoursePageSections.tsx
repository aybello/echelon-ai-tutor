import TradeCourseFaq from "@/components/TradeCourseFaq";
import {
  TEXAS_ELECTRICIAN_EXAM_PARTS, TEXAS_ELECTRICIAN_EXAM_SECTIONS, TEXAS_ELECTRICIAN_EXAM_SOURCE, TEXAS_ELECTRICIAN_FAQ,
  TEXAS_ELECTRICIAN_FREE_TOOLS, TEXAS_ELECTRICIAN_PASS_RATE,
} from "@shared/texasElectricianPage";
import type { CourseSeoContent } from "@shared/courseSeoContent";

const eyebrow = "text-sm font-bold uppercase tracking-[0.14em] text-blue-700";
const link = "font-semibold text-blue-700 underline";
const most = Math.max(...TEXAS_ELECTRICIAN_EXAM_SECTIONS.map(section => section.questions));

/** The exam itself, then what studying here looks like. */
export function TexasElectricianExam({ example }: { example: CourseSeoContent }) {
  return <>
    <section aria-labelledby="exam-tx-heading" className="mx-auto max-w-6xl px-6 pt-12">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className={eyebrow}>The exam at a glance</p>
        <h2 id="exam-tx-heading" className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Two parts, and you need to pass both</h2>
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {TEXAS_ELECTRICIAN_EXAM_PARTS.map(part => <div key={part.key} className="rounded-xl bg-slate-50 p-4 sm:p-5">
            <h3 className="text-lg font-bold text-slate-950">{part.name}</h3>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              {part.facts.map(fact => <div key={fact.label} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 text-sm leading-5 text-slate-600">{fact.label}</dt>
                <dd className="text-xl font-black text-slate-950 sm:text-2xl">{fact.value}</dd>
              </div>)}
            </dl>
          </div>)}
        </div>
        <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 leading-7 text-slate-800">
          <strong>Most attempts fail.</strong> {TEXAS_ELECTRICIAN_PASS_RATE.text}{" "}
          <a className={link} href={TEXAS_ELECTRICIAN_PASS_RATE.href}>See the TDLR figures</a>.
        </p>
        <h3 className="mt-8 text-lg font-bold text-slate-950">Where the scored questions come from</h3>
        <p aria-hidden="true" className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-5 rounded-full bg-blue-700" />Knowledge</span>
          <span className="inline-flex items-center gap-2"><span className="h-2.5 w-5 rounded-full bg-amber-500" />Calculations</span>
        </p>
        <ul className="mt-4 space-y-4">
          {TEXAS_ELECTRICIAN_EXAM_SECTIONS.map(section => <li key={section.code} className="grid gap-x-6 gap-y-1 sm:grid-cols-[1fr_minmax(0,19rem)] sm:items-center">
            <div>
              <strong className="text-slate-950">{section.name}</strong>
              <p className="leading-6 text-slate-600">{section.covers}</p>
            </div>
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex h-2.5 flex-1 gap-0.5 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full bg-blue-700" style={{ width: `${(section.knowledge / most) * 100}%` }} />
                <span className="block h-full bg-amber-500" style={{ width: `${(section.calculations / most) * 100}%` }} />
              </span>
              <span className="w-44 text-sm font-semibold text-slate-700">{section.knowledge} knowledge, {section.calculations} calculation{section.calculations === 1 ? "" : "s"}</span>
            </div>
          </li>)}
        </ul>
        <p className="mt-6 text-sm text-slate-600">
          Source: <a className={link} href={TEXAS_ELECTRICIAN_EXAM_SOURCE.href}>{TEXAS_ELECTRICIAN_EXAM_SOURCE.label}</a>, checked January 2027.
        </p>
      </div>
    </section>

    <section aria-labelledby="example-tx-heading" className="mx-auto max-w-6xl px-6 pt-8">
      <div className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-2 lg:items-center">
        <div>
          <p className={eyebrow}>What studying here looks like</p>
          <h2 id="example-tx-heading" className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Work the problem, then find the rule</h2>
          <p className="mt-3 leading-7 text-slate-700">{example.focus}</p>
        </div>
        <div className="rounded-xl bg-blue-50 p-5 sm:p-6">
          <h3 className="text-sm font-bold uppercase tracking-[0.14em] text-blue-800">Worked example</h3>
          <p className="mt-3 text-lg font-semibold leading-7 text-slate-950">{example.question}</p>
          <p className="mt-4 border-t border-blue-200 pt-4 leading-7 text-slate-700">{example.explanation}</p>
        </div>
      </div>
    </section>
  </>;
}

/** What a visitor can use right now, and the questions people ask before paying. */
export function TexasElectricianFreeAndFaq({ example }: { example: CourseSeoContent }) {
  return <TradeCourseFaq tools={TEXAS_ELECTRICIAN_FREE_TOOLS}
    questions={[...TEXAS_ELECTRICIAN_FAQ, { question: example.faqQuestion, answer: example.faqAnswer }]} />;
}
