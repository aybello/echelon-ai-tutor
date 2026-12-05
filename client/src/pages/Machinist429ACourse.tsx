import { useEffect, useMemo, useState } from 'react';
import { trpc } from '@/lib/trpc';
import SiteNav from '@/components/SiteNav';
import { usePageMeta } from '@/hooks/usePageMeta';
import { IdentityBoundary, type Api } from './Machinist429AReview';

const VERSION = '429a-2026-12-v1';
export default function Machinist429ACourse() {
  usePageMeta({ title: 'Free 429A / Red Seal Machinist Course | Echelon Institute', description: 'Eight study lessons, 115 original practice questions and a separate 135-question four-hour mock. Free, with no account or checkout.', path: '/machinist-429a' });
  const utils = trpc.useUtils();
  const api: Api = useMemo(() => utils.client.machinistCourse, [utils]);
  const [owner, setOwner] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [epoch, setEpoch] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    setFailed(false); setOwner(null);
    const open = async () => await api.open.mutate({ owner: '', version: VERSION });
    // A shared origin lock prevents concurrent first-tab cookie replacement.
    const request = (async () => navigator.locks ? await navigator.locks.request('echelon:429a:guest-bootstrap', { signal: abort.signal }, open) : await open())();
    request.then(book => {
      if (abort.signal.aborted) return;
      if (!book.owner.startsWith('guest:') || book.version !== VERSION) setFailed(true);
      else setOwner(book.owner);
    }, () => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, [api, epoch]);
  return <div className="min-h-screen bg-slate-50 text-slate-950">
    <SiteNav currentPath="/machinist-429a" variant="marketing" />
    <main className="mx-auto w-full max-w-3xl space-y-4 px-3 py-6 sm:px-6">
      <header className="space-y-3 rounded-xl bg-blue-950 p-5 text-white sm:p-7">
        <p className="font-semibold text-blue-100">Echelon Institute · Free course</p>
        <h1 className="text-2xl font-bold sm:text-3xl">Ontario 429A / Red Seal Machinist</h1>
        <p>250 original questions. Eight study lessons. Learn at your own pace, then test yourself with a separate four-hour mock.</p>
        <p className="font-semibold">Free access. No account, payment or checkout required.</p>
      </header>
      <p className="rounded-lg border border-slate-300 bg-white p-4 text-sm">Independent exam preparation, not an official exam, certification or proof of workplace competence. Not a substitute for qualified supervision and approved machine procedures. Content has not been approved by a human machinist.</p>
      {failed ? <section className="space-y-3 rounded-xl border border-slate-300 bg-white p-4"><p role="alert">The course could not load. Check your connection and allow this site's course cookie, then retry. If the problem persists, clear this site's machinist_429a_guest cookie and reload. Clearing it removes access to saved mock attempts.</p><button className="min-h-11 rounded-md bg-blue-900 px-4 py-2 font-semibold text-white" onClick={() => setEpoch(n => n + 1)}>Retry free course</button></section>
        : owner ? <IdentityBoundary key={owner} api={api} owner={owner} publicCourse /> : <p role="status">Opening your free course…</p>}
      <footer className="space-y-2 border-t border-slate-300 pt-4 text-sm text-slate-700">
        <p>Progress stays in this browser tab, not an account. Keep cookies enabled. A server restart can invalidate an unfinished mock. Each browser can start up to eight mocks per four hours. Submit before the four-hour deadline to receive a score and review.</p>
        <a className="inline-flex min-h-11 items-center font-semibold text-blue-900 underline" href="/#courses">Back to all courses</a>
      </footer>
    </main>
  </div>;
}
