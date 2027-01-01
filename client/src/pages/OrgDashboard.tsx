import { ManagerAccess } from "@/components/ManagerAccess";
import { WorkforceBrief } from "@/components/WorkforceBrief";
import { useLogout } from "@/_core/hooks/useLogout";
/**
 * OrgDashboard.tsx — Manager dashboard for Echelon for Teams.
 *
 * Auth: OTP session (same echelon_dashboard_session cookie as student dashboard).
 *       The server's requireOrgManager resolves the org from the manager's email.
 *
 * Layout (light theme — matches rest of echeloninstitute.ca):
 *   - Header: org name, term end, status badge, Manage Seats + Manage Billing buttons
 *   - Seat availability, assignment and searchable roster
 *   - Reports with metrics, approaching exams and stalled operators
 *   - Assign Seat modal (single email or bulk paste)
 *   - Manage Seats modal (update seat count, Stripe proration)
 *
 * Bug fixes applied:
 *   1. Route mismatch: /team-login → /team/login
 *   2. Dark theme → light theme (bg-white, gray borders, blue accents)
 *   3. ?session_id= param handled: welcome banner shown after Stripe checkout
 *   4. Manage Seats button wired to updateTeamSeats mutation
 *   5. Manage Billing button calls createBillingPortalSession
 */

import { useState, useEffect, useLayoutEffect, useRef, type ComponentType, type SVGProps } from "react";
import { flushSync } from "react-dom";
import { PrivateTeamWorkspace } from "@/components/PrivateTeamWorkspace";
import { teamStudyEstimate } from "@/lib/teamStudyEstimate";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Users,
  Activity,
  Target,
  TrendingUp,
  AlertTriangle,
  Clock,
  UserPlus,
  UserMinus,
  LogOut,
  ExternalLink,
  ChevronRight,
  Building2,
  CreditCard,
  Settings,
  CheckCircle2,
  CalendarDays,
  Download,
  ClipboardList,
  Bell,
  BellRing,
  BarChart3,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ArrowUpDown,
  Printer,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Link, useLocation, useSearch } from "wouter";
