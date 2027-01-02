import { useLayoutEffect, useRef, useState } from "react";
import { trpc } from "@/lib/trpc";
import type { readFounderReport } from "../../../../server/founderMetrics";
import { MetaCampaignReport } from "./MetaCampaignReport";
import "./FounderReport.css";

type Report = Awaited<ReturnType<typeof readFounderReport>>;
type Currency = "cad" | "usd";
type Network = "google" | "meta";
const source = { google: "Google", meta: "Meta", unknown: "Other or unknown" };
const money = (cents: number | null, currency: Currency) => cents === null ? "—"
  : (currency === "cad" ? "CA$" : "US$") + (cents / 100).toLocaleString("en-CA", {minimumFractionDigits: 2, maximumFractionDigits: 2});
const ratio = (a: number, b: number) => b ? Math.round(1000 * a / b) / 10 + "%" : "—";

export function spendCents(value: string) {
  const amount = value.trim();
  if (!amount) return null;
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(amount)) return NaN;
  const cents = Math.round(Number(amount) * 100);
  return cents > 1_000_000_000 ? NaN : cents;
}

export function acquisitionCosts(row: Report["sales"][number], days: number, unattributedOrders = 0) {
  const complete = row.daysEntered === days;
  return {
    cac: complete && row.newCustomers ? Math.round(row.spend / row.newCustomers) : null,
    costPerStart: complete && row.firstAnswers && row.observed === row.newCustomers
      ? Math.round(row.spend / row.firstAnswers) : null,
    roas: complete && row.spend && (row.orders > 0 || !unattributedOrders) ? (row.sales / row.spend).toFixed(2) + "×" : "—",
  };
}

function SpendEditor({data, currency, channel, close}: {
  data: Report; currency: Currency; channel: Network; close: () => void;
}) {
  // Keep versions from when editing started. A background refresh must not let
  // an older open form overwrite another admin's changes.
  const [original] = useState(() => data.days.map(day => {
    const existing = data.spend.find(item => item.currency === currency && item.channel === channel && item.day === day);
    return {day, version: existing?.version ?? 0, cents: existing?.cents ?? null};
  }));
  const [values, setValues] = useState(() => original.map(row => row.cents === null ? "" : (row.cents / 100).toFixed(2)));
  const utils = trpc.useUtils();
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const save = trpc.admin.founder.saveSpend.useMutation({ onSuccess: async () => {
    await utils.admin.founder.report.invalidate();
    // Invalidation can outlive this form. Never close a later editor instance.
    if (mounted.current) close();
  }});
  const entries = original.map((row, index) => ({...row, cents: spendCents(values[index])}))
    .filter((row, index) => row.cents !== original[index].cents);
  const invalid = entries.some(row => Number.isNaN(row.cents));
  return <form className="founder-editor" onSubmit={event => {
    event.preventDefault();
    if (!invalid && entries.length) save.mutate({channel, currency, entries});
  }}>
    <h3>{source[channel]} spend · {currency.toUpperCase()}</h3>
    <p>Allocate individual course ad spend in this currency only. Enter daily amounts in dollars or paste a column starting at a date. Use 0 for no spend. Blank clears an entry.</p>
    <div className="founder-days">
      {original.map(({day},index) => <label key={day}>{day}
        <input inputMode="decimal" placeholder="Unknown" value={values[index]} disabled={save.isPending}
          aria-invalid={Number.isNaN(spendCents(values[index]))} onChange={event => {
            const updated = [...values];
            updated[index] = event.target.value;
            setValues(updated);
          }} onPaste={event => {
            const cells = event.clipboardData.getData("text").replace(/\r/g, "").replace(/\n$/, "").split("\n");
            if (cells.length <= 1) return;
            event.preventDefault();
            if (cells.length > values.length - index) {
              event.currentTarget.setCustomValidity("More amounts than remaining days. Check the starting date.");
              event.currentTarget.reportValidity();
              event.currentTarget.setCustomValidity("");
              return;
            }
            const updated = [...values];
            updated.splice(index,cells.length,...cells);
            setValues(updated);
          }}/>
      </label>)}
    </div>
    {invalid && <p role="alert">Use positive amounts or zero, with up to two decimal places and no currency symbols or commas.</p>}
    {save.error && <p role="alert">Could not save. Cancel, refresh and check the current amounts.</p>}
    <div className="founder-actions">
      <button disabled={!entries.length || invalid || save.isPending} className="admin-btn">{save.isPending ? "Saving…" : "Save changes (" + entries.length + ")"}</button>
      <button type="button" className="admin-text-action" onClick={close} disabled={save.isPending}>Cancel</button>
    </div>
  </form>;
}

