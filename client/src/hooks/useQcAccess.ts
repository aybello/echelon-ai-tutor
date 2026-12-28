import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { IDENTITY_CHANGE_EVENT_KEY, watchIdentityChanges } from "@shared/identityChange";
import { quebecStudyBank } from "@shared/quebecStudyBanks";
import { trpc } from "@/lib/trpc";

const TOKEN_KEY = "echelon_access_token";
function read(key: string): string | undefined {
  try { return localStorage.getItem(key) ?? undefined; }
  catch { return undefined; }
}
export const getStoredAccessToken = () => read(TOKEN_KEY);

export interface QcStudyScope {
  /** Local generation key. Never an API input or a bearer credential. */
  key: string;
  owner?: string;
  accessToken?: string;
  isCurrent: () => boolean;
}

type Scope = { id: number; tokenVersion: number; token?: string; hint?: string };
let sequence = 0;
function snapshot(previous?: Scope): Scope {
  const id = ++sequence;
  const token = getStoredAccessToken();
  return { id, token, tokenVersion: previous && previous.token === token ? previous.tokenVersion : id,
    hint: read(IDENTITY_CHANGE_EVENT_KEY) };
}
function matches(scope?: Scope) {
  return !!scope && scope.token === getStoredAccessToken() && scope.hint === read(IDENTITY_CHANGE_EVENT_KEY);
}

export function useQcAccess(examType: string, enabled: boolean, accountId: number | string | null | undefined, authLoading: boolean, beforeCheck?: () => Promise<void>) {
  const client = trpc.useUtils().client;
  const [scope, setScope] = useState(() => enabled ? snapshot() : undefined);
  const latest = useRef(scope);
  useEffect(() => {
    if (!enabled) { latest.current = undefined; return; }
    const refresh = () => {
      latest.current = snapshot(latest.current);
      setScope(latest.current);
    };
    const poll = () => { if (!matches(latest.current)) refresh(); };
    const storage = (e: StorageEvent) => {
      if (e.key == null || e.key === TOKEN_KEY || e.key === "echelon_trial_email" || e.key === "echelon_subscription_email") refresh();
    };
    const stopHints = watchIdentityChanges(refresh);
    window.addEventListener("storage", storage);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    const timer = window.setInterval(poll, 250);
    poll();
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", storage);
      stopHints();
    };
  }, [enabled]);

  // A hint changes the local query key even if the cookie changed without a
  // token change. Neither the hint nor the cache generation goes on the wire.
  const check = useQuery({
    queryKey: ["qc.checkAccess", examType, accountId ?? null, scope?.id ?? null],
    queryFn: async ({ signal }) => {
      if (beforeCheck) await beforeCheck();
      const result = await client.stripe.checkAccess.query({ examType, accessToken: scope?.token }, { signal });
      // A missing proof is not a denial. Only Québec requires owner proof
      // here, as this hook also handles restored passes for other markets.
      if (quebecStudyBank(examType)) {
        // practiceIdentity returns the lowercase hex digest of the verified identity.
        const approved = result?.hasAccess === true && typeof result.recoveryOwner === "string"
          && /^[0-9a-f]{64}$/.test(result.recoveryOwner);
        const denied = result?.hasAccess === false && result.recoveryOwner == null;
        if (!approved && !denied) throw new Error("Impossible de vérifier votre accès.");
      }
      return result;
    },
    enabled: enabled && !!scope && !authLoading,
    staleTime: 0, gcTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false,
    placeholderData: undefined, retry: false,
  });
  const settled = enabled && !authLoading && latest.current === scope && matches(scope)
    && check.isSuccess && check.isFetchedAfterMount && !check.isPlaceholderData && check.fetchStatus === "idle";
  const owner = settled && check.data?.hasAccess ? check.data.recoveryOwner : undefined;
  const proof = useMemo(() => owner && scope ? { owner, id: scope.id } : undefined,
    [scope, owner, examType, accountId]);

  // An outstanding mutation retains its own grant, not a ref that can become
  // valid again for a later verification of the same owner.
  const decision = useMemo(() => settled && scope ? {
    key: JSON.stringify([examType, accountId ?? null, scope.id, proof?.owner ?? null]),
    owner: proof?.owner, accessToken: scope.token,
  } : undefined, [settled, scope, proof, examType, accountId]);
  const committed = useRef(decision);
  useLayoutEffect(() => {
    committed.current = decision;
    return () => { committed.current = undefined; };
  }, [decision]);
  // A settled denial has a scope too: it may read preview pages, but is not a grant.
  const studyScope = useMemo((): QcStudyScope | undefined => decision && ({
    ...decision,
    isCurrent: () => committed.current === decision && latest.current === scope && matches(scope),
  }), [decision, scope]);
  const actorRef = useMemo(() => ({
    get current() { return studyScope?.isCurrent() ? studyScope.owner ?? "" : ""; },
  }), [studyScope]);

  const credentialKey = JSON.stringify([examType, accountId ?? null, scope?.tokenVersion, scope?.hint]);
  return { examType, retry: check.refetch, isError: check.isError, proof, actorRef, studyScope, credentialKey, accessToken: scope?.token, tokenVersion: scope?.tokenVersion, denied: settled && !owner };
}
