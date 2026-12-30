import { useT } from "@/lib/siteLanguage";

const MAIN_HEADING = 'h1, [role="heading"][aria-level="1"]';
const DIALOG = 'dialog[open], [role="dialog"], [role="alertdialog"]';
const LANDMARK = 'main, [role="main"]';

/** On screen and usable. A paid course keeps an inert preview of itself behind the paywall. */
function reachable(element: HTMLElement): boolean {
  if (element.closest('[inert], [aria-hidden="true"]') || !element.getClientRects().length) return false;
  return getComputedStyle(element).visibility !== "hidden";
}

/**
 * Where a keyboard or screen reader user lands after skipping the menu.
 *
 * The page's main heading, wherever it sits: some pages put it, and the choices
 * under it, ahead of their main region. A dialog that has taken over the page
 * comes first, and one that stands in for the page (the paywall) comes when no
 * heading can be reached. The main region is the last resort.
 */
export function skipTarget(root: ParentNode = document): HTMLElement | null {
  const first = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector)).find(reachable);
  return first(':is(dialog[open], [role="dialog"], [role="alertdialog"])[aria-modal="true"]')
    ?? first(MAIN_HEADING) ?? first(DIALOG) ?? first(LANDMARK) ?? null;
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
