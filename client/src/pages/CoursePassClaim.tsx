import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { PersonalBillingSession, type BillingLifetime } from "@/components/PersonalBillingSession";
import { CheckCircle2, Clock3, GraduationCap, ShieldCheck } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { flexDisplayStatus } from "@/lib/flexProgressMetrics";
import LandingNav from "@/components/LandingNav";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export default function CoursePassClaim() {
  // A second tab can change the verified operator without changing this URL.
  // Retire licence rows, selections and queued checkout actions together.
  const search = useSearch();
  return <PersonalBillingSession key={search} guardTransport>
    {session => <ClaimContent {...session} />}
  </PersonalBillingSession>;
}

function ClaimContent({ isCurrent }: BillingLifetime) {
  const params = useMemo(() => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search), []);
  const token = params.get("token") ?? "";
  // Return URLs only select among the current operator's verified passes.
  // Neither the pass number nor a success redirect proves payment.
  const extensionId = !token && params.get("extension_licence_id");
  const returnPassId = extensionId && /^[1-9]\d{0,9}$/.test(extensionId) ? Number(extensionId) : undefined;
  const [selectedLicenceId, setSelectedLicenceId] = useState<number | null>(null);
  const hasValidToken = /^[a-f0-9]{64}$/i.test(token);

  // This page is visited anonymously, sends the operator through OTP, then is
  // mounted again in the same SPA. The query cache still contains the earlier
  // unauthenticated result unless we explicitly re-check the verified cookie.
  const session = trpc.dashboardAuth.me.useQuery(undefined, {
    refetchOnMount: "always",
  });
  const isVerified = !!session.data?.email && !session.isError && !session.isFetching;
  const invitationQuery = trpc.teamFlex.getInvitation.useQuery(
    { token },
    { enabled: hasValidToken, retry: false },
  );
  // React Query can retain old data after a refetch fails or a query is disabled.
  const invitation = !hasValidToken || invitationQuery.isError || invitationQuery.isFetching ? undefined : invitationQuery.data;
  const invalidInvitation = !hasValidToken || (invitationQuery.isError && invitationQuery.error.data?.code === "NOT_FOUND");
  const lookupUnavailable = !invalidInvitation && invitationQuery.isError;
  const myLicences = trpc.teamFlex.myLicences.useQuery(undefined, {
    enabled: isVerified,
    retry: false,
  });

  const licences = isVerified && !myLicences.isError && !myLicences.isFetching ? myLicences.data : undefined;

  const claim = trpc.teamFlex.claimInvitation.useMutation({
    onSuccess: async () => {
      if (!isCurrent()) return;
      toast.success("Course Pass claimed");
      await myLicences.refetch();
    },
    onError: (error) => { if (isCurrent()) toast.error(error.message); },
  });
  const activate = trpc.teamFlex.activateLicence.useMutation({
    onSuccess: async () => {
      if (!isCurrent()) return;
      toast.success("Course activated. Your access starts now.");
      await myLicences.refetch();
    },
    onError: (error) => { if (isCurrent()) toast.error(error.message); },
  });

  const targetLicenceId = claim.data?.licenceId ?? invitation?.licenceId;
  const now = Date.now();
  const selectablePasses = (licences ?? []).filter((item) =>
    ["invited", "assigned", "active", "expired"].includes(item.status),
  );
  const canSelectPass = !targetLicenceId && invalidInvitation;
  const needsPassPicker = canSelectPass && !returnPassId && (selectablePasses.length > 1 || (!!token && selectablePasses.length > 0));
  // A valid invitation always owns this screen, including its invited row.
  // Never replace it with another assigned, active or expired Course Pass.
  const pass = targetLicenceId
    ? licences?.find((item) => item.id === targetLicenceId)
    : returnPassId
      ? selectablePasses.find(item => item.id === returnPassId && (item.status === "active" || item.status === "expired"))
      : canSelectPass
      ? selectablePasses.find((item) => item.id === selectedLicenceId)
        ?? (!needsPassPicker && selectablePasses.length === 1 ? selectablePasses[0] : undefined)
      : undefined;
  const nextPath = returnPassId
    ? `/course-pass/claim?extension_licence_id=${returnPassId}`
    : `/course-pass/claim?token=${encodeURIComponent(token)}`;
  const loginUrl = `/login/otp?next=${encodeURIComponent(nextPath)}`;

  const extensionEligibility = trpc.teamFlex.getRetakeExtensionEligibility.useQuery(
    { licenceId: pass?.id ?? 0 },
    { enabled: !!pass && (pass.status === "active" || pass.status === "expired"), retry: false },
  );
  const extension = !extensionEligibility.isError && !extensionEligibility.isFetching ? extensionEligibility.data : undefined;
  const refreshExtension = () => {
    if (!isCurrent()) return;
    void myLicences.refetch();
    void extensionEligibility.refetch();
  };
  // A background licence refresh can change or remove the selected pass
  // even while the picker is locked. Check the latest committed selection.
  const displayedPass = useRef(pass?.id);
  useLayoutEffect(() => { displayedPass.current = pass?.id; }, [pass?.id]);
  function openCheckout(requestedId: number, result: { licenceId: number; url: string }) {
    if (!isCurrent()) return;
    if (requestedId !== displayedPass.current || result.licenceId !== requestedId || !result.url) {
      toast.error("Your Course Pass could not be confirmed. Check the pass before continuing.");
      refreshExtension();
      return;
    }
    window.location.href = result.url;
  }
  const extensionCheckout = trpc.teamFlex.createRetakeExtensionCheckout.useMutation({
    onSuccess: (data, input) => openCheckout(input.licenceId, data),
    onError: (error) => {
      if (!isCurrent()) return;
      toast.error(error.message);
      refreshExtension();
    },
  });
  const recovery = trpc.teamFlex.recoverRetakeExtensionCheckout.useMutation({
    onSuccess: (result, input) => {
      if (result.state === "open") openCheckout(input.licenceId, result);
      else refreshExtension();
    },
    onError: refreshExtension,
  });
  const passActionPending = claim.isPending || activate.isPending || extensionCheckout.isPending || recovery.isPending;
  const recoveryState = pass && recovery.variables?.licenceId === pass.id ? recovery.data?.state : undefined;

  const courseName = pass?.courseName ?? invitation?.courseName ?? "your assigned course";
  const termMonths = pass?.termMonths ?? invitation?.termMonths;
  const hasEnded = !!pass?.accessEndsAt && new Date(pass.accessEndsAt).getTime() <= now;
  const isActive = pass?.status === "active" && !hasEnded;
  const isAssigned = pass?.status === "assigned";
  const isExpired = pass?.status === "expired" || (pass?.status === "active" && hasEnded);
  const activationDeadline = pass?.activationDeadline ?? invitation?.activationDeadline;
  const activationOverdue = !!activationDeadline && new Date(activationDeadline).getTime() < Date.now();
  const canClaim = !!licences && !!invitation && (!pass || pass.status === "invited");

  return (
    <div className="learner-redesign learner-course-pass min-h-screen bg-slate-50">
      <LandingNav currentPath="/course-pass/claim" />
      <main className="mx-auto max-w-2xl px-5 py-14">
        <Card className="border-slate-200 shadow-xl shadow-slate-200/50">
          <CardHeader className="space-y-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-blue-700">
              <GraduationCap className="h-7 w-7" />
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.18em] text-blue-700">Echelon Course Pass</p>
              <CardTitle className="text-2xl text-slate-900">{courseName}</CardTitle>
              {termMonths && <p className="mt-2 text-sm text-slate-600">{termMonths}-month access, beginning when you activate</p>}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {lookupUnavailable && !targetLicenceId && (
              <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                We couldn’t check this invitation. Keep this link and try again.
                <Button type="button" className="mt-2 block" variant="outline" disabled={passActionPending || invitationQuery.isFetching} onClick={() => invitationQuery.refetch()}>
                  Retry invitation
                </Button>
              </div>
            )}
            {hasValidToken && invitationQuery.isFetching && <p role="status">Checking your invitation…</p>}
            {token && invalidInvitation && !targetLicenceId ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
                This invitation is invalid, expired, or has already been used. Sign in with the invited email to view any Course Pass you already claimed.
              </div>
            ) : null}

            {licences && returnPassId && !pass && <p role="alert">
              This Course Pass is unavailable for the signed-in account. <Link href="/course-pass/claim" className="underline">View your passes</Link>
            </p>}

            {isVerified && needsPassPicker ? (
              <div className="space-y-2">
                <label htmlFor="course-pass-picker" className="text-sm font-semibold text-slate-700">Choose a Course Pass</label>
                <select id="course-pass-picker" disabled={passActionPending} className="h-12 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" value={selectedLicenceId ?? ""} onChange={(event) => setSelectedLicenceId(event.target.value ? Number(event.target.value) : null)}>
                  <option value="">Select the pass you want to view</option>
                  {selectablePasses.map((item) => <option key={item.id} value={item.id}>{item.courseName} · {item.termMonths} months · {flexDisplayStatus(item, now)} · Pass #{item.id}</option>)}
                </select>
              </div>
            ) : null}

            {session.isError ? <p role="alert" className="text-sm text-red-800">Your sign-in could not be verified. <button type="button" disabled={passActionPending} className="underline" onClick={() => session.refetch()}>Retry</button></p> : null}
            {session.isFetching || (isVerified && myLicences.isFetching) ? <p role="status">Checking your Course Passes…</p> : null}

            {!session.isError && !session.isFetching && !isVerified && canSelectPass ? <Button asChild className="h-12 w-full bg-blue-700 hover:bg-blue-800"><Link href={loginUrl}>Sign in to view your Course Passes</Link></Button> : null}

            {activationDeadline && (isAssigned || pass?.status === "invited" || invitation) ? <p className="text-center text-sm font-semibold text-slate-700">Activate by {new Date(activationDeadline).toLocaleDateString()}. The study term starts on activation.</p> : null}

            {!session.isError && !session.isFetching && !isVerified && invitation ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
                  <div className="mb-1 flex items-center gap-2 font-semibold"><ShieldCheck className="h-4 w-4" /> Verify your work email</div>
                  Sign in as {invitation.maskedEmail}. We will send a one-time code to confirm the Course Pass belongs to you.
                </div>
                <Button asChild className="h-12 w-full bg-blue-700 text-base hover:bg-blue-800">
                  <Link href={loginUrl}>Verify Email &amp; Continue</Link>
                </Button>
              </div>
            ) : null}

            {canClaim ? (
              <div className="space-y-4">
                <p className="text-center text-sm text-slate-600">Signed in as <strong>{session.data?.email}</strong></p>
                <Button
                  className="h-12 w-full bg-blue-700 text-base hover:bg-blue-800"
                  disabled={passActionPending || activationOverdue}
                  onClick={() => claim.mutate({ token })}
                >
                  {claim.isPending ? "Claiming…" : "Claim Course Pass"}
                </Button>
              </div>
            ) : null}

            {pass?.status === "invited" && !invitation ? <p className="text-center text-sm text-slate-600">Open the invitation email for this Course Pass to claim it. If its activation deadline has passed, contact support to review available options.</p> : null}

            {isAssigned ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <div className="mb-1 flex items-center gap-2 font-semibold"><Clock3 className="h-4 w-4" /> Activation starts the clock</div>
                  Choose Activate Course only when you are ready to begin. Your {pass.termMonths}-month study period starts immediately and cannot be paused.
                </div>
                {activationOverdue ? <p role="alert" className="text-sm text-red-800">The activation deadline has passed. Contact support to review available options.</p> : null}
                <Button
                  className="h-12 w-full bg-blue-700 text-base hover:bg-blue-800"
                  disabled={passActionPending || activationOverdue}
                  onClick={() => activate.mutate({ licenceId: pass.id })}
                >
                  {activate.isPending ? "Activating…" : "Activate Course"}
                </Button>
              </div>
            ) : null}

            {isActive ? (
              <div className="space-y-5">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <div className="mb-1 flex items-center gap-2 font-semibold"><CheckCircle2 className="h-4 w-4" /> Course access is active</div>
                  You can now use the full question bank and mock exams. Access ends {pass.accessEndsAt ? new Date(pass.accessEndsAt).toLocaleDateString() : "at the end of your term"}.
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button asChild className="h-12 bg-blue-700 hover:bg-blue-800"><Link href={`/activate/${encodeURIComponent(pass.courseKey)}`}>Set Up My Study Plan</Link></Button>
                  <Button asChild variant="outline" className="h-12"><Link href={pass.mockExamPath}>Take a Mock Exam</Link></Button>
                </div>
                {extension?.eligible && <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
                  <p className="font-semibold">Need one more study period?</p>
                  <p className="mt-1">A single 90-day Retake Extension starts when your original Course Pass ends. Your original expiry remains on record.</p>
                  <Button className="mt-3 h-10 bg-blue-800 hover:bg-blue-900" disabled={passActionPending} onClick={() => extensionCheckout.mutate({ licenceId: pass.id })}>
                    {extensionCheckout.isPending ? "Opening secure checkout…" : `Buy 90-day Retake Extension — CA$${(extension.priceCents / 100).toFixed(2)}`}
                  </Button>
                </div>}
              </div>
            ) : null}

            {isExpired ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-800">
                  <div className="mb-1 flex items-center gap-2 font-semibold"><Clock3 className="h-4 w-4" /> Course Pass has ended</div>
                  Your study term has expired.
                  {extension?.eligible && " If you are still within the 30-day reporting window, a one-time Retake Extension can restore access for 90 days from successful payment."}
                </div>
                {extension?.eligible ? <Button className="h-12 w-full bg-blue-800 text-base hover:bg-blue-900" disabled={passActionPending} onClick={() => extensionCheckout.mutate({ licenceId: pass.id })}>
                  {extensionCheckout.isPending ? "Opening secure checkout…" : `Buy 90-day Retake Extension — CA$${(extension.priceCents / 100).toFixed(2)}`}
                </Button> : !extension?.pendingCheckout && extension?.reason ? <p className="text-center text-sm text-slate-600">{extension.reason}</p> : null}
              </div>
            ) : null}

            {pass && (isActive || isExpired) && extension?.pendingCheckout && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950">
                <p role="status">{recoveryState === "processing"
                  ? "Payment confirmation is pending. Please don’t pay again. Check back shortly."
                  : extension.reason}</p>
                {recovery.variables?.licenceId === pass.id && recovery.error && <p role="alert">{recovery.error.message}</p>}
                <Button className="mt-3 h-11" disabled={passActionPending}
                  onClick={() => recovery.mutate({ licenceId: pass.id })}>
                  {recovery.isPending ? "Checking…" : recoveryState === "processing" ? "Check payment status" : "Check and resume checkout"}
                </Button>
              </div>
            )}
            {extension?.eligible && recoveryState === "expired" && <p role="status">The previous checkout expired unpaid. You can start a new checkout.</p>}
            {pass && (isActive || isExpired) && extensionEligibility.isError && <p role="alert">
              We couldn’t check your Retake Extension. <button type="button" disabled={passActionPending} className="underline" onClick={refreshExtension}>Retry</button>
            </p>}

            {isVerified && myLicences.isError ? <p role="alert" className="text-sm text-red-800">Your Course Passes could not load. <button type="button" disabled={passActionPending} className="underline" onClick={() => myLicences.refetch()}>Retry</button></p> : null}

            {licences && canSelectPass && selectablePasses.length === 0 ? (
              <Button asChild variant="outline" className="w-full"><Link href="/dashboard">Go to Dashboard</Link></Button>
            ) : null}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