// A transient read failure must not remount a dirty editor. Authorization
// failures, on the other hand, must hide all cached report data immediately.
export function reportingAccessLost(error: { data?: { code?: string } | null } | null) {
  return error?.data?.code === "FORBIDDEN" || error?.data?.code === "UNAUTHORIZED";
}

export function FounderPanel({data, onReview,currency,changeCurrency,region,setRegion,editor,setEditor}: {
  data: Report; onReview: () => void;currency: Currency;changeCurrency:(code:Currency)=>void;
  region:string;setRegion:(region:string)=>void;editor:Network|null;setEditor:(network:Network|null)=>void;
}) {
  const {outcomes, checkout, team, teamOrders, referrals, subscriptions} = data;
  const transitions = subscriptions.renewals + subscriptions.cancellations;
  const channels = data.sales.filter(row => row.currency === currency);
  const markets = currency === "usd" ? data.usMetaMarkets : data.metaMarkets;
  const unknown = channels.find(row => row.channel === "unknown")?.orders ?? 0;
  const all = channels.reduce((total, row) => total + row.orders, 0);
  const courses = data.courses.filter(row => row.currency === currency);
  const area = (row: Report["courses"][number]) => row.region !== "unknown" ? row.region : row.market === "unknown" ? "Unknown" : row.market + " · region unknown";
  const selected = courses.filter(row => !region || row.market === region || area(row) === region);
  return <div className="founder-report">
    <div className="founder-actions">
      <p>{data.days[0]} through {data.days.at(-1)} · Complete UTC days</p>
      <div role="group" aria-label="Sales currency" className="admin-subviews">
        {(["cad","usd"] as const).map(code => <button key={code} type="button" aria-pressed={currency === code}
          disabled={!!editor} onClick={() => changeCurrency(code)}>{code.toUpperCase()}</button>)}
      </div>
    </div>
    <h2>Sales and acquisition details</h2>
    <p>Gross recorded live payments including applicable taxes. Excludes refunds, disputes, internal purchases, subscriptions and team sales. No currency conversion.</p>
    <p><strong>{all ? (all - unknown) + " of " + all + " orders linked to paid channels" : "No matching orders in " + currency.toUpperCase()}</strong>
      {unknown > 0 && <> · {unknown} orders have other or unknown sources. Costs and returns reflect matched orders only.</>}</p>
    <div className="founder-scroll" role="region" aria-label="Paid channel performance" tabIndex={0}>
      <table>
        <thead><tr>{["Source","Orders","Gross","New buyers","First answers","Spend","CAC","Cost per start","ROAS"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{channels.map(row => {
          const network = row.channel;
          const {cac,costPerStart,roas} = acquisitionCosts(row, data.days.length, unknown);
          return <tr key={network}>
            <th scope="row">{source[network]}</th>
            <td>{row.orders}</td><td>{money(row.sales,currency)}</td><td>{row.newCustomers}</td>
            <td>{row.observed ? row.firstAnswers + " / " + row.observed + " observed" : "—"}{row.observed < row.newCustomers && <small>{row.newCustomers - row.observed} unknown</small>}</td>
            <td>{network === "unknown" ? "—" : <>
              {row.daysEntered ? money(row.spend,currency) : "Unknown"}
              {row.daysEntered > 0 && row.daysEntered < data.days.length && <small>Partial</small>}
              <button type="button" disabled={!!editor} onClick={() => setEditor(network)}
                aria-label={"Edit " + source[network] + " spend in " + currency.toUpperCase()}>
                Edit · {row.daysEntered}/{data.days.length} days
              </button></>}</td>
            <td>{money(cac,currency)}</td><td>{money(costPerStart,currency)}</td><td>{roas}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {editor && <SpendEditor key={currency + ":" + editor} data={data} currency={currency} channel={editor} close={() => setEditor(null)}/>}
    <p>A dash means there is no reliable denominator or the data is incomplete. Only paid campaign signals matched to the exact checkout count toward Google or Meta. Earlier and untagged orders stay in Other or unknown. CAC divides spend by first-time course buyers. ROAS divides gross sales by spend. Both require every day entered. Cost per start also requires access observations for every new buyer and at least one verified course answer.</p>
    {markets && (currency === "usd" || markets.length > 0) && (
      <MetaCampaignReport currency={currency} markets={markets} days={data.days}
        unmatched={unknown > 0 || (channels.find(row => row.channel === "meta")?.orders ?? 0) >
          markets.reduce((sum, row) => sum + row.orders, 0)}
        parseSpend={spendCents} formatGross={cents => money(cents, currency)} />
    )}
    <details id="founder-region-detail">
      <summary>Sales by study region and course</summary>
      <label>Storefront or study region
        <select value={region} onChange={event => setRegion(event.target.value)}>
          <option value="">All regions</option>
          <option value="CA">Canada · all regions</option>
          <option value="US">United States · all states</option>
          {[...new Set(courses.map(area))].sort().map(place => <option key={place}>{place}</option>)}
        </select>
      </label>
      <p>{money(selected.reduce((sum,row) => sum + row.cents,0),currency)} across {selected.reduce((sum,row) => sum + row.orders,0)} orders. Regions describe the study area selected at checkout. A buyer may live elsewhere.</p>
      {!!selected.length && <div className="founder-scroll" role="region" aria-label="Sales by course" tabIndex={0}>
        <table><thead><tr><th scope="col">Course</th><th scope="col">Region</th><th scope="col">Orders</th><th scope="col">Gross</th></tr></thead>
          <tbody>{selected.map(row => <tr key={row.product + area(row)}><th scope="row">{row.name} <small>{row.product}</small></th>
            <td>{area(row)}</td><td>{row.orders}</td><td>{money(row.cents,currency)}</td></tr>)}</tbody></table>
      </div>}
    </details>
    <h2>Across both storefronts</h2>
    <div className="founder-cards">
      <article><h3>Possible abandonment</h3><strong>{ratio(checkout.unmatched,checkout.matured)}</strong>
        <p>{checkout.unmatched} of {checkout.matured} individual checkouts at least 24 hours old have no matched completion yet. {checkout.missingHash} starts lacked an identifier and were excluded.</p></article>
      <article><h3>Referrals reported by buyers</h3><strong>{referrals.employer} employer · {referrals.colleague} colleague or word of mouth</strong><p>{referrals.answered} of {referrals.eligibleOrders} orders have a recognized survey response. An employer referral does not prove a Teams sale.</p></article>
      <article><h3>Team purchases</h3><strong>{teamOrders.paid} of {teamOrders.created} Flex orders paid</strong>
        <p>{team.invoices} initial plan invoice events. {team.invoices > team.amountUnavailable && <>Known amounts total {money(team.cad,"cad")} and {money(team.usd,"usd")}. </>}{team.amountUnavailable > 0 && <>{team.amountUnavailable} invoice amounts unknown. </>}Excludes recurring charges.</p></article>
      <article><h3>Subscription events</h3><strong>{subscriptions.renewals} renewals · {subscriptions.cancellations} cancellations</strong>
        <p>Of these recorded events, {ratio(subscriptions.renewals, transitions)} were renewals and {ratio(subscriptions.cancellations, transitions)} were cancellations. An event share cannot measure subscriber churn.</p></article>
      <article><h3>Reported exam results</h3>
        <strong>{outcomes.verified.passed} passes · {outcomes.verified.failed} failures verified</strong>
        <p>Unverified reports include {outcomes.learner.passed} passes and {outcomes.learner.failed} failures from learners, plus {outcomes.manager.passed} passes and {outcomes.manager.failed} failures from managers. Latest sitting per learner and course among reports received in this period. {outcomes.noShows} no-shows excluded.</p>
        <button type="button" className="admin-text-action" onClick={onReview}>Review official evidence →</button>
      </article>
    </div>
  </div>;
}
