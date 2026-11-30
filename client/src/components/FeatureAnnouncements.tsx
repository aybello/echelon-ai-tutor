import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ClipboardList, History, X } from "lucide-react";
import {
  selectFeatureAnnouncement,
  type FeatureAnnouncement,
  type FeatureAnnouncementAudience,
} from "@shared/featureAnnouncements";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import {
  announcementPreferenceKey,
  announcementScopeKey,
  createAnnouncementViewGuard,
  readAnnouncementPreference,
  writeAnnouncementPreference,
  type AnnouncementPreference,
} from "@/lib/featureAnnouncements";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export type FeatureAnnouncementEvent = {
  type: "exposure" | "try" | "dismiss";
  announcementId: string;
  audience: FeatureAnnouncementAudience;
  organizationId?: string | number | null;
  source: "card" | "dialog";
  target: string;
};

export type FeatureAnnouncementsProps = {
  audience: FeatureAnnouncementAudience;
  /** Current server-resolved identity; null/undefined while auth is resolving. */
  identityKey: string | null | undefined;
  organizationId?: string | number | null;
  /** Explicitly enable only once the destination is ready for this organization. */
  available?: boolean;
  /** Reduce discovery chrome when the manager is already using the workspace. */
  compact?: boolean;
  onTryFeature?: (announcement: FeatureAnnouncement) => void;
  /** Optional router adapter; default is the desk's org-scoped feedback section. */
  onFeedback?: (announcement: FeatureAnnouncement) => void;
  /** Optional adapter only; this component does not provide durable analytics. */
  onEvent?: (event: FeatureAnnouncementEvent) => void | Promise<void>;
  className?: string;
};

/** Non-interactive label, also available for an existing navigation item. */
export function FeatureAnnouncementNewLabel({ className }: { className?: string }) {
  return <span className={cn("inline-flex rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800", className)}>New</span>;
}

/** No applicant audience and no identity from browser storage. */
export function FeatureAnnouncements(props: FeatureAnnouncementsProps) {
  const scope = announcementScopeKey(props);
  if (!scope) return null;
  const announcement = selectFeatureAnnouncement({ audience: props.audience, available: props.available === true });
  // Remount before rendering the next account/org. No previous preference,
  // dialog or pending UI can appear during scope transitions.
  return <ScopedFeatureAnnouncements key={`${scope}:${announcement?.id ?? "history-only"}`}
    {...props} scope={scope} announcement={announcement} />;
}

