import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { learnerActivityPreference } from "@/lib/learnerActivityPreference";
import { useState, type FormEvent } from "react";
import { trpc } from "@/lib/trpc";
import { getCourseByKey } from "@shared/courseRegistry";
import { US_TEAM_LIBRARY } from "@shared/usTeamLibrary";
import { getUsTeamBasePriceUsdCents, getUsTeamTotalPriceUsdCents, TEAM_STREAM_TIER_LABELS, type TeamStreamTier } from "@shared/teamPricing";
import "./USTeamOrder.css";

const usd = (cents: number) => "US$" + (cents / 100).toLocaleString("en-US", {
  minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
});

export function USTeamOrder({ offer }: { offer: { tiers: TeamStreamTier[]; manager: string | null } }) {
  const [selected, select] = useState(offer.tiers[0]);
  const tier = offer.tiers.includes(selected) ? selected : offer.tiers[0];
  const [quantity, setQuantity] = useState("2");
  const [name, setName] = useState("");
  const [email, setEmail] = useState(offer.manager ?? "");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [proof, setProof] = useState<string>();
  const send = trpc.usTeam.requestCode.useMutation();
  const verify = trpc.usTeam.verifyCode.useMutation();
  const checkout = trpc.stripe.createTeamCheckout.useMutation();
  const busy = send.isPending || verify.isPending || checkout.isPending;
  const seats = Number(quantity);
  const valid = Number.isInteger(seats) && seats >= 2 && seats <= 500;
  const total = valid ? getUsTeamTotalPriceUsdCents(tier, seats) : 0;
  const base = getUsTeamBasePriceUsdCents(tier);
  const verified = Boolean(offer.manager || proof);
  const courses = US_TEAM_LIBRARY[tier];

  async function requestCode() {
    setError("");
    setCode("");
    try {
      await send.mutateAsync({ email });
      setSent(true);
    } catch { setError("We couldn’t send a code. Check your address and try again."); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !valid) return;
    setError("");
    if (!verified && !sent) return requestCode();
    if (!verified) {
      try {
        setProof((await verify.mutateAsync({ email, code })).proof);
        setCode("");
      } catch { setError("Check the six digits or request a new code."); }
      return;
    }
    try {
      const { url } = await checkout.mutateAsync({
        province: "united-states", termMonths: 12, orgName: name.trim(), seats,
        tier, managerEmail: email, managerProof: proof,
        ...(learnerActivityPreference() === "allowed" ? {
          analyticsContext: { ...getMarketingAttribution("/us/teams"), visitorId: getAnonymousAnalyticsId() },
        } : {}),
      });
      if (!url || new URL(url).origin !== "https://checkout.stripe.com") throw new Error();
      window.location.assign(url);
    } catch (err) {
      const reason = (err as { data?: { code?: string } }).data?.code;
      if (reason === "UNAUTHORIZED" && !offer.manager) {
        setProof(undefined);
        setSent(false);
        setError("Your verification expired. Request another code.");
      } else if (reason === "CONFLICT") {
        setError("A checkout already exists. Check your team dashboard or contact us before paying again.");
      } else setError("We couldn’t confirm checkout. Keep your order details unchanged and retry, or contact us.");
    }
  }

  return <form id="team-order" className="us-main us-order" onSubmit={submit}>
    <div>
      <h2>Choose your coverage</h2>
      <fieldset disabled={busy} className="us-order-options"><legend>Annual price per named operator</legend>
        {offer.tiers.map(key => <label key={key}>
          <input type="radio" name="stream" value={key} checked={tier === key} onChange={() => select(key)} />
          <span>{TEAM_STREAM_TIER_LABELS[key]}</span><strong>{usd(getUsTeamBasePriceUsdCents(key))}</strong>
        </label>)}
      </fieldset>
      <details key={tier}><summary>View {courses.length} included courses</summary>
        <ul>{courses.map(key => <li key={key}>{getCourseByKey(key)?.displayName}</li>)}</ul>
      </details>
      <p>Managers choose courses for each operator. A seat stays with the same person for the full year, even if access is revoked.</p>
    </div>
    <section aria-labelledby="us-order-heading">
      <h2 id="us-order-heading">Your annual plan</h2>
      <label>Named operators<input type="number" min="2" max="500" required value={quantity} disabled={busy}
        onChange={e => setQuantity(e.target.value)} /></label>
      <div aria-live="polite" className="us-order-price">{valid ? <>
        <span>{seats} operators · {TEAM_STREAM_TIER_LABELS[tier]}</span>
        <strong>{usd(total)} per year</strong>
        {seats >= 10 && <span>Includes {usd(base * seats - total)} in volume savings</span>}
        <span>Renews annually until canceled. Stripe shows any applicable taxes before payment.</span>
      </> : "Enter 2 to 500 operators."}</div>
      <label>Organization<input required minLength={2} maxLength={200} autoComplete="organization" disabled={busy} value={name} onChange={e => setName(e.target.value)} /></label>
      <label>Manager email<input required maxLength={320} type="email" autoComplete="email" readOnly={!!offer.manager} disabled={busy} value={email}
        onChange={e => { setEmail(e.target.value); setProof(undefined); setSent(false); setError(""); setCode(""); }} /></label>
      {!verified && sent && <><label>Six-digit email code<input required inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" maxLength={6} value={code} onChange={e => setCode(e.target.value)} /></label>
        <button className="us-text-link" type="button" disabled={busy} onClick={requestCode}>Send another code</button></>}
      <p>{verified ? "Manager email verified. Assign courses after payment." : sent ? "Your code is valid for 10 minutes." : "Verify the manager’s email before checkout."}</p>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="us-action" disabled={!valid || busy}>
        {busy ? "Please wait…" : verified ? "Continue to secure checkout" : sent ? "Verify email" : "Email me a code"}
      </button>
    </section>
  </form>;
}
