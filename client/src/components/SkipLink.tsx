import { useT } from "@/lib/siteLanguage";

const LANDMARK = 'main, [role="main"]';
const MAIN_HEADING = 'h1, [role="heading"][aria-level="1"]';

/**
 * Where a keyboard or screen reader user lands after skipping the menu.
 * The page's main heading comes first because every page puts its menu before
 * it. Pages without one fall back to their main region.
 */
export function skipTarget(root: ParentNode = document): HTMLElement | null {
  const main = root.querySelector<HTMLElement>(LANDMARK);
  return (main ?? root).querySelector<HTMLElement>(MAIN_HEADING) ?? main;
}

/** First stop on every page: jump past the menu to the page itself. */
export default function SkipLink() {
  const tr = useT();
  return (
    <a
      className="skip-link"
      href="#content"
      onClick={event => {
        // The page keeps its own address: other links rely on the #section part.
        event.preventDefault();
        const target = skipTarget();
        if (!target) return;
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
      }}
    >
      {tr("Skip to content", "Aller au contenu")}
    </a>
  );
}
