import { useId, useState } from "react";
import { canadianMetaLink, canadianMetaLinks, usMetaLink, usMetaMarkets } from "@shared/metaCampaigns";
import type { readFounderReport } from "../../../../server/founderMetrics";
import "./MetaCampaignReport.css";

type Report = Awaited<ReturnType<typeof readFounderReport>>;
type Props = {
  currency: "cad" | "usd";
  markets: NonNullable<Report["metaMarkets" | "usMetaMarkets"]>;
  days: Report["days"];
  unmatched: boolean;
  parseSpend: (value: string) => number | null;
  formatGross: (cents: number) => string;
};

const counts = [
  ["visitors", "Visitors"],
  ["practiceStarts", "Practice starts"],
  ["signups", "Preview signups"],
  ["orders", "Orders"],
  ["newCustomers", "New buyers"],
] as const;

function CampaignLink({ us }: { us: boolean }) {
  const targets = us ? usMetaMarkets : canadianMetaLinks;
  const country = us ? "US" : "Canadian";
  const [target, setTarget] = useState<string>(targets[0].id);
  const link = us ? usMetaLink(target) : canadianMetaLink(target);
  const instructions = useId();
  return <details className="meta-link-builder">
    <summary>Prepare a {country} ad link</summary>
    <p id={instructions}>Choose the target market, then select and copy the link. Check course availability before running an ad.</p>
    <div>
      <label>Target market
        <select value={target} onChange={event => setTarget(event.currentTarget.value)}>
          {targets.map(market => <option key={market.id} value={market.id}>{market.name}</option>)}
        </select>
      </label>
      {link ? <label>Tagged {country} link
        <textarea readOnly value={link} rows={3} spellCheck={false} aria-describedby={instructions}
          onFocus={event => event.currentTarget.select()} onClick={event => event.currentTarget.select()} />
      </label> : <p role="alert">Select a supported market to generate a link.</p>}
    </div>
  </details>;
}

export function MetaCampaignReport(props: Props) {
  const heading = useId();
  const { currency, markets, days } = props;
  const us = currency === "usd";
  return <section className="meta-markets">
    <h2 id={heading}>Meta ads by {us ? "US" : "Canadian"} market</h2>
    {us && markets.length === 0 && <p>No tagged US activity for {days[0]} through {days.at(-1)} UTC.
      Markets appear here once they have recorded activity.</p>}
    <CampaignLink key={currency} us={us} />
    {markets.length > 0 && <MarketComparison key={currency + days.join(",")} {...props} heading={heading} />}
  </section>;
}

function MarketComparison({ currency, markets, days, unmatched, parseSpend, formatGross, heading }: Props & { heading: string }) {
  const [spend, setSpend] = useState<Record<string, string>>({});
  const code = currency.toUpperCase();
  const help = useId();
  const error = useId();
  const rows = markets.map(market => ({ ...market, cents: parseSpend(spend[market.id] ?? "") }));

  return <>
    <p>Visitors count distinct browsers arriving from tagged links. Practice starts count distinct browsers
      that submitted a course quiz answer. Preview signups count new email addresses saved for a study plan.
      {currency === "usd" && " Free study guide exercises are excluded."}</p>
    <p>Orders include matched individual {code} purchases. New buyers made their first eligible purchase in this period.
      The last tagged visit in the same tab determines credit. Each link identifies its target market. Visitors may live elsewhere.
      Missing tags and opt-outs can leave sales unmatched. Echelon does not send these events to Meta.
      Returns use matched sales only. A dash means the return is unknown.</p>
    <p id={help}>To compare ROAS, enter each market’s total spend for the complete UTC days from {days[0]} through {days.at(-1)}.{" "}
      {currency === "usd" && "Enter spend in USD, converting any CAD charges first. "}
      <strong>These amounts are optional and never saved.</strong></p>
    <div className="founder-scroll" role="region" aria-labelledby={heading} tabIndex={0}>
      <table aria-labelledby={heading}>
        <thead><tr>
          <th scope="col">Market</th>
          {counts.map(([key, label]) => <th key={key} scope="col">{label}</th>)}
          <th scope="col">Gross</th>
          <th scope="col">Spend ({code})</th>
          <th scope="col">ROAS</th>
        </tr></thead>
        <tbody>{rows.map(row => {
          const invalid = Number.isNaN(row.cents);
          return <tr key={row.id}>
            <th scope="row">{row.name}</th>
            {counts.map(([key, label]) => <td key={key}>
              <span aria-hidden="true">{label}</span>{row[key].toLocaleString("en-CA")}
            </td>)}
            <td><span aria-hidden="true">Gross</span>{formatGross(row.revenueCents)}</td>
            <td>
              <span aria-hidden="true">Spend ({code})</span>
              <input inputMode="decimal" autoComplete="off" placeholder="Optional"
                aria-label={row.name + " spend in " + code} aria-invalid={invalid}
                aria-describedby={invalid ? error : help} value={spend[row.id] ?? ""}
                onChange={event => setSpend({ ...spend, [row.id]: event.currentTarget.value })} />
            </td>
            <td><span aria-hidden="true">ROAS</span>
              <output aria-label={row.name + " ROAS"}>
                {row.cents !== null && row.cents > 0 && (row.orders > 0 || (!unmatched && row.visitors > 0))
                  ? (row.revenueCents / row.cents).toFixed(2) + "×" : "—"}
              </output>
            </td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {rows.some(row => Number.isNaN(row.cents)) && (
      <p id={error} role="alert">Enter an amount from zero to ten million with up to two decimal places. Leave out commas and currency symbols.</p>
    )}
  </>;
}
