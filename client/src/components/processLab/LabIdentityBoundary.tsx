import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { httpLink } from "@trpc/client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import superjson from "superjson";
import { watchIdentityChanges } from "@shared/identityChange";
import { trpc } from "@/lib/trpc";
import { learnerActivityPreference } from "@/lib/learnerActivityPreference";
import { LearningActivityLifetime } from "@/hooks/useLearningActivitySession";

/** PersonalBillingSession's generation-scoped cache, limited to lab services.
 * Public models and device progress deliberately live outside this boundary.
 */
export function LabIdentityBoundary({ children, onRetire }: { children: ReactNode; onRetire: () => void }) {
  const [epoch, setEpoch] = useState(0);
  const revision = useRef(0);
  const close = useRef(onRetire);
  const pendingDrainCleanup = useRef<(() => void) | undefined>(undefined);
  close.current = onRetire;
  useLayoutEffect(() => {
    // StrictMode replays setup after cleanup without unmounting this owner.
    // Discard that setup's pending watcher cleanup before installing its replacement.
    pendingDrainCleanup.current?.();
    pendingDrainCleanup.current = undefined;
    let mounted = true;
    const retire = () => {
      const next = ++revision.current;
      if (mounted) flushSync(() => { close.current(); setEpoch(next); });
    };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) retire(); };
    const stop = watchIdentityChanges(retire);
    window.addEventListener("pageshow", restore);
    return () => {
      mounted = false;
      // Ordinary navigation may finish the same owner's final interval. Keep
      // retirement signals alive for exactly the recorder's bounded drain.
      const release = () => {
        stop();
        window.removeEventListener("pageshow", restore);
      };
      const timer = window.setTimeout(() => {
        release();
        pendingDrainCleanup.current = undefined;
        ++revision.current;
      }, 60000);
      pendingDrainCleanup.current = () => {
        window.clearTimeout(timer);
        release();
      };
    };
  }, []);
  return <Generation key={epoch} current={() => revision.current === epoch}>{children}</Generation>;
}

function clientFor(current: () => boolean) {
  return trpc.createClient({ links: [httpLink({
    url: "/api/trpc",
    transformer: superjson,
    headers: () => ({ "x-echelon-activity": learnerActivityPreference() }),
    fetch: (input, init) => {
      // Non-batched dispatch: a queued close/save cannot acquire a later
      // account's cookies after its originating generation has retired.
      if (!current()) return Promise.reject(new Error("Lab session retired"));
      return fetch(input, { ...init, credentials: "include" });
    },
  })] });
}

function Generation({ children, current }: { children: ReactNode; current: () => boolean }) {
  const [cache] = useState(() => new QueryClient({
    defaultOptions: { mutations: { networkMode: "always", retry: false } },
  }));
  const [client] = useState(() => clientFor(current));
  useLayoutEffect(() => () => cache.clear(), [cache]);
  return <trpc.Provider client={client} queryClient={cache} abortOnUnmount>
    <QueryClientProvider client={cache}>
      <Verified current={current}>{children}</Verified>
    </QueryClientProvider>
  </trpc.Provider>;
}

function Verified({ children, current }: { children: ReactNode; current: () => boolean }) {
  const access = trpc.access.auditMyEntitlements.useQuery(undefined, { retry: false, staleTime: Infinity, refetchOnWindowFocus: false });
  const cache = trpc.useUtils();
  const owner = access.data ? JSON.stringify([access.data.identityType, access.data.email]) : "";
  if (!access.isSuccess) return <p role="status">
    {access.isError ? <>Study access could not be checked. <button onClick={() => void access.refetch()}>Retry</button></> : "Checking study-hours access…"}
  </p>;
  return <Owner key={owner} current={current} owner={owner} readOwner={() => {
    const data = cache.access.auditMyEntitlements.getData();
    return data ? JSON.stringify([data.identityType, data.email]) : owner;
  }}>{children}</Owner>;
}

function Owner({ children, current, owner, readOwner }: {
  children: ReactNode; current: () => boolean; owner: string; readOwner: () => string;
}) {
  // Capture once. Cleanup drains must not follow mutable replacement-owner props.
  const [permission] = useState(() => () => current() && readOwner() === owner);
  const cache = useQueryClient();
  const [client] = useState(() => clientFor(permission));
  return <trpc.Provider client={client} queryClient={cache} abortOnUnmount>
    <LearningActivityLifetime.Provider value={permission}>{children}</LearningActivityLifetime.Provider>
  </trpc.Provider>;
}
