import { useEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { listPendingPracticeSaves, practiceSaveRetryProblem, prunePracticeSaveAcknowledgements, removePendingPracticeSave, retryPendingPracticeSave, type PendingPracticeSave, type PracticeSaveScope } from "@/lib/practiceSaveOutbox";
import { resolveCourseKey } from "@shared/courseRegistry";
import { useStudyText } from "@/lib/studyLocale";

const listeners = new Set<() => void>();
const states = new Map<string, string>();
const volatileWarnings = new Map<string, Map<string, string>>();
// Keep this tab's active writes out of recovery. The durable record must
// survive a reload even when the original request never gets an acknowledgement.
const sending = new Set<string>();
const key = (scope: PracticeSaveScope) => JSON.stringify(scope);
export function notifyPracticeSave(scope: PracticeSaveScope, message: string, operation?: {
  operationId: string;
  sending?: boolean;
  unavailable?: boolean;
}) {
  states.set(key(scope), message);
  if (operation) {
    const { operationId, unavailable } = operation;
    if (operation.sending) sending.add(operationId);
    else sending.delete(operationId);
    const warnings = volatileWarnings.get(key(scope)) ?? new Map<string, string>();
    if (unavailable) warnings.set(operationId, message);
    else warnings.delete(operationId);
    volatileWarnings.set(key(scope), warnings);
  }
  for (const listener of listeners) listener();
}
export function useVerifiedPracticeSaveScope(courseKey: string): PracticeSaveScope | null {
  const oauth = trpc.auth.me.useQuery(undefined, { retry: false });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  if (oauth.isLoading || email.isLoading || oauth.isFetching || email.isFetching || oauth.isError || email.isError) return null;
  // Match practiceIdentity: an OAuth account takes precedence over an OTP email.
  const identity = oauth.data ? `user:${oauth.data.id}` : email.data?.email?.trim().toLowerCase();
  const course = resolveCourseKey(courseKey);
  return identity && course ? { identity, courseKey: course.courseKey } : null;
}
/** Queue ownership changes only on a settled identity result, not a refetch.
 * Saving still uses useVerifiedPracticeSaveScope and remains blocked while busy.
 * Initial loading/errors never establish an identity; logout/account changes
 * retire the prior queue as soon as their authoritative result settles.
 */
export function useStablePracticeActorKey(courseKey: string, anonymous?: { current: boolean }): string {
  const oauth = trpc.auth.me.useQuery(undefined, { retry: false });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  const settled = useRef("unverified");
  if (oauth.isError || email.isError || oauth.isLoading || email.isLoading) {
    settled.current = "unverified";
    if (anonymous) anonymous.current = false;
  } else if (!oauth.isFetching && !email.isFetching) {
    const identity = oauth.data ? `user:${oauth.data.id}` : email.data?.email?.trim().toLowerCase();
    const course = resolveCourseKey(courseKey);
    if (anonymous) anonymous.current = !!course && oauth.data === null && email.data !== undefined && !identity;
    settled.current = identity && course ? JSON.stringify({ identity, courseKey: course.courseKey }) : "unverified";
  }
  return settled.current;
}
export default function PracticeSaveStatus({ courseKey }: { courseKey?: string }) {
  const scope = useVerifiedPracticeSaveScope(courseKey ?? "");
  const t = useStudyText();
  const activeScope = useRef<string | null>(null);
  activeScope.current = scope ? key(scope) : null;
  const mounted = useRef(true);
  const busy = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const [, render] = useState(0);
  const mutation = trpc.quiz.logAttempt.useMutation({ retry: false });
  useEffect(() => {
    mounted.current = true;
    // Acknowledgement markers otherwise accumulate for the life of the browser profile.
    try { prunePracticeSaveAcknowledgements(window.localStorage); } catch { /* Pruning is housekeeping only. */ }
    const changed = () => render(value => value + 1);
    listeners.add(changed);
    window.addEventListener("storage", changed);
    return () => { mounted.current = false; activeScope.current = null; listeners.delete(changed); window.removeEventListener("storage", changed); };
  }, []);
  if (!scope) return <p role="status" className="px-4 py-2 text-xs">{t("save.localOnly")}</p>;
  let pending: PendingPracticeSave[] = [];
  let unavailable = false;
  try {
    pending = listPendingPracticeSaves(window.localStorage, scope).filter(item => !sending.has(item.operationId));
  } catch { unavailable = true; }
  const message = states.get(key(scope));
  const warnings = [...(volatileWarnings.get(key(scope))?.entries() ?? [])];
  async function retry(item: PendingPracticeSave) {
    if (!scope || busy.current || activeScope.current !== key(scope)) return;
    busy.current = true; setRetrying(true);
    const originalScope = scope;
    const isActive = () => mounted.current && activeScope.current === key(originalScope);
    try {
      const message = await retryPendingPracticeSave(window.localStorage, originalScope, item.operationId,
        input => mutation.mutateAsync(input), isActive);
      // Never show another learner's response in the currently active scope.
      notifyPracticeSave(originalScope, message);
    } catch { notifyPracticeSave(originalScope, t("save.storageNoRetry")); }
    finally { busy.current = false; if (mounted.current) setRetrying(false); }
  }
  function dismiss(item: PendingPracticeSave) {
    if (!scope || busy.current || activeScope.current !== key(scope)) return;
    let removed = false;
    try { removed = removePendingPracticeSave(window.localStorage, item.operationId); } catch { /* show honest warning */ }
    notifyPracticeSave(scope, removed ? t("save.dismissed") : t("save.dismissFailed"));
  }
  if (!pending.length && !message && !warnings.length && !unavailable) return null;
  return <div role="status" aria-live="polite" className="border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-slate-900">
    {message && <p>{message}</p>}
    {unavailable && <p>{t("save.storageUnavailable")}</p>}
    {warnings.map(([id, warning]) => <p key={id}>{warning} {t("save.noDurable")}</p>)}
    {pending.length > 0 && <p>{t(pending.length === 1 ? "save.pendingOne" : "save.pendingMany", { count: pending.length })}</p>}
    {pending.map(item => {
      const problem = practiceSaveRetryProblem(item, scope);
      return <div key={item.operationId} className="mt-2">
        <p>Question {item.questionId}: {problem ?? t("save.canResend")}</p>
        <button type="button" disabled={retrying || !!problem} onClick={() => void retry(item)} className="mr-3 underline">{t("save.retry")}</button>
        <button type="button" disabled={retrying} onClick={() => dismiss(item)} className="underline">{t("save.dismiss")}</button>
      </div>;
    })}
  </div>;
}
