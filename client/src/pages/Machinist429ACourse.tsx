import { useEffect, useMemo, useState } from 'react';
import { trpc } from '@/lib/trpc';
import SiteNav from '@/components/SiteNav';
import { usePageMeta } from '@/hooks/usePageMeta';
import { IdentityBoundary, type Api } from './Machinist429AReview';

import { CourseFrame, CourseShell } from '@/components/MachinistCoursePresentation';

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
  return <CourseFrame>
    <SiteNav currentPath="/machinist-429a" variant="learning" courseTools={false} />
    <main className="practice-screen-main">
      {failed ? <CourseShell><section className="space-y-3 rounded-xl border border-slate-300 bg-white p-4"><p role="alert">The course could not load. Check your connection and allow this site's course cookie, then retry. If the problem persists, clear this site's machinist_429a_guest cookie and reload. Clearing it removes access to saved mock attempts.</p><button className="min-h-11 rounded-md bg-blue-900 px-4 py-2 font-semibold text-white" onClick={() => setEpoch(n => n + 1)}>Retry free course</button></section></CourseShell>
        : owner ? <IdentityBoundary key={owner} api={api} owner={owner} publicCourse />
        : <CourseShell><p role="status">Opening your free course…</p></CourseShell>}
      <div className="practice-content machinist-footer">
        <footer className="space-y-2 border-t border-slate-300 pt-4 text-sm text-slate-700">
          <a className="inline-flex min-h-11 items-center font-semibold text-blue-900 underline" href="/#courses">Back to all courses</a>
        </footer>
      </div>
    </main>
  </CourseFrame>;
}
