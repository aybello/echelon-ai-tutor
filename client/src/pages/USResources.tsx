import { Link, useSearch } from "wouter";
import USPageLayout, { USHero } from "@/components/USPageLayout";
import TrainingShowcase from "@/components/TrainingShowcase";
import { usePageMeta } from "@/hooks/usePageMeta";
import { regionalDiscoverySearch, US_DOCUMENTS } from "@shared/sitePolicy";
import { usStateIdentity } from "@shared/usStateNames";

export default function USResources() {
  usePageMeta({ ...US_DOCUMENTS.resources, path: "/us/resources" });
  const context = regionalDiscoverySearch("/us/resources", useSearch());
  const state = usStateIdentity(new URLSearchParams(context).get("state"));
  const stream = new URLSearchParams(context).get("stream");
  return <USPageLayout><main>
    <USHero title="Build your understanding."><p className="us-lead">Study a process, work through a calculation, or check what your state requires.</p></USHero>
    <section className="us-main" aria-label="Study resources">
      <div className="us-card-grid us-tools">
        <section className="us-card"><h2>Study a process</h2><p>Explore the equipment and treatment steps behind the questions.</p><div className="us-actions"><Link className="us-text-link" href={`/guides?country=US${context ? "&" + context.slice(1) : ""}`}>Technical guides</Link><Link className="us-text-link" href="/equipment-lab">Equipment Lab</Link></div></section>
        <section className="us-card"><h2>Check a calculation</h2><p>Review the formula library. For exam-specific units and permitted references, check the evidence on your state page.</p><div className="us-actions"><Link className="us-text-link" href={`/us/formulas${context}`}>Formula library</Link><Link className="us-text-link" href={state ? `/us/states/${state.slug}${stream ? `?stream=${stream}` : ""}` : "/us/states"}>State formula and exam references</Link></div></section>
        <section className="us-card"><h2>Verify your exam</h2><p>State authorities control eligibility, exam versions, local grades and allowed references.</p><Link className="us-text-link" href={`/us/states${context}`}>Find your state</Link></section>
        <section className="us-card"><h2>Keep learning</h2><p>Our continuing-education lessons are noncredit learning. Completion certificates do not mean state CEU approval or an award of contact hours.</p><Link className="us-text-link" href="/continuing-education">Explore noncredit lessons</Link></section>
      </div>
      <p style={{ maxWidth: "none", marginTop: 24, color: "#43556B", fontSize: ".94rem" }}>These walkthroughs use Canadian facilities as learning examples, not US plant operating guidance. <a id="contact" className="us-text-link" href="mailto:abello@echeloninstitute.ca?subject=US%20training%20enquiry">Discuss training resources</a></p>
    </section><TrainingShowcase />
  </main></USPageLayout>;
}
