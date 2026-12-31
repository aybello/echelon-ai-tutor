import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { getQueryKey } from "@trpc/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { useRoute } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { trpc } from "@/lib/trpc";
import { RecruitmentClock } from "@/lib/recruitmentClock";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ECHELON_LOGO_URL } from "@/components/SiteNav";
import FeedbackModal from "@/components/FeedbackModal";
import { usePageMeta } from "@/hooks/usePageMeta";
import { signInHref } from "@shared/funnelNavigation";
import {
  RECRUITMENT_CONSENT_VERSION,
  RECRUITMENT_NOTICE,
  recruitmentDifficultyLabel,
  type RecruitmentCandidateView,
} from "@shared/recruitmentAssessment";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// The server binds an assignment UUID to one verified candidate and one
// frozen form. The tab stores only a question index, never a candidate DTO.
// Read it only after authorization, and treat it as untrusted navigation.
const cursorKey = (assignmentId: string) => `recruitment:cursor:v1:${assignmentId}`;
function timedCursor(view: RecruitmentCandidateView) {
  try {
    const raw = window.sessionStorage.getItem(cursorKey(view.assignmentId));
    if (raw && /^\d+$/.test(raw) && Number(raw) < view.questions.length) return Number(raw);
  } catch { /* Storage may be blocked. */ }
  return 0;
}
function rememberCursor(assignmentId: string, index: number | null) {
  try {
    if (index === null) window.sessionStorage.removeItem(cursorKey(assignmentId));
    else window.sessionStorage.setItem(cursorKey(assignmentId), String(index));
  } catch { /* Navigation still works in memory. */ }
}
const DEADLINE_RECHECK_MIN_MS = 5000;
const DEADLINE_RECHECK_MAX_MS = 30000;
const DEADLINE_RECHECK_RETRIES = 3;
const FORM_WITHDRAWN_MESSAGE =
  "This assessment form is no longer available. Ask the hiring team to replace the assessment invitation.";
const card =
  "rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-8";
const isTerminal = (status: RecruitmentCandidateView["status"]) =>
  ["submitted", "timed_out", "expired", "revoked"].includes(status);
type SubmissionConfirmation = {
  data: RecruitmentCandidateView;
  epoch: number;
  revision: number;
};
const date = (ms: number) =>
  new Date(ms).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
