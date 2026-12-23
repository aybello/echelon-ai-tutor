import { trpc } from "@/lib/trpc";
import { USTeamOrder } from "@/components/USTeamOrder";
import { Link } from "wouter";
import { ArrowDown, ArrowRight } from "lucide-react";
import TeamsHero from "@/components/TeamsHero";
import TrustedOrganizations from "@/components/TrustedOrganizations";
import USPageLayout from "@/components/USPageLayout";
import TrainingShowcase from "@/components/TrainingShowcase";
import { usePageMeta } from "@/hooks/usePageMeta";
import { US_DOCUMENTS } from "@shared/sitePolicy";

function TeamsTitle({ heading, intro, action }: { heading: string; intro: string; action: { label: string; href: string } }) {
  return <div className="teams-redesign teams-redesign--public">
    <TeamsHero eyebrow="Echelon for Teams" heading={heading} intro={intro} actions={<>
      <a href={action.href}>{action.label} {action.href.startsWith("#") ? <ArrowDown size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}</a>
      <Link className="us-text-link" href="/team/login">Manager sign-in</Link>
    </>} />
    <TrustedOrganizations />
  </div>;
}

export default function USTeams() {
  usePageMeta({ ...US_DOCUMENTS.teams, path: "/us/teams" });
  const { data: offer } = trpc.usTeam.offer.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  if (offer?.tiers?.length) return <USPageLayout><main>
    <TeamsTitle
      heading={"One plan\nfor your operators."}
      intro="Choose a certification stream, assign courses by name and follow each operator’s progress from one manager dashboard."
      action={{ label: "Build your plan", href: "#team-order" }}
    />
    <USTeamOrder key={offer.manager ?? "guest"} offer={offer} />
    <section id="contact" className="us-main"><h2>Planning training for a utility?</h2>
      <p>Send us your states, operator grades and training goals. We can help check course fit before you buy.</p>
      <a className="us-text-link" href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training">Contact Echelon about your team</a>
    </section>
    <TrainingShowcase />
  </main></USPageLayout>;
  return <USPageLayout><main>
    <TeamsTitle
      heading={"Training built\naround your team."}
      intro="Tell us what your operators need to learn. We can discuss exam preparation and custom equipment or process walkthroughs."
      action={{ label: "Discuss your training needs", href: "mailto:abello@echeloninstitute.ca?subject=US%20team%20training%20enquiry" }}
    />
    <section className="us-main"><div className="us-card-grid us-tools">
      <section className="us-card"><h2>Start with your operators</h2><p>Share your states, certification streams, local grades and operator count. We will confirm course fit and the delivery options before proposing a plan.</p></section>
      <section className="us-card"><h2>Bring the process to life</h2><p>Use equipment explanations and narrated process walkthroughs to support training conversations.</p></section>
      <section className="us-card"><h2>Speak with Echelon</h2><p>US team training is arranged by enquiry. Online US team checkout is not available.</p><Link className="us-text-link" href="/team/login">Existing manager sign-in</Link></section>
    </div>
      <div id="contact" className="us-actions" style={{ marginTop: 24 }}><a className="us-action" href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training%20enquiry">Contact Echelon about your team</a></div>
    </section><TrainingShowcase />
  </main></USPageLayout>;
}
