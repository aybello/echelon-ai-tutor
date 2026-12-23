import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { ShieldCheck } from "lucide-react";

export function ManagerAccess({
  orgId,
  orgName,
  owner,
}: {
  orgId: number;
  orgName: string;
  owner: string;
}) {
  const [email, setEmail] = useState("");
  const [change, setChange] = useState<{
    action: "add" | "remove";
    email: string;
  }>();
  const [notice, setNotice] = useState("");
  const list = trpc.org.listDelegatedManagers.useQuery(
    { orgId },
    {
      retry: false,
      staleTime: 0,
      gcTime: 0,
      refetchOnMount: "always",
      queryKeyHashFn: key => JSON.stringify([owner, key]),
    }
  );
  const add = trpc.org.addDelegatedManager.useMutation({ retry: false });
  const remove = trpc.org.removeDelegatedManager.useMutation({ retry: false });
  const busy = add.isPending || remove.isPending || list.isFetching;
  const active = list.data?.filter(m => m.status === "assigned") ?? [];
  async function confirm() {
    if (!change || busy) return;
    try {
      const mutation = change.action === "add" ? add : remove;
      await mutation.mutateAsync({ orgId, email: change.email });
      setNotice(
        change.action === "add"
          ? "Access granted. Share the team sign-in link with your supervisor. No email was sent."
          : "Supervisor access removed."
      );
      setChange(undefined);
      setEmail("");
      await list.refetch();
    } catch (err) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Unable to update access. Try again."
      );
    }
  }
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 space-y-5">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <ShieldCheck aria-hidden className="text-teal-700" />
          Supervisor access
        </h2>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Supervisors can manage operators, assign available seats and view
          training records for {orgName}. Billing and supervisor access stay
          with you. No operator seat is used.
        </p>
      </div>
      {list.isError ? (
        <p role="alert">
          Could not load managers.{" "}
          <button className="underline" onClick={() => void list.refetch()}>
            Retry
          </button>
        </p>
      ) : !list.data ? (
        <p role="status">Checking managers…</p>
      ) : (
        <>
          <ul className="divide-y divide-slate-200">
            <li className="flex justify-between flex-wrap gap-2 py-3 text-sm">
              <strong className="break-all">{owner}</strong>
              <span>Owner</span>
            </li>
            {active.map(m => (
              <li
                key={m.id}
                className="flex items-center justify-between flex-wrap gap-2 py-3 text-sm"
              >
                <span className="break-all">{m.email}</span>
                <button
                  type="button"
                  disabled={busy || !!change}
                  aria-label={"Remove access for " + m.email}
                  className="py-2 font-semibold text-rose-800"
                  onClick={() => {
                    setNotice("");
                    setChange({ action: "remove", email: m.email });
                  }}
                >
                  Remove access
                </button>
              </li>
            ))}
          </ul>
          {change ? (
            <div className="rounded-xl bg-slate-50 p-4 text-sm space-y-4">
              <p className="break-words">
                {change.action === "add"
                  ? "Grant access to the roster and training records for"
                  : "Remove supervisor access to"}{" "}
                <strong>{orgName}</strong>{" "}
                {change.action === "add" ? "to" : "from"}{" "}
                <strong className="break-all">{change.email}</strong>?
              </p>
              <div className="flex gap-4">
                <button
                  type="button"
                  autoFocus
                  disabled={busy}
                  onClick={() => setChange(undefined)}
                  className="py-2"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void confirm()}
                  className="rounded-lg bg-slate-900 text-white font-semibold px-4 py-2"
                >
                  {change.action === "add"
                    ? "Grant supervisor access"
                    : "Confirm removal"}
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={e => {
                e.preventDefault();
                setNotice("");
                setChange({ action: "add", email: email.trim().toLowerCase() });
              }}
            >
              <label
                className="text-sm font-semibold block mb-2"
                htmlFor="supervisor-email"
              >
                Supervisor’s work email
              </label>
              <div className="flex gap-3 flex-wrap">
                <input
                  id="supervisor-email"
                  required
                  type="email"
                  maxLength={254}
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="min-w-0 w-full sm:w-80 rounded-lg border border-slate-300 p-3 text-base"
                />
                <button
                  disabled={busy || !email.trim()}
                  className="bg-blue-700 rounded-lg text-white font-semibold text-sm px-5 py-3 disabled:opacity-60"
                >
                  Review access
                </button>
              </div>
            </form>
          )}
          <button
            type="button"
            className="text-sm font-semibold text-blue-800 underline"
            onClick={async () => {
              const url = new URL("/team/login", window.location.origin).href;
              try {
                await navigator.clipboard.writeText(url);
                setNotice(
                  "Sign-in link copied. Supervisors use their own email code."
                );
              } catch {
                setNotice(url);
              }
            }}
          >
            Copy team sign-in link
          </button>
        </>
      )}
      <p aria-live="polite" className="text-sm break-words">
        {notice}
      </p>
    </section>
  );
}
