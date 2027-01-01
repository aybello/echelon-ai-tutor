import { ArrowRight, Target } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import "./StudyWorkspace.css";

export default function StudyHomeCard({ course, title, description, href, actionLabel, weeklyGoal, progress }: {
  course: string; title: string; description: string; href: string; actionLabel: string;
  weeklyGoal?: number | null;
  progress?: { current: number; total: number } | null;
}) {
  const tr = useT();
  return <section className="study-home-card learner-study-home-card" aria-label={tr("Your next study step", "Votre prochaine étape")}>
    <div className="study-home-copy">
      <span className="workspace-eyebrow"><Target size={15} aria-hidden />
        {progress ? tr("Continue practice", "Poursuivre la pratique") : tr("Your next step", "Votre prochaine étape")}
      </span>
      <h2>{progress ? course : title}</h2>
      {progress ? <>
        <p>{tr(`Question ${progress.current} of ${progress.total}`, `Question ${progress.current} sur ${progress.total}`)}</p>
        <progress aria-label={tr("Practice position", "Position dans la séance")} value={progress.current} max={progress.total} />
      </> : <p>{description}</p>}
      {weeklyGoal ? <small>{tr(`Weekly goal · ${weeklyGoal} questions`, `Objectif hebdomadaire · ${weeklyGoal} questions`)}</small> : null}
    </div>
    <div className="study-home-actions">
      <a className="workspace-primary" href={href}>
        {progress ? tr(`Resume question ${progress.current}`, `Reprendre à la question ${progress.current}`) : actionLabel} <ArrowRight size={18} aria-hidden />
      </a>
    </div>
  </section>;
}
