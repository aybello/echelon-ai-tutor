import { USTeamBenefits, USTeamPlanner } from "@/components/USTeamPlanner";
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
  const open = !!offer?.tiers?.length;
  return <USPageLayout><main>
    <TeamsTitle
      heading={"Training built\naround your team."}
      intro="Prepare operators for different grades and certification exams. Assign courses by name and follow everyone’s progress from one manager dashboard."
      action={open ? { label: "Build your plan", href: "#team-order" } : { label: "Explore team training", href: "#coverage" }}
    />
    <USTeamBenefits />
    {open ? <>
      <USTeamOrder key={offer.manager ?? "guest"} offer={offer} />
      <section id="contact" className="us-main"><h2>Planning training for a utility?</h2>
        <p>Send us your states, operator grades and training goals. We can help check course fit before you buy.</p>
        <a className="us-text-link" href="mailto:abello@echeloninstitute.ca?subject=US%20team%20training">Contact Echelon about your team</a>
      </section>
    </> : <USTeamPlanner />}
    <TrainingShowcase />
  </main></USPageLayout>;
}
