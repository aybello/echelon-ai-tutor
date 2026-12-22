import { trpc } from "@/lib/trpc";
import { USTeamOrder } from "@/components/USTeamOrder";
import { Link } from "wouter";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import TrainingShowcase from "@/components/TrainingShowcase";
import { usePageMeta } from "@/hooks/usePageMeta";
import { US_DOCUMENTS } from "@shared/sitePolicy";

export default function USTeams() {
  usePageMeta({ ...US_DOCUMENTS.teams, path: "/us/teams" });
  const { data: offer } = trpc.usTeam.offer.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  if (offer?.tiers?.length) return <USPageLayout><main>
    <USHero title="One plan for your operators.">
      <p className="us-lead">Choose a certification stream, assign courses by name and follow each operator’s progress from one manager dashboard.</p>
      <div className="us-actions"><a className="us-action" href="#team-order">Build your plan</a>
        <Link className="us-text-link" href="/team/login">Manager sign-in</Link></div>
    </USHero>
    <USTeamOrder key={offer.manager ?? "guest"} offer={offer} />
    <section id="contact" className="us-main"><h2>Planning training for a utility?</h2>
      <p>Send us your states, operator grades and training goals. We can help check course fit before you buy.</p>
      <a className="us-text-link" href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training">Contact Echelon about your team</a>
    </section>
    <TrainingShowcase />
  </main></USPageLayout>;
  return <USPageLayout><main>
    <USHero title="Training built around your team."><p className="us-lead">Tell us what your operators need to learn. We can discuss exam preparation and custom equipment or process walkthroughs.</p><a className="us-action" href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training%20enquiry">Discuss your training needs</a></USHero>
    <section className="us-main"><div className="us-card-grid us-tools">
      <section className="us-card"><h2>Start with your operators</h2><p>Share your states, certification streams, local grades and operator count. We will confirm course fit and the delivery options before proposing a plan.</p></section>
      <section className="us-card"><h2>Bring the process to life</h2><p>Use equipment explanations and narrated process walkthroughs to support training conversations.</p></section>
      <section className="us-card"><h2>Speak with Echelon</h2><p>US team training is arranged by enquiry. Online US team checkout is not available.</p><Link className="us-text-link" href="/team/login">Existing manager sign-in</Link></section>
    </div>
      <div id="contact" className="us-actions" style={{ marginTop: 24 }}><a className="us-action" href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training%20enquiry">Contact Echelon about your team</a></div>
    </section><TrainingShowcase />
  </main></USPageLayout>;
}
