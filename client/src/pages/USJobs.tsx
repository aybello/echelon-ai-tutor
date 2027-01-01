import { jobsEntry, useJobsReturn } from "@/hooks/useJobsReturn";
import USJobRequirements from "@/components/USJobRequirements";
import { usJobExamReference } from "@/lib/usJobRequirements";
import { useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2, CalendarDays, MapPin, Search } from "lucide-react";
import { US_STREAMS, type USStreamKey } from "@shared/usExamRouting";
import { usStateIdentity, US_STATE_NAMES } from "@shared/usStateNames";
import { US_DOCUMENTS } from "@shared/sitePolicy";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import USPageLayout from "@/components/USPageLayout";
import "./USJobs.css";

const pageSize = 8;
const terms: Record<USStreamKey, string> = {
  "water-treatment": "water treatment operator",
  "wastewater-treatment": "wastewater treatment operator",
  "water-distribution": "water distribution operator",
  "wastewater-collection": "wastewater collection operator",
};

function directoryPath(state: string, stream: string) {
  const query = new URLSearchParams();
  if (state) query.set("state", state);
  if (stream) query.set("stream", stream);
  return "/us/jobs" + (query.size ? "?" + query : "");
}

function displayDate(value: string) {
  return new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function USJobs() {
  usePageMeta({ ...US_DOCUMENTS.jobs, path: "/us/jobs" });
  const [, navigate] = useLocation();
  const query = new URLSearchParams(useSearch());
  const state = query.getAll("state").length === 1 ? usStateIdentity(query.get("state")) : undefined;
  const stream = query.getAll("stream").length === 1 ? US_STREAMS.find(s => s.key === query.get("stream")) : undefined;
  const region = directoryPath(state?.code ?? "", stream?.key ?? "");
  const [saved] = useState(() => {
    const entry = jobsEntry("US");
    return entry?.region === region ? entry : undefined;
  });
  const [text, setText] = useState(saved?.search.keyword ?? "");
  const [limit, setLimit] = useState((saved?.page ?? 1) * pageSize);
  const { data, isLoading, isError, refetch, isFetching } = trpc.jobs.usOpenings.useQuery(undefined, {
    retry: false, staleTime: 60_000, refetchInterval: 5 * 60_000,
  });

  useJobsReturn(saved, {
    board: "US", region, page: limit / pageSize, search: { keyword: text, location: "" },
  }, !!data && !isError);

  const keywords = text.trim().toLowerCase().split(/\s+/);
  const matches = isError ? [] : (data?.jobs ?? []).filter(job => {
    const context = [job.title, job.city, job.state, usStateIdentity(job.state)?.name].join(" ").toLowerCase();
    return (!state || job.state === state.code) && (!stream || stream.key === job.stream)
      && keywords.every(term => context.includes(term));
  });
  const filtered = !!(state || stream || text);
  const remaining = Math.min(pageSize, matches.length - limit);
  const update = (newState: string, newStream: string) => {
    setLimit(pageSize);
    navigate(directoryPath(newState, newStream), { replace: true });
  };
  const clear = () => {
    setText("");
    update("", "");
  };

  // Only the public state and stream reach external boards. The text field
  // filters these listings locally, without adding search text to the URL.
  const role = stream ? terms[stream.key] : "water operator";
  const gov = new URLSearchParams({ keyword: role });
  const indeed = new URLSearchParams({ q: role });
  if (state) {
    gov.set("location", state.name);
    indeed.set("l", state.name);
  }
  const reference = usJobExamReference(state?.code, stream?.key);
  const extraBoards = <aside className="us-card usj-boards" aria-labelledby="usj-more">
    <span className="usj-symbol" aria-hidden="true"><Building2 size={21} /></span>
    <h2 id="usj-more">Search more employers</h2>
    <p>Look for {role} jobs {state ? "in " + state.name : "across the US"} on these boards.</p>
    <a href={"https://www.governmentjobs.com/jobs?" + gov} target="_blank" rel="noopener noreferrer">
      GovernmentJobs <ArrowUpRight size={18} aria-hidden="true" /></a>
    <a href={"https://www.indeed.com/jobs?" + indeed} target="_blank" rel="noopener noreferrer">
      Indeed <ArrowUpRight size={18} aria-hidden="true" /></a>
  </aside>;

  return <USPageLayout><main className="usj">
    <header className="usj-hero">
      <div className="us-main">
        <div className="usj-overline"><BriefcaseBusiness aria-hidden="true" size={17} /> US operator careers</div>
        <h1>Water &amp; wastewater jobs</h1>
        <p>Find a trainee position or your next licensed role. Review the requirements and apply directly with the employer.</p>
      </div>
    </header>

    <div className="us-main usj-body">
      <section className="us-card usj-filters" aria-label="Filter US operator jobs">
        <label>State
          <select value={state?.code ?? ""} onChange={e => update(e.target.value, stream?.key ?? "")}>
            <option value="">All states</option>
            {US_STATE_NAMES.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
        </label>
        <label>Certification stream
          <select value={stream?.key ?? ""} onChange={e => update(state?.code ?? "", e.target.value)}>
            <option value="">All streams</option>
            {US_STREAMS.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label>Job title or city
          <span className="usj-search">
            <Search aria-hidden="true" size={18} />
            <input type="search" value={text} maxLength={100} placeholder="Try trainee or Cranston"
              onChange={e => { setText(e.target.value); setLimit(pageSize); }} />
          </span>
        </label>
        <button type="button" onClick={clear} disabled={!filtered}>Clear filters</button>
      </section>

      <USJobRequirements stateCode={state?.code} streamKey={stream?.key} />

      <div className="usj-layout">
        <section aria-labelledby="usj-results">
          <h2 id="usj-results">Recent openings</h2>
          <p className="usj-intro">Water and wastewater jobs posted by Veolia and Woodard &amp; Curran in the past 21 days. Check availability and license requirements with the employer.</p>
          {isLoading ? <div className="us-card" role="status">Checking recent openings…</div>
            : isError || !data ? <div className="us-card usj-empty">
              <h3 role="alert">We couldn’t check the employer feeds.</h3>
              <p>Use the other job boards or try again shortly.</p>
              <button type="button" disabled={isFetching} onClick={() => void refetch()}>{isFetching ? "Checking…" : "Try again"}</button>
            </div> : <>
              {data.unavailable.map(employer => <p key={employer} role="status">
                We couldn’t check {employer} right now. Only openings from the other employer are shown.
              </p>)}
              <div className="usj-count" role="status">
                <strong>{matches.length} {matches.length === 1 ? "opening" : "openings"}{state && " in " + state.name}</strong>
                <span>Checked <time dateTime={data.checkedAt}>{displayDate(data.checkedAt)}</time></span>
              </div>
              {stream && <p className="usj-precision">Showing roles with a stream identified in the job title. Choose All streams for general operator roles.</p>}
              {matches.length === 0 ? <div className="us-card usj-empty">
                <h3>{filtered ? "No openings match these filters." : "No recent openings from these employers."}</h3>
                <p>Try the other job boards for municipal and utility positions{state && " in " + state.name}.</p>
                {filtered && <button type="button" onClick={clear}>Show all openings</button>}
              </div> : <ul className="usj-list">
                {matches.slice(0, limit).map(job => <li className="us-card" key={job.id}>
                  <article>
                    <div className="usj-meta"><span>{job.employer}</span>
                      {/\b(trainee|in training|oit)\b/i.test(job.title) && <small>Trainee</small>}
                      <span className="usj-posted"><CalendarDays size={15} aria-hidden="true" />
                        <time dateTime={job.posted}>Posted {displayDate(job.posted)}</time></span>
                    </div>
                    <h3><a data-job-focus={job.id} href={job.href} target="_blank" rel="noopener noreferrer">
                      {job.title}<ArrowUpRight size={20} aria-hidden="true" />
                    </a></h3>
                    <div className="usj-meta">
                      <span><MapPin size={16} aria-hidden="true" />{job.city}, {job.state}</span>
                      {job.schedule && <span><BriefcaseBusiness size={16} aria-hidden="true" />{job.schedule}</span>}
                    </div>
                    <USJobRequirements listing stateCode={job.state} streamKey={job.stream} />
                  </article>
                </li>)}
              </ul>}
              {limit < matches.length && <button type="button" className="usj-more" onClick={() => setLimit(limit + pageSize)}>
                Show {remaining} more {remaining === 1 ? "opening" : "openings"}
              </button>}
            </>}
        </section>

        <div className="usj-side">
          {extraBoards}
          <aside className="us-card usj-prep" aria-labelledby="usj-prepare">
            <h2 id="usj-prepare">Before you apply</h2>
            <p>Check the license grade in the posting. Some utilities accept trainees and give new hires time to earn certification.</p>
            <Link className="us-text-link" href={reference.href}>
              {state ? state.name + " exam requirements" : "Find your state’s requirements"}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </aside>
        </div>
      </div>
    </div>
  </main></USPageLayout>;
}
