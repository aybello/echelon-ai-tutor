import { ChevronDown, Trophy } from "lucide-react";
import { countryEntry, marketingRegion } from "@shared/sitePolicy";
import { useT } from "@/lib/siteLanguage";
import { ShareLink } from "./ShareLink";

// A learner-written announcement, independent of any certificate or saved result record.
export function PassedExamShare() {
  const tr = useT();
  const title = tr("I passed my exam!", "J’ai réussi mon examen!");
  const message = tr(
    "I passed my exam! If you’re studying for yours, here’s where I practised.",
    "J’ai réussi mon examen! Si vous préparez le vôtre, voici où je me suis exercé."
  );
  const url = countryEntry(marketingRegion(window.location.hostname, "/"));
  return (
    <details className="group mt-3 rounded-xl border border-blue-100 bg-blue-50/70 text-left">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold text-blue-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
        <Trophy size={18} aria-hidden />
        <span className="flex-1">{tr("Share your success", "Partager votre réussite")}</span>
        <ChevronDown size={16} aria-hidden className="group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">
        <p className="mb-3 text-sm text-slate-700">
          {tr("You choose who sees this message. Your exam details stay private.", "Choisissez qui verra ce message. Les détails de votre examen restent privés.")}
        </p>
        <blockquote className="mb-4 rounded-lg border border-blue-100 bg-white p-3 text-sm text-slate-800">
          {message}<span className="mt-1 block break-all text-blue-800">{url}</span>
        </blockquote>
        <ShareLink title={title} url={url} message={message} copyMessage />
      </div>
    </details>
  );
}
