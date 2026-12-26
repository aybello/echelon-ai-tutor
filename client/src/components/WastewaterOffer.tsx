import { useEffect, useRef } from "react";
import { Link } from "wouter";
import { ArrowRight, BookOpen, MapPin } from "lucide-react";
import { formatProductPrice, US_WASTEWATER_PRODUCTS } from "@shared/products";
import { wastewaterPractice, wastewaterPassHref, wastewaterPaths, wastewaterProductKey, type WastewaterPath, type WastewaterStream } from "@shared/wastewaterPaths";
import { wastewaterGuide } from "@/lib/wastewaterGuides";
import UsCoursePurchase from "./UsCoursePurchase";
import "./WastewaterOffer.css";

function localScope(path: WastewaterPath) {
  if (path.code === "NY") return path.stream === "treatment"
    ? "Practice by grade. Grades 1A, 2A and 3A include 110 questions with 10 unscored. Grades 1–4 and 4A have 100 scored questions."
    : "Choose one of NYWEA’s four voluntary collection grades. Practice lift station and sewer decisions, then take a mock with 110 questions including 10 unscored.";
  const guide = wastewaterGuide(path.code, "wastewater-" + path.stream);
  if (!guide) return "Explore voluntary NEWEA regional certification and check which credential your employer accepts.";
  if (guide.status === "future") return "Study collection operations and compare Michigan’s voluntary credential with the pending EGLE program. No future exam coverage is promised.";
  if (guide.status === "unconfirmed") return "Build collection system skills for your work. A separate state collection exam has not been confirmed.";
  return guide.credential + ". " + (guide.status === "voluntary"
    ? "This credential is voluntary. Check acceptance with your employer."
    : "Check the exact grade and requirements with your state before applying.");
}

export default function WastewaterOffer({ stream, state, selected }: {
  stream: WastewaterStream; state?: string; selected: boolean;
}) {
  const key = wastewaterProductKey(stream);
  const product = US_WASTEWATER_PRODUCTS.find(item => item.key === key)!;
  const editions = wastewaterPaths.filter(path => path.stream === stream);
  const edition = editions.find(path => path.code === state);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // Live availability can arrive after the browser's initial fragment jump.
    if ((selected || window.location.hash === "#course-prices") && heading.current) {
      heading.current.focus({ preventScroll: true });
      heading.current.scrollIntoView({ block: "start" });
    }
  }, [selected, key, state]);
  const title = key + "-title";
  const picker = <div className="ww-included-states">
    {editions.map(path => <Link className="us-text-link" key={path.key} href={wastewaterPassHref(stream, path.code)}
      aria-current={edition === path ? "page" : undefined}>{path.state}</Link>)}
  </div>;
  return <article aria-labelledby={title} className="ww-offer" data-wastewater-offer={key}>
    <div>
      <span className="us-kicker"><MapPin size={15} aria-hidden /> {edition?.state ?? "Multi-state"} · Independent study</span>
      <h2 id={title} ref={heading} tabIndex={-1}>{stream === "treatment" ? "Wastewater treatment" : "Wastewater collection"}</h2>
      {edition && <p>{localScope(edition)}</p>}
      <p>{stream === "treatment" ? "Follow the flow from headworks through disinfection. Interpret process data and adjust treatment."
        : "Trace flow through the network. Work through pump faults, sewer inspections and overflow response."}</p>
      <p><strong>One pass covers {editions.length} states.</strong> Each edition includes ten technical chapters and one local chapter. You get {wastewaterPractice.technical} shared practice questions and {wastewaterPractice.local} local questions. Switch states at no extra charge.</p>
      {edition ? <>
        <details><summary>See all {editions.length} included states</summary>{picker}</details>
        <a className="us-text-link" href="#free-study"><BookOpen size={17} aria-hidden /> Try the free guide first</a>
      </> : <><p><strong>Choose your state to review local coverage</strong></p>{picker}</>}
    </div>
    <aside aria-label={product.name}>
      {edition ? <UsCoursePurchase key={edition.key} courseKey={key} stateCode={edition.code} describedBy={title} />
        : <strong>{formatProductPrice(product)} · 12 months · One-time payment</strong>}
      <p>Applicable tax appears at checkout. Independent preparation only. No certification, credit, state endorsement or exact exam match is implied.</p>
    </aside>
  </article>;
}

export function WastewaterPassLink({ stream, state }: { stream: WastewaterStream; state?: string }) {
  const product = US_WASTEWATER_PRODUCTS.find(item => item.key === wastewaterProductKey(stream))!;
  return <Link className="us-text-link" href={wastewaterPassHref(stream, state)}>
    {product.shortName} · {formatProductPrice(product)} <ArrowRight size={16} aria-hidden />
  </Link>;
}
