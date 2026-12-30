import { useState, type MutableRefObject } from "react";
import { SuggestionInvitation } from "@/components/FeatureSuggestion";
import ProductPulse from "@/components/ProductPulse";
import { GOOGLE_REVIEW_URL, markAsReviewed, markReviewPromptShown, shouldShowReviewPrompt } from "@/lib/reviewFunnel";
import { takeSessionPromptTurn, type SessionPrompt } from "@/lib/sessionPrompts";
import { useStudyText } from "@/lib/studyLocale";

/**
 * The one request shown under "Session complete". A finished session used to
 * end with a suggestion box, a survey and a review link all at once.
 * `surveys` is false after a timed session, which only offers the review.
 *
 * `turnOf` belongs to the page and outlives this screen. The results are taken
 * down while the account is rechecked, on every return to the tab, and coming
 * back must not move on to the next request.
 */
export function SessionPrompts({ courseKey, surveys, turnOf }: { courseKey: string; surveys: boolean; turnOf: MutableRefObject<SessionPrompt | null> }) {
  const t = useStudyText();
  const [turn] = useState(() => turnOf.current ??= takeSessionPromptTurn());
  if (turn === "suggestion") return surveys ? <SuggestionInvitation courseKey={courseKey} source="practice" /> : null;
  if (turn === "pulse") return surveys ? <ProductPulse courseKey={courseKey} source="practice" /> : null;
  if (!shouldShowReviewPrompt()) return null;
  return (
    <a
      href={GOOGLE_REVIEW_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => { markReviewPromptShown(); markAsReviewed(); }}
      style={{
        display: "flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 20px",
        borderRadius: 12, background: "#FEF9C3", border: "1.5px solid #FDE047", color: "#713F12",
        fontSize: 14, fontWeight: 700, textDecoration: "none", marginBottom: 12, fontFamily: "inherit",
        width: "100%", boxSizing: "border-box",
      }}
    >
      <span style={{ fontSize: 18 }} aria-hidden="true">⭐</span>
      {t("practice.shareGoogle")}
    </a>
  );
}
