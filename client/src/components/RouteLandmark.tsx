import { useLayoutEffect, useRef, type ReactNode } from "react";

const landmark = 'main, [role="main"]';

/** Keep the page's own landmark, falling back to the shell for older routes. */
export default function RouteLandmark({ children }: { children: ReactNode }) {
  const shell = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = shell.current!;
    let pageMain = root.querySelector(landmark);
    if (!pageMain) root.setAttribute("role", "main");

    // Lazy pages and access gates can change independently of the URL.
    // Never rescan the page for ordinary quiz, timer or animation updates.
    const observer = new MutationObserver(records => {
      if (pageMain) {
        if (root.contains(pageMain)) return;
        pageMain = root.querySelector(landmark);
        if (!pageMain) root.setAttribute("role", "main");
        return;
      }
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          const candidate = node.matches(landmark) ? node : node.querySelector(landmark);
          if (candidate && root.contains(candidate)) {
            pageMain = candidate;
            root.removeAttribute("role");
            return;
          }
        }
      }
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  return <div ref={shell}>{children}</div>;
}
