import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, ChevronDown, FileCheck2, Gamepad2, Gauge, GraduationCap, NotebookTabs, Sigma, Sparkles } from "lucide-react";
import "./CourseToolbar.css";

const tabIcons = {
  practice: BookOpen,
  plan: NotebookTabs,
  case: FileCheck2,
  equipment: Gauge,
  mock: FileCheck2,
  flashcards: GraduationCap,
  games: Gamepad2,
  notes: NotebookTabs,
  formulas: Sigma,
  tutor: Sparkles,
  progress: Gauge,
};

type ToolKind = keyof typeof tabIcons;
type Tool = { kind: ToolKind; label: string } & (
  | { href: string }
  | { value: string; accessibleName: string; select: () => void }
);

export type ToolbarIdentity = {
  title?: string;
  region: string;
  name?: string;
  mark: ReactNode;
  links?: ReactNode;
};

/** One study bar for routed tools and tools that switch within a signed session. */
export function CourseToolbar({ title, region, name, mark, links, inert, desktopLabel, mobileLabel,
  moreLabel = "More", moreToolsLabel = "More study tools", tabs, primary, secondary, active, locationKey, className = "" }:
  ToolbarIdentity & {
    desktopLabel: string; mobileLabel: string; moreLabel?: string; moreToolsLabel?: string;
    tabs: readonly Tool[]; primary: readonly Tool[]; secondary: readonly Tool[];
    active?: ToolKind | null; locationKey: string; inert?: boolean; className?: string;
  }) {
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const toolsContainer = useRef<HTMLDivElement>(null);
  const toolsTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => { setMobileToolsOpen(false); }, [locationKey, inert]);

  useEffect(() => {
    if (!mobileToolsOpen) return;
    const dismiss = (event: Event) => {
      if (!toolsContainer.current?.contains(event.target as Node)) setMobileToolsOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [mobileToolsOpen]);

  function tool(tab: Tool, layout: string) {
    const Icon = tabIcons[tab.kind];
    const selected = active === tab.kind;
    const props = {
      className: layout + (selected ? " is-active" : ""),
      "aria-current": selected ? "page" as const : undefined,
      "data-tool": tab.kind,
    };
    const content = <><Icon size={18} aria-hidden="true" /><span>{tab.label}</span></>;
    if ("href" in tab) return <a key={tab.kind} href={tab.href} {...props}>{content}</a>;
    return <button key={tab.kind} type="button" {...props} value={tab.value} aria-label={tab.accessibleName}
      aria-pressed={selected} onClick={() => {
        if (mobileToolsOpen) {
          setMobileToolsOpen(false);
          toolsTrigger.current?.focus();
        }
        tab.select();
      }}>{content}</button>;
  }

  return <div className={["echelon-course-bar", className].filter(Boolean).join(" ")} inert={inert}>
    <div className="echelon-course-identity" title={title}>
      <div className="echelon-course-mark">{mark}</div>
      <div className="echelon-course-copy">
        <small>{region}</small>
        <span>{name}</span>
      </div>
    </div>
    <nav className="echelon-course-tabs echelon-course-tabs-desktop" aria-label={desktopLabel}>
      {tabs.map(tab => tool(tab, "echelon-course-tab"))}
    </nav>
    {links && <div className="echelon-course-links">{links}</div>}
    <nav className="echelon-course-tabs-mobile" aria-label={mobileLabel}>
      {primary.map(tab => tool(tab, "echelon-mobile-course-tab"))}
      {(secondary.length > 0 || links) && (
        <div className="echelon-mobile-tools" ref={toolsContainer} onKeyDown={event => {
          if (event.key === "Escape" && mobileToolsOpen) {
            setMobileToolsOpen(false);
            toolsTrigger.current?.focus();
          }
        }}>
          <button type="button"
            className={`echelon-mobile-course-tab echelon-mobile-tools-trigger${secondary.some(tab => tab.kind === active) ? " is-active" : ""}`}
            onClick={() => setMobileToolsOpen(open => !open)} ref={toolsTrigger}
            aria-expanded={mobileToolsOpen} aria-label={moreToolsLabel}>
            <ChevronDown size={18} aria-hidden="true" />
            <span>{moreLabel}</span>
          </button>
          {mobileToolsOpen && <div className="echelon-mobile-tools-menu">
            {secondary.map(tab => tool(tab, "echelon-mobile-tool-link"))}
            {links}
          </div>}
        </div>
      )}
    </nav>
  </div>;
}
