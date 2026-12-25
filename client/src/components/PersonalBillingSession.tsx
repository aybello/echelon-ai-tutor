import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { watchIdentityChanges } from "@shared/identityChange";
import { trpc } from "@/lib/trpc";
import { createAppTrpcLinks } from "@/lib/trpcLinks";

export type BillingLifetime = {
  isCurrent: () => boolean;
  returning: boolean;
};

type Props = { children: (session: BillingLifetime) => ReactNode; guardTransport?: boolean };

/**
 * The account and checkout return must re-read the session before using
 * cached purchases, email, receipts or course access from a different tab.
 * A query key alone cannot distinguish a user who signed in elsewhere.
 */
export function PersonalBillingSession({ children, guardTransport = false }: Props) {
  const [epoch, setEpoch] = useState(0);
  const revision = useRef(0);
  const current = useCallback(() => revision.current === epoch, [epoch]);
  useLayoutEffect(() => {
    const retire = () => {
      const next = ++revision.current;
      flushSync(() => setEpoch(next));
    };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) retire(); };
    const stop = watchIdentityChanges(retire);
    window.addEventListener("pageshow", restore);
    return () => {
      stop();
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  if (guardTransport) return <GuardedBillingQueries key={epoch} current={current} returning={epoch > 0}>
    {children}
  </GuardedBillingQueries>;
  return <BillingQueries key={epoch} current={current} returning={epoch > 0}>
    {children}
  </BillingQueries>;
}

function GuardedBillingQueries({ children, current, returning }: Props & {
  current: () => boolean; returning: boolean;
}) {
  const context = trpc.useUtils();
  const [generation, setGeneration] = useState<{
    cache: QueryClient;
    client: ReturnType<typeof trpc.createClient>;
    isCurrent: () => boolean;
  } | null>(null);
  useLayoutEffect(() => {
    // Create before mounting query children, not after their first dispatch.
    // StrictMode's cleanup/setup replay gets a NEW client and permission; an
    // already queued operation can never regain permission through a live ref.
    let retired = false;
    const isCurrent = () => !retired && current();
    const cache = new QueryClient();
    const client = trpc.createClient({ links: createAppTrpcLinks(isCurrent) });
    setGeneration({ cache, client, isCurrent });
    return () => {
      retired = true;
      cache.clear();
    };
  }, [current]);

  if (!generation) return null;
  return <trpc.Provider client={generation.client} queryClient={generation.cache}
    ssrContext={context.ssrContext} ssrState={context.ssrState} abortOnUnmount>
    <QueryClientProvider client={generation.cache}>
      {children({ isCurrent: generation.isCurrent, returning })}
    </QueryClientProvider>
  </trpc.Provider>;
}

function BillingQueries({ children, current, returning }: Props & {
  current: () => boolean; returning: boolean;
}) {
  const context = trpc.useUtils();
  const [cache] = useState(() => new QueryClient());
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cache.clear();
    };
  }, [cache]);

  return <trpc.Provider client={context.client} queryClient={cache}
    ssrContext={context.ssrContext} ssrState={context.ssrState} abortOnUnmount>
    <QueryClientProvider client={cache}>
      {children({ isCurrent: () => mounted.current && current(), returning })}
    </QueryClientProvider>
  </trpc.Provider>;
}
