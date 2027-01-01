import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { watchIdentityChanges } from "@shared/identityChange";
import { trpc } from "@/lib/trpc";

type Props = { children: (isCurrent: () => boolean) => ReactNode };

/** Private records, forms and checkout state belong to one signed-in visit. */
export function PrivateTeamWorkspace({ children, onRetire }: Props & { onRetire?: () => void }) {
  const context = trpc.useUtils();
  const [generation, setGeneration] = useState(0);
  const revision = useRef(0);
  const mounted = useRef(false);
  const isCurrent = useCallback(() => mounted.current && revision.current === generation, [generation]);
  useLayoutEffect(() => {
    mounted.current = true;
    const retire = () => {
      if (!mounted.current) return;
      // Invalidate completion permission before synchronously removing every
      // private panel, draft, selected org, confirmation and scoped query cache.
      const next = ++revision.current;
      flushSync(() => {
        setGeneration(next);
        onRetire?.();
      });
    };
    const pageshow = (event: PageTransitionEvent) => { if (event.persisted) retire(); };
    const stop = watchIdentityChanges(retire);
    window.addEventListener("pageshow", pageshow);
    return () => {
      mounted.current = false;
      stop();
      window.removeEventListener("pageshow", pageshow);
    };
  }, [onRetire]);
  return <PrivateGeneration key={generation} isCurrent={isCurrent} context={context}>{children}</PrivateGeneration>;
}

function PrivateGeneration({ isCurrent, context, children }: Props & {
  isCurrent: () => boolean;
  context: ReturnType<typeof trpc.useUtils>;
}) {
  const [queryClient] = useState(() => new QueryClient());
  useLayoutEffect(() => () => queryClient.clear(), [queryClient]);
  // Retain the actual application transport and SSR context. Only this visit’s
  // private cache is replaced; no old-owner query can join or seed the new one.
  return <trpc.Provider client={context.client} queryClient={queryClient}
    ssrContext={context.ssrContext} ssrState={context.ssrState} abortOnUnmount>
    <QueryClientProvider client={queryClient}>
      {children(isCurrent)}
    </QueryClientProvider>
  </trpc.Provider>;
}