function timeRemaining(ms: number) {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  return `${hours > 0 ? `${hours}:` : ""}${String(Math.floor((seconds % 3600) / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
function errorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "The server could not be reached. Check your connection and try again.";
}
function errorCode(error: unknown) {
  return (error as { data?: { code?: string } } | null)?.data?.code;
}
function ErrorNotice({
  message,
  onRetry,
  pending,
}: {
  message: string;
  onRetry?: () => void;
  pending?: boolean;
}) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <p>{message}</p>
      {onRetry && (
        <Button
          type="button"
          className="mt-3 min-h-11"
          variant="outline"
          disabled={pending}
          onClick={onRetry}
        >
          {pending ? "Checking…" : "Try again"}
        </Button>
      )}
    </div>
  );
}

export default function RecruitmentAssessment({
  params,
}: { params?: { assignmentId?: string } } = {}) {
  const [, routeParams] = useRoute("/recruitment/:assignmentId");
  const assignmentId = params?.assignmentId ?? routeParams?.assignmentId ?? "";
  usePageMeta({
    title: "Recruitment assessment | Echelon Institute",
    description: "Complete your employer's knowledge assessment.",
    noindex: true,
  });
  return (
    <div className="candidate-assessment min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-8">
          <a
            href="/"
            className="flex min-h-11 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <img src={ECHELON_LOGO_URL} alt="" className="h-8 w-8" />
            <span className="text-sm font-semibold">Echelon Institute</span>
          </a>
          <span className="text-xs font-medium text-slate-500 sm:text-sm">
            Recruitment assessment
          </span>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
        {UUID.test(assignmentId) ? (
          <CandidateAssessment key={assignmentId} assignmentId={assignmentId} />
        ) : (
          <div className={card}>
            <h1 className="text-2xl font-bold">
              This invitation link is not valid
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Ask the hiring team for the full assessment invitation link.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function CandidateAssessment({ assignmentId }: { assignmentId: string }) {
  const utils = trpc.useUtils();
  const queryClient = useQueryClient();
  const clock = useRef(new RecruitmentClock());
  // Responses from an earlier session must not restore its candidate data.
  const sessionEpoch = useRef(0);
  const authorizedFetch = useRef<{
    epoch: number;
    data: RecruitmentCandidateView;
    receivedMs: number | undefined;
  } | null>(null);
  const [fetchVersion, setFetchVersion] = useState(0);
  // Registered before useQuery's layout subscription starts its initial fetch.
  // Observe the real query fetch event, not render time or wall-clock updatedAt.
  useLayoutEffect(() => {
    let request: {
      startedMs: number;
      epoch: number;
      query: object;
    } | null = null;
    const queryKey = getQueryKey(
      trpc.recruitment.candidateGet,
      { assignmentId },
      "query"
    );
    return queryClient.getQueryCache().subscribe(event => {
      if (
        event.type !== "updated" ||
        event.query !==
          queryClient.getQueryCache().find({ queryKey, exact: true })
      )
        return;
      if (event.action.type === "fetch") {
        request = {
          startedMs: performance.now(),
          epoch: sessionEpoch.current,
          query: event.query,
        };
      } else if (event.action.type === "success" && !event.action.manual) {
        if (
          request &&
          request.epoch === sessionEpoch.current &&
          request.query === event.query
        ) {
          const receivedMs = performance.now();
          const next = event.query.state.data as RecruitmentCandidateView;
          if (!mayAcceptReceipt(next)) {
            // QueryClient already published this response. Restore only the
            // current epoch's accepted DTO, without granting the older receipt.
            const retained = authorizedFetch.current?.epoch === sessionEpoch.current
              ? authorizedFetch.current.data
              : viewRef.current;
            // Preserve exact receipt identity. setQueryData structural sharing
            // can clone the retained root and strand a pending passive merge.
            if (retained) event.query.setState({ data: retained });
            request = null;
            return;
          }
          authorizedFetch.current = {
            epoch: request.epoch,
            data: next,
            receivedMs,
          };
          invalidateCandidateReview(authorizedFetch.current.data);
          clock.current.record(
            event.query.state.data as RecruitmentCandidateView,
            request.startedMs,
            receivedMs
          );
          setFetchVersion(version => version + 1);
        }
        request = null;
      } else if (event.action.type === "error") {
        request = null;
        // Withdrawal/access denial must clear already delivered content as soon
        // as the server failure is known, not wait for a passive query effect.
        if (live.current) handleAccessFailure(event.action.error);
      }
    });
  }, [assignmentId, queryClient]);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const query = trpc.recruitment.candidateGet.useQuery(
    { assignmentId },
    {
      // Removing a query can cause its observer to recreate it. After a
      // session change only the explicit, epoch-checked refresh may read.
      enabled: !needsRefresh,
      retry: false,
      staleTime: Infinity,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      refetchOnMount: "always",
      trpc: { abortOnUnmount: true },
    }
  );
  const start = trpc.recruitment.start.useMutation();
  const save = trpc.recruitment.saveAnswer.useMutation();
  const submit = trpc.recruitment.submit.useMutation();
  const [view, setView] = useState<RecruitmentCandidateView | null>(null);
  const viewRef = useRef<RecruitmentCandidateView | null>(null);
  const live = useRef(true);
  // Retained DOM handlers must not acquire a replacement session's epoch/DTO.
  const renderingEpoch = sessionEpoch.current;
  const consentRef = useRef<{
    epoch: number;
    data: RecruitmentCandidateView;
  } | null>(null);
  // Includes manual reads and writes: a new action cannot overtake an in-flight save.
  const operation = useRef(false);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(
    () => typeof navigator === "undefined" || navigator.onLine
  );
  const [now, setNow] = useState(() => performance.now());
  const [accepted, setAccepted] = useState(false);
  const [index, setIndex] = useState(0);
  const cursorInitialized = useRef(false);
  const [message, setMessage] = useState("");
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [error, setError] = useState("");
  const [authRequired, setAuthRequired] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const [formWithdrawn, setFormWithdrawn] = useState(false);
  const [renderingConfirmation, setRenderingConfirmation] =
    useState<SubmissionConfirmation | null>(null);
  const confirmationRef = useRef<SubmissionConfirmation | null>(null);
  const submitOpen = renderingConfirmation !== null;
  const entryConsumed = useRef(false);
  const [sessionRefreshPending, setSessionRefreshPending] = useState(false);
  const [showCompletionFeedback, setShowCompletionFeedback] = useState(false);
  const deadlineRecheck = useRef<{
    deadlineMs: number;
    afterMs: number;
    failures: number;
  } | null>(null);
  const questionHeading = useRef<HTMLHeadingElement | null>(null);
  const questionCard = useRef<HTMLElement | null>(null);
  const questionBar = useRef<HTMLDivElement | null>(null);
  const questionGrid = useRef<HTMLElement | null>(null);

  function revealQuestionTarget(target: HTMLElement | null, focus: HTMLElement | null) {
    if (!target || !focus) return;
    // A long deadline, narrow viewport or larger text may wrap the pinned bar.
    target.style.scrollMarginTop = `${(questionBar.current?.offsetHeight ?? 0) + 12}px`;
    focus.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: "instant" });
  }


  useLayoutEffect(() => {
    live.current = true;
    return () => {
      // Invalidate captured handlers synchronously during teardown, including
      // effect replay. Cancel AND evict so a same-assignment remount cannot join
      // an earlier session's read, even when its transport ignores abort.
      live.current = false;
      sessionEpoch.current += 1;
      authorizedFetch.current = null;
      consentRef.current = null;
      confirmationRef.current = null;
      const filters = {
        queryKey: getQueryKey(
          trpc.recruitment.candidateGet,
          { assignmentId },
          "query"
        ),
        exact: true,
      };
      void queryClient.cancelQueries(filters);
      queryClient.removeQueries(filters);
    };
  }, [assignmentId, queryClient]);
  useEffect(() => {
    const connected = () => setOnline(true),
      disconnected = () => setOnline(false);
    window.addEventListener("online", connected);
    window.addEventListener("offline", disconnected);
    const tick = window.setInterval(() => setNow(performance.now()), 1000);
    return () => {
      window.removeEventListener("online", connected);
      window.removeEventListener("offline", disconnected);
      window.clearInterval(tick);
    };
  }, []);
  const clearCandidate = useCallback(() => {
    viewRef.current = null;
    authorizedFetch.current = null;
    consentRef.current = null;
    clock.current.clear();
    setView(null);
    setAccepted(false);
    // Keep only the numeric cursor within this assignment's keyed mount.
    // An authorized response supplies the questions, choices and deadline.
    setMessage("");
    setSaveState("idle");
    confirmationRef.current = null;
    setRenderingConfirmation(null);
    deadlineRecheck.current = null;
    // Remove only this assignment, never another candidate's query cache.
    const filters = {
      queryKey: getQueryKey(
        trpc.recruitment.candidateGet,
        { assignmentId },
        "query"
      ),
      exact: true,
    };
    void queryClient.cancelQueries(filters);
    queryClient.removeQueries(filters);
  }, [assignmentId, queryClient]);
  const handleAccessFailure = useCallback(
    (failure: unknown) => {
      const code = errorCode(failure);
      if (
        code !== "UNAUTHORIZED" &&
        code !== "FORBIDDEN" &&
        code !== "PRECONDITION_FAILED"
      )
        return false;
      entryConsumed.current = true;
      sessionEpoch.current += 1;
      clearCandidate();
      rememberCursor(assignmentId, null);
      setIndex(0);
      setNeedsRefresh(true);
      setAuthRequired(code === "UNAUTHORIZED");
      setForbidden(code === "FORBIDDEN");
      setFormWithdrawn(code === "PRECONDITION_FAILED");
      setError(
        code === "PRECONDITION_FAILED"
          ? FORM_WITHDRAWN_MESSAGE
          : errorMessage(failure)
      );
      return true;
    },
    [assignmentId, clearCandidate]
  );
  const isReviewedViewCurrent = () =>
    live.current &&
    renderingEpoch === sessionEpoch.current &&
    view !== null &&
    viewRef.current === view &&
    authorizedFetch.current?.epoch === renderingEpoch &&
    authorizedFetch.current.data === view;
  const isConfirmationCurrent = () =>
    isReviewedViewCurrent() &&
    renderingConfirmation !== null &&
    confirmationRef.current === renderingConfirmation &&
    renderingConfirmation.data === view &&
    renderingConfirmation.epoch === renderingEpoch &&
    renderingConfirmation.revision === view?.revision;
  function invalidateCandidateReview(next: RecruitmentCandidateView) {
    // Fence receipt before any render/passive merge can replace the visible DTO.
    if (viewRef.current && viewRef.current !== next) {
      consentRef.current = null;
      setAccepted(false);
    }
    if (confirmationRef.current && confirmationRef.current.data !== next) {
      confirmationRef.current = null;
      setRenderingConfirmation(null);
      setMessage(
        "Saved answers changed. Review the latest answers and open submission confirmation again."
      );
    }
  }
  function changeAccepted(value: boolean | "indeterminate") {
    if (!isReviewedViewCurrent() || view?.status !== "invited") return;
    consentRef.current = value === true
      ? { epoch: renderingEpoch, data: view }
      : null;
    setAccepted(value === true);
  }
  function changeSubmitOpen(open: boolean) {
    if (open && (!isReviewedViewCurrent() || view?.status !== "active")) return;
    const confirmation = open && view
      ? { data: view, epoch: renderingEpoch, revision: view.revision }
      : null;
    confirmationRef.current = confirmation;
    setRenderingConfirmation(confirmation);
  }
  function mayAcceptReceipt(next: RecruitmentCandidateView) {
    if (!live.current || next.assignmentId !== assignmentId) return false;
    // Compare both visible and accepted-but-not-yet-rendered receipts. A sent
    // mutation can settle after a newer read, including before passive merge.
    const accepted = authorizedFetch.current?.epoch === sessionEpoch.current
      ? authorizedFetch.current.data
      : null;
    return [viewRef.current, accepted].every(current => !current || !(
      next.revision < current.revision ||
      (next.revision === current.revision && next.serverNowMs < current.serverNowMs) ||
      (isTerminal(current.status) && !isTerminal(next.status))
    ));
  }
  const mergeServerView = useCallback(
    (next: RecruitmentCandidateView, receivedMs?: number) => {
      if (!mayAcceptReceipt(next)) return;
      invalidateCandidateReview(next);
      if (next.status !== "active") {
        rememberCursor(assignmentId, null);
      } else if (!cursorInitialized.current && next.timeLimitMinutes !== null) {
        cursorInitialized.current = true;
        setIndex(timedCursor(next));
      }
      const monotonicMs = performance.now();
      clock.current.merge(next, monotonicMs);
      if (isTerminal(next.status)) {
        deadlineRecheck.current = null;
      } else if (receivedMs !== undefined) {
        // The server sampled before receipt: waiting the entire remaining
        // duration from receipt cannot trigger a blocking read early. The
        // conservative display clock must never schedule operations.
        const recheck = deadlineRecheck.current?.deadlineMs === next.deadlineMs;
        deadlineRecheck.current = {
          deadlineMs: next.deadlineMs,
          afterMs:
            receivedMs +
            Math.max(
              recheck ? DEADLINE_RECHECK_MIN_MS : 0,
              next.deadlineMs - next.serverNowMs
            ),
          failures: 0,
        };
      } else if (deadlineRecheck.current?.deadlineMs !== next.deadlineMs) {
        deadlineRecheck.current = null;
      }
      // A subsequent effect/cache merge of this response is not a new receipt
      // and must not postpone the check or reset its failure backoff.
      if (authorizedFetch.current?.data === next)
        authorizedFetch.current.receivedMs = undefined;
      viewRef.current = next;
      setView(next);
      setNow(monotonicMs);
    },
    [assignmentId]
  );
  useEffect(() => {
    // Cached success is not proof that the current session owns this invitation.
    if (query.isError) {
      handleAccessFailure(query.error);
      return;
    }
    const mayConsume =
      !entryConsumed.current ||
      (!needsRefresh && !sessionRefreshPending && !authRequired && !forbidden);
    const authorization = authorizedFetch.current;
    if (
      mayConsume &&
      authorization?.epoch === sessionEpoch.current &&
      authorization.data === query.data &&
      query.isFetchedAfterMount &&
      !query.isFetching &&
      query.isSuccess &&
      query.data
    ) {
      entryConsumed.current = true;
      mergeServerView(query.data, authorization.receivedMs);
    }
  }, [
    query.data,
    query.error,
    query.isError,
    query.isSuccess,
    query.isFetchedAfterMount,
    query.isFetching,
    fetchVersion,
    needsRefresh,
    sessionRefreshPending,
    authRequired,
    forbidden,
    mergeServerView,
    handleAccessFailure,
  ]);
  function commitServerView(
    next: RecruitmentCandidateView,
    requestStartedMs: number
  ) {
    if (!mayAcceptReceipt(next)) return false;
    const receivedMs = performance.now();
    // Own mutation responses are current receipts too. A manual setData below
    // must not leave the preceding fetch DTO as the action capability.
    authorizedFetch.current = { epoch: sessionEpoch.current, data: next, receivedMs };
    clock.current.record(next, requestStartedMs, receivedMs);
    mergeServerView(next, receivedMs);
    // The exact assignment cache receives only the server candidate DTO.
    utils.recruitment.candidateGet.setData({ assignmentId }, next);
    return true;
  }
  const refreshServer = useCallback(
    async (reason: "retry" | "deadline" | "session" = "retry") => {
      if (operation.current || !live.current || !navigator.onLine) return;
      const epoch = sessionEpoch.current;
      operation.current = true;
      if (reason === "deadline" && viewRef.current) {
        deadlineRecheck.current = {
          deadlineMs: viewRef.current.deadlineMs,
          afterMs: Infinity,
          failures: deadlineRecheck.current?.failures ?? 0,
        };
      }
      setBusy(true);
      setError("");
      try {
        await utils.recruitment.candidateGet.cancel({ assignmentId });
        if (!live.current || epoch !== sessionEpoch.current) return;
        const requestStartedMs = performance.now();
        const next = await utils.recruitment.candidateGet.fetch(
          { assignmentId },
          { staleTime: 0 }
        );
        if (!live.current || epoch !== sessionEpoch.current) return;
        entryConsumed.current = true;
        if (!commitServerView(next, requestStartedMs)) return;
        setNeedsRefresh(false);
        setAuthRequired(false);
        setForbidden(false);
        setFormWithdrawn(false);
        setSaveState("idle");
        if (reason === "retry")
          setMessage(
            "Saved answers refreshed from the server. Choose any answer again if your last save was not confirmed."
          );
        if (reason === "deadline" && !isTerminal(next.status))
          setMessage(
            "The server says this assessment is still available. You can continue; the server deadline applies."
          );
      } catch (failure) {
        if (!live.current || epoch !== sessionEpoch.current) return;
        if (handleAccessFailure(failure)) return;
        if (reason === "deadline" && deadlineRecheck.current) {
          const failures = deadlineRecheck.current.failures + 1;
          deadlineRecheck.current = {
            ...deadlineRecheck.current,
            failures,
            // Exhausted automatic retries leave the explicit refresh available.
            afterMs:
              failures <= DEADLINE_RECHECK_RETRIES
                ? performance.now() +
                  Math.min(
                    DEADLINE_RECHECK_MAX_MS,
                    DEADLINE_RECHECK_MIN_MS * 2 ** (failures - 1)
                  )
                : Infinity,
          };
        }
        setError(errorMessage(failure));
        setNeedsRefresh(true);
      } finally {
        operation.current = false;
        if (live.current) setBusy(false);
      }
    },
    [assignmentId, handleAccessFailure, mergeServerView, utils]
  );
  useEffect(() => {
    let visibleFallback: ReturnType<typeof setTimeout> | undefined;
    const revalidate = () => {
      clearTimeout(visibleFallback);
      if (!live.current) return;
      entryConsumed.current = true;
      sessionEpoch.current += 1;
      clearCandidate();
      setNeedsRefresh(true);
      setSessionRefreshPending(document.visibilityState !== "hidden");
    };
    const visibility = () => {
      // Evict immediately while hidden. Browsers usually deliver focus just
      // after visibility returns. Let it start the read, with a fallback for
      // tabs that become visible without a window focus event.
      if (document.visibilityState === "hidden") revalidate();
      else {
        clearTimeout(visibleFallback);
        visibleFallback = setTimeout(revalidate, 100);
      }
    };
    const storage = (event: StorageEvent) => {
      if (event.key === null || event.key === "manus-runtime-user-info")
        revalidate();
    };
    const unsubscribe = queryClient.getQueryCache().subscribe(event => {
      const path = event.query.queryKey[0];
      const identity = Array.isArray(path) ? path.join(".") : "";
      if (
        (identity === "auth.me" || identity === "dashboardAuth.me") &&
        (event.type === "removed" ||
          (event.type === "updated" && event.action.type === "success"))
      )
        revalidate();
    });
    window.addEventListener("focus", revalidate);
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearTimeout(visibleFallback);
      unsubscribe();
      window.removeEventListener("focus", revalidate);
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [clearCandidate, queryClient]);
  useEffect(() => {
    if (
      !sessionRefreshPending ||
      busy ||
      operation.current ||
      !online ||
      document.visibilityState === "hidden"
    )
      return;
    setSessionRefreshPending(false);
    // Reads wait for any in-flight write, but old saves are never replayed.
    void refreshServer("session");
  }, [sessionRefreshPending, busy, online, refreshServer]);

  const estimatedServerNow = clock.current.now(now);
  // Advisory only: conservative request charges may reach zero before the
  // actual deadline. Only the server can authorize or finalize an action.
  const displayDeadlineReached =
    !!view && estimatedServerNow >= view.deadlineMs;
  useEffect(() => {
    if (
      !view ||
      isTerminal(view.status) ||
      !online ||
      busy ||
      operation.current ||
      query.isFetching ||
      deadlineRecheck.current === null ||
      now < deadlineRecheck.current.afterMs
    )
      return;
    // Never score from a browser timer. candidateGet applies the server deadline.
    void refreshServer("deadline");
  }, [
    view,
    now,
    online,
    busy,
    query.isFetching,
    refreshServer,
  ]);

  async function begin() {
    const hasCurrentConsent = () =>
      isReviewedViewCurrent() &&
      consentRef.current?.epoch === renderingEpoch &&
      consentRef.current.data === view;
    if (
      !hasCurrentConsent() ||
      !accepted ||
      operation.current ||
      query.isFetching ||
      !view ||
      view.status !== "invited" ||
      !online ||
      needsRefresh
    )
      return;
    const epoch = renderingEpoch;
    operation.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await utils.recruitment.candidateGet.cancel({ assignmentId });
      if (!hasCurrentConsent()) return;
      const requestStartedMs = performance.now();
      const next = await start.mutateAsync({
        assignmentId,
        acceptedNotice: true,
        consentVersion: RECRUITMENT_CONSENT_VERSION,
      });
      if (live.current && epoch === sessionEpoch.current) {
        if (commitServerView(next, requestStartedMs)) setIndex(0);
      }
    } catch (failure) {
      if (live.current && epoch === sessionEpoch.current) {
        if (handleAccessFailure(failure)) return;
        setError(errorMessage(failure));
        setNeedsRefresh(true);
      }
    } finally {
      operation.current = false;
      if (live.current) setBusy(false);
    }
  }
  async function selectAnswer(
    questionId: string,
    selectedIndex: number | null
  ) {
    const current = view;
    if (
      !isReviewedViewCurrent() ||
      !current ||
      current.status !== "active" ||
      operation.current ||
      query.isFetching ||
      !online ||
      needsRefresh
    )
      return;
    const epoch = renderingEpoch;
    operation.current = true;
    setBusy(true);
    setSaveState("saving");
    setError("");
    setMessage("");
    try {
      await utils.recruitment.candidateGet.cancel({ assignmentId });
      if (!isReviewedViewCurrent()) return;
      const requestStartedMs = performance.now();
      const next = await save.mutateAsync({
        assignmentId,
        questionId,
        selectedIndex,
        revision: current.revision,
      });
      if (live.current && epoch === sessionEpoch.current) {
        const accepted = commitServerView(next, requestStartedMs);
        setSaveState(accepted ? "saved" : "idle");
        if (!accepted) setMessage("Newer saved answers are already available. Review them before continuing.");
      }
    } catch (failure) {
      if (!live.current || epoch !== sessionEpoch.current) return;
      if (handleAccessFailure(failure)) return;
      setSaveState("error");
      if (errorCode(failure) === "CONFLICT") {
        changeSubmitOpen(false);
        setMessage(
          "Another session changed your answers. Loading the latest saved answers; choose your answer again after the refresh. Your last choice was not replayed."
        );
        try {
          const requestStartedMs = performance.now();
          const latest = await utils.recruitment.candidateGet.fetch(
            { assignmentId },
            { staleTime: 0 }
          );
          if (live.current && epoch === sessionEpoch.current) {
            commitServerView(latest, requestStartedMs);
            setNeedsRefresh(false);
          }
        } catch (refreshFailure) {
          if (live.current && epoch === sessionEpoch.current) {
            if (handleAccessFailure(refreshFailure)) return;
            setError(errorMessage(refreshFailure));
            setNeedsRefresh(true);
          }
        }
      } else {
        setError(
          `${errorMessage(failure)} Your choice has not been confirmed as saved. Refresh the saved answers, then choose again.`
        );
        setNeedsRefresh(true);
      }
    } finally {
      operation.current = false;
      if (live.current) setBusy(false);
    }
  }
  async function finish() {
    const current = view;
    if (
      !isConfirmationCurrent() ||
      operation.current ||
      query.isFetching ||
      !online ||
      !current ||
      current.status !== "active" ||
      !submitOpen ||
      !renderingConfirmation ||
      needsRefresh
    )
      return;
    const revision = renderingConfirmation.revision;
    const epoch = renderingEpoch;
    operation.current = true;
    setBusy(true);
    setError("");
    try {
      await utils.recruitment.candidateGet.cancel({ assignmentId });
      // The server verifies exactly the revision reviewed in this confirmation.
      if (!isConfirmationCurrent()) return;
      const requestStartedMs = performance.now();
      const next = await submit.mutateAsync({ assignmentId, revision });
      if (live.current && epoch === sessionEpoch.current) {
        commitServerView(next, requestStartedMs);
        changeSubmitOpen(false);
      }
    } catch (failure) {
      if (!live.current || epoch !== sessionEpoch.current) return;
      changeSubmitOpen(false);
      if (handleAccessFailure(failure)) return;
      if (errorCode(failure) === "CONFLICT") {
        setNeedsRefresh(true);
        setMessage(
          "Another session changed your answers. Loading the latest saved answers; review them and confirm submission again. Submission was not retried."
        );
        try {
          const requestStartedMs = performance.now();
          const latest = await utils.recruitment.candidateGet.fetch(
            { assignmentId },
            { staleTime: 0 }
          );
          if (live.current && epoch === sessionEpoch.current) {
            commitServerView(latest, requestStartedMs);
            setNeedsRefresh(false);
          }
        } catch (refreshFailure) {
          if (live.current && epoch === sessionEpoch.current) {
            if (handleAccessFailure(refreshFailure)) return;
            setError(errorMessage(refreshFailure));
          }
        }
      } else {
        setError(errorMessage(failure));
        setNeedsRefresh(true);
      }
    } finally {
      operation.current = false;
      if (live.current) setBusy(false);
    }
  }
  function goTo(nextIndex: number) {
    if (busy || !isReviewedViewCurrent() || view?.status !== "active") return;
    if (view.timeLimitMinutes !== null) rememberCursor(assignmentId, nextIndex);
    setIndex(nextIndex);
    requestAnimationFrame(() => {
      if (live.current) revealQuestionTarget(questionCard.current, questionHeading.current);
    });
  }
  const loginLink = signInHref(`/recruitment/${assignmentId}`);
  const signedOut = authRequired || query.error?.data?.code === "UNAUTHORIZED";
  const accessDenied = forbidden || query.error?.data?.code === "FORBIDDEN";
  const blocked = busy || query.isFetching || !online || needsRefresh;
  const networkNotice = !online ? (
    <div
      role="alert"
      className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <WifiOff className="h-5 w-5 shrink-0" aria-hidden="true" />
      <p>
        You are offline. This assessment requires an internet connection;
        answers cannot be saved offline. Reconnect, then refresh saved answers
        before continuing. Server time continues while you are disconnected.
      </p>
    </div>
  ) : null;
  // A disconnected tab must reconcile with the server before the next write.
  useEffect(() => {
    if (!online && viewRef.current) setNeedsRefresh(true);
  }, [online]);

  if (signedOut)
    return (
      <div className={`${card} space-y-4`}>
        <h1 className="text-2xl font-bold">Sign in to open your invitation</h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Use the verified email address the hiring team invited. An assessment
          link cannot be used by a different account.
        </p>
        <Button
          asChild
          className="min-h-11 bg-blue-700 text-white hover:bg-blue-800"
        >
          <a href={loginLink}>Sign in with your invited email</a>
        </Button>
        <p className="text-xs text-slate-500">
          After signing in, you will return to this assessment.
        </p>
      </div>
    );
  if (accessDenied)
    return (
      <div className={`${card} space-y-4`}>
        <h1 className="text-2xl font-bold">
          This invitation is not available to this account
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Sign in with the verified email address the hiring team invited, or
          contact the hiring team for help.
        </p>
        <Button
          asChild
          className="min-h-11 bg-blue-700 text-white hover:bg-blue-800"
        >
          <a href={loginLink}>Sign in with your invited email</a>
        </Button>
        <ErrorNotice
          message={error || "Your account cannot open this invitation."}
          onRetry={() => void refreshServer()}
          pending={busy || query.isFetching}
        />
      </div>
    );
  if (formWithdrawn || query.error?.data?.code === "PRECONDITION_FAILED")
    return (
      <div className={`${card} space-y-4`}>
        <h1 className="text-2xl font-bold">
          This assessment form is unavailable
        </h1>
        <ErrorNotice
          message={FORM_WITHDRAWN_MESSAGE}
          onRetry={() => void refreshServer()}
          pending={busy || query.isFetching}
        />
      </div>
    );
  if (!view) {
    if (query.isError)
      return (
        <div className={`${card} space-y-4`}>
          <h1 className="text-2xl font-bold">
            We could not open this assessment
          </h1>
          {networkNotice}
          <ErrorNotice
            message={
              query.error.message ||
              "Check the invitation link and your connection."
            }
            onRetry={() => void refreshServer()}
            pending={busy || query.isFetching}
          />
          <p className="text-sm text-slate-600">
            If this invitation belongs to another account,{" "}
            <a className="font-medium text-blue-700 underline" href={loginLink}>
              sign in with the invited email
            </a>
            . Otherwise, contact the hiring team for help.
          </p>
        </div>
      );
    return (
      <div className={`${card} space-y-4`}>
        {networkNotice}
        <p role="status" className="text-sm text-slate-600">
          {busy || query.isLoading || query.isFetching || sessionRefreshPending
            ? "Loading your assessment…"
            : "Waiting for a connection…"}
        </p>
        {error && (
          <ErrorNotice
            message={error}
            onRetry={() => void refreshServer()}
            pending={busy}
          />
        )}
      </div>
    );
  }
  if (isTerminal(view.status)) {
    const completed =
      view.status === "submitted" || view.status === "timed_out";
    const heading =
      view.status === "submitted"
        ? "Assessment submitted"
        : view.status === "timed_out"
          ? "Assessment time has ended"
          : view.status === "revoked"
            ? "This invitation has been revoked"
            : "This invitation has expired";
    return (
      <div className={`${card} space-y-6`}>
        <div className="flex items-start gap-4">
          <div
            className={`rounded-xl p-3 ${completed ? "bg-teal-50 text-teal-700" : "bg-slate-100 text-slate-600"}`}
          >
            {completed ? (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Clock className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-sm text-slate-500">{view.orgName}</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              {heading}
            </h1>
          </div>
        </div>
        <p className="font-semibold">{view.title}</p>
        <p className="text-sm leading-relaxed text-slate-600">
          {completed
            ? view.status === "timed_out"
              ? "Your saved answers have been recorded. The hiring team has your results and will review them as part of a human-led recruitment process."
              : "The hiring team has your results and will review them as part of a human-led recruitment process."
            : "You can no longer start or continue this assessment. Contact the hiring team if you need a new invitation."}
        </p>
        {completed && (
          <><p className="text-sm text-slate-600">Scores and the answer key are not shown here. This knowledge assessment does not make an automatic hiring decision.</p><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-sm text-slate-700">Your assessment is complete. Would you like to share optional private feedback about the experience?</p><Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => setShowCompletionFeedback(true)}>Leave optional feedback</Button></div>{showCompletionFeedback && <FeedbackModal examType="recruitment" feedbackType="recruitment_completion" onClose={() => setShowCompletionFeedback(false)} />}</>
        )}
      </div>
    );
  }
  if (view.status === "invited")
    return (
      <div className={`${card} space-y-6`}>
        <div>
          <p className="text-sm font-semibold text-blue-700">
            Invitation from {view.orgName}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            {view.title}
          </h1>
          <p className="mt-3 text-slate-600">{view.courseLabel}</p>
          <p className="mt-2 text-sm font-medium text-blue-700">
            Difficulty: {recruitmentDifficultyLabel(view.difficultyMode)}
          </p>
        </div>
        <dl className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">Length</dt>
            <dd className="mt-1 font-semibold">
              {view.questionCount} questions
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Time limit</dt>
            <dd className="mt-1 font-semibold">
              {view.timeLimitMinutes === null
                ? "No time limit"
                : `${view.timeLimitMinutes} minutes`}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Invitation expires</dt>
            <dd className="mt-1 text-sm font-semibold">
              {date(view.expiresAtMs)}
            </dd>
          </div>
        </dl>
        <div>
          <h2 className="text-sm font-semibold">Topics covered</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {view.modules.map(module => (
              <li
                key={module}
                className="rounded-full bg-blue-50 px-3 py-2 text-sm text-blue-800"
              >
                {module}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50 p-4">
          <h2 className="flex items-center gap-2 font-semibold text-teal-900">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            Before you start
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-teal-900">
            {RECRUITMENT_NOTICE}
          </p>
          {view.notice && view.notice !== RECRUITMENT_NOTICE && (
            <p className="mt-3 text-sm leading-relaxed text-teal-900">
              {view.notice}
            </p>
          )}
        </div>
        <p className="text-sm leading-relaxed text-slate-600">
          All candidates for this assessment receive the same form. Prior
          exposure through study tools is not prevented. This assessment is not
          proctored. There is no tutor, answer key, or explanation during the
          assessment, and it does not update your study readiness progress.
        </p>
        <p className="text-sm leading-relaxed text-slate-600">
          An internet connection is required to save answers. You can return to
          this link to resume saved answers before the server deadline.{" "}
          {view.timeLimitMinutes === null
            ? "You must submit before the invitation expires; otherwise, this untimed assessment expires without a score."
            : "The timer starts when you select Start assessment and does not pause if you leave the page. At the server deadline, your saved answers are automatically recorded and scored."}{" "}
          Request any accommodation from the hiring team before starting.
        </p>
        {networkNotice}
        {error && (
          <ErrorNotice
            message={error}
            onRetry={() => void refreshServer()}
            pending={busy}
          />
        )}
        {needsRefresh && !error && (
          <ErrorNotice
            message="Refresh the server status before continuing."
            onRetry={() => void refreshServer()}
            pending={busy}
          />
        )}
        {displayDeadlineReached && (
          <p className="text-sm text-slate-600">
            The display estimate has reached the invitation deadline. The server
            decides whether you can still start.
          </p>
        )}
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm leading-relaxed">
          <Checkbox
            className="mt-1"
            checked={accepted}
            onCheckedChange={changeAccepted}
            disabled={busy}
          />
          <span>
            I have read the notice above and consent to the hiring team viewing
            my assessment answers, completion time, and topic scores.
          </span>
        </label>
        <Button
          type="button"
          className="min-h-11 w-full bg-blue-700 text-white hover:bg-blue-800 sm:w-auto"
          onClick={() => void begin()}
          disabled={!accepted || blocked}
        >
          {start.isPending ? "Starting assessment…" : "Start assessment"}
          <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    );

  const answered = view.questions.filter(question =>
    Number.isInteger(view.answers[question.id])
  ).length;
  const unanswered = Math.max(0, view.questionCount - answered);
  const question =
    view.questions[Math.min(index, Math.max(0, view.questions.length - 1))];
  if (!question)
    return (
      <div className={card}>
        <ErrorNotice
          message="The assessment questions are unavailable. Refresh the server status or contact the hiring team."
          onRetry={() => void refreshServer()}
          pending={busy}
        />
      </div>
    );
  const selectedIndex = view.answers[question.id];
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-blue-700">{view.orgName}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight">
            {view.title}
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {view.courseLabel} · {answered} of {view.questionCount} answered
          </p>
          <p className="mt-2 text-sm font-medium text-blue-700">
            Difficulty: {recruitmentDifficultyLabel(view.difficultyMode)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Display estimate; server deadline applies
          </p>
        </div>
      </div>
      <div
        ref={questionBar}
        className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2 py-2 shadow-sm sm:px-4"
      >
        <span className="text-sm font-semibold text-slate-900">
          <span className="sr-only sm:not-sr-only">Question </span>{index + 1} of {view.questionCount}
        </span>
        <div className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-2 py-2 text-blue-900">
          <Clock className="h-4 w-4" aria-hidden="true" />
          <span className="hidden text-xs sm:inline">
            {view.timeLimitMinutes === null ? "Invitation deadline" : "Time remaining"}
          </span>
          <p
            role="timer"
            aria-label={
              view.timeLimitMinutes === null
                ? `Invitation expires ${date(view.deadlineMs)}`
                : "Time remaining"
            }
            className={`text-sm font-semibold tabular-nums sm:text-base ${displayDeadlineReached ? "text-amber-800" : "text-slate-900"}`}
          >
            {view.timeLimitMinutes === null
              ? date(view.deadlineMs)
              : timeRemaining(view.deadlineMs - estimatedServerNow)}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          aria-controls="assessment-question-grid"
          className="min-h-11 px-3 text-sm"
          onClick={() => revealQuestionTarget(questionGrid.current, questionGrid.current)}
        >
          Questions
        </Button>
      </div>
      {networkNotice}
      {error && (
        <ErrorNotice
          message={error}
          onRetry={() => void refreshServer()}
          pending={busy}
        />
      )}
      {message && (
        <p
          role="status"
          className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm leading-relaxed text-blue-900"
        >
          {message}
        </p>
      )}
      {needsRefresh && !error && (
        <ErrorNotice
          message="Refresh your saved answers before continuing."
          onRetry={() => void refreshServer()}
          pending={busy}
        />
      )}
      {displayDeadlineReached && (
        <p role="status" className="text-sm text-slate-600">
          The display estimate has reached zero. The server decides whether you
          can still save or submit.
        </p>
      )}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
        <section
          ref={questionCard}
          className={`${card} min-w-0 space-y-5 [overflow-wrap:anywhere]`}
          aria-labelledby="candidate-question-heading"
        >
          <div className="flex flex-wrap justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {question.module}
            </p>
            <p
              role="status"
              aria-live="polite"
              className={`text-xs font-medium ${saveState === "error" ? "text-amber-800" : "text-teal-800"}`}
            >
              {saveState === "saving"
                ? "Saving…"
                : saveState === "saved"
                  ? "Saved to server"
                  : saveState === "error"
                    ? "Last choice not confirmed saved"
                    : "Answers save when selected"}
            </p>
          </div>
          <h2
            id="candidate-question-heading"
            ref={questionHeading}
            tabIndex={-1}
            className="whitespace-pre-wrap text-xl font-semibold leading-relaxed focus:outline-none"
          >
            {question.prompt}
          </h2>
          <RadioGroup
            aria-labelledby="candidate-question-heading"
            value={selectedIndex === undefined ? "" : String(selectedIndex)}
            onValueChange={value =>
              void selectAnswer(question.id, Number(value))
            }
            disabled={blocked}
            className="gap-3"
          >
            {question.options.map((option, optionIndex) => (
              <Label
                key={`${question.id}:${optionIndex}`}
                htmlFor={`assessment-answer-${optionIndex}`}
                className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-4 text-sm font-normal leading-relaxed ${selectedIndex === optionIndex ? "border-blue-400 bg-blue-50 text-blue-900" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"} ${blocked ? "cursor-not-allowed opacity-70" : ""}`}
              >
                <RadioGroupItem
                  id={`assessment-answer-${optionIndex}`}
                  value={String(optionIndex)}
                  className="mt-0.5 shrink-0"
                />
                <span className="whitespace-pre-wrap">{option}</span>
              </Label>
            ))}
          </RadioGroup>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 text-slate-600"
              disabled={selectedIndex === undefined || blocked}
              onClick={() => void selectAnswer(question.id, null)}
            >
              Clear answer
            </Button>
            <span className="text-xs text-slate-500">
              No answer is selected until saved by the server.
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={index === 0 || busy}
              onClick={() => goTo(index - 1)}
            >
              <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
              Previous
            </Button>
            {index < view.questions.length - 1 ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={busy}
                onClick={() => goTo(index + 1)}
              >
                Next
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                className="min-h-11 bg-blue-700 text-white hover:bg-blue-800"
                disabled={blocked}
                onClick={() => changeSubmitOpen(true)}
              >
                Review submission
              </Button>
            )}
          </div>
        </section>
        <aside
          ref={questionGrid}
          tabIndex={-1}
          id="assessment-question-grid"
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm focus-visible:ring-2 focus-visible:ring-blue-700"
          aria-label="Question navigation"
        >
          <div>
            <h2 className="text-sm font-semibold">Your questions</h2>
            <p className="mt-2 text-xs text-slate-500">
              {answered} answered · {unanswered} unanswered
            </p>
          </div>
          <nav
            aria-label="Jump to a question"
            className="grid grid-cols-5 gap-2 lg:grid-cols-4"
          >
            {view.questions.map((item, itemIndex) => {
              const done = Number.isInteger(view.answers[item.id]);
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`min-h-11 min-w-11 rounded-lg border text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${index === itemIndex ? "border-blue-700 bg-blue-700 text-white" : done ? "border-teal-200 bg-teal-50 text-teal-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                  aria-label={`Question ${itemIndex + 1}, ${done ? "answered" : "unanswered"}`}
                  aria-current={index === itemIndex ? "step" : undefined}
                  disabled={busy}
                  onClick={() => goTo(itemIndex)}
                >
                  {itemIndex + 1}
                </button>
              );
            })}
          </nav>
          <p className="text-xs text-slate-500">
            Teal: answered · Blue: current question
          </p>
          <Button
            type="button"
            className="min-h-11 w-full bg-blue-700 text-white hover:bg-blue-800"
            disabled={blocked}
            onClick={() => changeSubmitOpen(true)}
          >
            Review submission
          </Button>
          <p className="text-xs leading-relaxed text-slate-500">
            Online only. Saved answers resume from this link. The hiring team
            reviews results; there is no automatic hiring decision.
          </p>
        </aside>
      </div>
      <Dialog
        open={submitOpen && view.status === "active"}
        onOpenChange={open => {
          if (!busy) changeSubmitOpen(open);
        }}
      >
        <DialogContent className="motion-reduce:animate-none">
          <DialogHeader>
            <DialogTitle>Submit your assessment?</DialogTitle>
            <DialogDescription>
              {answered} of {view.questionCount} questions are answered.{" "}
              {unanswered > 0
                ? `${unanswered} ${unanswered === 1 ? "question is" : "questions are"} unanswered. You can return to the questions before submitting.`
                : "All questions have a saved answer."}{" "}
              After submission, you cannot change your answers. The hiring team
              will receive the results for human review.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={() => changeSubmitOpen(false)}
            >
              Return to questions
            </Button>
            <Button
              type="button"
              className="min-h-11 bg-blue-700 text-white hover:bg-blue-800"
              disabled={blocked || !isConfirmationCurrent()}
              onClick={() => void finish()}
            >
              {submit.isPending ? "Submitting…" : "Submit assessment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
