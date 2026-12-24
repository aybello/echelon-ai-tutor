import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, ExternalLink, ListChecks } from "lucide-react";
import { Link, useSearch } from "wouter";
import QuizWorkspacePage from "./QuizWorkspacePage";
import { trpc } from "@/lib/trpc";
import { usePageMeta } from "@/hooks/usePageMeta";
import { getStoredAccessToken } from "@/hooks/useQcAccess";
import { useMockExamMetadata } from "@/hooks/useQuestionBank";
import { loadStudyPaths, pathHref, pathMock, pathPractice, readPath, studyBase } from "@/lib/usStudyPaths";
import type { StudyPath } from "@/lib/usStudyPaths/types";
import type { statePracticeBank } from "@shared/pennsylvaniaBanks";
import { waterPracticeContext } from "@shared/usWaterPractice";
import "./USStudyPath.css";

type Bank = NonNullable<ReturnType<typeof statePracticeBank>>;

export default function USStudyPath({ bank }: { bank: Bank }) {
  const key = bank.courseKey;
  const search = useSearch();
  const [paths, setPaths] = useState<StudyPath[]>();
  const [retry, setRetry] = useState(0);
  const selected = paths && readPath(key, search, paths);
  const state = waterPracticeContext(search, key)?.state;
  const base = studyBase(key, "practice", state)!;
  const title = bank.label + " study plans";
  usePageMeta({ title, description: "Choose your exam and work through the suggested chapters.", noindex: true });

  useEffect(() => {
    let current = true;
    loadStudyPaths(key).then(data => {
      if (current) setPaths(data);
    }, () => { if (current) setPaths([]); });
    return () => { current = false; };
  }, [key, retry]);

  return <QuizWorkspacePage title={bank.label} subtitle="Study plans · US operator preparation">
    <article className="us-plan">
      <div className="us-plan-tools">
        <Link href={selected ? pathHref(key, "choose", 1, state)! : base}><ArrowLeft size={16} />{selected ? "All study plans" : "Practice quiz"}</Link>
        <span>Free study material</span>
      </div>
      {paths === undefined ? <p role="status">Loading study plans…</p>
        : paths.length === 0 ? <div role="alert"><p>The study plans could not load.</p>
          <button type="button" onClick={() => { setPaths(undefined); setRetry(n => n + 1); }}>Try again</button></div>
        : selected ? <Lesson key={selected.path.id+":"+selected.index} bank={bank} {...selected} />
        : <>
          <h2>Choose your study plan</h2>
          {new URLSearchParams(search).get("studyPath") !== "choose" && <p role="status">That lesson link doesn’t match this course. Choose a plan below.</p>}
          {bank.stateCode === "US"
            ? <p>Choose an operating skill to practice. These shared lessons use US customary units. Check your local program for exam topics and eligibility.</p>
            : <p>Use the name on your exam notice. Each plan includes worked examples and chapters from the same course. Choose a mock separately when you’re ready.</p>}
          <ul className="us-plan-choices">
            {paths.map(p => <li key={p.id}><Link href={pathHref(key, p.id, 1, state)!}>
              <span className="us-plan-kicker"><BookOpen size={16} />{p.steps.length} lessons</span>
              <strong>{p.label}<ArrowRight size={18} /></strong>
              <span>{p.scope}</span>
            </Link></li>)}
          </ul>
        </>}
    </article>
  </QuizWorkspacePage>;
}

function Lesson({ bank, path, index }: { bank: Bank; path: StudyPath; index: number }) {
  const key = bank.courseKey;
  const search = useSearch();
  const step = path.steps[index];
  const mock = pathMock(key,path);
  const state = waterPracticeContext(search, key)?.state;
  const base = studyBase(key, "practice", state)!;
  const metadata = useMockExamMetadata(key);
  const access = trpc.stripe.checkAccess.useQuery({ examType: key, accessToken: getStoredAccessToken() }, {
    retry: false, staleTime: 0, refetchOnMount: "always",
  });
  const available = !metadata.dbUnavailable && metadata.modules.includes(step.module);
  const focus = available && !access.isFetching && !access.error && access.data?.hasAccess === true &&
    pathPractice(key, path, index, state);
  const next = index + 1 < path.steps.length;
  return <>
    <div className="us-plan-intro">
      <h2>{path.label}</h2>
      <p>{path.scope}</p>
    </div>
    <div className="us-plan-grid">
      <nav aria-label="Study plan lessons">
        <span className="us-plan-kicker"><ListChecks size={16} />Lesson {index+1} of {path.steps.length}</span>
        {path.steps.map((s,i) => <Link key={s.module} href={pathHref(key, path.id, i+1, state)!} aria-current={i===index ? "step" : undefined}>
          <span>{i+1}</span>{s.module}
        </Link>)}
      </nav>
      <section className="us-plan-lesson" aria-labelledby="plan-module">
        <h3 id="plan-module">{step.module}</h3>
        <p>{step.task}</p>
        <div className="us-plan-example">
          <strong>On shift</strong>
          <p>{step.example}</p>
          <details>
            <summary><Check size={16}/>Check your reasoning<ChevronDown size={16}/></summary>
            <p>{step.solution}</p>
          </details>
        </div>
        {!next && mock && !metadata.dbUnavailable && <div className="us-plan-exam">
          <strong>{mock.written ? "Written practice" : "Timed practice"}</strong>
          <p>{mock.detail}</p>
        </div>}
        <div className="us-plan-actions">
          {focus ? <Link className="us-plan-primary" href={focus}>Practice this chapter <ArrowRight size={16}/></Link>
            : metadata.isLoading || access.isFetching ? <span role="status">Checking practice access…</span>
            : !available ? <span>Chapter practice is currently unavailable.</span>
            : <Link className="us-plan-primary" href={base}>Open practice quiz <ArrowRight size={16}/></Link>}
          {next && <Link href={pathHref(key, path.id, index+2, state)!}>Next lesson <ArrowRight size={16}/></Link>}
          {!next && mock && !metadata.dbUnavailable && <Link href={mock.href}>{mock.written ? "Written mock · 2 timed parts" : "Mock options · " + mock.count + " questions"} <ArrowRight size={16}/></Link>}
          {!next && !mock && <Link href={pathHref(key, "choose", 1, state)!}>All plans <ArrowRight size={16}/></Link>}
        </div>
        {!focus && !access.isFetching && available &&
          <p className="us-plan-note">{access.error ? "We couldn’t verify your pass. Reopen practice to check your access."
            : "The preview uses a fixed sample. An active pass lets you practice individual chapters."}</p>}
      </section>
    </div>
    <footer>Program reference <a href={path.source.url} target="_blank" rel="noopener noreferrer">{path.source.title} <ExternalLink size={13}/></a>
      <p>These examples are for independent practice. Check your eligibility and exam requirements with the issuing authority.</p>
    </footer>
  </>;
}
