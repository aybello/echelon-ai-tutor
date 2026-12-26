import { ArrowRight, CalendarClock, Layers3, Ticket, Trash2 } from "lucide-react";
import { useState } from "react";
import { getCourseByKey } from "@shared/courseRegistry";
import { US_FLEX_MAX_LINES, US_FLEX_MAX_PER_COURSE, type UsFlexLine, type UsFlexPrice } from "@shared/usFlex";
import { getUsTeamBasePriceUsdCents, US_TEAM_SIX_MONTH_ALL_ACCESS_CENTS, type TeamStreamTier } from "@shared/teamPricing";
import { teamStateOptions } from "@/lib/usTeamCoverage";
import { TeamPlanCard } from "./TeamPlanCard";
import { StateSelect, usd } from "./TeamPlanControls";
import { USTeamCredentialNotes } from "./USTeamCredentialNotes";

export type UsPlan = "annual" | "six-month" | "flex";
export type USOffer = {
  tiers: TeamStreamTier[]; manager: string | null; sixMonth?: boolean; flex?: UsFlexPrice[];
};

export function USPlanOptions({ plan, change, offer, busy }: {
  plan: UsPlan | undefined; change: (key: UsPlan) => void; offer: USOffer; busy: boolean;
}) {
  const single = offer.tiers.find(key => key !== "all-access");
  const all = offer.tiers.includes("all-access");
  const flex = offer.flex ?? [];
  return <div className="teams-plan-grid us-plan-choice">
    {!!flex.length && <TeamPlanCard aria-pressed={plan === "flex"} disabled={busy} onClick={() => change("flex")}>
      <span className="teams-plan-title"><Ticket aria-hidden="true" />Teams Flex</span>
      <span className="teams-plan-price">From <strong>{usd(Math.min(...flex.map(p => p.unitCents)))}</strong> / pass</span>
      <span className="teams-plan-description">Mix exams on one invoice. Each pass covers one operator and one course.</span>
      <span className="teams-plan-detail">6 months from activation · 2+ passes</span>
      <span className="teams-plan-renewal">One payment · no automatic renewal</span>
      <span className="teams-plan-action">Pick courses <ArrowRight aria-hidden="true" /></span>
    </TeamPlanCard>}
    {offer.sixMonth && all && <TeamPlanCard aria-pressed={plan === "six-month"} disabled={busy} onClick={() => change("six-month")}>
      <span className="teams-plan-title"><CalendarClock aria-hidden="true" />Teams 6-Month</span>
      <span className="teams-plan-price"><strong>{usd(US_TEAM_SIX_MONTH_ALL_ACCESS_CENTS)}</strong> / operator</span>
      <span className="teams-plan-description">Give your crew all four streams for an upcoming exam season.</span>
      <span className="teams-plan-detail">All Streams · 2+ operators</span>
      <span className="teams-plan-renewal">Renews every 6 months until canceled</span>
      <span className="teams-plan-action">Set up six months <ArrowRight aria-hidden="true" /></span>
    </TeamPlanCard>}
    {!!offer.tiers.length && <TeamPlanCard aria-pressed={plan === "annual"} disabled={busy} onClick={() => change("annual")}>
      <span className="teams-plan-title"><Layers3 aria-hidden="true" />Teams Annual</span>
      <span className="teams-plan-price teams-annual-prices">
        {single && <span>Single stream<strong>{usd(getUsTeamBasePriceUsdCents(single))}</strong></span>}
        {all && <span>All Streams<strong>{usd(getUsTeamBasePriceUsdCents("all-access"))}</strong></span>}
      </span>
      <span className="teams-plan-description">Cover a year of training across the grades your operators need.</span>
      <span className="teams-plan-detail">12 months · 2+ operators</span>
      <span className="teams-plan-renewal">Renews yearly until canceled</span>
      <span className="teams-plan-action">Choose annual <ArrowRight aria-hidden="true" /></span>
    </TeamPlanCard>}
  </div>;
}

export function USFlexBasket({ code, setCode, lines, update, prices, disabled }: {
  code: string; setCode: (code: string) => void; lines: UsFlexLine[]; update: (items: UsFlexLine[]) => void;
  prices: UsFlexPrice[]; disabled: boolean;
}) {
  const [search, setSearch] = useState("");
  const [pick, setPick] = useState("");
  const local = code ? teamStateOptions(code, "all-access") : null;
  const options = prices.flatMap(price => {
    const key = price.courseKey;
    const name = local?.get(key) ?? getCourseByKey(key)?.displayName;
    if (!name || (local && !local.has(key)) || lines.some(line => line.courseKey === key) ||
        !name.toLowerCase().includes(search.trim().toLowerCase())) return [];
    return [{ ...price, name }];
  }).sort((a, b) => a.name.localeCompare(b.name));
  const selection = options.find(o => o.courseKey === pick);
  const count = lines.reduce((n, l) => n + l.quantity, 0);
  return <section className="teams-config-panel" aria-labelledby="us-plan-heading">
    <h2 id="us-plan-heading">Build your Flex order</h2>
    <p>Pick courses now and invite operators after payment. Each pass costs 20% less than the individual US course price.</p>
    <StateSelect code={code} label="Find courses by state" onChange={value => { setCode(value); setSearch(""); setPick(""); }} disabled={disabled} />
    <div className="teams-config-row">
      <label htmlFor="flex-search">Search courses</label>
      <input id="flex-search" type="search" placeholder="Course or grade" disabled={disabled} value={search} onChange={e => { setSearch(e.target.value); setPick(""); }} />
      <label htmlFor="flex-pick">Course and price per pass</label>
      <select disabled={disabled || !options.length} id="flex-pick" value={selection?.courseKey ?? ""} onChange={e => setPick(e.target.value)}>
        <option value="">{options.length ? "Choose a course" : "No more matches. Change the filters."}</option>
        {options.map(o => <option key={o.courseKey} value={o.courseKey}>{o.name} · {usd(o.unitCents)}</option>)}
      </select>
      <button className="us-flex-add" type="button" disabled={disabled || !selection || lines.length >= US_FLEX_MAX_LINES || count >= 500}
        onClick={() => { if (selection) { update([...lines, { courseKey: selection.courseKey, quantity: 1 }]); setPick(""); setSearch(""); } }}>
        Add course
      </button>
      <small>Changing the state keeps your selections. A shared pass can cover more than one state. Order 2–500 passes across up to 20 courses.</small>
    </div>
    {lines.map(({ courseKey, quantity }, index) => {
      const label = getCourseByKey(courseKey)?.displayName ?? courseKey;
      const price = prices.find(p => p.courseKey === courseKey);
      return <div className="us-flex-line" key={courseKey}>
        <label htmlFor={"us-flex-" + index}>{label}<small>{price ? usd(price.unitCents) + " per pass" : "Unavailable. Remove to continue."}</small></label>
        <input aria-label={"Passes for " + label} id={"us-flex-" + index} type="number" inputMode="numeric" required disabled={disabled}
          min={1} max={US_FLEX_MAX_PER_COURSE} step={1} value={Number.isNaN(quantity) ? "" : quantity}
          onChange={e => update(lines.map((row, i) => i === index ? { courseKey, quantity: e.target.valueAsNumber } : row))} />
        <button type="button" aria-label={"Remove " + label} disabled={disabled} onClick={() => update(lines.filter(l => l.courseKey !== courseKey))}><Trash2 size={17} /></button>
      </div>;
    })}
    {lines.length > 0 && <small>Up to 100 passes per course. Check your existing subscriptions before buying overlapping coverage.</small>}
    <USTeamCredentialNotes code={code} tier="all-access" />
  </section>;
}
