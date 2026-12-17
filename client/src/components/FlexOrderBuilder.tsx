import { useEffect, useMemo, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import { hashKey, onlineManager, useQueryClient } from "@tanstack/react-query";
import { getQueryKey } from "@trpc/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { calculateBlendedDiscount } from "@shared/pricingCatalogue";
import {
  type CanadianTeamRegion,
  TEAM_REGION_LABELS,
  CANADIAN_TEAM_REGION_VALUES,
  isCanadianTeamRegion,
  teamRegionExamFamily,
} from "@shared/teamPricing";
import { isNovaScotiaCourseSupported } from "@shared/novaScotiaPreparation";
import { useT, tr, currentSiteLanguage } from "@/lib/siteLanguage";
import { frLabel } from "@/lib/frenchLabels";

interface FlexItem {
  courseKey: string;
  termMonths: 3 | 6;
  quantity: number;
}

interface CourseOption {
  key: string;
  label: string;
  band: "oit" | "class1" | "class2" | "class3" | "class4" | "wqa";
}

const ONTARIO_COURSES: CourseOption[] = [
  { key: "oit", label: "OIT Water", band: "oit" },
  { key: "oit-ww", label: "OIT Wastewater", band: "oit" },
  { key: "class1-water", label: "Class 1 Water Treatment", band: "class1" },
  { key: "class1-ww", label: "Class 1 Wastewater Treatment", band: "class1" },
  { key: "class1-water-dist", label: "Class 1 Water Distribution and Supply", band: "class1" },
  { key: "limited-surface-water", label: "Limited System Surface Water", band: "oit" },
  { key: "class1-wastewater-coll", label: "Class 1 Wastewater Collection", band: "class1" },
  { key: "class2-water", label: "Class 2 Water Treatment", band: "class2" },
  { key: "class2-ww", label: "Class 2 Wastewater Treatment", band: "class2" },
  { key: "class2-water-dist", label: "Class 2 Water Distribution and Supply", band: "class2" },
  { key: "class2-wastewater-coll", label: "Class 2 Wastewater Collection", band: "class2" },
  { key: "class3-water", label: "Class 3 Water Treatment", band: "class3" },
  { key: "class3-ww", label: "Class 3 Wastewater Treatment", band: "class3" },
  { key: "class3-water-dist", label: "Class 3 Water Distribution and Supply", band: "class3" },
  { key: "class3-wastewater-coll", label: "Class 3 Wastewater Collection", band: "class3" },
  { key: "class4-water", label: "Class 4 Water Treatment", band: "class4" },
  { key: "class4-ww", label: "Class 4 Wastewater Treatment", band: "class4" },
  { key: "class4-water-dist", label: "Class 4 Water Distribution and Supply", band: "class4" },
  { key: "class4-wastewater-coll", label: "Class 4 Wastewater Collection", band: "class4" },
  { key: "wqa", label: "Water Quality Analyst", band: "wqa" },
];

const WESTERN_COURSES: CourseOption[] = [
  { key: "wpi-class1-water", label: "WPI Class 1 Water Treatment", band: "class1" },
  { key: "wpi-class1-wastewater", label: "WPI Class 1 Wastewater Treatment", band: "class1" },
  { key: "wpi-class1-water-dist", label: "WPI Class 1 Water Distribution", band: "class1" },
  { key: "wpi-class1-water-coll", label: "WPI Class 1 Wastewater Collection", band: "class1" },
  { key: "wpi-class2-water", label: "WPI Class 2 Water Treatment", band: "class2" },
  { key: "wpi-class2-wastewater", label: "WPI Class 2 Wastewater Treatment", band: "class2" },
  { key: "wpi-class2-water-dist", label: "WPI Class 2 Water Distribution", band: "class2" },
  { key: "wpi-class2-water-coll", label: "WPI Class 2 Wastewater Collection", band: "class2" },
  { key: "wpi-class3-water", label: "WPI Class 3 Water Treatment", band: "class3" },
  { key: "wpi-class3-wastewater", label: "WPI Class 3 Wastewater Treatment", band: "class3" },
  { key: "wpi-class3-water-dist", label: "WPI Class 3 Water Distribution", band: "class3" },
  { key: "wpi-class3-water-coll", label: "WPI Class 3 Wastewater Collection", band: "class3" },
  { key: "wpi-class4-water", label: "WPI Class 4 Water Treatment", band: "class4" },
  { key: "wpi-class4-wastewater", label: "WPI Class 4 Wastewater Treatment", band: "class4" },
  { key: "wpi-class4-water-dist", label: "WPI Class 4 Water Distribution", band: "class4" },
  { key: "wpi-class4-water-coll", label: "WPI Class 4 Wastewater Collection", band: "class4" },
];

/** Mirrors server/teams/teamFlexPricing.ts. Server pricing remains authoritative at checkout. */
const PRICES: Record<string, Record<CourseOption["band"], { three: number; six: number }>> = {
  ontario: {
    oit: { three: 3900, six: 4900 },
    class1: { three: 5900, six: 7900 },
    class2: { three: 8900, six: 11900 },
    class3: { three: 14900, six: 19900 },
    class4: { three: 17900, six: 23900 },
    wqa: { three: 8900, six: 11900 },
  },
  western: {
    oit: { three: 0, six: 0 },
    class1: { three: 8900, six: 11900 },
    class2: { three: 11900, six: 15900 },
    class3: { three: 14900, six: 19900 },
    class4: { three: 17900, six: 23900 },
    wqa: { three: 0, six: 0 },
  },
};

function getItemPrice(province: CanadianTeamRegion, band: CourseOption["band"], termMonths: 3 | 6): number {
  const price = PRICES[teamRegionExamFamily(province)][band];
  return termMonths === 3 ? price.three : price.six;
}

function formatCAD(cents: number): string {
  return new Intl.NumberFormat(currentSiteLanguage() === "fr" ? "fr-CA" : "en-CA", { style: "currency", currency: "CAD" }).format(cents / 100);
}

const MAX_ROWS = 20;
const MAX_QUANTITY = 100;
const blankRow = (): FlexItem => ({ courseKey: "", termMonths: 3, quantity: 1 });

function useScopedRead(key: string | null, cancel: () => Promise<void>, read: () => Promise<{ isSuccess: boolean; fetchStatus: string }>) {
  const [result, setResult] = useState<{ key: string; ok: boolean } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const latest = useRef({ key, cancel, read });
  latest.current = { key, cancel, read };
  const [previous, setPrevious] = useState(key);
  if (previous !== key) {
    setPrevious(key);
    setResult(null);
  }
  useEffect(() => {
    if (key === null) return;
    let live = true;
    const current = () => live && latest.current.key === key;
    const run = async () => {
      try {
        // Do not join a still-pending request started under the previous identity.
        await latest.current.cancel();
        if (!current()) return;
        const response = await latest.current.read();
        if (current()) setResult({ key, ok: response.isSuccess && response.fetchStatus === "idle" });
      } catch {
        if (current()) setResult({ key, ok: false });
      }
    };
    void run();
    return () => { live = false; };
  }, [key, retryCount]);
  return {
    ready: key === null || (result?.key === key && result.ok),
    failed: key !== null && result?.key === key && !result.ok,
    retry: () => { setResult(null); setRetryCount(count => count + 1); },
  };
}

function QueryFailure({ label, retry }: { label: string; retry: () => void }) {
  return <div role="alert" className="space-x-2 text-sm text-red-700"><span>{label}</span><Button type="button" size="sm" variant="outline" onClick={retry}>Retry</Button></div>;
}

export function FlexOrderBuilder({ initialRegion = "ontario", onCheckoutBusyChange }: { initialRegion?: CanadianTeamRegion; onCheckoutBusyChange?: (busy: boolean) => void } = {}) {
  const queryClient = useQueryClient();
  const t = useT();
  const [province, setProvince] = useState<CanadianTeamRegion>(initialRegion);
  const [organizationName, setOrganizationName] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [managerEmail, setManagerEmail] = useState("");
  const [sameEmail, setSameEmail] = useState(true);
  const [items, setItems] = useState<FlexItem[]>([blankRow()]);
  const [acknowledged, setAcknowledged] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const submitting = useRef(false);
  const attempt = useRef(0);
  const writing = useRef(false);
  const dispatched = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; attempt.current++; };
  }, []);
  const identity = trpc.teamFlex.checkoutIdentity.useQuery(undefined, { retry: false });
  const signedInEmail = identity.isSuccess ? identity.data.managerEmail?.trim().toLowerCase() ?? "" : "";
  const identityReady = identity.isSuccess && identity.fetchStatus === "idle";
  const [identityScope, setIdentityScope] = useState<{ email: string; generation: number }>();
  if (identityReady && identityScope?.email !== signedInEmail) {
    if (identityScope) {
      setOrganizationName("");
      setBillingEmail("");
      setManagerEmail("");
      setSameEmail(true);
      setAcknowledged(null);
    }
    setIdentityScope({ email: signedInEmail, generation: identityScope ? identityScope.generation + 1 : 0 });
  }
  const ownerScope = signedInEmail && identityScope?.email === signedInEmail ? JSON.stringify(identityScope) : null;
  const ownerInput = signedInEmail ? { expectedManagerEmail: signedInEmail } : undefined;
  const ownersKey = getQueryKey(trpc.teamFlex.checkoutOrganizations, ownerInput, "query");
  const ownersRead = useScopedRead(ownerScope,
    () => queryClient.cancelQueries({ queryKey: ownersKey, exact: true }), () => organizations.refetch());
  const organizations = trpc.teamFlex.checkoutOrganizations.useQuery(ownerInput, { retry: false, enabled: identityReady && ownerScope !== null && ownersRead.ready });
  const lastOwnerIdentityError = useRef<string | null>(null);
  const refreshIdentity = identity.refetch;
  useEffect(() => {
    if (!identityReady || !ownerScope || organizations.error?.data?.code !== "UNAUTHORIZED") return;
    const failure = JSON.stringify([ownerScope, organizations.errorUpdatedAt]);
    if (lastOwnerIdentityError.current === failure) return;
    lastOwnerIdentityError.current = failure;
    void refreshIdentity();
  }, [identityReady, ownerScope, organizations.error, organizations.errorUpdatedAt, refreshIdentity]);
  const [selection, setSelection] = useState<{ email: string; id?: number | null | "new" }>();
  const managed = identityReady && ownerScope !== null && ownersRead.ready && organizations.isSuccess && organizations.fetchStatus === "idle" ? organizations.data : [];
  const recipient = selection?.email === signedInEmail ? selection : undefined;
  const selectedOrg = managed.find(org => org.id === recipient?.id);
  const selectedOrgId = selectedOrg?.id;
  if (identityReady && selection && !recipient) {
    setSelection(undefined);
  } else if (identityReady && signedInEmail && ownersRead.ready && organizations.isSuccess && organizations.fetchStatus === "idle") {
    if (!recipient) setSelection({ email: signedInEmail, id: managed.length === 1 ? managed[0].id : managed.length ? null : undefined });
    else if (recipient?.id != null && (recipient.id !== "new" || managed.length > 0) && selectedOrgId === undefined) setSelection({ email: signedInEmail, id: null });
  }
  const needsSelection = selectedOrgId === undefined && (recipient?.id === null || typeof recipient?.id === "number" || managed.length > 0);
  const canReadCoverage = identityReady && !!signedInEmail && ownersRead.ready && organizations.isSuccess && organizations.fetchStatus === "idle" && !needsSelection;
  const coverageRead = useScopedRead(canReadCoverage && ownerScope !== null ? JSON.stringify([identityScope, selectedOrgId]) : null,
    () => queryClient.cancelQueries({ queryKey: getQueryKey(trpc.teamFlex.checkoutCoverage, { orgId: selectedOrgId }, "query"), exact: true }), () => coverage.refetch());
  const coverageEnabled = canReadCoverage && ownerScope !== null && coverageRead.ready;
  const coverage = trpc.teamFlex.checkoutCoverage.useQuery({ orgId: selectedOrgId }, { enabled: coverageEnabled, retry: false, staleTime: 0 });
  const currentCoverage = coverageEnabled && coverage.isSuccess ? coverage.data : undefined;
  const coverageMismatch = coverageEnabled && coverage.isSuccess && selectedOrgId !== currentCoverage?.orgId;
  const coverageReady = !signedInEmail || (coverageEnabled && coverage.isSuccess && coverage.fetchStatus === "idle" && !coverageMismatch);
  if (coverageEnabled && coverageReady && currentCoverage === null && recipient && recipient.id === undefined) {
    setSelection({ email: signedInEmail, id: "new" });
  }
  const regionMismatch = !!currentCoverage && currentCoverage.province !== province;
  const availability = trpc.stripe.getCommercialAvailability.useQuery(undefined, { staleTime: 60_000 });

  const availableKeys = useMemo(
    () => new Set((availability.data?.products ?? []).map((product) => product.key)),
    [availability.data?.products],
  );
  const courses = (province === "ontario" ? ONTARIO_COURSES : WESTERN_COURSES)
    .filter((course) => province !== "nova-scotia" || isNovaScotiaCourseSupported(course.key))
    .filter((course) => availability.isSuccess && availableKeys.has(course.key));
  const eligible = items.flatMap(item => {
    const course = courses.find(candidate => candidate.key === item.courseKey);
    if (!course || (item.termMonths !== 3 && item.termMonths !== 6) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) return [];
    return [{ item, course, unitPrice: getItemPrice(province, course.band, item.termMonths) }];
  });
  const rowsValid = items.length >= 1 && items.length <= MAX_ROWS && eligible.length === items.length;
  const totalLicences = eligible.reduce((sum, { item }) => sum + item.quantity, 0);
  const discount = calculateBlendedDiscount(totalLicences);
  const subtotal = eligible.reduce((sum, { item, unitPrice }) => sum + unitPrice * item.quantity, 0);
  const total = eligible.reduce((sum, { item, unitPrice }) => sum + Math.round(unitPrice * (1 - discount)) * item.quantity, 0);
  const discountAmount = subtotal - total;
  const overlap = courses.filter(course => currentCoverage?.allowedCourseKeys.includes(course.key) && eligible.some(row => row.course.key === course.key));
  const fingerprint = JSON.stringify([signedInEmail, selectedOrgId, currentCoverage, organizationName, province, items, billingEmail, sameEmail, managerEmail, overlap.map(course => course.key)]);
  const overlapAcknowledged = overlap.length > 0 && acknowledged === fingerprint;
  // Also discard consent when a query (rather than an input event) changes its scope.
  if (acknowledged !== null && (!overlapAcknowledged || !rowsValid)) setAcknowledged(null);

  // The submit-time coverage refetch may change fetchStatus without changing scope.
  const scopeSignature = JSON.stringify([
    fingerprint, identityReady, identityScope, ownersRead.ready,
    !signedInEmail || organizations.isSuccess, !signedInEmail || organizations.fetchStatus === "idle",
    availability.isSuccess, availability.fetchStatus === "idle", coverageEnabled,
    !signedInEmail || coverage.isSuccess, coverageMismatch, regionMismatch, rowsValid, acknowledged,
  ]);
  const scope = useRef({ signature: scopeSignature, revision: 0 });
  if (scope.current.signature !== scopeSignature) {
    scope.current = { signature: scopeSignature, revision: scope.current.revision + 1 };
  }

  // Cache notifications are synchronous, even when React batches two changes into one render.
  const watched = {
    identityKey: hashKey(getQueryKey(trpc.teamFlex.checkoutIdentity, undefined, "query")),
    ownersKey: hashKey(ownersKey),
    availabilityKey: hashKey(getQueryKey(trpc.stripe.getCommercialAvailability, undefined, "query")),
    coverageKey: hashKey(getQueryKey(trpc.teamFlex.checkoutCoverage, { orgId: selectedOrgId }, "query")),
    identity: identity.data, owners: organizations.data, coverage: currentCoverage,
    signedInEmail, recipient, coverageEnabled, items,
  };
  const submittedCoverage = useRef<{ hash: string; rejection?: unknown; identityUpdatesAtRejection?: number } | null>(null);
  const [coverageRejections, setCoverageRejections] = useState(0);
  useEffect(() => {
    if (coverageRejections > 0) void refreshIdentity();
  }, [coverageRejections, refreshIdentity]);
  const latest = useRef(watched);
  latest.current = watched;
  useEffect(() => queryClient.getQueryCache().subscribe(event => {
    if (event.type !== "updated" && event.type !== "removed") return;
    const { queryHash, state } = event.query;
    const w = latest.current;
    const submitted = submittedCoverage.current;
    const code = (state.error as typeof coverage.error)?.data?.code;
    if (submitted && submitted.hash === queryHash && event.type === "updated" && state.status === "error"
      && (code === "UNAUTHORIZED" || code === "FORBIDDEN") && submitted.rejection !== state.error) {
      submitted.rejection = state.error;
      submitted.identityUpdatesAtRejection = queryClient.getQueryState(getQueryKey(trpc.teamFlex.checkoutIdentity, undefined, "query"))?.dataUpdateCount ?? 0;
      setCoverageRejections(count => count + 1);
    }
    const success = event.type !== "removed" && state.status === "success";
    const authoritative = success && state.fetchStatus === "idle";
    const changed = (expected: unknown) => JSON.stringify(state.data) !== JSON.stringify(expected);
    if (queryHash === w.identityKey) {
      if (success && w.recipient) {
        const email = (state.data as typeof w.identity)?.managerEmail?.trim().toLowerCase();
        if (email !== w.recipient.email) setSelection(current => current?.email === w.recipient?.email ? undefined : current);
      }
      if (authoritative && !changed(w.identity)) return;
    } else if (queryHash === w.ownersKey && w.signedInEmail) {
      const recipient = w.recipient;
      if (success && typeof recipient?.id === "number" && !(state.data as typeof w.owners)?.some(org => org.id === recipient.id)) {
        setSelection(current => current?.email === recipient.email && current.id === recipient.id ? { ...recipient, id: null } : current);
      }
      if (authoritative && !changed(w.owners)) return;
    } else if (queryHash === w.availabilityKey) {
      const products = (state.data as typeof availability.data)?.products;
      if (authoritative && w.items.every(item => !item.courseKey || products?.some(product => product.key === item.courseKey))) return;
    } else if (queryHash === w.coverageKey && w.coverageEnabled) {
      if (success && !changed(w.coverage)) return; // Ignore our own same-data refetch.
    } else return;
    scope.current.revision++;
    setAcknowledged(null);
  }), [queryClient]);
  const renderedRevision = scope.current.revision;

  const canDispatchOrder = () => mounted.current && onlineManager.isOnline() && navigator.onLine !== false;
  const submittedBuyer = useRef<typeof identityScope>(undefined);
  const ownersReady = ownerScope !== null && ownersRead.ready;
  const liveBuyer = useRef({ identityReady, identityScope, ownersReady });
  liveBuyer.current = { identityReady, identityScope, ownersReady };
  const isSubmittedBuyer = () => {
    const buyer = submittedBuyer.current;
    const live = liveBuyer.current;
    if (!mounted.current || !buyer || !live.identityReady || live.identityScope?.generation !== buyer.generation || live.identityScope.email !== buyer.email) return false;
    if (buyer.email) {
      const ownerState = queryClient.getQueryState(getQueryKey(trpc.teamFlex.checkoutOrganizations, { expectedManagerEmail: buyer.email }, "query"));
      if (!live.ownersReady || ownerState?.status !== "success" || ownerState.fetchStatus !== "idle") return false;
    }
    const cached = queryClient.getQueryState<typeof identity.data>(getQueryKey(trpc.teamFlex.checkoutIdentity, undefined, "query"));
    const rejectedAt = submittedCoverage.current?.identityUpdatesAtRejection;
    if (rejectedAt !== undefined && (!cached || cached.dataUpdateCount <= rejectedAt)) return false;
    return cached?.status === "success" && cached.fetchStatus === "idle" && !!cached.data && (cached.data.managerEmail?.trim().toLowerCase() ?? "") === buyer.email;
  };
  const createOrder = trpc.teamFlex.createOrder.useMutation({
    networkMode: "always",
    retry: false,
    onMutate: () => {
      if (!canDispatchOrder()) throw new Error("Reconnect and review your order before checkout.");
      dispatched.current = true;
    },
    onSuccess: (data) => { if (data.url && isSubmittedBuyer()) window.location.href = data.url; },
    onError: (error) => {
      scope.current.revision++;
      setAcknowledged(null);
      const code = error.data?.code;
      if (dispatched.current && !(code && ["BAD_REQUEST", "UNAUTHORIZED", "FORBIDDEN", "PRECONDITION_FAILED", "CONFLICT", "TOO_MANY_REQUESTS"].includes(code))) return;
      dispatched.current = false;
      submittedCoverage.current = null;
      if (code === "BAD_REQUEST") {
        void availability.refetch();
      } else if (code === "UNAUTHORIZED") {
        void identity.refetch();
        ownersRead.retry();
      } else if (error.data?.code === "PRECONDITION_FAILED") {
        ownersRead.retry();
      }
      toast.error(error.message);
    },
  });
  const outcomeUnknown = createOrder.isError && dispatched.current;
  const ready = !outcomeUnknown && identityReady && availability.isSuccess && availability.fetchStatus === "idle" && coverageReady && !regionMismatch && rowsValid && (!overlap.length || overlapAcknowledged);
  const addItem = () => {
    setAcknowledged(null);
    setItems(current => current.length < MAX_ROWS ? [...current, blankRow()] : current);
  };
  const removeItem = (index: number) => {
    setAcknowledged(null);
    setItems(current => current.length > 1 ? current.filter((_, i) => i !== index) : current);
  };
  const updateItem = <K extends keyof FlexItem>(index: number, field: K, value: FlexItem[K]) => {
    setAcknowledged(null);
    setItems((current) => current.map((item, i) => i === index ? { ...item, [field]: value } : item));
  };

  const handleSubmit = async () => {
    const revision = renderedRevision;
    if (scope.current.revision !== revision || !ready || submitting.current || createOrder.isPending || createOrder.isSuccess) return;
    if (organizationName.trim().length < 2) return toast.error(tr("Enter your organization name (at least two characters).", "Entrez le nom de votre organisation (au moins deux caractères)."));
    if (!billingEmail.trim() || !billingEmail.includes("@")) return toast.error(tr("Enter a valid billing email.", "Entrez un courriel de facturation valide."));
    const manager = signedInEmail || (sameEmail ? billingEmail : managerEmail);
    if (!manager.trim() || !manager.includes("@")) return toast.error(tr("Enter a valid manager email.", "Entrez un courriel de gestionnaire valide."));
    const token = ++attempt.current;
    const active = () => mounted.current && attempt.current === token;
    submitting.current = true;
    onCheckoutBusyChange?.(true);
    setChecking(true);
    let orderCreated = false;
    try {
      if (signedInEmail) {
        const fresh = await coverage.refetch();
        if (!active()) return;
        if (scope.current.revision !== revision || !fresh.isSuccess || JSON.stringify(fresh.data) !== JSON.stringify(currentCoverage)) {
          setAcknowledged(null);
          toast.error("Review the current Annual coverage before checkout.");
          return;
        }
      }
      // Cache updates can precede the render that advances the scope revision.
      const matchesSnapshot = (state: { status: string; fetchStatus: string; data: unknown } | undefined, expected: unknown) =>
        state?.status === "success" && state.fetchStatus === "idle" && JSON.stringify(state.data) === JSON.stringify(expected);
      const identityState = queryClient.getQueryState(getQueryKey(trpc.teamFlex.checkoutIdentity, undefined, "query"));
      const availabilityState = queryClient.getQueryState<typeof availability.data>(getQueryKey(trpc.stripe.getCommercialAvailability, undefined, "query"));
      const releasedKeys = new Set(availabilityState?.data?.products.map(product => product.key));
      if (!matchesSnapshot(identityState, identity.data) || !matchesSnapshot(availabilityState, availability.data)
        || !items.every(item => releasedKeys.has(item.courseKey))
        || (signedInEmail && (
          !matchesSnapshot(queryClient.getQueryState(ownersKey), organizations.data)
          || !matchesSnapshot(queryClient.getQueryState(getQueryKey(trpc.teamFlex.checkoutCoverage, { orgId: selectedOrgId }, "query")), currentCoverage)
        ))) {
        setAcknowledged(null);
        toast.error("Review the current Annual coverage before checkout.");
        return;
      }
      if (!active() || scope.current.revision !== revision) return;
      if (!canDispatchOrder()) {
        toast.error("Reconnect and review your order before checkout.");
        return;
      }
      writing.current = true;
      submittedBuyer.current = identityScope;
      submittedCoverage.current = signedInEmail && selectedOrgId !== undefined ? { hash: watched.coverageKey } : null;
      await createOrder.mutateAsync({
        organizationName: organizationName.trim(),
        orgId: currentCoverage?.orgId,
        expectNewOrganization: currentCoverage?.orgId == null,
        expectVerifiedManager: !!signedInEmail,
        managerEmail: manager.trim().toLowerCase(),
        billingEmail: billingEmail.trim().toLowerCase(),
        province,
        items,
        overlapAcknowledged,
        acknowledgedOverlapCourseKeys: Array.from(new Set(overlap.map(course => course.key))).sort(),
      });
      orderCreated = true;
    } catch {
      // Mutation failures are reported by onError; read failures have an inline retry.
    } finally {
      if (active()) {
        setChecking(false);
        if (!orderCreated && !dispatched.current) {
          writing.current = false;
          submitting.current = false;
          onCheckoutBusyChange?.(false);
        }
      }
    }
  };

  return (
    <Card className="teams-redesign__flex-order border-0 bg-white shadow-lg">
      <CardHeader>
        <CardTitle className="text-xl text-gray-900">{t("Build a Teams Flex order", "Préparer une commande Équipes Flex")}</CardTitle>
        <p className="text-sm text-gray-500">{t("Buy named, course-specific licences for 3 or 6 months. You can combine both terms in one order, and add more seats later as your team grows.", "Achetez des licences nominatives par cours, pour 3 ou 6 mois. Vous pouvez combiner les deux durées dans une même commande et ajouter des licences plus tard, à mesure que votre équipe grandit.")}</p>
      </CardHeader>
      <CardContent>
        {identity.isError && <QueryFailure label="Could not verify your checkout identity." retry={() => void identity.refetch()} />}
        {signedInEmail && (ownersRead.failed || (ownersRead.ready && organizations.isError)) && <QueryFailure label="Could not load your managed organizations." retry={ownersRead.failed ? ownersRead.retry : () => void organizations.refetch()} />}
      {outcomeUnknown && <p role="alert" className="mt-4 text-sm text-red-700">Your order may already have been created. Do not submit again. Contact <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a> to check its status.</p>}
      <fieldset disabled={outcomeUnknown || checking || createOrder.isPending || createOrder.isSuccess} className="min-w-0 space-y-5">
        {availability.isError && <QueryFailure label="Could not load released course availability." retry={() => void availability.refetch()} />}
        <div className="space-y-1.5">
          <Label htmlFor="flex-organization-name" className="font-medium text-gray-700">{t("Organization name", "Nom de l'organisation")}</Label>
          <Input id="flex-organization-name" aria-describedby="flex-organization-name-hint" value={organizationName} onChange={(event) => { setAcknowledged(null); setOrganizationName(event.target.value); }} placeholder={t("City or organization", "Ville ou organisation")} maxLength={200} />
          <p id="flex-organization-name-hint" className="text-xs text-gray-400">{t("For a new organization this name appears after payment. Adding licences to an existing team does not rename it.", "Pour une nouvelle organisation, ce nom s'affiche après le paiement. Ajouter des licences à une équipe existante ne la renomme pas.")}</p>
          {identityReady && ownersRead.ready && organizations.isSuccess && organizations.fetchStatus === "idle" && selectedOrg && <p className="text-sm text-gray-700">Licences will be added to {selectedOrg.name}.</p>}
          {identityReady && !!signedInEmail && ownersRead.ready && organizations.isSuccess && organizations.fetchStatus === "idle" && needsSelection && !managed.length && <div><p role="alert" className="text-sm text-red-700">The selected recipient is no longer available. There are no managed organizations to choose from.</p><Button type="button" variant="outline" onClick={() => { setAcknowledged(null); setSelection({ email: signedInEmail, id: "new" }); }}>Start a new organization order</Button></div>}
          {identityReady && !!signedInEmail && (managed.length > 1 || (managed.length === 1 && needsSelection)) && <div className="space-y-1.5"><Label htmlFor="flex-existing-organization">{t("Existing organization", "Organisation existante")}</Label><Select value={selectedOrgId ? String(selectedOrgId) : ""} onValueChange={value => { setAcknowledged(null); setSelection({ email: signedInEmail, id: Number(value) }); }}><SelectTrigger id="flex-existing-organization"><SelectValue placeholder={t("Choose the team receiving licences", "Choisissez l'équipe qui recevra les licences")} /></SelectTrigger><SelectContent>{managed.map(org => <SelectItem key={org.id} value={String(org.id)}>{org.name} ({org.status})</SelectItem>)}</SelectContent></Select></div>}
          {coverageRead.failed && <QueryFailure label={coverage.error?.message ?? "Could not verify Annual coverage for this organization."} retry={ownersRead.retry} />}
          {coverageEnabled && (coverage.isError || coverageMismatch) && <QueryFailure label={coverage.error?.message ?? "Could not verify Annual coverage for this organization."} retry={() => { void organizations.refetch(); void coverage.refetch(); }} />}
          {coverageEnabled && !coverageReady && !coverage.isError && !coverageMismatch && <p role="status" className="text-sm text-gray-500">Checking Annual coverage…</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="flex-region" className="font-medium text-gray-700">{t("Province or region", "Province ou région")}</Label>
          <Select value={province} onValueChange={(value) => { if (!isCanadianTeamRegion(value)) return; setAcknowledged(null); setProvince(value); setItems([blankRow()]); }}>
            <SelectTrigger id="flex-region" aria-describedby="flex-region-hint" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {CANADIAN_TEAM_REGION_VALUES.map((teamRegion) => <SelectItem key={teamRegion} value={teamRegion}>{frLabel(TEAM_REGION_LABELS[teamRegion])}</SelectItem>)}
            </SelectContent>
          </Select>
          <p id="flex-region-hint" className="text-xs text-gray-500">{t("Changing the region clears the course selections in this order.", "Changer de région efface les cours choisis dans cette commande.")}</p>
          {regionMismatch && <p role="alert" className="text-sm text-red-700">Choose the region of the selected organization.</p>}
          {province === "nova-scotia" && <p className="text-xs leading-relaxed text-gray-500">{t("Nova Scotia operators prepare with the shared WPI exam content. Distribution and collection are certified to Class III.", "Les opérateurs de la Nouvelle-Écosse se préparent avec le contenu commun des examens WPI. La distribution et la collecte sont certifiées jusqu'à la classe III.")}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="flex-billing-email" className="font-medium text-gray-700">{t("Billing email", "Courriel de facturation")}</Label>
          <Input id="flex-billing-email" aria-describedby="flex-billing-email-hint" type="email" value={billingEmail} onChange={(event) => { setAcknowledged(null); setBillingEmail(event.target.value); }} placeholder={t("Where the invoice and receipt should go", "Où envoyer la facture et le reçu")} />
          <p id="flex-billing-email-hint" className="text-xs text-gray-400">{t("Stripe sends the receipt and paid invoice to this address.", "Stripe envoie le reçu et la facture acquittée à cette adresse.")}</p>
        </div>

        <div className="space-y-1.5">
          {!identityReady ? <p role="status" className="text-sm text-gray-500">{identity.isError ? "Checkout identity unavailable." : "Verifying checkout identity…"}</p> : signedInEmail ? <p className="text-sm text-gray-600">{t(`Manager: ${signedInEmail}. Signed-in purchases remain managed by your verified account. Billing may use another email. To name a different manager, sign out and use guest procurement for a new organization; this form cannot transfer an existing team.`, `Gestionnaire : ${signedInEmail}. Les achats faits en étant connecté restent gérés par votre compte vérifié. La facturation peut utiliser un autre courriel. Pour nommer un autre gestionnaire, déconnectez-vous et commandez comme invité pour une nouvelle organisation; ce formulaire ne peut pas transférer une équipe existante.`)}</p> : <><label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={sameEmail} onChange={(event) => { setAcknowledged(null); setSameEmail(event.target.checked); }} className="rounded border-gray-300" />
            {t("Manager email is the same as billing email", "Le courriel du gestionnaire est le même que celui de facturation")}
          </label>
          {!sameEmail && <div className="mt-2"><Label htmlFor="flex-manager-email" className="font-medium text-gray-700">{t("Manager email", "Courriel du gestionnaire")}</Label><Input id="flex-manager-email" aria-describedby="flex-manager-email-hint" type="email" value={managerEmail} onChange={(event) => { setAcknowledged(null); setManagerEmail(event.target.value); }} placeholder={t("Who will assign licences to operators", "Personne qui attribuera les licences aux opérateurs")} className="mt-1" /><p id="flex-manager-email-hint" className="mt-1 text-xs text-gray-400">{t("This person manages operator licences and the team dashboard.", "Cette personne gère les licences des opérateurs et le tableau de bord de l'équipe.")}</p></div>}
          </>}
        </div>

        <div className="space-y-3">
          <Label className="font-medium text-gray-700">{t("Course licences", "Licences de cours")}</Label>
          {items.map((item, index) => {
            const row = eligible.find(candidate => candidate.item === item);
            return <div key={index} className="space-y-2 rounded-lg bg-gray-50 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Select value={item.courseKey} disabled={!availability.isSuccess} onValueChange={(value) => updateItem(index, "courseKey", value)}>
                  <SelectTrigger aria-label={t(`Course for row ${index + 1}`, `Cours, ligne ${index + 1}`)} className="min-w-[200px] flex-1"><SelectValue placeholder={availability.isLoading ? "Checking courses…" : "Select a released course"} /></SelectTrigger>
                  <SelectContent>{courses.map((option) => <SelectItem key={option.key} value={option.key}>{frLabel(option.label)}</SelectItem>)}</SelectContent>
                </Select>
                <Select value={String(item.termMonths)} onValueChange={(value) => { if (value === "3" || value === "6") updateItem(index, "termMonths", value === "3" ? 3 : 6); }}>
                  <SelectTrigger aria-label={t(`Term for row ${index + 1}`, `Durée, ligne ${index + 1}`)} className="w-28"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="3">{t("3 months", "3 mois")}</SelectItem><SelectItem value="6">{t("6 months", "6 mois")}</SelectItem></SelectContent>
                </Select>
                <Input aria-label={t(`Quantity for row ${index + 1}`, `Quantité, ligne ${index + 1}`)} type="number" min={1} max={MAX_QUANTITY} step={1} className="w-16 text-center" value={item.quantity} onChange={(event) => updateItem(index, "quantity", Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(event.target.valueAsNumber) || 1)))} />
                {items.length > 1 && <Button aria-label={t(`Remove course row ${index + 1}`, `Retirer la ligne ${index + 1}`)} variant="ghost" size="sm" className="teams-flex-remove h-8 px-2 text-red-500" onClick={() => removeItem(index)}>{t("Remove", "Retirer")}</Button>}
              </div>
              {row && <div className="flex justify-between px-1 text-xs text-gray-500"><span>{formatCAD(row.unitPrice)} × {item.quantity}</span><span className="font-medium text-gray-700">{formatCAD(row.unitPrice * item.quantity)}</span></div>}
              {!row && item.courseKey && availability.isSuccess && <p className="text-xs text-red-700">Choose a released course for this region or remove this row.</p>}
            </div>;
          })}
          <Button variant="outline" size="sm" disabled={items.length >= MAX_ROWS} onClick={addItem} className="text-xs">{t("Add another course or term", "Ajouter un autre cours ou une autre durée")}</Button>
        </div>

        {coverageReady && overlap.length > 0 && <div className="space-y-2 text-sm text-gray-700">
          <p>Courses matching the organization’s recorded Annual tier: {overlap.map(course => course.label).join(", ")}.</p>
          <p>This does not confirm current Annual access.</p>
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={overlapAcknowledged} onChange={event => setAcknowledged(event.target.checked ? fingerprint : null)} />I understand these courses match the recorded Annual tier and want separate Flex licences.</label>
        </div>}
        <div className="space-y-2 border-t pt-4">
          <div className="flex justify-between text-sm"><span className="text-gray-600">{t(`Subtotal (${totalLicences} licence${totalLicences === 1 ? "" : "s"})`, `Sous-total (${totalLicences} licence${totalLicences === 1 ? "" : "s"})`)}</span><span className="font-medium">{formatCAD(subtotal)}</span></div>
          {discount > 0 && <div className="flex justify-between text-sm text-green-700"><span>{t(`Graduated order discount (${(discount * 100).toFixed(1)}% effective)`, `Rabais dégressif sur la commande (${(discount * 100).toFixed(1).replace(".", ",")} % effectif)`)}</span><span className="font-medium">−{formatCAD(discountAmount)}</span></div>}
          <div className="flex justify-between border-t pt-2 text-base font-bold"><span>{t("Total before tax", "Total avant taxes")}</span><span>{formatCAD(total)}</span></div>
          {discount > 0 && <p className="text-right text-xs text-green-600">{t(`You save ${formatCAD(discountAmount)} through volume pricing.`, `Vous économisez ${formatCAD(discountAmount)} grâce aux prix selon le volume.`)}</p>}
        </div>

        <Button className="teams-checkout-button w-full bg-gradient-to-r from-blue-600 to-blue-500 py-3 font-semibold text-white" onClick={handleSubmit} disabled={!ready || checking || createOrder.isPending || createOrder.isSuccess}>
          {checking || createOrder.isPending ? t("Creating secure checkout…", "Création du paiement sécurisé…") : t(`Proceed to secure checkout — ${formatCAD(total)}`, `Passer au paiement sécurisé — ${formatCAD(total)}`)}
        </Button>
        <p className="text-center text-xs text-gray-400">{t("Unused licences can be reassigned. Activate each pass within 12 months of payment fulfilment. The purchased 3- or 6-month study term starts on activation.", "Les licences inutilisées peuvent être réattribuées. Activez chaque laissez-passer dans les 12 mois suivant le paiement. La période d'étude de 3 ou 6 mois commence à l'activation.")}</p>
      </fieldset>
      {checking && !writing.current && !createOrder.isPending && !createOrder.isSuccess && <Button type="button" variant="outline" onClick={() => {
        if (!submitting.current || writing.current) return;
        attempt.current++;
        submitting.current = false;
        setChecking(false);
        onCheckoutBusyChange?.(false);
      }}>Cancel checkout check</Button>}
      {createOrder.isSuccess && (!isSubmittedBuyer() ? <p role="alert" className="mt-4 text-sm text-red-700">Do not submit again. Contact support for help with checkout.</p> : createOrder.data.url ? <a className="mt-4 block text-blue-700 underline" href={createOrder.data.url} onClick={event => { if (!isSubmittedBuyer()) event.preventDefault(); }}>Continue to secure checkout</a> : <p role="alert" className="mt-4 text-sm text-red-700">Checkout link unavailable for order #{createOrder.data.orderId}. Do not submit again. Contact support at <a href="mailto:abello@echeloninstitute.ca">abello@echeloninstitute.ca</a> with this order reference.</p>)}
      </CardContent>
    </Card>
  );
}
