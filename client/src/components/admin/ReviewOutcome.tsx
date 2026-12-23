import { useState } from "react";
import { trpc } from "@/lib/trpc";
import "./FounderReport.css";

export default function ReviewOutcome() {
  const [email,setEmail] = useState("");
  const [confirm,setConfirm] = useState<number | null>(null);
  const utils = trpc.useUtils();
  const search = trpc.admin.founder.findResults.useMutation({gcTime: 0});
  const review = trpc.admin.founder.review.useMutation({onSuccess: () => {
    setConfirm(null);
    search.reset();
    setEmail("");
    void utils.admin.founder.report.invalidate();
  }});
  const pending = search.isPending || review.isPending;
  return <details className="founder-report">
    <summary>Review official exam evidence</summary>
    <p>Check an official result supplied privately. Match the learner, course, exam date and result. Keep documents outside this form. A correction to the sitting requires a fresh review.</p>
    <form className="founder-actions" onSubmit={event => {
      event.preventDefault();
      review.reset();
      setConfirm(null);
      search.mutate({email});
    }}>
      <label>Learner email<input type="email" autoComplete="off" required disabled={pending} value={email} onChange={event => {
        setEmail(event.target.value);
        setConfirm(null);
        search.reset();
        review.reset();
      }}/></label>
      <button className="admin-btn" disabled={pending}>{search.isPending ? "Looking up…" : "Find dated results"}</button>
    </form>
    {search.error && <p role="alert">Could not look up dated results. Check the account and try again.</p>}
    {search.data?.length === 0 && <p role="status">No dated passes or failures found.</p>}
    {search.data?.map(row => <article key={row.outcomeId}>
      <h3>{row.course} · {row.day} · {row.result}</h3>
      <p>{row.source} report · {row.verified ? "Verified against official evidence" : "Unverified"}</p>
      <label className="founder-confirm"><input type="checkbox" disabled={pending} checked={confirm === row.outcomeId}
        onChange={event => setConfirm(event.target.checked ? row.outcomeId : null)}/>
        {row.verified ? "I confirm this verification should be withdrawn." : "I checked the official evidence and all four details match."}</label>
      <button type="button" className="admin-btn" disabled={confirm !== row.outcomeId || pending}
        onClick={() => review.mutate({outcomeId: row.outcomeId, revision: row.revision, lastReviewId: row.lastReviewId,
          action: row.verified ? {decision: "withdrawn", confirmWithdrawal: true} : {decision: "verified", checkedOfficialEvidence: true}})}>
        {row.verified ? "Withdraw verification" : "Verify this result"}</button>
    </article>)}
    {review.error && <p role="alert">Could not record the decision. Check for changes or ask another admin to review your own result.</p>}
    {review.data && <p role="status">{review.data.decision === "verified" ? "Verification recorded." : "Verification withdrawn."} The original report is unchanged.</p>}
  </details>;
}
