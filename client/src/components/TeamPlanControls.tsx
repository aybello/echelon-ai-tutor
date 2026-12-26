import { useId, useRef } from "react";
import { ArrowRight, BookOpen, Layers3 } from "lucide-react";
import { US_STATE_NAMES, usStateIdentity } from "@shared/usStateNames";
import { getUsTeamBasePriceUsdCents, type TeamStreamTier } from "@shared/teamPricing";
import { TeamPlanCard, TeamQuantityPresets } from "./TeamPlanCard";

export const usd = (cents: number) => "US$" + (cents / 100).toLocaleString("en-US", {
  minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
});

function uniqueParam(name: string) {
  const values = new URLSearchParams(window.location.search).getAll(name);
  return values.length === 1 ? values[0] : "";
}

export function stateSeed() {
  return usStateIdentity(uniqueParam("state"))?.code ?? "";
}

export function validSeats(value: string, inquiry: boolean) {
  if (inquiry && !value) return true;
  return /^\d+$/.test(value) && Number(value) >= (inquiry ? 1 : 2) && Number(value) <= (inquiry ? 99999 : 500);
}

export function seatSeed(inquiry: boolean) {
  const seats = uniqueParam("seats");
  return seats && validSeats(seats, inquiry) ? String(Number(seats)) : inquiry ? "" : "2";
}

export function CoverageCards({ all, singleAvailable, allAvailable, onChoose, singleTier, priced, disabled }: {
  all: boolean | undefined;
  singleAvailable: boolean;
  allAvailable: boolean;
  onChoose: (all: boolean) => void;
  singleTier?: TeamStreamTier;
  priced?: boolean;
  disabled?: boolean;
}) {
  const grid = useRef<HTMLDivElement>(null);
  function choose(value: boolean) {
    onChoose(value);
    const panel = grid.current?.closest(".us-team-plan")?.querySelector<HTMLElement>(".teams-workspace");
    panel?.focus({ preventScroll: true });
    panel?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  return <div className="teams-plan-grid" ref={grid}>
    {singleAvailable && <TeamPlanCard aria-pressed={all === false} disabled={disabled} onClick={() => choose(false)}>
      <span className="teams-plan-title"><BookOpen aria-hidden="true" />Single stream</span>
      {priced && singleTier && <span className="teams-plan-price"><strong>{usd(getUsTeamBasePriceUsdCents(singleTier))}</strong> / operator annually</span>}
      <span className="teams-plan-description">Prepare a crew for different exam grades in one area of work.</span>
      <span className="teams-plan-detail">One certification stream for your team</span>
      {priced && <span className="teams-plan-renewal">Renews annually until canceled</span>}
      <span className="teams-plan-action">Choose a stream <ArrowRight aria-hidden="true" /></span>
    </TeamPlanCard>}
    {allAvailable && <TeamPlanCard aria-pressed={all === true} disabled={disabled} onClick={() => choose(true)}>
      <span className="teams-plan-title"><Layers3 aria-hidden="true" />All Streams</span>
      {priced && <span className="teams-plan-price"><strong>{usd(getUsTeamBasePriceUsdCents("all-access"))}</strong> / operator annually</span>}
      <span className="teams-plan-description">Train operators across water treatment, distribution, wastewater treatment and collection.</span>
      <span className="teams-plan-detail">All four streams in one plan</span>
      {priced && <span className="teams-plan-renewal">Renews annually until canceled</span>}
      <span className="teams-plan-action">Explore all four <ArrowRight aria-hidden="true" /></span>
    </TeamPlanCard>}
  </div>;
}

export function StateSelect({ code, label, onChange, disabled }: {
  code: string; label: string; onChange: (code: string) => void; disabled?: boolean;
}) {
  const id = useId();
  return <div className="teams-config-row">
    <label htmlFor={id}>{label}</label>
    <select id={id} value={code} disabled={disabled} onChange={e => onChange(e.target.value)}>
      <option value="">All states</option>
      {US_STATE_NAMES.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
    </select>
  </div>;
}

export function OperatorCount({ value, onChange, inquiry = false, disabled }: {
  value: string; onChange: (value: string) => void; inquiry?: boolean; disabled?: boolean;
}) {
  const id = useId();
  const valid = validSeats(value, inquiry);
  return <div className="teams-config-row">
    <label htmlFor={id}>{inquiry ? "Number of operators (optional)" : "Named operators"}</label>
    <div className="teams-quantities">
      <input id={id} type="number" inputMode="numeric" min={inquiry ? 1 : 2} max={inquiry ? 99999 : 500}
        required={!inquiry} disabled={disabled} aria-invalid={!valid} aria-describedby={id + "-hint"}
        value={value} onChange={e => onChange(e.target.value)} />
      <TeamQuantityPresets label="Common team sizes" values={[2, 5, 10, 25, 50]}
        disabled={disabled} selected={valid ? Number(value) : undefined} onChange={onChange} />
    </div>
    <small id={id + "-hint"} role={valid ? undefined : "alert"}>
      {inquiry ? valid ? "An estimate is fine. Leave this blank if you’re still planning." : "Enter 1 to 99,999 operators or leave the field blank."
        : "Enter 2 to 500 operators. Volume discounts start with the 10th operator."}
    </small>
  </div>;
}
