import type { ReactNode } from "react";
import TeamsWaterworks from "@/components/TeamsWaterworks";

/**
 * The opening of the Canadian and US team pages. The heading breaks after its
 * first line, which sets the two colours. Styles live under `.teams-redesign`.
 */
export default function TeamsHero({ eyebrow, heading, intro, actions, children }: {
  eyebrow: string;
  heading: string;
  intro: string;
  actions: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="teams-redesign__hero">
      <div className="teams-hero-inner">
        <div className="teams-hero-copy">
          <div className="teams-hero-eyebrow">{eyebrow}</div>
          <h1>{heading}</h1>
          <p className="teams-hero-intro">{intro}</p>
          <div className="teams-hero-actions">{actions}</div>
          {children}
        </div>
        <TeamsWaterworks />
      </div>
    </section>
  );
}
