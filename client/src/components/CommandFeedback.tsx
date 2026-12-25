import { useId, useState } from "react";
import { CheckCircle2, ChevronDown, ExternalLink, Mail, MessageSquare, Star } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { GOOGLE_REVIEW_URL, markAsReviewed, markReviewPromptShown } from "@/lib/reviewFunnel";

interface PanelProps {
  scenarioId: string;
  guestId: string;
  isCurrent?: () => boolean;
}

export function FeedbackPanel({ scenarioId, guestId, isCurrent }: PanelProps) {
  const id = useId();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const feedback = trpc.incidentCommand.submitFeedback.useMutation();

  // Like the quiz feedback form, keep rating, private submission and a public review separate.
  return (
    <details className="ec-card ec-review-panel">
      <summary>
        <MessageSquare size={18} aria-hidden />Rate this scenario<ChevronDown size={17} aria-hidden />
      </summary>
      {feedback.isSuccess ? (
        <p role="status"><CheckCircle2 size={18} aria-hidden />Thank you. Your feedback was saved privately.</p>
      ) : (
        <form onSubmit={event => {
          event.preventDefault();
          if (isCurrent?.() === false || !rating || feedback.isPending) return;
          feedback.mutate({ scenarioId, rating, comment: comment.trim() || undefined, guestId });
        }}>
          <fieldset disabled={feedback.isPending}>
            <legend>How helpful was this scenario?</legend>
            <div className="ec-review-stars">
              {[1, 2, 3, 4, 5].map(star => (
                <label key={star}>
                  <input type="radio" name={id} value={star} checked={rating === star}
                    onChange={() => setRating(star)} aria-label={`${star} star${star === 1 ? "" : "s"}`} />
                  <Star aria-hidden size={25} fill={star <= rating ? "currentColor" : "none"} />
                </label>
              ))}
            </div>
          </fieldset>
          <label htmlFor={id}>Comment (optional)</label>
          <textarea id={id} rows={3} maxLength={2000} value={comment}
            disabled={feedback.isPending} onChange={event => setComment(event.target.value)} />
          {feedback.isError && <p role="alert">We couldn’t save your feedback. Please try again.</p>}
          <button type="submit" className="ec-button" disabled={!rating || feedback.isPending}>
            {feedback.isPending ? "Sending…" : "Send private feedback"}
          </button>
        </form>
      )}
      <a className="ec-review-link" href={GOOGLE_REVIEW_URL} target="_blank" rel="noopener noreferrer"
        onClick={() => { markReviewPromptShown(); markAsReviewed(); }}>
        Write a public Google review <ExternalLink size={15} aria-hidden />
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    </details>
  );
}

const subscriptionKey = "echelon_command_subscribed";

export function EmailCapturePanel({ scenarioId, guestId, isCurrent }: PanelProps) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [alreadySubscribed] = useState(() => {
    try { return localStorage.getItem(subscriptionKey) === "true"; }
    catch { return false; }
  });
  const capture = trpc.incidentCommand.captureEmail.useMutation({
    onSuccess: () => {
      if (isCurrent?.() === false) return;
      try { localStorage.setItem(subscriptionKey, "true"); }
      catch { /* Stored by the server even if this browser blocks storage. */ }
    },
  });

  if (alreadySubscribed) return null;
  return (
    <details className="ec-card ec-review-panel">
      <summary>
        <Mail size={18} aria-hidden />New scenario alerts<ChevronDown size={17} aria-hidden />
      </summary>
      {capture.isSuccess ? (
        <p role="status"><CheckCircle2 size={18} aria-hidden />You’re on the list for new scenarios.</p>
      ) : (
        <form onSubmit={event => {
          event.preventDefault();
          if (isCurrent?.() === false || !email.trim() || capture.isPending) return;
          capture.mutate({ email: email.trim(), scenarioId, guestId });
        }}>
          <p>Get an email when Echelon adds a new incident to practise.</p>
          <label htmlFor={id}>Email address</label>
          <input id={id} type="email" autoComplete="email" value={email} required
            disabled={capture.isPending} onChange={event => setEmail(event.target.value)} />
          {capture.isError && <p role="alert">We couldn’t save your email. Please try again.</p>}
          <button type="submit" className="ec-button" disabled={capture.isPending || !email.trim()}>
            {capture.isPending ? "Saving…" : "Notify me"}
          </button>
        </form>
      )}
    </details>
  );
}
