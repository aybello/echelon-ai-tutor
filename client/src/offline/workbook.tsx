import { createRoot } from "react-dom/client";
import { useEffect, useState, useRef } from "react";
import { packs } from "./exercises";
import { PracticeHeader, PracticeQuestion, PracticeActions, PracticeFeedback } from "../components/PracticeQuiz";
import { StudyLocaleProvider } from "@/lib/studyLocale";
import "./workbook.css";

// Public exercises only. A shared device shares this score.
const storageKey = (id: string) => "echelon.public-workbook.v1." + id;
type Pack = typeof packs[number];
type Round = { ids: number[]; picks: number[]; at: number };
const start = (pack: Pack, ids = pack.questions.map((_, i) => i)): Round => ({ ids, picks: [], at: 0 });
function restore(pack: Pack): Round {
  const storage = storageKey(pack.id);
  const rounds = pack.questions;
  try {
    const raw = JSON.parse(localStorage.getItem(storage) ?? "null");
    if (Array.isArray(raw?.ids) && raw.ids.length && raw.ids.length <= rounds.length &&
        new Set(raw.ids).size === raw.ids.length && raw.ids.every((id: number) => Number.isInteger(id) && rounds[id]) &&
        Array.isArray(raw.picks) && Number.isInteger(raw.at) && raw.at >= 0 && raw.at <= raw.picks.length &&
        raw.picks.length <= raw.ids.length && raw.picks.length <= raw.at + 1 &&
        raw.picks.every((v: number) => [0,1,2,3].includes(v))) return { ids: raw.ids, picks: raw.picks, at: raw.at };
  } catch { /* Private browsing can still use the current page. */ }
  return start(pack);
}

function Workbook() {
  const [pack, selectPack] = useState(() => packs.find(p => "#" + p.id === location.hash) ?? packs[0]);
  const storage = storageKey(pack.id);
  const rounds = pack.questions;
  const [round, setRound] = useState(() => restore(pack));
  const [locale, change] = useState<"en" | "fr">(navigator.language.startsWith("fr") ? "fr" : "en");
  const i = locale === "fr" ? 1 : 0;
  const tr = (en: string, fr: string) => i ? fr : en;
  const [choice, choose] = useState<number | null>(null);
  const [storageError, setStorageError] = useState(false);
  const [status, setStatus] = useState<"ready" | "pending" | "error" | "initial">("initial");
  const { ids, picks, at } = round;
  const q = rounds[ids[at]];
  const answered = picks.length > at;
  const selected = answered ? picks[at] : choice;
  const misses = ids.filter((id, j) => j < picks.length && rounds[id].key !== picks[j]);
  const right = picks.length - misses.length;
  const prompt = useRef<HTMLParagraphElement>(null);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready.then(() => setStatus("ready")).catch(() => setStatus("error"));
    }
  }, []);
  async function install() {
    setStatus("pending");
    try {
      const reg = await navigator.serviceWorker.register("./worker.js", { scope: "./", updateViaCache: "none" });
      const installing = reg.installing;
      if (installing) {
        const update = () => { if (installing.state === "redundant") setStatus("error"); };
        installing.addEventListener("statechange", update);
        update();
      }
    } catch { setStatus("error"); }
  }
  function save(value: Round) {
    setRound(value);
    choose(null);
    try {
      if (value.picks.length) localStorage.setItem(storage, JSON.stringify(value));
      else localStorage.removeItem(storage);
      setStorageError(false);
    } catch { setStorageError(true); }
    if (value.at !== at || value.ids !== ids) requestAnimationFrame(() => prompt.current?.focus());
  }
  return <StudyLocaleProvider locale={locale}>
    <header className="book-nav">
      <a href="/dashboard">Echelon Institute</a>
      <button onClick={() => change(i ? "en" : "fr")}>{i ? "English" : "Français"}</button>
    </header>
    <div className="practice-screen focused-practice learning-redesign">
      <div className="practice-screen-main">
        <aside className="book-intro">
          <h1>{tr("Offline operator practice", "Exercices hors ligne")}</h1>
          <p>{tr("32 free questions in four sets. Progress stays on this browser, separate from your course score.", "32 questions gratuites en quatre séries. La progression reste dans ce navigateur, séparée de votre note.")}</p>
          {status === "ready" ? <p role="status">{tr("Saved for offline use. Bookmark this page.", "Disponible hors ligne. Ajoutez cette page aux favoris.")}</p> : <>
            <button disabled={status === "pending"} onClick={install}>{status === "pending" ? tr("Saving…", "Enregistrement…") : tr("Save for offline use", "Enregistrer hors ligne")}</button>
            {status === "error" && <p role="alert">{tr("Could not save this page. Check your connection and browser permissions.", "Enregistrement impossible. Vérifiez la connexion et les autorisations du navigateur.")}</p>}
          </>}
          {storageError && <p role="alert">{tr("Progress is only in this tab.", "La progression reste dans cet onglet.")}</p>}
          <nav className="book-packs" aria-label={tr("Question sets", "Séries de questions")}>
            {packs.map(item => <button key={item.id} aria-pressed={pack === item} onClick={() => {
              if (pack === item) return;
              choose(null);
              selectPack(item);
              setRound(restore(item));
              history.replaceState(null, "", "#" + item.id);
            }}>{item.title[i]}</button>)}
          </nav>
        </aside>
        {q ? <>
          <PracticeHeader headingAs="h2" position={at+1} total={ids.length} answered={picks.length} correctCount={right}/>
          <div className="practice-content"><div className="qs-question-card">
            <PracticeQuestion id={ids[at]} questionRef={prompt} question={q.prompt[i]} module={q.label[i]}
              options={q.options.map(option => option[i])} isCalculation={q.calculation}
              selected={selected} onSelect={choose} disabled={answered} answerKey={answered ? q.key : undefined}/>
            {answered && <PracticeFeedback selected={selected} answerKey={q.key} answer={q.options[q.key][i]}
              explanation={q.explanation[i]}/>}
            <PracticeActions selected={selected} confirmed={answered}
              onConfirm={() => choice != null && save({ ...round, picks: [...picks, choice] })}
              onNext={() => save({ ...round, at: at + 1 })}
              nextLabel={at + 1 === ids.length ? tr("See results", "Voir les résultats") : undefined}/>
          </div></div>
        </> : <div className="book-intro">
          <h2 role="status">{right}/{ids.length} {tr("correct", "bonnes réponses")}</h2>
          {misses.length > 0 && <button onClick={() => save(start(pack, misses))}>{tr("Retry mistakes", "Revoir les erreurs")} ({misses.length})</button>}
        </div>}
        <footer className="book-intro">{picks.length > 0 && <button onClick={() => save(start(pack))}>{tr("Clear progress and restart", "Effacer et recommencer")}</button>}</footer>
      </div>
    </div>
  </StudyLocaleProvider>;
}
createRoot(document.getElementById("root")!).render(<Workbook/>);