function ScopedFeatureAnnouncements({
  scope,
  announcement,
  onTryFeature,
  onFeedback,
  onEvent,
  organizationId,
  className,
  compact = false,
}: FeatureAnnouncementsProps & { scope: string; announcement: FeatureAnnouncement | null }) {
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const [preference, setPreference] = useState<AnnouncementPreference | null>(null);
  const claimExposure = useRef(createAnnouncementViewGuard());
  const preferenceKey = announcement ? announcementPreferenceKey(scope, announcement.id) : null;
  const cardVisible = Boolean(announcement && preference && !preference.dismissedAt);

  const emit = (type: FeatureAnnouncementEvent["type"], source: FeatureAnnouncementEvent["source"]) => {
    if (!announcement || !onEvent) return;
    try {
      // Parent adapters may be async; their failure cannot break discovery.
      void Promise.resolve(onEvent({ type, announcementId: announcement.id,
        audience: announcement.audience, organizationId, source, target: announcement.target })).catch(() => {});
    } catch { /* Analytics is optional. */ }
  };

  useEffect(() => {
    setPreference(preferenceKey ? readAnnouncementPreference(preferenceKey) : { version: 1 });
  }, [preferenceKey]);

  useEffect(() => {
    if (!announcement || !preferenceKey || !preference || !cardVisible || !claimExposure.current(announcement.id)) return;
    if (!preference.seenAt) {
      const next = { ...preference, seenAt: Date.now() };
      writeAnnouncementPreference(preferenceKey, next);
      setPreference(next);
    }
    emit("exposure", "card");
  }, [announcement, preferenceKey, preference, cardVisible, onEvent, organizationId]);

  const dismiss = () => {
    if (!preferenceKey || !preference) return;
    const next = { ...preference, dismissedAt: Date.now() };
    // Keep working in memory even if browser persistence is blocked.
    setPreference(next);
    writeAnnouncementPreference(preferenceKey, next);
    emit("dismiss", "card");
  };

  const tryAction = (source: "card" | "dialog") => {
    if (!announcement) return null;
    const className = "min-h-11 min-w-11 rounded-xl bg-blue-600 px-4 text-white hover:bg-blue-700";
    return onTryFeature ? (
      <Button type="button" className={className} onClick={() => {
        emit("try", source);
        setOpen(false);
        onTryFeature(announcement);
      }}>Try it <ArrowRight aria-hidden="true" className="size-4" /></Button>
    ) : (
      <Button asChild className={className}>
        <a href={announcement.target} onClick={() => emit("try", source)}>Try it <ArrowRight aria-hidden="true" className="size-4" /></a>
      </Button>
    );
  };

  const whatsNewTrigger = (
    <DialogTrigger asChild>
      <Button type="button" variant="ghost" className="min-h-11 min-w-11 rounded-xl px-3 text-slate-600 hover:bg-slate-100 hover:text-blue-700">
        <History aria-hidden="true" className="size-4" /> What's new
      </Button>
    </DialogTrigger>
  );

  return (
    <div className={cn("min-w-0 space-y-2", className)}>
      <Dialog open={open} onOpenChange={setOpen}>
      {cardVisible && announcement && (
        compact ? <section aria-labelledby={titleId} className="relative min-w-0 rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-sm sm:px-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2 lg:pr-11">
            <h2 id={titleId} className="min-w-0 flex-1 basis-full pr-11 text-sm font-semibold leading-snug [overflow-wrap:anywhere] lg:basis-0 lg:pr-0">
              {announcement.title} <FeatureAnnouncementNewLabel className="ml-1 align-middle" />
            </h2>
            {tryAction("card")}
            {whatsNewTrigger}
            <details className="min-w-0 text-xs text-slate-600 open:order-last open:basis-full">
              <summary className="min-h-11 cursor-pointer content-center rounded-lg px-2 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">Service details</summary>
              <p className="px-2 pb-2 leading-relaxed [overflow-wrap:anywhere]">{announcement.reassurance}</p>
            </details>
            <Button type="button" variant="ghost" aria-label={`Dismiss ${announcement.featureName} announcement`}
              className="absolute right-1 top-1 min-h-11 min-w-11 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900" onClick={dismiss}><X aria-hidden="true" className="size-4" /></Button>
          </div>
        </section> : <section aria-labelledby={titleId} className="relative rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm sm:p-5">
          <div className="flex items-start gap-3 pr-11">
            <span className="hidden size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 sm:flex"><ClipboardList aria-hidden="true" className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-600">{announcement.featureName} <FeatureAnnouncementNewLabel /></div>
              <h2 id={titleId} className="mt-1 text-lg font-bold leading-snug [overflow-wrap:anywhere]">{announcement.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{announcement.summary}</p>
            </div>
          </div>
          <Button type="button" variant="ghost" aria-label={`Dismiss ${announcement.featureName} announcement`}
            className="absolute right-2 top-2 min-h-11 min-w-11 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900" onClick={dismiss}><X aria-hidden="true" className="size-4" /></Button>
          <div className="mt-3 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
            {tryAction("card")}
            <p className="text-xs leading-relaxed text-slate-600">{announcement.reassurance}</p>
          </div>
        </section>
      )}
        {(!compact || !cardVisible) && <div className="flex justify-end">{whatsNewTrigger}</div>}
        <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border-slate-200 bg-white p-4 text-slate-900 sm:max-w-2xl sm:p-6">
          <DialogHeader className="pr-12 text-left">
            <DialogTitle className="text-xl font-bold">What's new</DialogTitle>
            <DialogDescription className="text-slate-600">{announcement ? "Your latest feature and Echelon's public release history." : "Echelon's public release history."}</DialogDescription>
          </DialogHeader>
          <DialogClose asChild>
            <Button type="button" variant="ghost" aria-label="Close what's new" className="absolute right-2 top-2 min-h-11 min-w-11 rounded-xl text-slate-500"><X aria-hidden="true" className="size-5" /></Button>
          </DialogClose>
          {announcement && (
            <section aria-label="Current feature" className="rounded-xl border border-blue-100 bg-blue-50 p-4">
              <div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-blue-900">{announcement.featureName}</h3><FeatureAnnouncementNewLabel /></div>
              <p className="mt-2 font-semibold text-slate-900">{announcement.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700">{announcement.details}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{announcement.reassurance}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {tryAction("dialog")}
                {onFeedback ? <Button type="button" variant="outline" className="min-h-11 min-w-11 rounded-xl border-blue-200 bg-white px-4 text-blue-700 hover:bg-blue-100"
                  onClick={() => { setOpen(false); onFeedback(announcement); }}>Share feedback</Button>
                  : <Button asChild variant="outline" className="min-h-11 min-w-11 rounded-xl border-blue-200 bg-white px-4 text-blue-700 hover:bg-blue-100">
                    <a href={announcement.feedbackTarget} onClick={() => setOpen(false)}>Share feedback</a>
                  </Button>}
              </div>
            </section>
          )}
          {open && <PublicReleaseHistory />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Mounted only on intentional open; no background changelog request. */
function PublicReleaseHistory() {
  const history = trpc.changelog.list.useQuery(undefined, {
    staleTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false, retry: false,
  });
  return <section aria-label="Public release history" className="min-w-0">
    <h3 className="text-sm font-bold text-slate-900">Public release history</h3>
    {history.isError ? <div role="alert" className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm text-slate-700">Release history could not be loaded. Your current feature is still available above, if shown.</p>
      <Button type="button" variant="outline" className="mt-2 min-h-11 min-w-11 rounded-xl" disabled={history.isFetching} onClick={() => void history.refetch()}>{history.isFetching ? "Retrying…" : "Retry release history"}</Button>
    </div> : history.isPending ? <p role="status" className="py-4 text-sm text-slate-600">Loading release history…</p>
      : !history.data?.length ? <p className="py-4 text-sm text-slate-600">No public release notes yet.</p>
        : <ol className="mt-2 divide-y divide-slate-100">
          {history.data.map(release => <li key={release.id} className="py-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500"><span>{release.date}</span>{release.badge && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{release.badge}</span>}</div>
            <h4 className="mt-1 font-semibold text-slate-900 [overflow-wrap:anywhere]">{release.title}</h4>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-600 [overflow-wrap:anywhere]">{release.body}</p>
          </li>)}
        </ol>}
  </section>;
}

export default FeatureAnnouncements;
