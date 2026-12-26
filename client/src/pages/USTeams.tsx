import { useEffect } from "react";
import { Link } from "wouter";
import { ArrowDown, ArrowRight } from "lucide-react";
import { USTeamBenefits, USTeamPlanner } from "@/components/USTeamPlanner";
import { USTeamOrder } from "@/components/USTeamOrder";
import TeamsHero from "@/components/TeamsHero";
import TrustedOrganizations from "@/components/TrustedOrganizations";
import USPageLayout from "@/components/USPageLayout";
import TrainingShowcase from "@/components/TrainingShowcase";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import { US_DOCUMENTS } from "@shared/sitePolicy";
import "@/components/USTeamPlanner.css";

export default function USTeams() {
  usePageMeta({ ...US_DOCUMENTS.teams, path: "/us/teams" });
  const query = trpc.usTeam.offer.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const offer = !query.isError && (query.data?.tiers?.length || query.data?.flex?.length) ? query.data : null;

  // Preserve old links even if the available buying path has changed.
  useEffect(() => {
    if (query.isLoading) return;
    const hash = window.location.hash;
    if (hash === "#contact" || hash === "#coverage" || hash === "#team-order") {
      document.getElementById(hash === "#contact" ? "contact" : "team-plans")?.scrollIntoView();
    }
  }, [query.isLoading]);

  return <USPageLayout>
    <div className="teams-redesign teams-redesign--public us-teams">
      <TeamsHero
        eyebrow="Echelon for Teams"
        heading={"Train your crew.\nTrack every operator."}
        intro="Prepare water and wastewater operators for their state exams. Assign courses, track progress and review practice scores in one place."
        actions={<>
          <a href="#team-plans">Compare plans <ArrowDown size={17} aria-hidden="true" /></a>
          <Link className="us-text-link" href="/team/login">Manager sign-in <ArrowRight size={16} aria-hidden="true" /></Link>
        </>}
      >
        <a className="us-team-tour" href="#training-examples">See how operators learn with a plant tour ↓</a>
      </TeamsHero>
      <TrustedOrganizations />
      <main className="teams-redesign__content" id="team-plans">
        {query.isError && <p className="us-team-status" role="status">
          We couldn’t check live pricing. You can still plan your training below.{" "}
          <button type="button" disabled={query.isFetching} onClick={() => void query.refetch()}>Check again</button>
        </p>}
        {query.isLoading ? <p role="status" className="us-team-status">Checking available team plans…</p>
          : offer ? <USTeamOrder key={offer.manager ?? "guest"} offer={offer} /> : <USTeamPlanner />}
        <USTeamBenefits />
        <TrainingShowcase />
      </main>
    </div>
  </USPageLayout>;
}
