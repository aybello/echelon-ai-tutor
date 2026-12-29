import type { OperatorInventory } from "@shared/operatorInventory";
import type { ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { ArrowRight, ExternalLink, MapPin } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { usFooterLinks } from "@/lib/usFooterLinks";

/**
 * The one design for a province, a state and their course lists. Canadian and
 * US pages both render these parts, so a change here changes both countries.
 */
export function CataloguePage({ path, us, children, inventory }: { path: string; us?: boolean; children: ReactNode; inventory?: OperatorInventory }) {
  const search = useSearch();
  return <>
    {/* The app already wraps every page in <main>. */}
    <div className="public-redesign public-redesign-seo min-h-screen bg-slate-50 text-slate-900">
      <SiteNav currentPath={path} variant="marketing" inventory={inventory} />
      {children}
    </div>
    <SiteFooter currentPath={path} search={search} us={us ? usFooterLinks(path, search, inventory) : undefined} />
  </>;
}

export function Breadcrumbs({ items, dark }: {
  items: Array<{ label: string; href?: string }>;
  dark?: boolean;
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={`flex flex-wrap items-center gap-2 text-sm ${dark ? "text-blue-100" : "text-slate-500"}`}
    >
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="flex items-center gap-2">
          {index > 0 && <span aria-hidden="true">/</span>}
          {item.href ? (
            <Link href={item.href} className={`inline-flex items-center font-medium hover:underline ${dark ? "text-white" : "text-blue-700"}`}>
              {item.label}
            </Link>
          ) : (
            <span>{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

export type HeroAction = { label: string; href: string };

export function RegionHero({ crumbs, name, heading, summary, actions, children }: {
  crumbs: Array<{ label: string; href?: string }>;
  name: string;
  heading: string;
  summary: string;
  /** The first is the main button. */
  actions: HeroAction[];
  children?: ReactNode;
}) {
  return (
    <section data-region-hero className="border-b border-slate-200 bg-gradient-to-br from-slate-950 via-blue-950 to-blue-900 text-white">
      <div className="mx-auto max-w-6xl px-6 py-16 sm:py-20">
        <Breadcrumbs dark items={crumbs} />
        <p className="mt-10 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold">
          <MapPin size={16} aria-hidden="true" /> {name} certification preparation
        </p>
        <h1 className="mt-5 max-w-4xl text-4xl font-black tracking-tight sm:text-5xl">{heading}</h1>
        <p className="mt-5 max-w-3xl text-lg leading-8 text-blue-100">{summary}</p>
        {children}
        <div className="mt-8 flex flex-wrap gap-3">
          {actions.map((action, index) => (
            <a
              key={action.href + action.label}
              href={action.href}
              className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-5 py-3 font-bold ${index === 0 ? "bg-white text-slate-950" : "border border-white/30 text-white"}`}
            >
              {action.label} {index === 0 && <ArrowRight size={17} aria-hidden="true" />}
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}

export function OfficialRequirements({ note, authorities, independentOf }: {
  note: string;
  authorities: Array<{ name: string; url: string }>;
  independentOf: string;
}) {
  return (
    <section className="mx-auto grid max-w-6xl gap-6 px-6 py-12 lg:grid-cols-[1.5fr_1fr]">
      <article className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">Certification context</p>
        <h2 className="mt-2 text-2xl font-bold">Study with the official requirements beside you</h2>
        <p className="mt-4 leading-7 text-slate-600">{note}</p>
        <div className="mt-3 flex flex-col items-start">
          {authorities.map(authority => (
            <a
              key={authority.url}
              href={authority.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 font-semibold text-blue-700 hover:underline"
            >
              Visit {authority.name} <ExternalLink size={16} className="shrink-0" aria-hidden="true" />
            </a>
          ))}
        </div>
      </article>
      <aside className="rounded-2xl border border-amber-200 bg-amber-50 p-7">
        <h2 className="text-lg font-bold text-amber-950">Independent preparation provider</h2>
        <p className="mt-3 text-sm leading-6 text-amber-900">
          Echelon Institute is independent and is not affiliated with or endorsed by {independentOf}. Requirements
          can change; the authority's current documents control.
        </p>
      </aside>
    </section>
  );
}

export function CatalogueHeading({ eyebrow = "Course catalogue", title, children }: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-bold uppercase tracking-[0.14em] text-blue-700">{eyebrow}</p>
      <h2 className="mt-2 text-3xl font-black tracking-tight">{title}</h2>
      {children && <p className="mt-3 leading-7 text-slate-600">{children}</p>}
    </div>
  );
}

/** `tight` sits the grid closer to a heading of its own. */
export function CourseGrid({ children, tight }: { children: ReactNode; tight?: boolean }) {
  return <div className={`${tight ? "mt-4" : "mt-8"} grid gap-5 md:grid-cols-2 xl:grid-cols-3`}>{children}</div>;
}

/** One course in a list: what it is, what it costs and where to read more. */
export function CourseCard({ courseKey, trackLabel, displayName, levelLabel, count, description, price, term, href, linkLabel = "Course details", headingLevel = 3, children }: {
  /** 4 when the card sits under a group heading of its own. */
  headingLevel?: 3 | 4;
  courseKey?: string;
  trackLabel: string;
  displayName: string;
  levelLabel?: string;
  count?: ReactNode;
  description: string;
  price: string;
  term: string;
  href: string;
  linkLabel?: string;
  children?: ReactNode;
}) {
  const Heading = headingLevel === 4 ? "h4" : "h3";
  return (
    <article data-course-key={courseKey} className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-700">{trackLabel}</p>
          <Heading className="mt-2 text-lg font-bold text-slate-950">{displayName}</Heading>
        </div>
        {levelLabel && (
          <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{levelLabel}</span>
        )}
      </div>
      {count && <div className="mt-3 text-sm text-blue-800">{count}</div>}
      <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">{description}</p>
      {children}
      <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <p className="leading-5">
          <strong className="block text-lg text-slate-950">{price}</strong>
          <span className="text-xs text-slate-600">{term}</span>
        </p>
        <a
          href={href}
          aria-label={`${linkLabel} for ${displayName}`}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 font-semibold text-blue-700 hover:underline"
        >
          {linkLabel} <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}

export const COURSE_CARD_DESCRIPTION =
  "Practice, mock exam, explanations, progress tracking, and a free 15-question preview.";
export const COURSE_CARD_TERM = "12 months from successful payment";
