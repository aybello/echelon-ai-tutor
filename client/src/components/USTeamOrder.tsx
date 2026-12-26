import { recordUsFlexOrder, usFlexAttempt } from "./usFlexAttempt";
import { ChevronDown, RotateCw } from "lucide-react";
import { USPlanOptions, USFlexBasket, type USOffer, type UsPlan } from "./USPlanOptions";
import { quoteUsFlex, type UsFlexLine } from "@shared/usFlex";
import { CoverageCards, OperatorCount, StateSelect, seatSeed, stateSeed, usd, validSeats } from "./TeamPlanControls";
import { useUSExamSchedule } from "@/hooks/useUSExamSchedule";
import { USTeamCredentialNotes } from "@/components/USTeamCredentialNotes";
import { teamStateOptions, teamTierForStream } from "@/lib/usTeamCoverage";
import { US_STREAMS } from "@shared/usExamRouting";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { learnerActivityPreference } from "@/lib/learnerActivityPreference";
import { useRef, useState, type FormEvent } from "react";
import { trpc } from "@/lib/trpc";
import { getCourseByKey } from "@shared/courseRegistry";
import { US_TEAM_LIBRARY } from "@shared/usTeamLibrary";
import { getUsTeamBasePriceUsdCents, getUsTeamTotalPriceUsdCents, TEAM_STREAM_TIER_LABELS, US_TEAM_VOLUME_BANDS, type TeamStreamTier } from "@shared/teamPricing";
import "./USTeamOrder.css";

