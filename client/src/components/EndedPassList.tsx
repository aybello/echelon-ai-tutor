import { resolvePurchaseGateOffer } from "@shared/checkoutOffer";
import { resolveCourseKey } from "@shared/courseRegistry";
import { buildPricingHref } from "@shared/funnelNavigation";
import { getProductByKey } from "@shared/products";
import { checkoutMarket } from "@/lib/checkoutMarket";
import { passDate, type PassTerm } from "@/lib/passTerms";
import { useT } from "@/lib/siteLanguage";
import "./EndedPassList.css";

/** The course name a learner knows, without the catalogue's "Practice Pass" suffix. */
export function passCourseName(productKey: string): string {
  return resolveCourseKey(productKey)?.displayName
    ?? getProductByKey(productKey)?.name.replace(/ Practice Pass$/, "")
    ?? productKey;
}

/**
 * Passes that have ended, each with the date it ended and the way to renew.
 * A learner whose 12 months are over sees what happened instead of a paywall
 * that treats them as a stranger.
 */
export function EndedPassList({ passes }: { passes: readonly PassTerm[] }) {
  const tr = useT();
  if (!passes.length) return null;
  const french = tr("en", "fr") === "fr";
  return (
    <section className="ended-passes" aria-labelledby="ended-passes-title">
      <h2 id="ended-passes-title">
        {passes.length === 1 ? tr("Your pass has ended", "Votre accès a pris fin") : tr("Passes that have ended", "Accès ayant pris fin")}
      </h2>
      <ul>
        {passes.map(pass => {
          const { us } = checkoutMarket(pass.productKey, "");
          const offer = resolvePurchaseGateOffer({ productKey: pass.productKey, us });
          const ended = passDate(pass.endsAt!, french);
          return (
            <li key={pass.productKey}>
              <div>
                <strong>{passCourseName(pass.productKey)}</strong>
                <p>{tr(`Your access ended on ${ended}.`, `Votre accès a pris fin le ${ended}.`)}</p>
              </div>
              {offer.available ? (
                // A WPI pass is sold in both countries. Say which one, or the US site's
                // renewal opens the Canadian catalogue at a different price.
                <a className="ended-passes-action" href={buildPricingHref(pass.productKey, null, us ? "country=US" : "")}>
                  {tr(`Renew for 12 months · ${offer.priceLabel}`, `Renouveler pour 12 mois · ${offer.priceLabel}`)}
                </a>
              ) : (
                <a className="ended-passes-action is-secondary" href="/pricing">
                  {tr("See current courses", "Voir les cours offerts")}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
