import { browserTopics, type StudySignal } from "@/lib/browserRevision";

export default function BrowserRevision<Id extends number | string>({ items, start }: {
  items: StudySignal<Id>[]; start: (id: Id) => void;
}) {
  const topics = browserTopics(items, Date.now());
  if (!topics.length) return null;
  const ready = topics.filter(row => row.fresh != null).length;
  return <details className="my-3 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-800">
    <summary className="cursor-pointer py-1 font-semibold">
      Topic mastery on this browser · {topics.filter(row => row.strong).length}/{topics.length} strong
      {ready > 0 && ` · ${ready} ready to check`}
    </summary>
    <p className="my-2 leading-6">First tries in this selection since tracking began. Strong requires at least five questions with 80% correct and, after an error, a correct first try on another question at least three days later.</p>
    <ul className="max-h-56 overflow-auto">
      {topics.map(row => <li key={row.topic} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 py-2">
        <span>{row.topic} · {row.right}/{row.first} correct {row.strong && "· Strong"}</span>
        {row.fresh != null ? <button type="button" className="min-h-11 font-semibold text-blue-800 underline"
          onClick={() => start(row.fresh!)}>Try a new question<span className="sr-only"> on {row.topic}</span></button>
          : row.checkAt != null && <span>Check again · {new Date(row.checkAt).toLocaleString()}</span>}
      </li>)}
    </ul>
  </details>;
}