export function USTeamOrder({ offer }: { offer: USOffer }) {
  // The link seeds the initial choice only. If the offer changes, never
  // substitute a different purchase for the manager's requested plan.
  const [selected, select] = useState<TeamStreamTier | undefined>(() => {
    const streams = new URLSearchParams(window.location.search).getAll("stream");
    if (!streams.length) return offer.tiers[0];
    const stream = streams.length === 1 && US_STREAMS.find(item => item.key === streams[0]);
    return stream ? teamTierForStream[stream.key] : undefined;
  });
  const [plan, setPlan] = useState<UsPlan | undefined>(() => {
    const requested = new URLSearchParams(window.location.search).getAll("plan");
    if (!requested.length) return offer.tiers.length ? "annual" : "flex";
    if (requested.length !== 1) return undefined;
    const value = requested[0];
    return value === "annual" || value === "six-month" || value === "flex" ? value : undefined;
  });
  const six = plan === "six-month" && !!offer.sixMonth && offer.tiers.includes("all-access");
  const flex = plan === "flex" && !!offer.flex?.length;
  const term = six ? 6 : 12;
  const tier = six ? "all-access" : plan === "annual" && selected && offer.tiers.includes(selected) ? selected : undefined;
  const [lines, setLines] = useState<UsFlexLine[]>([]);
  const quote = flex ? quoteUsFlex(lines, offer.flex ?? []) : null;
  const orderRef = useRef<{ signature: string; id: Promise<string> } | undefined>(undefined);
  const panel = useRef<HTMLDivElement>(null);
  const [previousSingle, setPreviousSingle] = useState(tier !== "all-access" ? tier : undefined);
  const single = previousSingle && offer.tiers.includes(previousSingle)
    ? previousSingle : offer.tiers.find(key => key !== "all-access");
  function choose(key: TeamStreamTier) {
    if (key !== "all-access") setPreviousSingle(key);
    select(key);
  }
  const [quantity, setQuantity] = useState(() => seatSeed(false));
  const [name, setName] = useState("");
  const [email, setEmail] = useState(offer.manager ?? "");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [proof, setProof] = useState<string>();
  const send = trpc.usTeam.requestCode.useMutation();
  const verify = trpc.usTeam.verifyCode.useMutation();
  const checkout = trpc.stripe.createTeamCheckout.useMutation();
  const flexCheckout = trpc.usTeam.flexCheckout.useMutation();
  const busy = send.isPending || verify.isPending || checkout.isPending || flexCheckout.isPending;
  const seats = Number(quantity);
  const valid = flex ? !!quote && quote.count >= 2 : !!tier && validSeats(quantity, false);
  const total = valid && tier ? getUsTeamTotalPriceUsdCents(tier, seats, term) : 0;
  const base = tier ? getUsTeamBasePriceUsdCents(tier, term) : 0;
  const verified = Boolean(offer.manager || proof);
  const [codeFilter, setCodeFilter] = useState(stateSeed);
  useUSExamSchedule(codeFilter);
  const local = codeFilter && tier ? teamStateOptions(codeFilter, tier) : null;
  const courses = tier ? US_TEAM_LIBRARY[tier].filter(key => !local || local.has(key)) : [];

  async function requestCode() {
    if (!valid || busy) return;
    setError("");
    setCode("");
    try {
      await send.mutateAsync({ email });
      setSent(true);
    } catch { setError("We couldn’t send a code. Check your address and try again."); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !valid || (!tier && !quote)) return;
    setError("");
    if (name.trim().length < 2 || /[<>\x00-\x1f]/.test(name)) {
      setError("Enter an organization name of at least two characters without < or >.");
      return;
    }
    if (!verified && !sent) return requestCode();
    if (!verified) {
      try {
        setProof((await verify.mutateAsync({ email, code })).proof);
        setCode("");
      } catch { setError("Check the six digits or request a new code."); }
      return;
    }
    try {
      let url: string | null;
      if (flex && quote) {
        const signature = JSON.stringify([name.trim(), email, lines, quote.total]);
        if (orderRef.current?.signature !== signature) orderRef.current = { signature, id: usFlexAttempt(signature) };
        const requestId = await orderRef.current.id;
        const result = await flexCheckout.mutateAsync({
          requestId, organizationName: name.trim(), managerEmail: email,
          managerProof: proof, items: lines, expectedTotalBeforeTaxCents: quote.total,
        });
        url = result.url;
        recordUsFlexOrder(requestId, result.orderId);
      } else if (tier) {
        ({ url } = await checkout.mutateAsync({
          province: "united-states", termMonths: term, orgName: name.trim(), seats,
          expectedTotalBeforeTaxCents: total,
          tier, managerEmail: email, managerProof: proof,
          ...(learnerActivityPreference() === "allowed" ? {
            analyticsContext: { ...getMarketingAttribution("/us/teams"), visitorId: getAnonymousAnalyticsId() },
          } : {}),
        }));
      } else return;
      if (!url || new URL(url).origin !== "https://checkout.stripe.com") throw new Error();
      window.location.assign(url);
    } catch (err) {
      const reason = (err as { data?: { code?: string } }).data?.code;
      if (reason === "UNAUTHORIZED" && !offer.manager) {
        setProof(undefined);
        setSent(false);
        setError("Your verification expired. Request another code.");
      } else if (reason === "PRECONDITION_FAILED") {
        setError("We couldn’t confirm this offer. Refresh the page or contact us to check current coverage.");
      } else if (reason === "CONFLICT") {
        setError("A checkout already exists. Check your team dashboard or contact us before paying again.");
      } else setError("We couldn’t confirm checkout. Keep your order details unchanged and retry, or contact us.");
    }
  }

  return <form id="team-order" className="us-team-plan" onSubmit={submit}>
    <div className="teams-product-intro">
      <h2>Choose a plan for your crew</h2>
      <p>Prices in US dollars before tax. Manager access is included.</p>
    </div>
    {offer.sixMonth || offer.flex?.length || plan !== "annual" ? <USPlanOptions offer={offer} busy={busy} plan={plan}
      change={value => {
        setPlan(value);
        if (value === "annual" && !selected) select(offer.tiers[0]);
        setError("");
        requestAnimationFrame(() => panel.current?.focus());
      }} /> : <CoverageCards all={tier ? tier === "all-access" : undefined} priced singleTier={single}
      singleAvailable={!!single} allAvailable={offer.tiers.includes("all-access")} disabled={busy}
      onChoose={all => { if (all) choose("all-access"); else if (single) choose(single); }} />}
    <div className="teams-workspace" ref={panel} tabIndex={-1}>
      {flex ? <USFlexBasket code={codeFilter} setCode={setCodeFilter} lines={lines} update={setLines}
        prices={offer.flex ?? []} disabled={busy} /> : !six && plan !== "annual" ?
        <section role="status" className="teams-config-panel">This plan is unavailable. Choose an available plan above.</section> :
      <section className="teams-config-panel" aria-labelledby="us-plan-heading">
        <h2 id="us-plan-heading">Configure your {six ? "six-month plan" : "annual plan"}</h2>
        <p>Manager access is included. Assign up to 10 courses per operator. Each seat stays with the same person for the full term, even if you revoke access.</p>
        <StateSelect code={codeFilter} label="Filter courses by state" onChange={setCodeFilter} disabled={busy} />
        {six ? <h3 className="us-six-included">All four certification streams included</h3> : <fieldset disabled={busy} className="us-team-streams">
          <legend>Certification coverage</legend>
          {offer.tiers.map(key => <label key={key}>
            <input type="radio" name="stream" value={key} checked={tier === key} onChange={() => choose(key)} />
            <span>{TEAM_STREAM_TIER_LABELS[key]}</span><strong>{usd(getUsTeamBasePriceUsdCents(key))}</strong>
          </label>)}
        </fieldset>}
        {tier && <>
          {courses.length ? <details className="teams-bands us-team-courses">
            <summary>View {courses.length} {courses.length === 1 ? "course" : "courses"}{local ? " for this state" : ""} <ChevronDown size={17} aria-hidden="true" /></summary>
            <p>The state filter only changes this preview. Shared practice material can cover several states. Check your exam and grade before purchase.</p>
            <ul>{courses.map(key => <li key={key}>{local?.get(key) ?? getCourseByKey(key)?.displayName}</li>)}</ul>
          </details> : <p role="status">Contact us to confirm course coverage for this state.</p>}
          <USTeamCredentialNotes code={codeFilter} tier={tier} />
        </>}
        <OperatorCount value={quantity} onChange={setQuantity} disabled={busy} />
        {tier && <details className="teams-bands">
          <summary>Volume pricing <ChevronDown size={17} aria-hidden="true" /></summary>
          <small>Discounts apply only to the seats in each range. The first nine seats stay at the base price.</small>
          {US_TEAM_VOLUME_BANDS.map(({ min, max, rate }) => <div key={min} data-current={valid && seats >= min && seats <= max}>
            <span>Seats {min}–{Math.min(max, 500)}</span>
            <strong>{rate ? Math.round(rate * 100) + "% off" : "Base price"}</strong>
          </div>)}
        </details>}
      </section>}
      <aside className="teams-invoice" aria-labelledby="us-order-heading">
        <h2 id="us-order-heading">Order summary</h2>
        <div aria-live="polite" aria-atomic="true" className="teams-bill us-order-price">
          {flex ? quote ? <>
            <div><strong>{quote.count} {quote.count === 1 ? "pass" : "passes"}</strong><span>One time</span></div>
            {quote.lines.map(line => <div key={line.courseKey}><span>{line.quantity} × {getCourseByKey(line.courseKey)?.displayName}</span><span>{usd(line.quantity * line.unitCents)}</span></div>)}
            <div className="teams-discount"><span>Flex savings included</span><strong>{usd(quote.regular - quote.total)}</strong></div>
            <div className="teams-bill-total"><span>Total before tax</span><strong>{usd(quote.total)}</strong></div>
            {quote.count < 2 && <small>Add at least one more pass to check out.</small>}
            <small>Stripe shows applicable taxes before payment.</small>
          </> : <span>{lines.length ? "Review the number of passes and course availability." : "Add a course to see your total."}</span> : !tier ? <>
            {selected && <p>{TEAM_STREAM_TIER_LABELS[selected]} is currently unavailable.</p>}
            <p>Choose an available plan to continue.</p>
          </> : valid ? <>
            <div><strong>{TEAM_STREAM_TIER_LABELS[tier]}</strong><span>{term} months</span></div>
            <div><span>{seats} operators × {usd(base)}</span><span>{usd(seats * base)}</span></div>
            {total < base * seats && <div className="teams-discount"><span>Volume savings</span><strong>−{usd(base * seats - total)}</strong></div>}
            <div className="teams-bill-total"><span>Total before tax</span><strong>{usd(total)} {six ? "every 6 months" : "per year"}</strong></div>
            <small>Stripe shows any applicable taxes before payment.</small>
          </> : "Enter 2 to 500 operators."}
        </div>
        {flex ? <div className="teams-renewal">Activate within 12 months of purchase. Each pass lasts six months from activation. No automatic renewal.</div> : tier && <div className="teams-renewal"><RotateCw size={16} aria-hidden="true" />Renews {six ? "every 6 months" : "annually"} until canceled.</div>}
        <div className="teams-config-row">
          <label htmlFor="us-org">Organization</label>
          <input id="us-org" required minLength={2} maxLength={200} autoComplete="organization" disabled={busy} value={name} onChange={e => setName(e.target.value)} />
          <label htmlFor="us-email">Manager email</label>
          <input id="us-email" required maxLength={320} type="email" autoComplete="email" readOnly={!!offer.manager} disabled={busy} value={email}
            onChange={e => { setEmail(e.target.value); setProof(undefined); setSent(false); setError(""); setCode(""); }} />
          {!verified && sent && <>
            <label htmlFor="us-code">Six-digit email code</label>
            <input id="us-code" required inputMode="numeric" pattern="[0-9]{6}" autoComplete="one-time-code" disabled={busy} value={code} onChange={e => setCode(e.target.value.replace(/[\s-]/g, ""))} />
            <button className="us-text-link" type="button" disabled={busy || !valid} onClick={requestCode}>Send another code</button>
          </>}
          <small aria-live="polite">{verified ? "Manager email verified. Assign courses after payment." : sent ? "Your code is valid for 10 minutes." : "Verify the manager’s email before checkout."}</small>
        </div>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="teams-checkout-button" disabled={!valid || busy}>
          {busy ? "Please wait…" : verified ? "Continue to secure checkout" : sent ? "Verify email" : "Email me a code"}
        </button>
        <p id="contact">Questions about course fit? <a className="us-text-link" href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training">Contact Echelon about your team</a></p>
      </aside>
    </div>
  </form>;
}
