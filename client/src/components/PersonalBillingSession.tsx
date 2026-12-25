import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { watchIdentityChanges } from "@shared/identityChange";
import { trpc } from "@/lib/trpc";

export type BillingLifetime = {
  isCurrent: () => boolean;
  returning: boolean;
};

type Props = { children: (session: BillingLifetime) => ReactNode };

/**
 * The account and checkout return must re-read the session before using
 * cached purchases, email, receipts or course access from a different tab.
 * A query key alone cannot distinguish a user who signed in elsewhere.
 */
export function PersonalBillingSession({ children }: Props) {
  const [epoch, setEpoch] = useState(0);
  const revision = useRef(0);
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
  return <BillingQueries key={epoch} current={() => revision.current === epoch} returning={epoch > 0}>
    {children}
  </BillingQueries>;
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
