import { useId, useState } from "react";
import { Copy, Mail, X } from "lucide-react";
import { siteForHostname, SITE_ORIGINS } from "@shared/sitePolicy";
import { useT } from "@/lib/siteLanguage";

type Topic = "receipt" | "teams";

export function draftMessage(topic: Topic, host: string, french: boolean, course?: string) {
  const us = siteForHostname(host)?.region === "US";
  const link = us ? SITE_ORIGINS.US + "/us/teams" : SITE_ORIGINS.CA + "/teams";
  const subject = topic === "teams"
    ? (french ? "Préparation aux examens pour notre équipe" : "Exam preparation for our team")
    : (french ? "Demande de remboursement de formation" : "Training reimbursement request");
  if (topic === "receipt") {
    const name = course ? " (" + course + ")" : "";
    return { subject, body: french
      ? `Bonjour,\n\nJ’ai acheté un accès à la préparation aux examens d’Echelon Institute${name} pour préparer ma certification. Pourriez-vous me confirmer si cette dépense peut être remboursée et m’indiquer les étapes à suivre ?\n\nJe peux fournir le reçu détaillé et tout autre document requis.\n\nMerci !`
      : `Hi,\n\nI purchased an Echelon Institute exam preparation pass${name} to study for my certification. Could you confirm whether this qualifies for training reimbursement and let me know how to submit the expense?\n\nI can provide the itemized receipt and any other details you need.\n\nThank you!` };
  }
  const next = us
    ? (french ? "Nous pouvons demander les options offertes dans notre État ici" : "We can ask about coverage and pricing for our state here")
    : (french ? "Les options de formation et les tarifs de groupe sont ici" : "The team plans and pricing are here");
  return { subject, body: french
    ? `Bonjour,\n\nPourrions-nous envisager Echelon Teams pour les membres de l’équipe qui préparent leur prochain examen de certification ? Les opérateurs pourraient pratiquer entre les quarts et revoir les notions difficiles avec des explications et des modèles 3D. Les responsables pourraient attribuer les accès et suivre les progrès de l’équipe.\n\n${next}\n${link}\n\nQu’en pensez-vous ?\n\nMerci !`
    : `Hi,\n\nCould we consider Echelon Teams for operators preparing for their next certification exam? We could practise between shifts and review difficult topics with explanations and 3D equipment models. Managers could assign access and track team progress in one place.\n\n${next}\n${link}\n\nWould this fit our training plans?\n\nThanks!` };
}

const linkClass = "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-blue-800 hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2";
export function ManagerDraft({ course, teamOnly = false }: {course?: string; teamOnly?: boolean}) {
  const t = useT();
  const id = useId();
  const [draft, setDraft] = useState<{subject: string; body: string; topic: Topic} | null>(null);
  const [copy, setCopy] = useState<"ready" | "copied" | "manual">("ready");
  const start = (topic: Topic) => {
    setCopy("ready");
    setDraft({topic, ...draftMessage(topic, window.location.hostname, t("en", "fr") === "fr", course)});
  };
  return <div className="min-w-0 text-left text-sm leading-6 text-slate-700">
    {!draft && <div className="flex flex-wrap gap-x-3">
      {!teamOnly && <button type="button" className={linkClass} onClick={() => start("receipt")}>
        <Mail size={16} aria-hidden />{t("Request reimbursement", "Demander un remboursement")}
      </button>}
      <button type="button" className={linkClass} onClick={() => start("teams")}>
        <Mail size={16} aria-hidden />{t("Recommend Echelon Teams", "Recommander Echelon Teams")}
      </button>
    </div>}
    {draft && <section className="mt-2 rounded-xl border border-blue-100 bg-slate-50 p-4" aria-label={draft.subject}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-slate-950">{draft.subject}</h3>
        <button type="button" className="rounded-lg p-1 hover:bg-slate-200" aria-label={t("Close draft", "Fermer le brouillon")} onClick={() => setDraft(null)}><X size={18} /></button>
      </div>
      <label htmlFor={id} className="mt-3 block">{t("Edit your message", "Modifier le message")}</label>
      <textarea id={id} autoFocus rows={9} maxLength={1200} value={draft.body} onChange={e => {
        setCopy("ready"); setDraft({...draft, body:e.target.value});
      }} className="mt-2 block w-full resize-y rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" />
      <p className="mt-3">{t("Choose the recipient and send it yourself. Echelon won’t contact your employer.", "Choisissez le destinataire et envoyez le message vous-même. Echelon ne contactera pas votre employeur.")}</p>
      {draft.topic === "receipt" && <p className="mt-1 font-semibold">{t("Download the PDF and attach it yourself if needed.", "Téléchargez le PDF et joignez-le vous-même au besoin.")}</p>}
      {draft.body.trim() && <div className="mt-2 flex flex-wrap gap-2">
        <a className={linkClass} href={"mailto:?subject=" + encodeURIComponent(draft.subject) + "&body=" + encodeURIComponent(draft.body)}>
          <Mail size={16} aria-hidden />{t("Open email app", "Ouvrir la messagerie")}
        </a>
        <button type="button" className={linkClass} onClick={async () => {
          try { await navigator.clipboard.writeText(draft.body); setCopy("copied"); }
          catch { (document.getElementById(id) as HTMLTextAreaElement | null)?.select(); setCopy("manual"); }
        }}><Copy size={16} aria-hidden />{t("Copy message", "Copier le message")}</button>
      </div>}
      <span role="status">{copy === "copied" ? t("Copied", "Copié") : copy === "manual" ? t("Copy the selected text.", "Copiez le texte sélectionné.") : ""}</span>
    </section>}
  </div>;
}
