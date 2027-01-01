import SiteNav from "@/components/SiteNav";
import { signInHref } from "@shared/funnelNavigation";

/** Shown in place of the written cards when they could not be opened. */
export default function WrittenCardsNotice({ locked, onRetry, currentPath }: { locked: boolean; onRetry: () => void; currentPath?: string }) {
  const notice = <div role="alert" style={{ maxWidth: 640, margin: "24px auto", padding: 20, border: "1px solid #D9E3EF", borderRadius: 14, background: "#fff", color: "#102747", fontSize: 16, lineHeight: 1.55 }}>
    <p style={{ margin: 0 }}>{locked
      ? "We could not confirm your course pass for these cards. Sign in with the email you used to buy it, then try again."
      : "The cards could not be loaded. Practice questions, notes and the formula sheet still work."}</p>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14 }}>
      <button type="button" onClick={onRetry} style={{ minHeight: 44, padding: "10px 20px", border: 0, borderRadius: 10, background: "#1757B8", color: "#fff", fontWeight: 700 }}>Try again</button>
      {locked && <a href={signInHref(window.location.pathname)} style={{ display: "inline-flex", alignItems: "center", minHeight: 44, padding: "0 8px", color: "#1757B8", fontWeight: 700 }}>Sign in</a>}
    </div>
  </div>;
  return currentPath ? <div className="learning-redesign" style={{ minHeight: "100vh", background: "var(--echelon-canvas)" }}>
    <SiteNav currentPath={currentPath} /><main style={{ padding: "0 16px" }}>{notice}</main>
  </div> : notice;
}
