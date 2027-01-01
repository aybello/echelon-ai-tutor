import { ArrowRight } from "lucide-react";
import { Link } from "wouter";

type Props = {
  tools: readonly { label: string; text: string; href: string }[];
  questions: readonly { question: string; answer: string }[];
};

/** What a visitor can use right now, and the questions people ask before paying. Used by every trade course page. */
export default function TradeCourseFaq({ tools, questions }: Props) {
  return <section aria-labelledby="free-tools-heading" className="mx-auto max-w-6xl px-6 pb-16">
    <p className="text-sm font-bold uppercase tracking-[0.14em] text-blue-700">Free to use now</p>
    <h2 id="free-tools-heading" className="mt-2 text-3xl font-black tracking-tight">Start without an account</h2>
    <ul className="mt-7 grid gap-4 md:grid-cols-3">
      {tools.map(tool => <li key={tool.href}>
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
