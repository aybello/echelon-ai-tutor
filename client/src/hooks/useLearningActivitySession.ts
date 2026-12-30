import { createContext, useContext, useEffect, useRef, useState } from "react";
import { createTRPCClient, httpLink } from "@trpc/client";
import { hashKey, QueryClientContext } from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import superjson from "superjson";
import type { AppRouter } from "../../../server/routers";
import { createStudyRecorder, type StudyStatus } from "@/lib/studyRecorder";
import { trpc } from "@/lib/trpc";

// Optional owner permission survives ordinary route cleanup, but a retired
// account must never dispatch a queued start or final interval with new cookies.
export const LearningActivityLifetime = createContext<(() => boolean) | undefined>(undefined);

export type LearningActivityType =
  "quiz" | "mock_exam" | "flashcards" | "process_guide" | "ai_tutor";
type Options = {
  courseKey: string;
  activityType: LearningActivityType;
  enabled: boolean;
  identityKey?: string;
  // A recheck holds the existing recorder, including a failed/outstanding start.
  // Keep identityKey stable until the owner is known; pending is not retirement.
  // A callback also fences route-cleanup drains after this hook unmounts.
  pending?: boolean | (() => boolean);
  // Capture an owner-only permission that survives ordinary route cleanup.
  // It must not turn false for a same-account recheck (use pending for that).
  isCurrent?: () => boolean;
  // Opt in with the settled practice identity ("user:<id>" or normalized email),
  // null for unverified. The retained QueryClient, not route-owned refs, then
  // authorizes every dispatch through cleanup. Omit for legacy/QC lifetimes.
  authIdentity?: string | null;
  topic?: string | null;
  unitsCompleted?: number;
  score?: number;
  total?: number;
};
// A separate non-batched transport keeps each final request small and permits it
// to finish during a page close. The normal verified cookies remain authoritative.
const createDelivery = (canDispatch: () => boolean) => createTRPCClient<AppRouter>({
  links: [
    httpLink({
      url: "/api/trpc",
      transformer: superjson,
      fetch: (input, init) => {
        if (!canDispatch()) return Promise.reject(new Error("Study delivery paused or owner retired"));
        return fetch(input, { ...init, credentials: "include", keepalive: true });
      },
    }),
  ],
});
export function useLearningActivitySession(options: Options) {
  const lifetime = useContext(LearningActivityLifetime);
  // Optional context access preserves hook users without a QueryClientProvider.
  const queryClient = useContext(QueryClientContext);
  const [state, setState] = useState<{
    status: StudyStatus;
    unsavedSeconds: number;
  }>({ status: "ready", unsavedSeconds: 0 });
  const values = useRef(options);
  values.current = options;
  // Replacing this token retires every old recorder/drain, even if the same
  // identityKey is later selected again. Fence before effect cleanup can run.
  const owner = useRef({ identityKey: options.identityKey });
  if (owner.current.identityKey !== options.identityKey) {
    owner.current = { identityKey: options.identityKey };
  }
  const currentOwner = owner.current;
  const isPending = () => typeof values.current.pending === "function"
    ? values.current.pending() : values.current.pending === true;
  const pending = isPending();
  const settledEnabled = useRef(false);
  if (!pending) settledEnabled.current = options.enabled;
  const enabled = settledEnabled.current;
  const retryRef = useRef(() => {});
  useEffect(() => {
    retryRef.current = () => {};
    if (!enabled || !options.courseKey) {
      setState({ status: "ready", unsavedSeconds: 0 });
      return;
    }
    let disposed = false;
    let retired = false;
    const ownerPermission = options.isCurrent;
    const verifyAuth = options.authIdentity !== undefined;
    const authKey = getQueryKey(trpc.auth.me, undefined, "query");
    const emailKey = getQueryKey(trpc.dashboardAuth.me, undefined, "query");
    const authHash = hashKey(authKey);
    const emailHash = hashKey(emailKey);
    const cache = queryClient?.getQueryCache();
    const authPending = () => {
      if (!verifyAuth) return false;
      if (!queryClient || !options.authIdentity) { retired = true; return true; }
      const oauth = queryClient.getQueryState<{ id: number | string } | null>(authKey);
      const email = queryClient.getQueryState<{ email?: string | null } | null>(emailKey);
      // OAuth takes precedence. Its settled replacement is already enough to
      // retire this owner, even if the email query is still checking separately.
      if (oauth?.status === "success" && oauth.fetchStatus === "idle" && !oauth.isInvalidated) {
        if (oauth.data ? `user:${oauth.data.id}` !== options.authIdentity : options.authIdentity.startsWith("user:")) retired = true;
      }
      // Missing/error/paused/invalidated reads never permit a write. A retained
      // result is not proof while either authoritative identity query rechecks.
      if (!oauth || !email || oauth.status !== "success" || email.status !== "success" ||
          oauth.fetchStatus !== "idle" || email.fetchStatus !== "idle" ||
          oauth.isInvalidated || email.isInvalidated) return true;
      const identity = oauth.data ? `user:${oauth.data.id}` : email.data?.email?.trim().toLowerCase();
      if (identity !== options.authIdentity) retired = true;
      return false;
    };
    let unsubscribe: (() => void) | undefined;
    const releaseAuthority = () => { unsubscribe?.(); unsubscribe = undefined; };
    if (verifyAuth && cache) {
      // Subscribe synchronously to cache transitions, not React's scheduled
      // observers: A -> B -> A between two drain ticks must stay retired.
      unsubscribe = cache.subscribe(event => {
        if (event.query.queryHash !== authHash && event.query.queryHash !== emailHash) return;
        if (event.type === "removed") retired = true;
        authPending();
        if (retired) releaseAuthority();
      });
    }
    const isCurrent = () => {
      authPending();
      if (owner.current !== currentOwner || lifetime?.() === false || ownerPermission?.() === false) retired = true;
      if (retired) releaseAuthority();
      return !retired;
    };
    // Do not pass pending into recorder.isCurrent: false permanently closes its
    // queue. Gate every entry point AND the final transport dispatch instead.
    const canDispatch = () => isCurrent() && !authPending() &&
      // Route-owned callbacks freeze on unmount, including a pending=true ref.
      // Once detached the live cache alone decides same-owner pending recovery.
      ((disposed && verifyAuth) || !isPending());
    const delivery = createDelivery(canDispatch);
    const recorder = createStudyRecorder({
      key: () => crypto.randomUUID(),
      isCurrent,
      start: (sessionKey, startedAt) => {
        if (!canDispatch()) return Promise.reject(new Error("Study delivery paused or owner retired"));
        return delivery.training.start.mutate({
          sessionKey,
          startedAt,
          courseKey: options.courseKey,
          activityType: options.activityType,
          topic: values.current.topic?.slice(0, 128) || undefined,
        });
      },
      write: (payload, complete) => {
        if (!canDispatch()) return Promise.reject(new Error("Study delivery paused or owner retired"));
        return complete
          ? delivery.training.complete.mutate(payload)
          : delivery.training.heartbeat.mutate(payload);
      },
      values: () => ({
        unitsCompleted: Math.max(0, values.current.unitsCompleted ?? 0),
        topic: values.current.topic?.slice(0, 128) || undefined,
        score: values.current.score,
        total: values.current.total,
      }),
      status: (status, unsavedSeconds) => {
        if (!disposed && isCurrent()) setState({ status, unsavedSeconds });
      },
    });
    const interact = () => { if (canDispatch()) recorder.interact(); };
    const flush = () => { if (canDispatch()) void recorder.flush(); };
    const stop = () => { if (canDispatch()) void recorder.stop(); };
    retryRef.current = flush;
    const pagehide = (event: PageTransitionEvent) => {
      if (event.persisted) flush();
      else stop();
    };
    const visibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach(event =>
      window.addEventListener(event, interact, { passive: true })
    );
    window.addEventListener("online", flush);
    window.addEventListener("pagehide", pagehide);
    document.addEventListener("visibilitychange", visibility);
    const tick = window.setInterval(
      () => { if (canDispatch()) recorder.tick(document.visibilityState === "visible"); },
      1000
    );
    const timer = window.setInterval(flush, 5000);
    return () => {
      disposed = true;
      window.clearInterval(tick);
      window.clearInterval(timer);
      events.forEach(event => window.removeEventListener(event, interact));
      window.removeEventListener("online", flush);
      window.removeEventListener("pagehide", pagehide);
      document.removeEventListener("visibilitychange", visibility);
      stop();
      // SPA navigation may race a response. Drain the same immutable queue for
      // a bounded period, but never while identity is pending or after retirement.
      if (recorder.finished) { releaseAuthority(); return; }
      const drain = window.setInterval(() => {
        if (recorder.finished) { window.clearInterval(drain); releaseAuthority(); }
        else stop();
      }, 5000);
      window.setTimeout(() => {
        window.clearInterval(drain);
        // No late response may continue a detached queue after its authority
        // subscription ends; otherwise an unobserved A -> B -> A could revive it.
        if (verifyAuth) retired = true;
        releaseAuthority();
      }, 60000);
    };
  }, [
    options.courseKey,
    options.activityType,
    enabled,
    currentOwner,
    lifetime,
    options.authIdentity,
    queryClient,
  ]);
  useEffect(() => {
    if (!pending) retryRef.current();
  }, [pending]);
  return { ...state, retry: () => {
    if (owner.current === currentOwner) retryRef.current();
  } };
}
