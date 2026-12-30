import { useContext, useEffect, useRef, useState } from "react";
import { QueryClientContext } from "@tanstack/react-query";
import { trpc } from "@/lib/trpc";
import { createOperationDispatchGuard } from "@/lib/trpcLinks";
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
type IdentityRead = { isLoading?: boolean; isFetching?: boolean; isError?: boolean; status?: string; fetchStatus?: string };
export function practiceIdentityPending(...reads: IdentityRead[]): boolean {
  return reads.some(read => read.isLoading || read.isFetching || read.isError ||
    (read.status !== undefined && read.status !== "success") ||
    (read.fetchStatus !== undefined && read.fetchStatus !== "idle"));
}
export function usePracticeIdentityPending(): boolean {
  const oauth = trpc.auth.me.useQuery(undefined, { retry: false });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false });
  return practiceIdentityPending(oauth, email);
}
/** Read authoritative cache state at dispatch, even before React has rendered a
 * refetch notification. No new auth requests or global identity state are used.
 */
export function usePracticeDispatchReady(courseKey: string) {
  const client = useContext(QueryClientContext);
  return (originalActor: string) => {
    // Legacy embedded callers without React Query still use their live refs.
    if (!client) return true;
    const oauth = client.getQueryState<{ id: number } | null>([["auth", "me"], { type: "query" }]);
    const email = client.getQueryState<{ email?: string } | null>([["dashboardAuth", "me"], { type: "query" }]);
    if (!oauth || !email || oauth.isInvalidated || email.isInvalidated || practiceIdentityPending(oauth, email)) return false;
    const identity = oauth.data ? `user:${oauth.data.id}` : email.data?.email?.trim().toLowerCase();
    const course = resolveCourseKey(courseKey);
    const actor = identity && course ? JSON.stringify({ identity, courseKey: course.courseKey }) : "unverified";
    return actor === originalActor;
  };
}
export function useVerifiedPracticeSaveScope(courseKey: string, passive = false): PracticeSaveScope | null {
  // Presentation panels can hide and remount during an existing identity check.
  // They observe that check, rather than starting another stale-cache refetch.
  const oauth = trpc.auth.me.useQuery(undefined, { retry: false, ...(passive && { refetchOnMount: false }) });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false, ...(passive && { refetchOnMount: false }) });
  if (practiceIdentityPending(oauth, email)) return null;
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
export function useStablePracticeActorKey(courseKey: string, anonymous?: { current: boolean }, pending?: { current: boolean }, passive = false): string {
  const oauth = trpc.auth.me.useQuery(undefined, { retry: false, ...(passive && { refetchOnMount: false }) });
  const email = trpc.dashboardAuth.me.useQuery(undefined, { retry: false, ...(passive && { refetchOnMount: false }) });
  const settled = useRef("unverified");
  const checking = practiceIdentityPending(oauth, email);
  if (pending) pending.current = checking;
  if (oauth.isError || email.isError || oauth.isLoading || email.isLoading) {
    settled.current = "unverified";
    if (anonymous) anonymous.current = false;
  } else if (!checking) {
    const identity = oauth.data ? `user:${oauth.data.id}` : email.data?.email?.trim().toLowerCase();
    const course = resolveCourseKey(courseKey);
    if (anonymous) anonymous.current = !!course && oauth.data === null && email.data !== undefined && !identity;
    settled.current = identity && course ? JSON.stringify({ identity, courseKey: course.courseKey }) : "unverified";
  }
  return settled.current;
}
export default function PracticeSaveStatus({ courseKey }: { courseKey?: string }) {
  const scope = useVerifiedPracticeSaveScope(courseKey ?? "", true);
  const t = useStudyText();
  const guest = useRef(false);
  const checking = useRef(false);
  const actor = useStablePracticeActorKey(courseKey ?? "", guest, checking, true);
  const lifetime = useRef({ actor, generation: 0 });
  if (lifetime.current.actor !== actor) lifetime.current = { actor, generation: lifetime.current.generation + 1 };
  const dispatchReady = usePracticeDispatchReady(courseKey ?? "");
  const dispatchGuard = useRef(createOperationDispatchGuard()).current;
  const activeScope = useRef<string | null>(null);
  activeScope.current = scope ? key(scope) : null;
  const mounted = useRef(true);
  const busy = useRef(false);
  const [retrying, setRetrying] = useState(false);
  const [, render] = useState(0);
  const mutation = trpc.quiz.logAttempt.useMutation({ retry: false, networkMode: "always", trpc: dispatchGuard.trpc });
  useEffect(() => {
    mounted.current = true;
    // Acknowledgement markers otherwise accumulate for the life of the browser profile.
    try { prunePracticeSaveAcknowledgements(window.localStorage); } catch { /* Pruning is housekeeping only. */ }
    const changed = () => render(value => value + 1);
    listeners.add(changed);
    window.addEventListener("storage", changed);
    return () => { mounted.current = false; activeScope.current = null; listeners.delete(changed); window.removeEventListener("storage", changed); };
  }, []);
  // Say "not signed in" only once that is settled. During a check, or if it fails, the learner may well be signed in.
  if (!scope) return <p role="status" className="px-4 py-2 text-xs">{t(guest.current && !checking.current ? "save.guest" : "save.checking")}</p>;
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
    const originalLifetime = lifetime.current;
    const isActive = () => mounted.current && lifetime.current === originalLifetime &&
      activeScope.current === key(originalScope) && dispatchReady(key(originalScope));
    // A sent request can acknowledge while identity is pending or this panel is
    // unmounted. Only notify exact-item observers; they independently enforce
    // their own mounted owner/generation/payload guards before reconciliation.
    const canReconcileAcknowledgement = () => lifetime.current === originalLifetime;
    try {
      const message = await retryPendingPracticeSave(window.localStorage, originalScope, item.operationId,
        input => mutation.mutateAsync(dispatchGuard.bind(input, isActive)), isActive, canReconcileAcknowledgement);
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
  // Amber means the learner should look at something. "Answer saved" is good news, so it stays quiet.
  const attention = pending.length > 0 || warnings.length > 0 || unavailable;
  return <div role="status" aria-live="polite" className={attention ? "border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-slate-900" : "px-4 py-1 text-xs text-slate-600"}>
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
