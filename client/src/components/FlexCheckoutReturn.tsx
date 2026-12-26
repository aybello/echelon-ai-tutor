import { useEffect, useState } from "react";
import { trpc } from "@/lib/trpc";
import { watchIdentityChanges } from "@shared/identityChange";
import { flushSync } from "react-dom";

export function flexCheckoutReturn(search: string) {
  const params = new URLSearchParams(search);
  const rawId = params.get("flex_order_id") ?? "";
  const sessionId = params.get("session_id") ?? "";
  const orderId = /^\d+$/.test(rawId) ? Number(rawId) : 0;
  if (
    !Number.isSafeInteger(orderId) ||
    orderId <= 0 ||
    !/^cs_[A-Za-z0-9_]{1,250}$/.test(sessionId)
  )
    return null;
  return { orderId, sessionId };
}

/** URL references select an order, but only the verified server response proves its state. */
export function FlexCheckoutReturn({
  order,
  onReady,
}: {
  order: { orderId: number; sessionId: string };
  onReady: (orgId: number) => void;
}) {
  const [attempts, setAttempts] = useState(0);
  const [identityBlocked, setIdentityBlocked] = useState(false);
  const identity = trpc.teamFlex.checkoutIdentity.useQuery(undefined, {
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });
  useEffect(
    () =>
      watchIdentityChanges(() => {
        flushSync(() => setIdentityBlocked(true));
        void identity.refetch().then(result => {
          if (result.isSuccess) setIdentityBlocked(false);
        });
      }),
    [identity.refetch]
  );
  const verifiedManager = !identityBlocked && identity.isSuccess &&
    !identity.isFetching && Boolean(identity.data.managerEmail);
  const status = trpc.teamFlex.checkoutStatus.useQuery(order, {
    enabled: verifiedManager,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    queryKeyHashFn: key => JSON.stringify([identity.data?.managerEmail, key]),
  });
  // A failed refetch may retain the previous data. Never use stale status
  // to confirm a payment, especially while switching manager accounts.
  const result = verifiedManager && status.isSuccess && !status.isFetching &&
    status.data.orderId === order.orderId ? status.data : undefined;
  useEffect(() => {
    if (result?.state === "ready") onReady(result.orgId);
  }, [result, onReady]);
  useEffect(() => {
    if (result?.state !== "processing" || attempts >= 20) return;
    const timer = setTimeout(() => {
      setAttempts(n => n + 1);
      void status.refetch();
    }, 3000);
    return () => clearTimeout(timer);
  }, [result, attempts, status.refetch]);
  const returnPath = `/team?flex_order_id=${order.orderId}&session_id=${encodeURIComponent(order.sessionId)}`;
  const signIn = `/account?next=${encodeURIComponent(returnPath)}`;
  const state = identityBlocked || identity.isFetching || (verifiedManager && status.isFetching)
    ? "checking" : result?.state;
  const messages = {
    checking:
      "Checking your order. This page does not confirm a payment until the server verifies it.",
    ready: "Payment verified. Your Course Pass licences are ready to assign.",
    processing:
      "Payment verified. Your licences are still being prepared. Do not pay again. If this continues, contact team support with the order reference.",
    payment_pending:
      "Payment has not been confirmed for this order. Do not create another order if your bank shows a charge. Contact team support.",
    expired:
      "This checkout has expired. Contact team support before trying again if your bank shows a charge.",
    needs_review:
      "This order needs team support review. Do not pay again. Keep your order reference.",
  };
  return (
    <section
      className="mx-auto my-6 w-full max-w-3xl rounded-xl border border-blue-200 bg-blue-50 p-5 text-slate-900"
      aria-live="polite"
    >
      <h1 className="text-lg font-semibold">
        Course Pass order TF-{order.orderId}
      </h1>
      <p className="mt-2 text-sm">
        {state
          ? messages[state]
          : "Sign in with the purchasing manager email to verify this order. No payment details are shown to an unverified account."}
      </p>
      {(identity.isError || (verifiedManager && status.isError)) && (
        <p className="mt-2 text-sm">
          Order status could not be verified for this account. Sign in as the
          purchasing manager or contact team support.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <a className="font-semibold text-blue-700 underline" href={signIn}>
          Sign in as manager
        </a>
        <button
          className="text-blue-700 underline"
          onClick={() => {
            setAttempts(0);
            // Re-enable the order read only after a fresh manager identity.
            setIdentityBlocked(true);
            void identity.refetch().then(() => setIdentityBlocked(false));
          }}
        >
          Check again
        </button>
        <a
          className="text-blue-700 underline"
          href={`mailto:abello@echeloninstitute.ca?subject=${encodeURIComponent(`Course Pass order TF-${order.orderId}`)}`}
        >
          Contact team support
        </a>
      </div>
    </section>
  );
}