import { hostnameFromAuthority, siteForHostname } from "@shared/sitePolicy";
import { USTeamCredentialNotes } from "@/components/USTeamCredentialNotes";
import { teamStateOptions } from "@/lib/usTeamCoverage";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { getTeamCourseOptions, courseKeyToLabel } from "@shared/courseRegistry";
import { isTeamRegion, TEAM_REGION_LABELS } from "@shared/teamPricing";
import { isUsTeamBilling, US_TEAM_BILLING, US_TEAM_SIX_MONTH_BILLING } from "@shared/usTeamBilling";
import { getManagerLearnerCourses } from "@/lib/managerLearnerAccess";
import { ProductEmptyState, ProductErrorState, ProductLoadingState } from "@/components/ProductState";
import { FlexLicencePanel } from "@/components/FlexLicencePanel";
import { CertificatesPanel } from "@/components/CertificatesPanel";
import {
  defaultManagerFilters, managerFiltersFor, managerHref, managerViewFor,
  type ManagerView, type ManagerFilters,
} from "@/lib/managerNavigation";
import "@/components/StudyWorkspace.css";
import { filterRosterMembers, getOperatorStudyStage } from "@/lib/managerRoster";
import { FlexProgressDashboard } from "@/components/FlexProgressDashboard";
import LearnerAssessmentDetails, { FlexLearnerDrilldowns } from "@/components/LearnerAssessmentDetails";
import ExamOutcomesPanel from "@/components/ExamOutcomesPanel";
import { safeSupervisorCsvCell, supervisorNextAction } from "@shared/supervisorActionPlan";
import RecruitmentPanel, { HiringManagerPanel } from "@/components/RecruitmentPanel";
import { DeskLoadState, ManagedTrainingDesk } from "@/components/ManagedTrainingDesk";
import { isDeskAuthorizationDenial } from "@/components/managedDeskHelpers";
import FeatureAnnouncements, { FeatureAnnouncementNewLabel } from "@/components/FeatureAnnouncements";
import { finishUsFlexOrder } from "@/components/usFlexAttempt";
import { FlexCheckoutReturn, flexCheckoutReturn } from "@/components/FlexCheckoutReturn";
// ── Helpers ───────────────────────────────────────────────────────────────────
function formatDate(d: Date | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-CA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function daysUntil(d: Date | null | undefined): number | null {
  if (!d) return null;
  return Math.ceil((new Date(d).getTime() - Date.now()) / (24 * 60 * 60 * 1000));
}

type OperatorStatus = "not_started" | "behind" | "needs_focus" | "on_track";

const STATUS_CONFIG: Record<OperatorStatus, { label: string; color: string; bg: string }> = {
  not_started: { label: "Not Started", color: "text-slate-500",  bg: "bg-slate-100" },
  behind:      { label: "Behind",      color: "text-red-700",    bg: "bg-red-50" },
  needs_focus: { label: "Needs Focus", color: "text-amber-700",  bg: "bg-amber-50" },
  on_track:    { label: "Approaching Ready", color: "text-green-700",  bg: "bg-green-50" },
};

const TEAM_REPORT_STYLES = `
  .team-print-header { display: none; }
  @media print {
    @page { size: landscape; margin: 12mm; }
    body { background: #fff !important; }
    body * { visibility: hidden !important; }
    .team-outcomes-report, .team-outcomes-report * { visibility: visible !important; }
    .team-outcomes-report {
      position: absolute;
      inset: 0;
      width: 100%;
      margin: 0 !important;
      color: #0f172a !important;
      background: #fff !important;
    }
    .team-print-header { display: block !important; visibility: visible !important; margin-bottom: 18px; }
    .team-print-hidden { display: none !important; }
    .team-outcomes-report .bg-gradient-to-br {
      background: #f1f5f9 !important;
      border: 1px solid #cbd5e1 !important;
      color: #0f172a !important;
      box-shadow: none !important;
    }
    .team-outcomes-report .bg-gradient-to-br * { color: #0f172a !important; }
    .team-outcomes-report .shadow-sm { box-shadow: none !important; }
    .team-outcomes-report table { font-size: 9px !important; }
    .team-outcomes-report th, .team-outcomes-report td { padding: 5px 7px !important; }
    .team-outcomes-report tr, .team-outcomes-report [class*="rounded-xl"] { break-inside: avoid; }
  }
`;

// ── Metric card ───────────────────────────────────────────────────────────────

function MetricCard({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  value: string | number;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="teams-metric-card manager-metric-card bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
      <div className="flex items-center gap-2 text-slate-500 text-sm mb-3">
        <Icon className="w-4 h-4" />
        {label}
      </div>
      <div className={`manager-metric-value text-3xl font-bold ${accent ?? "text-slate-900"}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500 mt-1">{sub}</div>}
    </div>
  );
}

type UsOrder = { sessionId: string; orgId: number };

function clearManagerLocation() {
  const { pathname, search } = window.location;
  if (pathname === "/team" && (window.history.state?.managerFilters || new URLSearchParams(search).has("view"))) {
    window.history.replaceState(null, "", managerHref(search, "operators"));
  }
}

function UsTeamReturnBoundary({ sessionId }: { sessionId: string }) {
  return <PrivateTeamWorkspace onRetire={clearManagerLocation}>{isCurrent =>
    <UsTeamReturnGeneration sessionId={sessionId} isCurrent={isCurrent} />
  }</PrivateTeamWorkspace>;
}

function UsTeamReturnGeneration({ sessionId, isCurrent }: { sessionId: string; isCurrent: () => boolean }) {
  const [order, setOrder] = useState<UsOrder>();
  if (!sessionId || order) return <OrgDashboard usOrder={order} />;
  return <UsTeamCheckoutReturn sessionId={sessionId} isCurrent={isCurrent}
    onReady={orgId => { if (isCurrent()) setOrder({ sessionId, orgId }); }} />;
}

/** Checkout-only email verification does not create a signed-in manager session. */
function UsTeamCheckoutReturn({ sessionId, onReady, isCurrent }: {
  sessionId: string; onReady: (orgId: number) => void; isCurrent: () => boolean;
}) {
  const api = trpc.useUtils().client.usTeam;
  const [checks, setChecks] = useState(0);
  const [state, setState] = useState<"sign-in" | "pending" | "error">();
  const [fetching, setFetching] = useState(true);
  const [retry, setRetry] = useState(0);
  const lifetime = useRef<AbortController | undefined>(undefined);
  const request = useRef<AbortController | undefined>(undefined);
  const ready = useRef(onReady);
  ready.current = onReady;
  useLayoutEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => { controller.abort(); request.current?.abort(); };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    const current = () => !controller.signal.aborted && !!lifetime.current &&
      !lifetime.current.signal.aborted && isCurrent();
    if (!current()) return;
    setFetching(true);
    setState(undefined);
    // Direct query, not React Query: createAppTrpcLinks sends this exact path
    // as a single POST with the session in its body, never a shared cache key.
    void api.checkoutStatus.query({ sessionId }, { signal: controller.signal }).then(result => {
      if (!current()) return;
      if (result.state === "ready") ready.current(result.orgId);
      else setState(result.state);
    }).catch(() => {
      if (current()) setState("error");
    }).finally(() => {
      if (current()) setFetching(false);
    });
    return () => controller.abort();
  }, [api, sessionId, isCurrent, retry]);
  const waiting = state === "pending" && checks < 20;
  useEffect(() => {
    if (!waiting || fetching) return;
    const timer = setTimeout(() => {
      if (!isCurrent() || lifetime.current?.signal.aborted) return;
      setChecks(count => count + 1);
      setRetry(count => count + 1);
    }, 3000);
    return () => clearTimeout(timer);
  }, [waiting, checks, fetching, isCurrent]);
  const signIn = `/account?next=${encodeURIComponent(`/team?session_id=${sessionId}`)}`;
  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center px-6 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm" aria-live="polite">
        <Building2 aria-hidden="true" className="mb-4 h-8 w-8 text-blue-700" />
        <h1 className="text-xl font-semibold text-slate-900">
          {state === "sign-in" ? "Sign in to open your team"
            : state === "error" || (state === "pending" && !waiting) ? "Team order not confirmed" : "Checking your team order"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          {state === "sign-in"
            ? "Use the manager email you verified at checkout. Request a new sign-in code to open your dashboard."
            : state === "error"
            ? "We couldn’t check your order. Try again or contact team support before making another payment."
            : state === "pending" && !waiting
            ? "We couldn’t match a paid order to this account yet. Check that you signed in with the manager email or contact team support. Please don’t pay again."
            : "We’re checking for a confirmed payment linked to your manager account. This can take a minute. Please don’t pay again."}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
          {(state === "sign-in" || !state) && <Button asChild><a href={signIn}>Sign in as manager</a></Button>}
          {(state === "pending" || state === "error") && <>
            <Button disabled={fetching} onClick={() => {
              if (!isCurrent() || lifetime.current?.signal.aborted) return;
              setChecks(0); setRetry(count => count + 1);
            }}>Check again</Button>
            <a href="/account" className="text-blue-700 underline">Check your account</a>
            <a href="/team" className="text-blue-700 underline">Open existing teams</a>
          </>}
          <a href="mailto:abello@echeloninstitute.ca" className="text-blue-700 underline">Contact team support</a>
        </div>
      </section>
    </main>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

function managerPlanLabel(org: { province: string; billingType?: string | null }) {
  if (org.province !== "united-states") return "";
  if (org.billingType === "course-pass") return " · Teams Flex";
  if (org.billingType === US_TEAM_SIX_MONTH_BILLING) return " · Six-month All Streams";
  if (org.billingType === US_TEAM_BILLING) return " · Annual";
  return "";
}

function usTeamSite() {
  return typeof window !== "undefined" &&
    siteForHostname(hostnameFromAuthority(window.location.host))?.region === "US";
}

export default function OrgDashboardRoute() {
  const search = useSearch();
  const session = new URLSearchParams(search).get("session_id") ?? "";
  if (usTeamSite() && (flexCheckoutReturn(search) || !/^cs_[A-Za-z0-9_-]{1,125}$/.test(session))) {
    return <UsTeamReturnBoundary sessionId="" />;
  }
  // An identity hint or a history restore must retire the entire Canadian
  // workspace too, including its private query cache and pending forms.
  if (!usTeamSite()) return <PrivateTeamWorkspace onRetire={clearManagerLocation}>{() => <OrgDashboard />}</PrivateTeamWorkspace>;
  return <OrgDashboard />;
}

export function OrgDashboard({ usOrder }: { usOrder?: UsOrder } = {}) {
  const [, navigate] = useLocation();
  const search = useSearch();
  const flexReturn = flexCheckoutReturn(search);
  const sessionId = new URLSearchParams(search).get("session_id") ?? "";
  const usReturn = !flexReturn && /^cs_[A-Za-z0-9_-]{1,125}$/.test(sessionId) && usTeamSite();
  const checkingUsOrder = usReturn && usOrder?.sessionId !== sessionId;
  const [confirmedFlexOrder, setConfirmedFlexOrder] = useState<{ orderId: number; sessionId: string; orgId: number }>();
  const confirmedFlexOrgId = flexReturn && confirmedFlexOrder?.orderId === flexReturn.orderId && confirmedFlexOrder.sessionId === flexReturn.sessionId
    ? confirmedFlexOrder.orgId : undefined;
  // Keep organization reads and private inventory behind the exact checkout return.
  const verifyingCheckout = checkingUsOrder || (!!flexReturn && !confirmedFlexOrgId);
  const [requestedView, setRequestedView] = useState(() => managerViewFor(search));
  const [filters, setFilters] = useState(defaultManagerFilters);
  const { stage: rosterStage, status: intelFilter, sort: intelSortKey, direction: intelSortDir } = filters;
  const [rosterSearch, setRosterSearch] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignEmail, setAssignEmail] = useState("");
  const [assignName, setAssignName] = useState("");
  const [assignCourseKeys, setAssignCourseKeys] = useState<string[]>([]);
  // editCourseTarget: email of operator whose courses are being edited inline
  const [editCourseTarget, setEditCourseTarget] = useState<string | null>(null);
  const [editCourseKeys, setEditCourseKeys] = useState<string[]>([]);
  const [bulkEmails, setBulkEmails] = useState("");
  const [bulkMode, setBulkMode] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null);
  const [outcomeTarget, setOutcomeTarget] = useState<{ email: string; courseKey: string } | null>(null);
  // No result is chosen for the manager. A default would be saved as a real pass.
  const [outcomeResult, setOutcomeResult] = useState<"passed" | "failed" | "no_show" | "">("");
  const [outcomeDate, setOutcomeDate] = useState("");
  const [planOpen, setPlanOpen] = useState(false);
  const [manageSeatsOpen, setManageSeatsOpen] = useState(false);
  const [newSeatCount, setNewSeatCount] = useState<number>(0);
  const [showWelcomeBanner, setShowWelcomeBanner] = useState(!!usOrder);
  const welcomeShownRef = useRef(false);
  // P2b fix: track whether we arrived from a Stripe checkout (session_id in URL)
  // so we can show a "Setting up your team" state instead of a confusing sign-in error
  // if the provisioning webhook hasn't fired yet.
  const [isPostPurchase, setIsPostPurchase] = useState(false);
  const postPurchaseRetries = useRef(0);

  const utils = trpc.useUtils();

  const [selectedOrgId, setSelectedOrgId] = useState<number | undefined>(usOrder?.orgId);
  const [assessmentMember, setAssessmentMember] = useState<{ orgId: number; memberId: number; label: string } | null>(null);
  const organizationQuery = trpc.org.listManagedOrganizations.useQuery(undefined, { retry: false, enabled: !verifyingCheckout });
  // Multiple organizations never share a default. Restore only an id in the
  // server's current list, and never override a verified checkout return.
  const historySelection = typeof window !== "undefined" ? window.history?.state?.managerFilters?.orgId : undefined;
  const restoredOrgId = organizationQuery.data && organizationQuery.data.length > 1
    ? organizationQuery.data.find(org => org.id === historySelection)?.id
    : undefined;
  const selection = { orgId: selectedOrgId ?? confirmedFlexOrgId ?? restoredOrgId };
  function clearManagerDrafts() {
    setShowWelcomeBanner(false);
    setPlanOpen(false);
    setRosterSearch("");
    setFilters(defaultManagerFilters);
    setAssignOpen(false);
    setAssignEmail("");
    setAssignName("");
    setAssignCourseKeys([]);
    setBulkEmails("");
    setBulkMode(false);
    setEditCourseTarget(null);
    setEditCourseKeys([]);
    setRevokeTarget(null);
    setOutcomeTarget(null);
    setOutcomeResult("");
    setOutcomeDate("");
    setManageSeatsOpen(false);
    setNewSeatCount(0);
    setAssessmentMember(null);
    setCourseState("");
    setCourseSearch("");
    setEditSearch("");
  }
  function handleOrganizationChange(value: string) {
    const nextOrgId = Number(value);
    if (nextOrgId === selection.orgId) return;
    clearManagerDrafts();
    setRequestedView("operators");
    setSelectedOrgId(nextOrgId);
    navigate(managerHref(search, "operators"), {
      replace: true, state: { managerFilters: { orgId: nextOrgId, ...defaultManagerFilters } },
    });
  }
  const orgChooser = organizationQuery.data && organizationQuery.data.length > 1 ? (
    <div className="space-y-2"><Label>Organization</Label><Select value={selection.orgId ? String(selection.orgId) : undefined} onValueChange={handleOrganizationChange}>
      <SelectTrigger className="min-w-[220px]"><SelectValue placeholder="Choose an organization" /></SelectTrigger>
      <SelectContent>{organizationQuery.data.map(org => <SelectItem key={org.id} value={String(org.id)}>{org.name}{managerPlanLabel(org)} ({org.status})</SelectItem>)}</SelectContent>
    </Select></div>
  ) : null;

  const [courseSearch, setCourseSearch] = useState("");
  const [editSearch, setEditSearch] = useState("");
  const [courseState, setCourseState] = useState("");
  useUSExamSchedule(courseState);
  useEffect(() => { setCourseState(""); setCourseSearch(""); setEditSearch(""); }, [assignOpen, editCourseTarget, selectedOrgId]);

  // Queries
  // P2b fix: when arriving post-purchase, retry up to 6 times (every 3s = 18s window)
  // to give the Stripe webhook time to provision the org before showing an error.
  const overviewQuery = trpc.org.getOrgOverview.useQuery(selection, {
    enabled: !verifyingCheckout,
    retry: (failureCount, error) => {
      if (isPostPurchase && failureCount < 6) return true;
      return false;
    },
    retryDelay: 3000,
  });
  // Discovery may omit the selection. Bind subsequent reads and actions
  // explicitly to the organization actually displayed, even for one team.
  const orgInput = { orgId: overviewQuery.data?.orgId ?? selection.orgId };
  const isManager = !verifyingCheckout && !!overviewQuery.data && !overviewQuery.isError;
  const hasSeatContract = isManager && overviewQuery.data?.tier !== "course-pass" && overviewQuery.data?.billingType !== "course-pass";
  const membersQuery = trpc.org.listMembers.useQuery(orgInput, { retry: false, enabled: hasSeatContract });
  const attentionQuery = trpc.org.getAttention.useQuery(orgInput, { retry: false, enabled: hasSeatContract });
  const passRateQuery = trpc.org.getPassRateSummary.useQuery(orgInput, { retry: false, enabled: hasSeatContract });
  const deskStatus = trpc.managedDesk.status.useQuery({ orgId: overviewQuery.data?.orgId ?? 0 }, {
    enabled: isManager && overviewQuery.isSuccess, retry: false, refetchOnMount: "always", staleTime: 0, gcTime: 0,
    queryKeyHashFn: key => JSON.stringify([overviewQuery.data?.managerEmail, key]),
  });
  const [deskDeniedIdentity, setDeskDeniedIdentity] = useState("");
  const deskIdentity = JSON.stringify([overviewQuery.data?.orgId, overviewQuery.data?.managerEmail]);
  // A background refresh can change the default organization or the actor
  // without the chooser ever firing. Discard the previous drafts before paint.
  const managerScope = isManager ? deskIdentity : null;
  const draftOwner = useRef(managerScope);
  useLayoutEffect(() => {
    if (draftOwner.current && draftOwner.current !== managerScope) clearManagerDrafts();
    draftOwner.current = managerScope;
  }, [managerScope]);
  const managerView: ManagerView =
    (requestedView === "recruitment" && overviewQuery.data?.province === "united-states") ||
    (requestedView === "managers" && !overviewQuery.data?.isPrimaryOwner)
      ? "operators" : requestedView;
  useLayoutEffect(() => {
    if (!managerScope) return;
    const view = managerViewFor(search);
    setRequestedView(view);
    const prior = window.history?.state?.managerFilters;
    const restored = managerFiltersFor(prior, orgInput.orgId);
    setFilters(restored);
    // Back can return to an entry created before an organization switch.
    // Keep the verified selection on reload and discard the old filters.
    if (prior && orgInput.orgId && prior.orgId !== orgInput.orgId) {
      window.history.replaceState({
        ...window.history.state, managerFilters: { orgId: orgInput.orgId, ...restored },
      }, "");
    }
  }, [search, managerScope, orgInput.orgId]);

  function setManagerView(view: ManagerView, feedback = false) {
    setRequestedView(view);
    navigate(managerHref(search, view, feedback), {
      replace: view === managerView,
      state: { managerFilters: { orgId: orgInput.orgId, ...filters } },
    });
  }
  function filterOperators(change: Partial<ManagerFilters>) {
    const next = { ...filters, ...change };
    setFilters(next);
    // Update this entry in place. Back returns to the prior section, and
    // typing into the private search box never alters the URL or history.
    window.history.replaceState({
      ...window.history.state, managerFilters: { orgId: orgInput.orgId, ...next },
    }, "");
  }

  const deskAvailable = overviewQuery.isSuccess && !overviewQuery.isError && Boolean(overviewQuery.data?.managerEmail)
    && deskDeniedIdentity !== deskIdentity
    && deskStatus.isSuccess && deskStatus.isFetchedAfterMount && !deskStatus.isError
    && deskStatus.data?.available === true && deskStatus.data.orgId === overviewQuery.data?.orgId
    && deskStatus.data.actorEmail === overviewQuery.data?.managerEmail;
  const deskUse = useRef({ key: deskIdentity, meaningful: false });
  if (deskUse.current.key !== deskIdentity) deskUse.current = { key: deskIdentity, meaningful: false };
  const [deskFeedbackRequest, setDeskFeedbackRequest] = useState({ key: "", count: 0 });
  const announcementEvent = trpc.managedDesk.announcementEvent.useMutation();

  // Handle ?session_id= param — show welcome banner after Stripe checkout
  useEffect(() => {
    if (welcomeShownRef.current) return;
    const params = new URLSearchParams(search);
    if (!usReturn && params.get("session_id")) {
      welcomeShownRef.current = true;
      setIsPostPurchase(true);
      // Keep the exact order/session reference through sign-in and refresh.
      // A session parameter alone does not prove payment or activation.
    }
  }, [search, usReturn]);

  // A mutation can settle after the query cache has been cleared. Bind
  // callbacks to the originating visit and team, even after switching A→B→A.
  const actionScope = useRef<AbortSignal | undefined>(undefined);
  useLayoutEffect(() => {
    const lifetime = new AbortController();
    actionScope.current = lifetime.signal;
    return () => lifetime.abort();
  }, [managerScope, orgInput.orgId]);
  const beginAction = () => actionScope.current;
  const actionError = (err: { message: string }, _input: unknown, scope?: AbortSignal) => {
    if (scope && !scope.aborted) toast.error(err.message);
  };

  const assignSeat = trpc.org.assignSeat.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      if (data.enrollment.status === "failed") toast.warning(`Seat assigned to ${data.email}, but enrollment email failed. Use Resend enrollment in the operator actions.`);
      else toast.success(`Seat assigned to ${data.email}${data.enrollment.status === "sent" ? "; enrollment email sent" : "; use Resend enrollment to send another email"}`);
      utils.org.getOrgOverview.invalidate();
      utils.org.listMembers.invalidate();
      utils.org.getAttention.invalidate();
      setAssignOpen(false);
      setAssignEmail("");
      setAssignName("");
      setAssignCourseKeys([]);
    },
    onError: actionError,
  });

  const resendEnrollment = trpc.org.resendEnrollment.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      if (data.enrollment.status === "sent") toast.success(`Enrollment email sent to ${data.email}`);
      else toast.warning(`Enrollment email failed for ${data.email}. Seat remains assigned; please retry.`);
    },
    onError: actionError,
  });

  const updateSeatCourse = trpc.org.updateSeatCourse.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (_data, _input, scope) => {
      if (!scope || scope.aborted) return;
      setEditCourseTarget(null);
      setEditCourseKeys([]);
      toast.success("Course updated");
      utils.org.listMembers.invalidate();
      utils.org.getAttention.invalidate();
    },
    onError: actionError,
  });

  const assignSeats = trpc.org.assignSeats.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      const ok = data.results.filter(r => r.success).length;
      const mailFailed = data.results.filter(r => r.enrollment.status === "failed").length;
      const mailSent = data.results.filter(r => r.enrollment.status === "sent").length;
      if (ok > 0) toast.success(`${ok} seat${ok === 1 ? "" : "s"} assigned; ${mailSent} enrollment email${mailSent === 1 ? "" : "s"} sent`);
      if (mailFailed > 0) toast.warning(`${mailFailed} enrollment email${mailFailed === 1 ? "" : "s"} failed. Seats remain assigned; use Resend enrollment in each operator’s actions.`);
      utils.org.getOrgOverview.invalidate();
      utils.org.listMembers.invalidate();
      utils.org.getAttention.invalidate();
      setAssignOpen(false);
      setBulkEmails("");
    },
    onError: actionError,
  });

  const recordExamOutcome = trpc.org.recordExamOutcome.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (_data, _input, scope) => {
      if (!scope || scope.aborted) return;
      toast.success("Exam result recorded");
      setOutcomeTarget(null);
      passRateQuery.refetch();
      utils.orgIntel.getExamOutcomeSummary.invalidate();
    },
    onError: actionError,
  });

  const revokeSeat = trpc.org.revokeSeat.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      toast.success(`Seat revoked for ${data.email}`);
      utils.org.getOrgOverview.invalidate();
      utils.org.listMembers.invalidate();
      utils.org.getAttention.invalidate();
      setRevokeTarget(null);
    },
    onError: actionError,
  });

  const updateSeats = trpc.stripe.updateTeamSeats.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      toast.success(`Seat count updated to ${data.seats}`);
      utils.org.getOrgOverview.invalidate();
      setManageSeatsOpen(false);
    },
    onError: actionError,
  });

  const billingPortal = trpc.stripe.createBillingPortalSession.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      if (data?.url) {
        // Open in same tab to avoid popup blockers
        window.location.href = data.url;
      } else {
        toast.error("Billing portal is not available for your account type. Contact abello@echeloninstitute.ca.");
      }
    },
    onError: (err, _input, scope) => {
      if (!scope || scope.aborted) return;
      const msg = err.message?.includes("invoice") || err.message?.includes("billing")
        ? "Your organization uses invoice billing. Contact abello@echeloninstitute.ca to manage your subscription."
        : "Could not open billing portal. Please try again or contact abello@echeloninstitute.ca.";
      toast.error(msg, { duration: 6000 });
    },
  });

  const { logout, isPending: logoutPending } = useLogout();

  // ── Phase 5: Teams Manager Intelligence ──────────────────────────────────────
  const readinessSummaryQuery = trpc.orgIntel.getTeamReadinessSummary.useQuery(orgInput, { retry: false, enabled: hasSeatContract });
  const weakTopicsQuery = trpc.orgIntel.getTeamWeakTopics.useQuery(orgInput, { retry: false, enabled: hasSeatContract });
  const operatorReadinessQuery = trpc.orgIntel.getOperatorReadiness.useQuery(orgInput, { retry: false, enabled: hasSeatContract });
  const exportCSVQuery = trpc.orgIntel.exportTeamCSV.useQuery(orgInput, { enabled: false });
  const commandCohortQuery = trpc.orgIntel.getCommandCohortSummary.useQuery(orgInput, { retry: false, enabled: hasSeatContract && managerView === "reports" });

  const [reminderSent, setReminderSent] = useState<Set<string>>(new Set());
  const reminderKey = (email: string) => deskIdentity + ":" + email.trim().toLowerCase();

  const sendReminder = trpc.orgIntel.sendOperatorReminder.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      toast.success(`Reminder sent to ${data.email}`);
      setReminderSent(prev => { const next = new Set(prev); next.add(reminderKey(data.email)); return next; });
    },
    onError: actionError,
  });

  const sendBulkReminders = trpc.orgIntel.sendBulkReminders.useMutation<AbortSignal | undefined>({
    onMutate: beginAction,
    onSuccess: (data, _input, scope) => {
      if (!scope || scope.aborted) return;
      toast.success(`Reminders sent to ${data.sent} inactive operator${data.sent === 1 ? "" : "s"}`);
      setReminderSent(prev => { const next = new Set(prev); data.emails.forEach(e => next.add(reminderKey(e))); return next; });
    },
    onError: actionError,
  });

  const remindersBusy = sendReminder.isPending || sendBulkReminders.isPending;
  function handleExportCSV() {
    const scope = beginAction();
    exportCSVQuery.refetch().then(result => {
      if (!scope || scope.aborted) return;
      if (result.isError || !result.data) {
        toast.error("Could not export your team report. Please try again.");
        return;
      }
      const blob = new Blob([result.data.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${result.data.orgName.replace(/\s+/g, "-")}-team-progress.csv`;
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  function handleSupervisorActionExport() {
    const operators = operatorReadinessQuery.data?.operators;
    if (!operators) return toast.error("Supervisor action plan is not ready. Please retry.");
    const header = ["Operator", "Email", "Course", "Status", "Study estimate", "Attempted questions", "Focus topic", "Exam date", "Last active", "Suggested next action"];
    const rows = operators.map(op => [
      op.name ?? "", op.email, op.courseKey ?? "", op.memberStatus,
      op.readinessScore, op.totalAttempts, op.weakestTopic ?? "",
      op.examDate ? new Date(op.examDate).toISOString().slice(0,10) : "",
      op.lastActive ? new Date(op.lastActive).toISOString().slice(0,10) : "",
      supervisorNextAction(op),
    ]);
    const csv = [header, ...rows].map(row => row.map(safeSupervisorCsvCell).join(",")).join("\r\n") + "\r\n";
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = (overview?.orgName ?? "echelon-team").replace(/[^a-z0-9_-]/gi,"-").slice(0,60) + "-supervisor-action-plan.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function handlePrintReport() {
    const originalTitle = document.title;
    document.title = `${overview?.orgName ?? "Echelon Team"} Learning Outcomes`;
    const restoreTitle = () => {
      document.title = originalTitle;
      window.removeEventListener("afterprint", restoreTitle);
    };
    window.addEventListener("afterprint", restoreTitle);
    window.print();
  }

  // ── Auth check ─────────────────────────────────────────────────────────────

  if (checkingUsOrder) {
    return <UsTeamReturnBoundary key={sessionId} sessionId={sessionId} />;
  }

  if (flexReturn && !confirmedFlexOrgId) {
    return <div className="min-h-screen bg-slate-50 px-6 py-10"><FlexCheckoutReturn key={`${flexReturn.orderId}:${flexReturn.sessionId}`} order={flexReturn} onReady={orgId => {
      if (usTeamSite()) finishUsFlexOrder(flexReturn.orderId);
      setConfirmedFlexOrder({ ...flexReturn, orgId });
      setSelectedOrgId(orgId);
      if (usTeamSite()) setShowWelcomeBanner(true);
    }} /></div>;
  }

  if (overviewQuery.isLoading || (isPostPurchase && overviewQuery.isFetching)) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4 px-6 text-center">
        {isPostPurchase ? (
          <>
            <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center">
              <Building2 className="w-6 h-6 text-blue-600 animate-pulse" />
            </div>
            <h1 className="text-xl font-semibold text-slate-900">Setting up your team…</h1>
            <p className="text-slate-500 max-w-sm text-sm">
              Checking your team dashboard. Payment and setup are verified separately before access is shown.
            </p>
            <div className="flex gap-1">
              {[0, 1, 2].map(i => (
                <div key={i} className="w-2 h-2 rounded-full bg-blue-400 animate-bounce" style={{ animationDelay: `${i * 0.15}s` }} />
              ))}
            </div>
          </>
        ) : (
          <div className="text-slate-500 text-sm animate-pulse">Loading your dashboard...</div>
        )}
      </div>
    );
  }

  if (overviewQuery.error) {
    const register = typeof window !== "undefined" && window.location.hash === "#certificates";
    const msg = overviewQuery.error.message;
    const isUnauth = msg.includes("sign in") || msg.includes("manager account");
    // P2b: if we arrived post-purchase and still can't load after retries, show a
    // more helpful message rather than a generic sign-in prompt.
    const isPostPurchaseTimeout = isPostPurchase && isUnauth;
    // Owned lapsed organizations remain discoverable for billing-only recovery.
    const billingOrgId = selection.orgId ??
      (organizationQuery.data?.length === 1 ? organizationQuery.data[0].id : undefined);
    const recoveryOrg = organizationQuery.data?.find(org => org.id === billingOrgId);
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* A way back to the site. This screen used to be a dead end with no menu. */}
      <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-3">
        <a href="/" className="flex min-h-[44px] items-center gap-2 text-base font-bold text-slate-900 no-underline">
          <img src="/echelon-logo.webp" alt="" width={28} height={28} />Echelon Institute
        </a>
        <nav aria-label="Site" className="flex items-center gap-5 text-sm font-semibold">
          <a href={usTeamSite() ? "/us/teams" : "/teams"} className="flex min-h-[44px] items-center text-slate-900 underline-offset-4 hover:underline">Teams</a>
          <a href="/" className="flex min-h-[44px] items-center text-slate-900 underline-offset-4 hover:underline">Home</a>
        </nav>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-12 text-center">
        <Building2 className="w-12 h-12 text-slate-500" />
        <h1 className="text-xl font-semibold text-slate-900">Manager Dashboard</h1>
        <p className="text-slate-500 max-w-sm">
          {isPostPurchaseTimeout
            ? "Your team is still being set up. Please sign in with your manager email — it may take up to a minute after purchase."
            : isUnauth
            ? "Please sign in with your manager email to access the team dashboard."
            : msg}
        </p>
        {orgChooser}
        {!isUnauth && billingOrgId && organizationQuery.data?.some(row => row.id === billingOrgId && row.province !== "united-states") && <div className="w-full max-w-3xl text-left"><HiringManagerPanel key={billingOrgId} orgId={billingOrgId} /></div>}
        {!isUnauth && recoveryOrg?.billingType !== "course-pass" && <Button className="bg-blue-600 text-white" onClick={() => billingPortal.mutate({ ...orgInput, scope: "team" })} disabled={billingPortal.isPending}>Manage team billing</Button>}
        {!isUnauth && <a href="mailto:abello@echeloninstitute.ca" className="text-sm text-blue-700 underline">Contact team support</a>}
        <Link href={`/account?next=${encodeURIComponent(register ? "/team#certificates" : `/team${search ? `?${search}` : ""}`)}`}>
          <Button className="bg-blue-600 hover:bg-blue-700 text-white">
            Sign In
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </Link>
        <p className="text-slate-500 text-sm">
          Don't have a team plan?{" "}
          <Link href={usTeamSite() ? "/us/teams" : "/teams"}>
            <span className="text-blue-600 hover:text-blue-700 cursor-pointer">Get started</span>
          </Link>
        </p>
      </div>
      </div>
    );
  }

  const overview = overviewQuery.data!;
  const members = membersQuery.data ?? [];
  const attention = attentionQuery.data ?? { atRisk: [], stalled: [] };
  const usTeam = overview.province === "united-states";
  const trainingPath = "/team/training-hours?orgId=" + overview.orgId;
  const availableOptions = getTeamCourseOptions(overview.province).filter(opt =>
    usTeam ? overview.allowedCourseKeys?.includes(opt.key) : !overview.allowedCourseKeys?.length || overview.allowedCourseKeys.includes(opt.key)
  );
  const localOptions = usTeam && courseState ? teamStateOptions(courseState, overview.tier) : null;
  const optionsFor = (search: string) => availableOptions.filter(option =>
    !usTeam || ((!localOptions || localOptions.has(option.key)) &&
      [option.label, option.key, localOptions?.get(option.key)].join(" ").toLowerCase().includes(search.trim().toLowerCase())));
  const stateFilter = usTeam && <><label className="grid gap-2 text-sm text-slate-700">
    Filter courses by state
    <select className="w-full rounded-md border border-slate-300 bg-white p-2" value={courseState}
      onChange={event => setCourseState(event.target.value)}>
      <option value="">All states</option>
      {US_STATE_NAMES.map(state => <option key={state.code} value={state.code}>{state.name}</option>)}
    </select>
    <small>Filtering keeps your selections. Choose up to 10 courses per operator.</small>
  </label><USTeamCredentialNotes code={courseState} tier={overview.tier} /></>;
  // US Flex has its own organization. Canadian subscriptions can also hold passes.
  const usFlex = usTeam && overview.tier === "course-pass" && overview.billingType === "course-pass";
  const showFlex = !usTeam || usFlex;
  const usSubscription = usTeam && hasSeatContract && isUsTeamBilling(overview.billingType);
  const hasActiveSeatAccess = hasSeatContract
    && (usTeam ? overview.status === "active" && usSubscription &&
        (overview.billingType !== US_TEAM_SIX_MONTH_BILLING || overview.tier === "all-access") &&
        !!overview.termStart && !!overview.allowedCourseKeys?.length : overview.status === "active" || overview.status === "past_due")
    && (!overview.termStart || new Date(overview.termStart).getTime() <= Date.now())
    && !!overview.termEnd
    && new Date(overview.termEnd).getTime() > Date.now();

  // Named licences used in the current billing term
  const licencesUsedThisTerm = overview.seatsUsedThisTerm ?? overview.seatsAssigned;
  const licencesAvailableThisTerm = Math.max(0, overview.seatsTotal - licencesUsedThisTerm);
  // Active seat availability is separate from full-term licence consumption.
  const seatsAvailable = overview.seatsTotal - overview.seatsAssigned;
  const usAccessPaused = usTeam && !hasActiveSeatAccess;
  const extraSeatRequest = <a href="mailto:abello@echeloninstitute.ca?subject=US%20team%20seat%20request"
    className="text-blue-700 underline underline-offset-2">Request additional seats</a>;
  const termDays = daysUntil(overview.termEnd);
  const sixMonthPlan = overview.billingType === "stripe-6m" || overview.billingType === US_TEAM_SIX_MONTH_BILLING;
  const termEndLabel = termDays !== null && termDays <= 0 ? "Term ended" : usTeam || sixMonthPlan ? "Current term ends" : "Renews";
  const termLabel = sixMonthPlan ? "Six-month" : "Annual";
  const hasCanadianStripe = !usTeam && overview.isPrimaryOwner && hasSeatContract &&
    (overview.billingType === "stripe" || overview.billingType === "stripe-6m") && !!overview.stripeSubscriptionId;
  const minimumSeatIncrease = Math.max(5, overview.seatsTotal + 1, licencesUsedThisTerm);
  const canIncreaseSeats = hasCanadianStripe && Number.isInteger(newSeatCount) && newSeatCount >= minimumSeatIncrease && newSeatCount <= 500;

  const openSeatIncrease = () => {
    if (!hasCanadianStripe || minimumSeatIncrease > 500) return;
    setNewSeatCount(minimumSeatIncrease);
    setManageSeatsOpen(true);
  };
  const addSeats = usTeam ? extraSeatRequest
    : hasCanadianStripe && minimumSeatIncrease <= 500
      ? <button type="button" className="workspace-text-link min-h-11" onClick={openSeatIncrease}>Add more seats</button>
      : overview.isPrimaryOwner
        ? <a className="min-h-11 content-center text-blue-700 underline" href="mailto:abello@echeloninstitute.ca?subject=Team%20seat%20request">Contact support about seats</a>
        : <span>Ask the plan owner about additional seats.</span>;
  const assignable = Math.max(0, Math.min(licencesAvailableThisTerm, seatsAvailable));
  const attentionCount = attention.atRisk.length + attention.stalled.length;

  // Progress through the current subscription term
  const termProgressPct = (() => {
    if (!overview.termStart || !overview.termEnd) return null;
    const start = new Date(overview.termStart).getTime();
    const end = new Date(overview.termEnd).getTime();
    const now = Date.now();
    const total = end - start;
    if (total <= 0) return null;
    return Math.min(100, Math.max(0, Math.round(((now - start) / total) * 100)));
  })();
  const termRemainingPct = termProgressPct !== null ? 100 - termProgressPct : null;

  // ── Assign handler ─────────────────────────────────────────────────────────

  const seatScope = { orgId: overview.orgId, expectedActorEmail: overview.managerEmail };
  const handleAssign = () => {
    if (!hasSeatContract || usAccessPaused || !overview.managerEmail || overviewQuery.isFetching ||
        assignSeat.isPending || assignSeats.isPending) return;
    if (bulkMode) {
      const emails = bulkEmails
        .split(/[\n,;]+/)
        .map(e => e.trim().toLowerCase())
        .filter(e => e.includes("@"));
      if (emails.length === 0) {
        toast.error("No valid emails found.");
        return;
      }
      if (assignCourseKeys.length === 0) {
        toast.error("Select at least one course before bulk-assigning operators.");
        return;
      }
      assignSeats.mutate({ ...seatScope, emails, courseKeys: assignCourseKeys });
    } else {
      if (!assignEmail.trim() || !assignEmail.includes("@")) {
        toast.error("Please enter a valid email address.");
        return;
      }
      if (assignCourseKeys.length === 0) {
        toast.error("Select at least one course before assigning this operator.");
        return;
      }
      assignSeat.mutate({ ...seatScope, email: assignEmail.trim().toLowerCase(), name: assignName.trim() || undefined, courseKeys: assignCourseKeys });
    }
  };

  // ── Active members for roster ──────────────────────────────────────────────

  const activeMembers = members.filter(m => m.status === "assigned");
  const displayedMembers = filterRosterMembers(activeMembers, rosterSearch, rosterStage);
  const revokedMembers = members.filter(m => m.status === "revoked");
  const selfStudyCourses = hasActiveSeatAccess
    ? getManagerLearnerCourses(overview.managerEmail, activeMembers, overview.allowedCourseKeys, usTeam)
    : [];
  const needsFocusMembers = activeMembers.filter(m =>
    m.operatorStatus === "needs_focus" || m.operatorStatus === "behind"
  );

  const seatMetricGrid = hasSeatContract && <div className="manager-summary-grid grid grid-cols-2 md:grid-cols-4 gap-4">
    <MetricCard
      icon={Users}
      label="Licences Used This Term"
      value={`${licencesUsedThisTerm} / ${overview.seatsTotal}`}
      sub={licencesAvailableThisTerm > 0 ? `${licencesAvailableThisTerm} remaining` : "All licences used"}
      accent={licencesAvailableThisTerm === 0 ? "text-amber-600" : "text-slate-900"}
    />
    <MetricCard
      icon={Activity}
      label="Active This Week"
      value={overview.activeThisWeek}
      sub={`of ${overview.seatsAssigned} active operators`}
      accent="text-blue-600"
    />
    <MetricCard
      icon={Target}
      label="Avg Study Estimate"
      {...teamStudyEstimate(overview)}
    />
    <MetricCard
      icon={TrendingUp}
      label="Strong Study Indicators"
      value={overview.onTrackCount}
      sub="≥80% estimated score"
      accent="text-green-600"
    />
  </div>;

  return (
    <div className="teams-redesign teams-redesign--manager manager-workspace min-h-screen bg-slate-50">
      <style>{TEAM_REPORT_STYLES}</style>
      {/* Bug fix: welcome banner shown after Stripe checkout redirect */}
      {showWelcomeBanner && (
        <div className="bg-green-50 border-b border-green-200 px-6 py-3">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-green-600 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-green-800">
                  {hasSeatContract ? "Team plan activated! Welcome to Echelon for Teams." : "Course Pass order received! Welcome to Echelon for Teams."}
                </p>
                <p className="text-xs text-green-600 mt-0.5">
                  {hasSeatContract ? "Your organization is ready. Start assigning seats to your operators below." : "Review your Course Pass inventory and invite operators below."}
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowWelcomeBanner(false)}
              className="text-green-500 hover:text-green-700 text-lg leading-none flex-shrink-0"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="teams-dashboard-header bg-white border-b border-slate-200 px-4 sm:px-6 py-4 shadow-sm">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2 flex-wrap">
          <div className="flex min-w-0 items-center gap-3">
            <div className="manager-organization-icon w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-semibold text-slate-900 leading-tight [overflow-wrap:anywhere]">{overview.orgName}</h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Manager Dashboard</span>
                <span>·</span>
                <span>{isTeamRegion(overview.province) ? TEAM_REGION_LABELS[overview.province] : overview.province}</span>
                {!hasSeatContract && <><span>·</span><span>Teams Flex · one-time Course Passes</span></>}
                {hasSeatContract && termDays !== null && (
                  <>
                    <span>·</span>
                    <span className={termDays < 30 ? "text-amber-600 font-medium" : ""}>
                      {termDays <= 0 ? "Term ended" : `${termEndLabel} in ${termDays} day${termDays === 1 ? "" : "s"}`}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full">
            <Badge
              className={
                overview.status === "active"
                  ? "bg-green-50 text-green-700 border-green-200"
                  : overview.status === "past_due"
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : "bg-red-50 text-red-700 border-red-200"
              }
            >
              {overview.status === "active" ? "Active" : overview.status === "past_due" ? "Past Due" : "Cancelled"}
            </Badge>
            {orgChooser}
            <Button
              type="button"
              variant="outline"
              className="ml-auto min-h-11 sm:hidden"
              aria-controls="team-plan-controls"
              aria-expanded={planOpen}
              onClick={() => setPlanOpen(open => !open)}
            >
              <Settings aria-hidden="true" className="mr-1.5 size-4" />
              Manage plan
              <ChevronRight aria-hidden="true" className={`ml-1 size-4 ${planOpen ? "-rotate-90" : "rotate-90"}`} />
            </Button>
          </div>
          <div id="team-plan-controls" className={`${planOpen ? "grid" : "hidden"} w-full flex-wrap items-center gap-2 sm:flex sm:w-auto`}>
            {hasCanadianStripe && (
              <Button
                variant="outline"
                size="sm"
                className="min-h-11 text-slate-600 border-slate-200 hover:bg-slate-50"
                onClick={openSeatIncrease}
                disabled={minimumSeatIncrease > 500}
              >
                <Settings className="w-4 h-4 mr-1.5" />
                {sixMonthPlan ? "Add six-month seats" : "Add Annual Seats"}
              </Button>
            )}
            {/* Bug fix: Manage Billing button calls createBillingPortalSession */}
            {overview.isPrimaryOwner && (hasCanadianStripe || usSubscription) && (
              <Button
                variant="outline"
                size="sm"
                className="min-h-11 text-slate-600 border-slate-200 hover:bg-slate-50 flex"
                onClick={() => billingPortal.mutate({ scope: "team", orgId: overview.orgId })}
                disabled={billingPortal.isPending}
              >
                <CreditCard className="w-4 h-4 mr-1.5" />
                {billingPortal.isPending ? "Opening..." : "Manage Billing"}
              </Button>
            )}
            {usSubscription && <Button size="sm" variant="outline" className="min-h-11" onClick={() => {
              flushSync(() => {
                setPlanOpen(false);
                setManagerView("operators");
              });
              document.getElementById("certificates")?.scrollIntoView({ block: "start" });
            }}>License renewals</Button>}
            <a href="mailto:abello@echeloninstitute.ca" className="min-h-11 content-center text-center text-sm font-medium text-blue-700 underline px-2 py-2">Team support</a>
            <Button
              variant="outline"
              size="sm"
              className="min-h-11 text-blue-700 border-blue-200 hover:bg-blue-50"
              onClick={() => navigate(trainingPath)}
            >
              <ClipboardList className="w-4 h-4 mr-1.5" />
              Training Hours
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="min-h-11 text-slate-500 hover:text-slate-700"
              onClick={logout}
              disabled={logoutPending}
            >
              <LogOut className="w-4 h-4 mr-1" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      {selfStudyCourses.length > 0 && (
        <section aria-label="Your learner access" className="border-b border-blue-100 bg-blue-50 px-4 py-2 sm:px-6">
          <div className="max-w-6xl mx-auto flex flex-wrap gap-x-3 items-center">
            <h2 className="text-sm font-bold text-blue-950">Your learner seat is ready</h2>
            <div className="flex flex-wrap gap-2">
              {selfStudyCourses.map(course => (
                <Link key={course.courseKey} href={course.quizPath} className="inline-flex items-center rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2">
                  Study {course.shortName}
                  <ChevronRight aria-hidden="true" className="ml-1 h-3.5 w-3.5" />
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <main className="teams-dashboard-main max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-4">

        <nav className="workspace-view-tabs manager-view-tabs" aria-label="Manager dashboard views">
          <button type="button" aria-pressed={managerView === "operators"} onClick={() => setManagerView("operators")}>Operators<span className="max-sm:sr-only"> and access</span></button>
          <button type="button" aria-pressed={managerView === "reports"} onClick={() => setManagerView("reports")}>Reports<span className="max-sm:sr-only"> and outcomes</span></button>
          {!usTeam && <button type="button" aria-pressed={managerView === "recruitment"} onClick={() => setManagerView("recruitment")}>Recruitment<span className="max-sm:sr-only"> assessments</span></button>}
          {overview.isPrimaryOwner && <button type="button" aria-pressed={managerView === "managers"} onClick={() => setManagerView("managers")}>Managers</button>}
          <button type="button" aria-pressed={managerView === "desk"} onClick={() => setManagerView("desk")}>Training Desk {deskAvailable && <FeatureAnnouncementNewLabel />}</button>
        </nav>
        <FeatureAnnouncements audience="manager" identityKey={overview.managerEmail} organizationId={overview.orgId}
          compact
          available={deskAvailable} onTryFeature={() => setManagerView("desk")}
          onFeedback={() => {
            if (!deskAvailable) return;
            setDeskFeedbackRequest(old => ({ key: deskIdentity, count: old.key === deskIdentity ? old.count + 1 : 1 }));
            setManagerView("desk", true);
          }}
          onEvent={event => {
            if (!deskAvailable || event.announcementId !== "training-desk-v1") return;
            const scope = beginAction();
            void announcementEvent.mutateAsync(
              { orgId: overview.orgId, announcementId: "training-desk-v1", event: event.type, source: event.source },
            ).catch(error => {
              if (!scope || scope.aborted) return;
              if (isDeskAuthorizationDenial(error) && deskUse.current.key === deskIdentity) {
                deskUse.current.meaningful = false;
                flushSync(() => setDeskDeniedIdentity(deskIdentity));
              }
            });
          }} />

        {managerView === "managers" && overview.isPrimaryOwner && <ManagerAccess key={deskIdentity} owner={overview.managerEmail} orgId={overview.orgId} orgName={overview.orgName}/>}
        {managerView === "desk" && (deskAvailable
          ? <ManagedTrainingDesk key={deskIdentity} orgId={overview.orgId} identityKey={deskStatus.data!.actorEmail}
              meaningfulUse={deskUse.current.meaningful}
              onMeaningfulUse={() => { if (deskUse.current.key === deskIdentity) deskUse.current.meaningful = true; }}
              feedbackRequest={deskFeedbackRequest.key === deskIdentity ? deskFeedbackRequest.count : 0} />
          : <DeskLoadState loading={deskStatus.isLoading} error={deskStatus.error?.message}
              retry={() => {
                const scope = beginAction();
                void overviewQuery.refetch();
                void deskStatus.refetch().then(result => {
                  if (!scope || scope.aborted) return;
                  if (result.isSuccess && result.data?.available && result.data.orgId === overview.orgId
                    && result.data.actorEmail === overview.managerEmail && deskUse.current.key === deskIdentity) setDeskDeniedIdentity("");
                });
              }} />)}
        {managerView === "desk" && hasSeatContract && (
          <details className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-slate-800">Team access summary</summary>
            <div className="mt-3 space-y-4">
              <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                <span>{sixMonthPlan ? "All Streams · billed every 6 months" : "Annual access"}</span>
                {overview.termStart && <span>Started {formatDate(overview.termStart)}</span>}
                {overview.termEnd && <span>{termEndLabel} {formatDate(overview.termEnd)}</span>}
                {termRemainingPct !== null && <span>{termRemainingPct}% remaining</span>}
              </p>
              {seatMetricGrid}
            </div>
          </details>
        )}
        {!usTeam && managerView === "recruitment" && (hasSeatContract ? <RecruitmentPanel key={overview.orgId} orgId={overview.orgId} /> : <section className="rounded-xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-semibold text-slate-900">Recruitment assessments</h2><p className="mt-2 text-sm text-slate-600">This first version uses existing Annual team seats. Flex-only recruitment assessments are not available yet. Your current team access is unchanged.</p><a className="mt-3 inline-block text-sm font-semibold text-blue-700 underline" href="mailto:abello@echeloninstitute.ca">Contact team support</a></section>)}
        {managerView === "operators" && <section aria-label="Operator management" className="manager-operators">
        {hasSeatContract && <>
        {usAccessPaused && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Course assignment and study reminders are unavailable. Check the paid term and course availability with team support.
        </p>}
        {/* Roster */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Your operators</h2>
              <p className="text-sm font-medium text-slate-700 mt-1">
                {assignable} of {overview.seatsTotal} seats available for new operators
              </p>
            </div>
            <Button
              onClick={() => setAssignOpen(true)}
              disabled={seatsAvailable <= 0 || usAccessPaused || !hasActiveSeatAccess}
              className="min-h-11 bg-blue-600 hover:bg-blue-700 text-white max-sm:w-full"
              size="sm"
            >
              <UserPlus className="w-4 h-4 mr-1" />
              Assign Seat
            </Button>
          </div>

          {!usTeam && !hasActiveSeatAccess ? (
            <p role="status" className="text-sm text-amber-900">Assignment requires an active seat term. Check your plan or contact team support.</p>
          ) : !usAccessPaused && assignable === 0 ? (
            <p role="status" className="text-sm text-slate-700">
              {seatsAvailable <= 0 ? "All seats are in use." : "All named licences have been used this term. Previously assigned operators may still be reactivated."} {addSeats}
            </p>
          ) : null}
          {activeMembers.length > 0 && <div className="manager-roster-filters">
            <label>Find an operator<input type="search" value={rosterSearch} onChange={event => setRosterSearch(event.target.value)} placeholder="Name or email" /></label>
            <label>Study activity<select value={rosterStage} onChange={event => filterOperators({ stage: event.target.value as typeof rosterStage })}><option value="all">All operators</option><option value="assigned">Assigned · not started</option><option value="studying">Studying</option></select></label>
            <span role="status">{displayedMembers.length} of {activeMembers.length} operators</span>
          </div>}
          {attentionCount > 0 && <button type="button" className="workspace-text-link mb-2 min-h-11 text-sm" onClick={() => setManagerView("reports")}>
            Review {attentionCount} study {attentionCount === 1 ? "alert" : "alerts"} in Reports
          </button>}
          {membersQuery.isLoading ? <div role="status" className="p-6 text-slate-600">Loading your operators…</div> : membersQuery.isError ? <div role="alert" className="p-6 text-slate-600">Your operator list could not load. <button type="button" className="workspace-text-link" onClick={() => membersQuery.refetch()}>Retry</button></div> : activeMembers.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-12 text-center shadow-sm">
              <div className="w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
                <Users className="w-7 h-7 text-blue-400" />
              </div>
              <h3 className="text-sm font-semibold text-slate-700 mb-1">No operators assigned yet</h3>
              <p className="text-xs text-slate-500 mb-5 max-w-xs mx-auto">
                Assign seats to your operators so they can start studying. Each operator gets their own login and progress tracking.
              </p>
            </div>
          ) : (
            <div className="manager-roster bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm overflow-x-auto">
              <table className="w-full text-sm" aria-label="Operator access and activity">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-500 text-xs uppercase tracking-wider bg-slate-50">
                    <th className="text-left px-4 py-3">Operator</th>
                    <th className="text-left px-4 py-3">Course</th>
                    <th className="text-left px-4 py-3">Assigned on</th>
                    <th className="text-left px-4 py-3">Last practice</th>
                    <th className="text-left px-4 py-3">Accuracy</th>
                    <th className="text-left px-4 py-3">Study activity</th>
                    <th className="px-4 py-3"><span className="sr-only">Operator actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {displayedMembers.map((m, i) => {
                    const cfg = STATUS_CONFIG[m.operatorStatus as OperatorStatus];
                    const intel = operatorReadinessQuery.data?.operators.find(operator => operator.id === m.id);
                    return (
                      <tr
                        key={m.id}
                        className={`border-b border-slate-50 hover:bg-slate-50 transition-colors ${
                          i === displayedMembers.length - 1 ? "border-b-0" : ""
                        }`}
                      >
                        <td className="px-4 py-3" data-label="Operator">
                          {m.name
                            ? <><div className="font-medium text-slate-800 text-sm">{m.name}</div><div className="text-xs text-slate-500">{m.email}</div></>
                            : <span className="font-medium text-slate-800">{m.email}</span>
                          }
                        </td>
                        <td className="px-4 py-3" data-label="Course">
                          {editCourseTarget === m.email ? (
                            <div className="space-y-1.5">
                              {stateFilter}
                              {usTeam && <Input type="search" aria-label="Find an assigned course" placeholder="Search courses" value={editSearch} onChange={event => setEditSearch(event.target.value)} />}
                              <div className="border border-slate-200 rounded-lg p-2 space-y-1 max-h-40 overflow-y-auto w-52">
                                {usTeam && !optionsFor(editSearch).length && <p role="status">No matching courses available.</p>}
                                {optionsFor(editSearch).map(opt => (
                                  <label key={opt.key} className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 rounded px-1 py-0.5">
                                    <Checkbox
                                      checked={editCourseKeys.includes(opt.key)}
                                      disabled={updateSeatCourse.isPending || (usTeam && editCourseKeys.length >= 10 && !editCourseKeys.includes(opt.key))}
                                      onCheckedChange={(checked) => {
                                        setEditCourseKeys(prev =>
                                          checked ? [...prev, opt.key] : prev.filter(k => k !== opt.key)
                                        );
                                      }}
                                    />
                                    <span className="text-xs text-slate-700">{localOptions?.get(opt.key) ?? opt.label}</span>
                                  </label>
                                ))}
                              </div>
                              <div className="flex gap-1">
                                <Button
                                  size="sm"
                                  className="h-6 text-xs px-2"
                                  disabled={usAccessPaused || !overview.managerEmail || overviewQuery.isFetching || updateSeatCourse.isPending || editCourseKeys.length === 0}
                                  title={editCourseKeys.length === 0 ? "Select at least one course" : undefined}
                                  onClick={() => {
                                    if (updateSeatCourse.isPending || !overview.managerEmail || overviewQuery.isFetching || usAccessPaused) return;
                                    if (editCourseKeys.length === 0) {
                                      toast.error("Please select at least one course.");
                                      return;
                                    }
                                    updateSeatCourse.mutate({ ...seatScope, email: m.email, courseKeys: editCourseKeys });
                                  }}
                                >
                                  {updateSeatCourse.isPending ? "Saving…" : "Save"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 text-xs px-2"
                                  disabled={updateSeatCourse.isPending}
                                  onClick={() => setEditCourseTarget(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <button type="button"
                              className="flex flex-wrap gap-1 cursor-pointer group text-left"
                              onClick={() => {
                                setEditCourseTarget(m.email);
                                setEditCourseKeys(m.courseKeys ?? (m.courseKey ? [m.courseKey] : []));
                              }}
                              disabled={usAccessPaused || updateSeatCourse.isPending} title="Edit assigned courses" aria-label={`Edit courses for ${m.name ?? m.email}`}
                            >
                              {(m.courseKeys && m.courseKeys.length > 0 ? m.courseKeys : m.courseKey ? [m.courseKey] : []).map(ck => (
                                <span key={ck} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100 whitespace-nowrap">
                                  {courseKeyToLabel(ck, overview.province)}
                                </span>
                              ))}
                              {(!m.courseKeys || m.courseKeys.length === 0) && !m.courseKey && (
                                <span className="text-xs text-slate-500 border border-dashed border-slate-300 rounded-full px-2 py-0.5 group-hover:border-blue-300 group-hover:text-blue-500 transition-colors">
                                  + Add courses
                                </span>
                              )}
                            </button>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-500" data-label="Assigned on">
                          {formatDate(m.assignedAt)}
                        </td>
                        <td className="px-4 py-3 text-slate-500" data-label="Last practice">
                          {m.lastActive ? formatDate(m.lastActive) : <span className="text-slate-500">Never</span>}
                        </td>
                        <td className="px-4 py-3" data-label="Accuracy">
                          {m.courseProgress && m.courseProgress.length > 1 ? (
                            // Multi-course: show per-course accuracy rows
                            <div className="space-y-1">
                              {m.courseProgress.map(cp => (
                                <div key={cp.courseKey} className="flex items-center gap-1.5">
                                  <span className="text-xs text-slate-500 truncate max-w-[120px]" title={courseKeyToLabel(cp.courseKey, overview.province)}>
                                    {courseKeyToLabel(cp.courseKey, overview.province).replace(/^(Class \d+|WPI Class \d+)\s*/i, '')}
                                  </span>
                                  {cp.accuracy !== null ? (
                                    <span className={`text-xs font-semibold ${
                                      cp.accuracy >= 75 ? 'text-green-600' : cp.accuracy >= 40 ? 'text-amber-600' : 'text-red-600'
                                    }`}>{cp.accuracy}%</span>
                                  ) : (
                                    <span className="text-xs text-slate-500">—</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : m.accuracy !== null ? (
                            <span className={`${
                              m.accuracy >= 75 ? 'text-green-600 font-medium' : m.accuracy >= 40 ? 'text-amber-600 font-medium' : 'text-red-600 font-medium'
                            }`}>{m.accuracy}%</span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3" data-label="Study activity">
                          <div className="mb-2 font-medium text-slate-800">{getOperatorStudyStage(m) === "studying" ? "Studying" : "Assigned · not started"}</div>
                          {m.courseProgress && m.courseProgress.length > 1 ? (
                            // Multi-course: show per-course status pills stacked
                            <div className="space-y-1">
                              {m.courseProgress.map(cp => {
                                const cpCfg = STATUS_CONFIG[cp.status as OperatorStatus];
                                return (
                                  <div key={cp.courseKey} className="flex items-center gap-1">
                                    <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${cpCfg.bg} ${cpCfg.color}`}>
                                      {cpCfg.label}
                                    </span>
                                    {cp.totalAttempts > 0 && (
                                      <span className="text-xs text-slate-500">{cp.totalAttempts}q</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cfg.bg} ${cfg.color}`}>
                              {cfg.label}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3" data-label="Details and actions">
                          <details className="manager-operator-details"><summary>Study details</summary>
                            <div className="text-sm text-slate-600 space-y-2 py-3">
                              {operatorReadinessQuery.isLoading ? <p role="status">Loading study details…</p> : operatorReadinessQuery.isError ? <p role="alert">Study details could not load. <button type="button" onClick={() => operatorReadinessQuery.refetch()}>Retry</button></p> : intel ? <>
                                <p>Study estimate: <strong>{intel.readinessScore}%</strong>. This is a coaching indicator.</p>
                                <p>{intel.totalAttempts.toLocaleString()} recorded answers{intel.courseKey ? ` · ${courseKeyToLabel(intel.courseKey, overview.province)}` : " across assigned courses"}.</p>
                                <p>Focus topic: {intel.weakestTopic ?? "Not enough evidence yet"}</p>
                                <p>Recent mocks: {intel.recentMockScores?.length ? intel.recentMockScores.map(score => score.total ? `${Math.round(score.score / score.total * 100)}%` : "Not scored").join(", ") : "None recorded"}</p>
                                <p>Exam date: {intel.examDate ? formatDate(intel.examDate) : "Not set"}</p>
                                <button type="button" className="manager-reminder" disabled={remindersBusy || usAccessPaused || reminderSent.has(reminderKey(m.email))} onClick={() => sendReminder.mutate({ ...orgInput, email: m.email })}>{reminderSent.has(reminderKey(m.email)) ? "Reminder sent" : "Send study reminder"}</button>
                              </> : <p>No additional study details are available yet.</p>}
                            </div>
                          </details>
                          {/* One tidy column on desktop, in line with "Study details". Cards on phones keep a wrapping row. */}
                          <div className="operator-actions flex flex-wrap items-center gap-1 lg:flex-col lg:items-start lg:gap-0">
                            <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs"
                              disabled={resendEnrollment.isPending}
                              onClick={() => resendEnrollment.mutate({ ...orgInput, email: m.email })}>
                              Resend enrollment
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-slate-500 hover:text-blue-600 hover:bg-blue-50 h-7 px-2.5 text-xs gap-1"
                              onClick={() => {
                                setOutcomeTarget({ email: m.email, courseKey: m.courseKey ?? "" });
                                setOutcomeResult("");
                                setOutcomeDate("");
                              }}
                            >
                              <Target className="w-3.5 h-3.5" />
                              <span>Record result</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-slate-500 hover:text-red-600 hover:bg-red-50 h-7 px-2.5 text-xs gap-1"
                              onClick={() => setRevokeTarget(m.email)}
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              <span>Remove access</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {displayedMembers.length === 0 && <p role="status" className="p-6 text-slate-600">No operators match this search. Clear the name or change the activity filter.</p>}
            </div>
          )}

          {/* Revoked members (collapsed) */}
          {revokedMembers.length > 0 && (
            <details className="mt-4">
              <summary className="text-xs text-slate-500 cursor-pointer hover:text-slate-600 select-none">
                {revokedMembers.length} revoked operator{revokedMembers.length === 1 ? "" : "s"}
              </summary>
              <div className="mt-2 space-y-1">
                {revokedMembers.map(m => (
                  <div key={m.id} className="flex items-center justify-between px-4 py-2 bg-white border border-slate-100 rounded-lg text-sm text-slate-500">
                    <div className="min-w-0">
                      <span className="block truncate">{m.email}</span>
                      <span className="text-xs">Revoked {formatDate(m.revokedAt)}</span>
                    </div>
                    <button
                      onClick={() => {
                        setAssignEmail(m.email);
                        setAssignName(m.name ?? "");
                        setAssignCourseKeys(Array.isArray(m.courseKeys) ? m.courseKeys : m.courseKey ? [m.courseKey] : []);
                        setAssignOpen(true);
                      }}
                      className="ml-3 shrink-0 text-xs text-blue-600 hover:text-blue-800 font-medium border border-blue-200 rounded px-2 py-1 hover:bg-blue-50 transition-colors"
                    >
                      Reactivate
                    </button>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
        </>}

        {/* ── Flex Licences ─────────────────────────────────────────── */}
        {!hasSeatContract && <p className="text-sm text-slate-600">Teams Flex Course Passes are a one-time purchase. Each licence has its own activate-by date, study term and reporting window, shown below.</p>}
        {showFlex && overview.orgId && <FlexLicencePanel key={`flex-${deskIdentity}`} orgId={overview.orgId} usFlex={usFlex} />}

        {/* ── Licence Expiry Tracking ────────────────────────────────── */}
        {(!usTeam || usSubscription) && overview.orgId && <div id="certificates"><CertificatesPanel key={overview.orgId} orgId={overview.orgId} organization={overview.orgName} region={usTeam ? "US" : "CA"} /></div>}

        </section>}

        {/* ── Phase 5: Team Intelligence Sections ─────────────────────────── */}

        <section className="team-outcomes-report" data-view-active={managerView === "reports"}>
        {hasSeatContract && <div className="space-y-4 mb-5">
          {seatMetricGrid}
      {hasSeatContract && termRemainingPct !== null && overview.termEnd && (
        <div className="teams-redesign__term-strip bg-white border-b border-slate-100 px-6 py-3">
          <div className="max-w-6xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>{sixMonthPlan ? "All Streams · billed every 6 months" : "Annual access"}</span>
                {overview.termStart && (
                  <span className="text-slate-500">
                    · Started {formatDate(overview.termStart)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={
                    termRemainingPct <= 10
                      ? "text-red-600 font-semibold"
                      : termRemainingPct <= 25
                      ? "text-amber-600 font-medium"
                      : "text-slate-500"
                  }
                >
                  {termDays !== null && termDays > 0
                    ? `${termDays} day${termDays === 1 ? "" : "s"} remaining`
                    : "Expired"}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-500">{termEndLabel} {formatDate(overview.termEnd)}</span>
              </div>
            </div>
            <Progress
              aria-label="Contract time remaining"
              value={termRemainingPct}
              className="h-2 bg-slate-100"
              indicatorClassName={
                termRemainingPct > 50
                  ? "bg-green-600"
                  : termRemainingPct > 25
                  ? "bg-amber-500"
                  : "bg-red-500"
              }
            />
            <div className="flex justify-between text-xs text-slate-500 mt-1">
              <span>0%</span>
              <span className="text-slate-500 font-medium">{termRemainingPct}% remaining</span>
              <span>100%</span>
            </div>
          </div>
        </div>
      )}

        {/* Pass rate summary: same definition as the Exam results panel on the Reports tab */}
        {passRateQuery.data && passRateQuery.data.total > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-900">Pass rate this term</p>
              <p className="text-xs text-blue-800 mt-0.5">
                {passRateQuery.data.passed} of {passRateQuery.data.total} who sat the exam passed (first recorded result per operator and course
                {passRateQuery.data.noShow ? `; ${passRateQuery.data.noShow} no-show${passRateQuery.data.noShow === 1 ? "" : "s"} not counted` : ""}).
                Results are entered by managers and are not verified.
              </p>
            </div>
            <span className="text-3xl font-bold text-blue-900">{passRateQuery.data.passRate}%</span>
          </div>
        )}

        {/* Needs Focus panel — operators below the strong-indicator threshold */}
        {needsFocusMembers.length > 0 && (
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-5">
            <div className="flex items-center gap-2 text-orange-700 font-semibold text-sm mb-3">
              <AlertTriangle className="w-4 h-4" />
              {needsFocusMembers.length} Operator{needsFocusMembers.length === 1 ? "" : "s"} Need{needsFocusMembers.length === 1 ? "s" : ""} Focus
              <span className="text-orange-400 font-normal text-xs ml-1">Below 80% study estimate</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {needsFocusMembers.map(m => (
                <div key={m.id} className="flex items-center justify-between bg-white border border-orange-100 rounded-lg px-3 py-2.5">
                  <div className="min-w-0">
                    {m.name && <div className="text-sm font-medium text-slate-800 truncate">{m.name}</div>}
                    <div className={`text-xs truncate ${m.name ? "text-slate-500" : "text-sm font-medium text-slate-800"}`}>{m.email}</div>
                  </div>
                  <span className={`ml-3 flex-shrink-0 text-sm font-bold ${
                    (m.accuracy ?? 0) >= 50 ? "text-amber-600" : "text-red-600"
                  }`}>{m.accuracy !== null ? `${m.accuracy}%` : "—"}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-orange-500 mt-3">
              Consider reaching out to these operators or adjusting their study schedule.
            </p>
          </div>
        )}

        {/* Attention panel */}
        {(attention.atRisk.length > 0 || attention.stalled.length > 0) && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-amber-700 font-medium">
              <AlertTriangle className="w-5 h-5" />
              Needs Attention ({attention.atRisk.length + attention.stalled.length})
            </div>
            {attention.atRisk.length > 0 && (
              <div>
                <p className="text-xs text-amber-600 uppercase tracking-wider mb-2 font-semibold">Exam approaching — study estimate needs attention</p>
                <div className="space-y-2">
                  {attention.atRisk.map(op => (
                    <div key={`${op.memberId}:${op.courseKey}`} className="flex items-center justify-between bg-white border border-amber-100 rounded-lg px-4 py-3">
                      <div>
                        <div className="text-sm font-medium text-slate-800">{op.email}</div>
                        <div className="text-xs text-slate-500">
                          {op.courseLabel} · Exam in {op.daysUntilExam} day{op.daysUntilExam === 1 ? "" : "s"} · {op.courseAccuracy}% course practice accuracy
                        </div>
                      </div>
                      <Badge className="bg-red-50 text-red-700 border-red-200 text-xs">At Risk</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {attention.stalled.length > 0 && (
              <div>
                <p className="text-xs text-amber-600 uppercase tracking-wider mb-2 font-semibold">Stalled operators</p>
                <div className="space-y-2">
                  {attention.stalled.map(op => (
                    <div key={op.email} className="flex items-center justify-between bg-white border border-amber-100 rounded-lg px-4 py-3">
                      <div>
                        <div className="text-sm font-medium text-slate-800">{op.email}</div>
                        <div className="text-xs text-slate-500">
                          {op.reason === "never_started"
                            ? "Never started — assigned 7+ days ago"
                            : `Inactive for ${op.daysSinceActivity} day${op.daysSinceActivity === 1 ? "" : "s"}`}
                        </div>
                      </div>
                      <Badge className="bg-slate-100 text-slate-500 border-slate-200 text-xs">
                        <Clock className="w-3 h-3 mr-1" />
                        {op.reason === "never_started" ? "Never Started" : "Inactive"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        </div>}
        {showFlex && overview.orgId && <FlexProgressDashboard key={`progress-${overview.orgId}`} orgId={overview.orgId} usFlex={usFlex} />}
        {showFlex && overview.orgId && <FlexLearnerDrilldowns key={overview.orgId} orgId={overview.orgId} />}
        {assessmentMember?.orgId === overview.orgId && <div className="mt-4">
          <h3 className="font-semibold text-slate-800">Recorded learner activity · {assessmentMember.label}</h3>
          <button type="button" className="workspace-text-link text-sm" onClick={() => setAssessmentMember(null)}>Close learner details</button>
          <LearnerAssessmentDetails key={`${assessmentMember.orgId}:${assessmentMember.memberId}`} target={{ kind: "annual", orgId: assessmentMember.orgId, memberId: assessmentMember.memberId }} />
        </div>}
        <div className="team-print-header">
          <div className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-700">Echelon Institute</div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{overview.orgName} — Learning Outcomes Report</h1>
          <div className="text-xs text-slate-500 mt-1">
            Generated {formatDate(new Date())} · {hasSeatContract ? `${termLabel} licence term ${formatDate(overview.termStart)} to ${formatDate(overview.termEnd)}` : "Course Pass reporting · individual licence dates apply"}
          </div>
          <p className="text-xs text-slate-600 mt-3 max-w-3xl">
            Aggregate activation, practice, and readiness indicators for municipal training review. Study estimates are coaching signals, not official exam scores or pass guarantees.
          </p>
        </div>

        {hasSeatContract && (readinessSummaryQuery.isError || operatorReadinessQuery.isError) && <p role="alert" className="text-sm text-amber-800">Part of the report could not load. <button type="button" className="workspace-text-link" onClick={() => { void readinessSummaryQuery.refetch(); void operatorReadinessQuery.refetch(); }}>Retry report</button></p>}
        {hasSeatContract && <>
        {managerView === "reports" && operatorReadinessQuery.isSuccess && attentionQuery.isSuccess &&
          <WorkforceBrief key={deskIdentity} orgId={overview.orgId} orgName={overview.orgName} region={overview.province}
            operators={operatorReadinessQuery.data.operators} risks={attentionQuery.data.atRisk} />}
        <ExamOutcomesPanel orgInput={orgInput} />
        {/* Team Readiness Summary */}
        {readinessSummaryQuery.data && (
          <div className="mt-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="text-base font-semibold text-slate-800 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-blue-500" />
                Team Study Intelligence
              </h2>
              <div className="team-print-hidden flex flex-wrap gap-2 w-full sm:w-auto">
                <Button
                  size="sm" variant="outline"
                  className="text-xs gap-1.5 flex-1 sm:flex-none whitespace-nowrap"
                  onClick={handlePrintReport}
                >
                  <Printer className="w-3.5 h-3.5" />
                  Save PDF
                </Button>
                <Button
                  size="sm" variant="outline"
                  className="text-xs gap-1.5 flex-1 sm:flex-none whitespace-nowrap"
                  onClick={handleExportCSV}
                  disabled={exportCSVQuery.isFetching}
                >
                  <Download className="w-3.5 h-3.5" />
                  {exportCSVQuery.isFetching ? "Exporting…" : "Export CSV"}
                </Button>
                <Button size="sm" variant="outline" className="text-xs gap-1.5 flex-1 sm:flex-none whitespace-nowrap" onClick={handleSupervisorActionExport} disabled={!operatorReadinessQuery.data}>
                  <ClipboardList className="w-3.5 h-3.5" /> Action Plan CSV
                </Button>
                <Link href={trainingPath} className="inline-flex items-center justify-center rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-50">
                  Training hours &amp; signed records
                </Link>
                <Button
                  size="sm" variant="outline"
                  className="text-xs gap-1.5 text-amber-700 border-amber-200 hover:bg-amber-50 flex-1 sm:flex-none whitespace-nowrap"
                  onClick={() => sendBulkReminders.mutate(orgInput)}
                  disabled={remindersBusy || usAccessPaused}
                >
                  <BellRing className="w-3.5 h-3.5" />
                  {sendBulkReminders.isPending ? "Sending…" : "Remind Inactive"}
                </Button>
              </div>
            </div>
            <div className="teams-outcomes-hero bg-gradient-to-br from-slate-900 to-blue-900 rounded-2xl p-5 mb-5 text-white shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-200">Activation & outcomes</div>
                  <div className="text-lg font-bold mt-1">Onboarding and recorded study activity</div>
                </div>
                <div className="text-xs text-blue-100 bg-white/10 border border-white/10 rounded-full px-3 py-1.5">
                  {readinessSummaryQuery.data.seatsAssigned} assigned operators
                </div>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="bg-white/10 border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-blue-100">Onboarding or study started</div>
                  <div className="text-2xl font-bold mt-1">{readinessSummaryQuery.data.activationRate}%</div>
                  <div className="text-xs text-blue-200 mt-1">{readinessSummaryQuery.data.learningActivated} learners</div>
                </div>
                <div className="bg-white/10 border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-blue-100">Diagnostic complete</div>
                  <div className="text-2xl font-bold mt-1">{readinessSummaryQuery.data.diagnosticCompletionRate}%</div>
                  <div className="text-xs text-blue-200 mt-1">{readinessSummaryQuery.data.diagnosticCompleted} baselines</div>
                </div>
                <div className="bg-white/10 border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-blue-100">Active · 30 days</div>
                  <div className="text-2xl font-bold mt-1">{readinessSummaryQuery.data.activeThirtyDays}</div>
                  <div className="text-xs text-blue-200 mt-1">unique learners</div>
                </div>
                <div className="bg-white/10 border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-blue-100">Mock participation</div>
                  <div className="text-2xl font-bold mt-1">{readinessSummaryQuery.data.mockParticipationRate}%</div>
                  <div className="text-xs text-blue-200 mt-1">{readinessSummaryQuery.data.mockParticipants} learners</div>
                </div>
                <div className="bg-white/10 border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-blue-100">Questions completed</div>
                  <div className="text-2xl font-bold mt-1">{readinessSummaryQuery.data.totalQuestions.toLocaleString()}</div>
                  <div className="text-xs text-blue-200 mt-1">team total</div>
                </div>
                <div className="bg-white/10 border border-white/10 rounded-xl p-3">
                  <div className="text-xs text-blue-100">Accuracy change</div>
                  <div className="text-2xl font-bold mt-1">
                    {readinessSummaryQuery.data.accuracyChange === null
                      ? "—"
                      : `${readinessSummaryQuery.data.accuracyChange >= 0 ? "+" : ""}${readinessSummaryQuery.data.accuracyChange} pts`}
                  </div>
                  <div className="text-xs text-blue-200 mt-1">same-course, post-baseline practice</div>
                </div>
              </div>
              <p className="text-xs text-blue-200 mt-4 leading-relaxed">
                Started includes onboarding completion or a recorded answer, not necessarily active study. Accuracy change compares the first completed diagnostic with later same-course practice: {readinessSummaryQuery.data.matchedLearnerCourses} matched learner-course samples and {readinessSummaryQuery.data.matchedPracticeAttempts} practice answers. These are coaching indicators, not official exam scores or pass guarantees.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-2"><ShieldCheck className="w-3.5 h-3.5 text-green-500" />Estimated Ready</div>
                <div className="text-2xl font-bold text-green-600">{readinessSummaryQuery.data.examReadyCount}</div>
                <div className="text-xs text-slate-500 mt-0.5" title="Composite study estimate combines practice accuracy, completed mock accuracy, attempt volume and recent activity; it is not raw accuracy.">Study estimate of 80 or higher</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-2"><ShieldAlert className="w-3.5 h-3.5 text-red-500" />At Risk</div>
                <div className="text-2xl font-bold text-red-600">{readinessSummaryQuery.data.atRiskCount}</div>
                <div className="text-xs text-slate-500 mt-0.5" title="Study estimate below 50 with more than 10 practice attempts, or an exam date 21 days away or less (including past dates) with practice accuracy below 70%.">Low study estimate or a near exam with weak practice results</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-2"><Clock className="w-3.5 h-3.5 text-amber-500" />Inactive</div>
                <div className="text-2xl font-bold text-amber-600">{readinessSummaryQuery.data.inactiveCount}</div>
                <div className="text-xs text-slate-500 mt-0.5">No activity 14+ days</div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <div className="flex items-center gap-1.5 text-slate-500 text-xs mb-2"><Target className="w-3.5 h-3.5 text-blue-500" />Avg Study Estimate</div>
                <div className="text-2xl font-bold text-blue-600">{readinessSummaryQuery.data.avgReadiness}%</div>
                <div className="text-xs text-slate-500 mt-0.5">Across all operators</div>
              </div>
            </div>
            <p className="text-xs text-slate-500 -mt-3 mb-5">
              Echelon study estimates summarize platform activity and practice performance. They are not official exam-pass predictions.
            </p>
            {readinessSummaryQuery.data.topWeakTopics.length > 0 && (
              <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 mb-6">
                <div className="text-xs font-semibold text-amber-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />Team Weak Topics
                </div>
                <div className="flex flex-wrap gap-2">
                  {readinessSummaryQuery.data.topWeakTopics.map(t => (
                    <span key={t} className="bg-amber-100 text-amber-800 text-xs px-2.5 py-1 rounded-full font-medium">{t}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Operator Progress Table */}
        {operatorReadinessQuery.data && operatorReadinessQuery.data.operators.length > 0 && (
          <div className="mt-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <h2 className="text-base font-semibold text-slate-800">Operator Progress</h2>
              <div className="team-print-hidden flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <select
                  aria-label="Filter operators"
                  value={intelFilter}
                  onChange={e => filterOperators({ status: e.target.value as typeof intelFilter })}
                  className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-600"
                >
                  <option value="all">All operators</option>
                  <option value="at_risk">At Risk</option>
                  <option value="not_started">Not Started</option>
                  <option value="exam_ready">Estimated Ready</option>
                </select>
                <select
                  aria-label="Sort operators"
                  value={intelSortKey}
                  onChange={e => filterOperators({ sort: e.target.value as typeof intelSortKey })}
                  className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-600"
                >
                  <option value="readinessScore">Sort: Study Estimate</option>
                  <option value="accuracy">Sort: Accuracy</option>
                  <option value="totalAttempts">Sort: Questions Done</option>
                  <option value="lastActive">Sort: Last Active</option>
                </select>
                <button
                  type="button"
                  aria-label={intelSortDir === "asc" ? "Sort highest first" : "Sort lowest first"}
                  onClick={() => filterOperators({ direction: intelSortDir === "asc" ? "desc" : "asc" })}
                  className="p-1.5 border border-slate-200 rounded-lg bg-white text-slate-500 hover:text-slate-700"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm overflow-x-auto">
              <table className="w-full text-sm" aria-label="Operator study progress">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Operator</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Course</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Study Estimate</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Questions</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Weak Topic</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Mock Scores</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Exam Date</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Days Left</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Risk</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Last Active</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {operatorReadinessQuery.data.operators
                    .filter(op => intelFilter === "all" || op.operatorStatus === intelFilter)
                    .sort((a, b) => {
                      let av: number, bv: number;
                      if (intelSortKey === "lastActive") {
                        av = a.lastActive ? new Date(a.lastActive).getTime() : 0;
                        bv = b.lastActive ? new Date(b.lastActive).getTime() : 0;
                      } else {
                        av = (a[intelSortKey] as number | null) ?? 0;
                        bv = (b[intelSortKey] as number | null) ?? 0;
                      }
                      return intelSortDir === "desc" ? bv - av : av - bv;
                    })
                    .map(op => {
                      const statusColors: Record<string, string> = {
                        not_started: "bg-slate-100 text-slate-600",
                        active: "bg-blue-50 text-blue-700",
                        improving: "bg-sky-50 text-sky-700",
                        at_risk: "bg-red-50 text-red-700",
                        exam_ready: "bg-green-50 text-green-700",
                      };
                      const statusLabels: Record<string, string> = {
                        not_started: "Not Started",
                        active: "Active",
                        improving: "Improving",
                        at_risk: "At Risk",
                        exam_ready: "Estimated Ready",
                      };
                      return (
                        <tr key={op.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-800">{op.name ?? op.email.split("@")[0]}</div>
                            <div className="text-xs text-slate-500">{op.email}</div>
                            <button type="button" className="workspace-text-link text-xs mt-1" onClick={() => setAssessmentMember({ orgId: overview.orgId, memberId: op.id, label: op.name ?? op.email })}>View recorded learner actions</button>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {op.courseKey ? courseKeyToLabel(op.courseKey, overview.province) : "All Access"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-16 bg-slate-100 rounded-full h-1.5">
                                <div
                                  className={`h-1.5 rounded-full ${op.readinessScore >= 80 ? "bg-green-500" : op.readinessScore >= 50 ? "bg-blue-500" : "bg-red-400"}`}
                                  style={{ width: `${op.readinessScore}%` }}
                                />
                              </div>
                              <span className="text-xs font-semibold text-slate-700">{op.readinessScore}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{op.totalAttempts.toLocaleString()}</td>
                          <td className="px-4 py-3 text-xs text-slate-500">{op.weakestTopic ?? "—"}</td>
                          <td className="px-4 py-3">
                            {op.recentMockScores && op.recentMockScores.length > 0 ? (
                              <div className="flex flex-col gap-0.5">
                                {op.recentMockScores.map((s, i) => {
                                  const pct = s.total > 0 ? Math.round((s.score / s.total) * 100) : 0;
                                  return (
                                    <span key={i} className={`text-xs font-medium px-1.5 py-0.5 rounded ${pct >= 70 ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
                                      {pct}% {pct >= 70 ? "✓" : "✗"}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">No mocks</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">
                            {op.examDate ? new Date(op.examDate).toLocaleDateString("en-CA") : "—"}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold">
                            {op.daysUntilExam !== null ? (
                              <span className={op.daysUntilExam <= 7 ? "text-red-600" : op.daysUntilExam <= 14 ? "text-amber-600" : "text-slate-600"}>
                                {op.daysUntilExam}d
                              </span>
                            ) : "—"}
                          </td>
                          <td className="px-4 py-3">
                            {op.examRisk === "none" ? (
                              <span className="text-xs text-slate-500">—</span>
                            ) : (
                              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                op.examRisk === "critical" ? "bg-red-100 text-red-700" :
                                op.examRisk === "high" ? "bg-orange-100 text-orange-700" :
                                op.examRisk === "medium" ? "bg-amber-100 text-amber-700" :
                                "bg-green-50 text-green-700"
                              }`}>
                                {op.examRisk.charAt(0).toUpperCase() + op.examRisk.slice(1)}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-500">{op.lastActive ? formatDate(op.lastActive) : "Never"}</td>
                          <td className="px-4 py-3">
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[op.operatorStatus] ?? "bg-slate-100 text-slate-600"}`}>
                              {statusLabels[op.operatorStatus] ?? op.operatorStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            {op.memberStatus === "assigned" && (
                              <button
                                onClick={() => sendReminder.mutate({ ...orgInput, email: op.email })}
                                disabled={remindersBusy || usAccessPaused || reminderSent.has(reminderKey(op.email))}
                                className={`text-xs px-2.5 py-1 rounded-lg border transition-colors flex items-center gap-1 ${
                                  reminderSent.has(reminderKey(op.email))
                                    ? "border-green-200 text-green-600 bg-green-50 cursor-default"
                                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                                }`}
                              >
                                {reminderSent.has(reminderKey(op.email)) ? <><CheckCircle2 className="w-3 h-3" />Sent</> : <><Bell className="w-3 h-3" />Remind</>}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {operatorReadinessQuery.data && operatorReadinessQuery.data.operators.length > 0 && (
          <details className="mt-6 rounded-xl border border-slate-200 bg-white p-4 team-print-hidden">
            <summary className="cursor-pointer text-sm font-semibold text-slate-800">Supervisor action plan — next training interventions</summary>
            <p className="mt-2 text-xs text-slate-500">Evidence-based suggestions for managers; not regulatory compliance decisions or exam-pass predictions. Export the complete roster using Action Plan CSV above.</p>
            <div className="mt-4 overflow-x-auto"><table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500"><tr>
                <th className="p-2">Operator</th><th className="p-2">Study estimate</th><th className="p-2">Exam risk</th><th className="p-2">Suggested intervention</th>
              </tr></thead>
              <tbody>{operatorReadinessQuery.data.operators
                .filter(op => op.memberStatus === "assigned")
                .slice()
                .sort((a,b) => {
                  const severity: Record<string,number> = {critical:5,high:4,medium:3,low:2,none:1};
                  return (severity[b.examRisk] ?? 0) - (severity[a.examRisk] ?? 0) || a.readinessScore - b.readinessScore;
                })
                .slice(0,15)
                .map(op => <tr className="border-t border-slate-100" key={op.id}>
                  <td className="p-2 text-slate-800">{op.name ?? op.email}</td>
                  <td className="p-2 text-slate-600">{op.readinessScore}%</td>
                  <td className="p-2 text-slate-600">{op.examRisk === "none" ? "No exam date risk" : op.examRisk}</td>
                  <td className="p-2 text-slate-700">{supervisorNextAction(op)}</td>
                </tr>)}
              </tbody>
            </table></div>
          </details>
        )}

        {/* Team Weak Topics Report */}
        {weakTopicsQuery.data && weakTopicsQuery.data.topics.length > 0 && (
          <div className="mt-6">
            <h2 className="text-base font-semibold text-slate-800 mb-3 flex items-center gap-2">
              <Shield className="w-4 h-4 text-amber-500" />
              Team Weak Topic Report
            </h2>
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Topic</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Team Avg Accuracy</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Operators Affected</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Attempts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {weakTopicsQuery.data.topics.map(t => (
                    <tr key={t.topic} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-800">{t.topic}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 bg-slate-100 rounded-full h-1.5">
                            <div
                              className={`h-1.5 rounded-full ${t.avgAccuracy >= 70 ? "bg-green-400" : t.avgAccuracy >= 50 ? "bg-amber-400" : "bg-red-400"}`}
                              style={{ width: `${t.avgAccuracy}%` }}
                            />
                          </div>
                          <span className={`text-xs font-semibold ${t.avgAccuracy >= 70 ? "text-green-600" : t.avgAccuracy >= 50 ? "text-amber-600" : "text-red-600"}`}>
                            {t.avgAccuracy}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.operatorsAffected}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{t.totalAttempts.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </>}
        </section>

        {managerView === "reports" && commandCohortQuery.data?.reason === "unattributed_runs" && (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Command Centre team scores are unavailable. Runs have no team identifier, so we can’t tell which ones belong to this organization.
          </p>
        )}

        {/* Footer links */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-4 border-t border-slate-200">
          {hasSeatContract ? (managerView !== "operators" || assignable > 0 || !hasActiveSeatAccess ? addSeats : null) : <Link href={usFlex ? "/us/teams?plan=flex#team-plans" : "/teams"}>
            <span className="hover:text-slate-600 cursor-pointer flex items-center gap-1">
              <ExternalLink className="w-3 h-3" />
              Buy more Course Passes
            </span>
          </Link>}
          <span>{hasSeatContract ? `${termLabel} term ends ${formatDate(overview.termEnd)}` : "Course Pass dates are shown per licence"}</span>
        </div>
      </main>

      {/* Assign Seat modal */}
      {hasSeatContract && <Dialog open={assignOpen} onOpenChange={(open) => {
        setAssignOpen(open);
        if (!open) {
          setAssignEmail("");
          setAssignName("");
          setAssignCourseKeys([]);
          setBulkMode(false);
          setBulkEmails("");
        }
      }}>
        <DialogContent className="bg-white border-slate-200 max-w-md">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Add Operator</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <button
                onClick={() => setBulkMode(false)}
                className={`flex-1 py-2 rounded-lg text-sm transition-colors ${
                  !bulkMode ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500 hover:text-slate-700"
                }`}
              >
                Single email
              </button>
              <button
                onClick={() => setBulkMode(true)}
                className={`flex-1 py-2 rounded-lg text-sm transition-colors ${
                  bulkMode ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500 hover:text-slate-700"
                }`}
              >
                Bulk (paste list)
              </button>
            </div>

            {!bulkMode ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-slate-700">Operator name <span className="text-slate-500 font-normal">(optional)</span></Label>
                  <Input
                    type="text"
                    placeholder="e.g. Sample Learner 3"
                    value={assignName}
                    onChange={e => setAssignName(e.target.value)}
                    className="border-slate-200 text-slate-900 placeholder:text-slate-400"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-slate-700">Operator email</Label>
                  <Input
                    type="email"
                    placeholder="Operator work email"
                    value={assignEmail}
                    onChange={e => setAssignEmail(e.target.value)}
                    className="border-slate-200 text-slate-900 placeholder:text-slate-400"
                    onKeyDown={e => e.key === "Enter" && handleAssign()}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Label className="text-slate-700">Paste emails (one per line, or comma-separated)</Label>
                <Textarea
                  placeholder={"first.operator@echelon.test\nsecond.operator@echelon.test"}
                  value={bulkEmails}
                  onChange={e => setBulkEmails(e.target.value)}
                  rows={6}
                  className="border-slate-200 text-slate-900 placeholder:text-slate-400 resize-none"
                />
                <p className="text-xs text-slate-500">
                  {bulkEmails.split(/[\n,;]+/).filter(e => e.trim().includes("@")).length} valid email{
                    bulkEmails.split(/[\n,;]+/).filter(e => e.trim().includes("@")).length === 1 ? "" : "s"
                  } detected
                </p>
              </div>
            )}

            {/* Shared course picker — required for both single and bulk mode */}
            <div className="space-y-1.5">
              <Label className="text-slate-700">Courses <span className="text-red-400 font-normal">*</span></Label>
              {stateFilter}
              {usTeam && <Input type="search" aria-label="Search team courses" placeholder="Search courses" value={courseSearch} onChange={event => setCourseSearch(event.target.value)} />}
              <div className="border border-slate-200 rounded-lg p-3 space-y-2 max-h-48 overflow-y-auto">
                {usTeam && !optionsFor(courseSearch).length && <p role="status">No matching courses available.</p>}
                {optionsFor(courseSearch).map(opt => (
                  <label key={opt.key} className="flex items-center gap-2.5 cursor-pointer hover:bg-slate-50 rounded px-1 py-0.5">
                    <Checkbox
                      id={`assign-course-${opt.key}`}
                      checked={assignCourseKeys.includes(opt.key)}
                      disabled={usTeam && assignCourseKeys.length >= 10 && !assignCourseKeys.includes(opt.key)}
                      onCheckedChange={(checked) => {
                        setAssignCourseKeys(prev =>
                          checked ? [...prev, opt.key] : prev.filter(k => k !== opt.key)
                        );
                      }}
                    />
                    <span className="text-sm text-slate-700">{localOptions?.get(opt.key) ?? opt.label}</span>
                  </label>
                ))}
              </div>
              {assignCourseKeys.length > 0 && (
                <p className="text-xs text-blue-600">{assignCourseKeys.length} course{assignCourseKeys.length > 1 ? "s" : ""} selected</p>
              )}
            </div>
            <p className="text-xs text-slate-500">
              {licencesAvailableThisTerm} {termLabel.toLowerCase()} licence{licencesAvailableThisTerm === 1 ? "" : "s"} remaining this term.
              Previously revoked operators can be reactivated without using a new licence.
              Enrollment email delivery is not confirmed here. If the operator does not receive it, share their assigned course details and ask them to sign in.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAssignOpen(false)} className="text-slate-500">
              Cancel
            </Button>
            <Button
              onClick={handleAssign}
              disabled={usAccessPaused || !overview.managerEmail || overviewQuery.isFetching || assignSeat.isPending || assignSeats.isPending}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {assignSeat.isPending || assignSeats.isPending ? "Adding..." : "Add Operator"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}

      {/* Manage Seats modal — wires updateTeamSeats mutation */}
      {hasCanadianStripe && <Dialog open={manageSeatsOpen} onOpenChange={setManageSeatsOpen}>
        <DialogContent className="bg-white border-slate-200 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-slate-900">{sixMonthPlan ? "Add six-month seats" : "Add Annual Seats"}</DialogTitle>
            <DialogDescription className="text-slate-500 text-sm">
              Increase your team's {termLabel.toLowerCase()} licence count now. For renewal reductions, contact team support; this form does not schedule reductions.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-700">New seat count</Label>
              <Input
                type="number"
                min={minimumSeatIncrease}
                max={500}
                value={newSeatCount}
                onChange={e => setNewSeatCount(Number(e.target.value))}
                className="border-slate-200 text-slate-900"
              />
              <p className="text-xs text-slate-500">
                Current: {overview.seatsTotal} {termLabel.toLowerCase()} licences · {licencesUsedThisTerm} used this term.
                Minimum increase total is {minimumSeatIncrease}: at least five seats, above the current total and no fewer than licences used this term. Maximum is 500.
                {sixMonthPlan ? "Each licence is used for the full six-month term." : "Each used licence is consumed for the full contract year."}
              </p>
            </div>
            {canIncreaseSeats && (
              <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-3 text-xs text-blue-700">
                {`Adding ${newSeatCount - overview.seatsTotal} seat${newSeatCount - overview.seatsTotal === 1 ? "" : "s"}. Additional licences take effect now. Stripe may prorate the added licences for the remainder of the current term.`}
              </div>
            )}
            <a href="mailto:abello@echeloninstitute.ca" className="text-xs text-blue-700 underline">Contact support about renewal quantity</a>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setManageSeatsOpen(false)} className="text-slate-500">
              Cancel
            </Button>
            <Button
              onClick={() => { if (canIncreaseSeats) updateSeats.mutate({ orgId: overview.orgId, seats: newSeatCount }); }}
              disabled={updateSeats.isPending || !canIncreaseSeats}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {updateSeats.isPending ? "Updating..." : "Add Seats"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>}

      {/* Revoke confirmation modal */}
      <Dialog open={!!revokeTarget} onOpenChange={() => setRevokeTarget(null)}>
        <DialogContent className="bg-white border-slate-200 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Revoke Access</DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-3">
            <p className="text-slate-600 text-sm">
              Remove access for <span className="text-slate-900 font-medium">{revokeTarget}</span>?
            </p>
            <p className="text-slate-500 text-xs">
              They will lose the courses provided by this seat. Separate purchases and Course Passes are unaffected.
              You can reactivate them later without using a new licence (their slot is already counted this term).
              Assigning a different operator to their slot will use a new licence.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setRevokeTarget(null)} className="text-slate-500">
              Cancel
            </Button>
            <Button
              onClick={() => revokeTarget && revokeSeat.mutate({ ...orgInput, email: revokeTarget })}
              disabled={revokeSeat.isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {revokeSeat.isPending ? "Revoking..." : "Revoke Access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* Record Exam Result modal */}
      <Dialog open={!!outcomeTarget} onOpenChange={() => setOutcomeTarget(null)}>
        <DialogContent className="bg-white border-slate-200 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-slate-900">Record Exam Result</DialogTitle>
            <DialogDescription className="text-slate-500 text-sm">
              Record the actual exam outcome for {outcomeTarget?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="py-2 space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-700 text-sm">Result</Label>
              <div className="flex gap-2">
                {(["passed", "failed", "no_show"] as const).map(r => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={outcomeResult === r}
                    onClick={() => setOutcomeResult(r)}
                    className={`flex-1 min-h-11 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      outcomeResult === r
                        ? r === "passed" ? "bg-green-600 border-green-600 text-white"
                          : r === "failed" ? "bg-red-600 border-red-600 text-white"
                          : "bg-slate-600 border-slate-600 text-white"
                        : "border-slate-300 text-slate-600 hover:border-slate-400 bg-white"
                    }`}
                  >
                    {r === "no_show" ? "No Show" : r.charAt(0).toUpperCase() + r.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="team-outcome-day" className="text-slate-700 text-sm">Exam date (optional)</Label>
              <Input
                id="team-outcome-day"
                type="date"
                aria-describedby="team-outcome-day-hint"
                max={new Date().toISOString().slice(0, 10)}
                value={outcomeDate}
                onChange={e => setOutcomeDate(e.target.value)}
                className="border-slate-200"
              />
              <p id="team-outcome-day-hint" className="text-xs leading-relaxed text-slate-600">A date lets us estimate readiness from team study before exam day. Leave it blank if unknown.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOutcomeTarget(null)} className="text-slate-500">
              Cancel
            </Button>
            <Button
              onClick={() => outcomeTarget && outcomeResult && recordExamOutcome.mutate({
                  ...orgInput,
                memberEmail: outcomeTarget.email,
                courseKey: outcomeTarget.courseKey,
                result: outcomeResult,
                examDate: outcomeDate || undefined,
              })}
              disabled={recordExamOutcome.isPending || !outcomeResult}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {recordExamOutcome.isPending ? "Saving..." : "Save Result"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
