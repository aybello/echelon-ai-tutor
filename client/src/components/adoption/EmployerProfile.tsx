import { useId, useState } from "react";
import { SessionBoundary } from "./SessionBoundary";
import { ArrowUpRight, Building2, CheckCircle2, LockKeyhole, UsersRound } from "lucide-react";
import { employerProvinces } from "@shared/employerRegions";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";

const inputClass = "mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
const linkClass = "inline-flex min-h-11 items-center gap-1 font-semibold text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";
const primary = "inline-flex min-h-11 items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60";
const check = "mt-0.5 size-4 shrink-0 accent-blue-700";

export function EmployerProfile({ compact = false }: { compact?: boolean }) {
  return <SessionBoundary><ProfilePanel compact={compact} /></SessionBoundary>;
}

function ProfilePanel({ compact }: { compact: boolean }) {
  const tr = useT();
  const title = useId();
  const [editing, edit] = useState(false);
  const [confirming, confirm] = useState(false);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const profile = trpc.employerAdoption.profile.useQuery(undefined, {
    retry: false, staleTime: 0, gcTime: 0, refetchOnMount: "always", refetchOnWindowFocus: false,
  });
  const save = trpc.employerAdoption.save.useMutation({ retry: false, gcTime: 0 });
  const remove = trpc.employerAdoption.remove.useMutation({ retry: false, gcTime: 0 });
  const saved = profile.data?.preference;
  const [choice, choose] = useState<NonNullable<typeof saved>["situation"] | "">("");
  const [employer, setEmployer] = useState("");
  const [region, setRegion] = useState("");
  const [interest, setInterest] = useState(false);
  const [ambassador, setAmbassador] = useState(false);
  const [error, setError] = useState("");
  const situations = {
    employed: tr("I work for an employer", "Je travaille pour un employeur"),
    independent: tr("I’m self-employed", "Je travaille à mon compte"),
    student: tr("I’m a student", "Je suis aux études"),
    seeking: tr("I’m looking for work", "Je cherche un emploi"),
    skip: tr("Prefer not to say", "Je préfère ne pas répondre"),
  };
  if (profile.isError) return compact ? null : <div className="rounded-xl border bg-white p-5 text-sm" role="alert">
    {tr("We couldn’t load your work profile.", "Votre profil professionnel est indisponible.")}{" "}
    <button type="button" className={linkClass} onClick={() => void profile.refetch()}>{tr("Try again", "Réessayer")}</button>
  </div>;
  if (profile.isFetching || !profile.data || (compact && saved)) return null;
  const { editor, teamAccess } = profile.data;

  function begin() {
    choose(saved?.situation ?? "");
    setEmployer(saved?.employer ?? "");
    setRegion(saved?.region ?? "");
    setInterest(saved?.teamsInterest ?? false);
    setAmbassador(saved?.ambassador ?? false);
    setNotice("");
    setError("");
    confirm(false);
    edit(true);
  }
  async function update(action: "save" | "skip" | "remove") {
    if (busy || (action === "save" && !choice)) return;
    setBusy(true);
    setError("");
    try {
      if (action === "remove") await remove.mutateAsync({ editor });
      else if (action === "skip") await save.mutateAsync({ editor, preference: { situation: "skip", ambassador: false } });
      else if (choice) {
        const preference = choice === "employed"
          ? { situation: choice, consent: true as const, employer, region, teamsInterest: interest, ambassador }
          : choice === "skip" ? { situation: choice, ambassador }
          : { situation: choice, consent: true as const, ambassador };
        await save.mutateAsync({ editor, preference });
      }
      edit(false);
      confirm(false);
      setEmployer("");
      setRegion("");
      setNotice(action === "remove" ? tr("Work profile removed.", "Profil professionnel supprimé.") : tr("Preferences saved.", "Préférences enregistrées."));
      await profile.refetch();
    } catch (cause) {
      if ((cause as { data?: { code?: string } })?.data?.code === "CONFLICT") {
        window.location.reload();
        return;
      }
      setError((cause as { data?: { code?: string } })?.data?.code === "BAD_REQUEST"
        ? tr("Use an organization name without contact details or links and select its region.", "Indiquez le nom de l’organisation sans coordonnées ni liens et sélectionnez sa région.")
        : tr("We couldn’t update your profile. Try again.", "La mise à jour a échoué. Réessayez."));
    } finally {
      save.reset();
      remove.reset();
      setBusy(false);
    }
  }

  return <section aria-labelledby={title} className="min-w-0 scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-5 text-left text-sm text-slate-700 shadow-sm sm:p-6">
    <div className="flex items-start gap-3">
      <span className="shrink-0 rounded-xl bg-blue-50 p-2.5 text-blue-700"><Building2 aria-hidden size={22} /></span>
      <div className="min-w-0">
        <h2 id={title} className="text-lg font-bold text-slate-900">{compact ? tr("Where do you work?", "Où travaillez-vous?") : tr("Work profile", "Profil professionnel")}</h2>
        <p className="mt-1 leading-relaxed">{tr("Optional. Help us understand where operators want training.", "Facultatif. Aidez-nous à cerner les besoins de formation des opérateurs.")}</p>
      </div>
    </div>
    {!compact && teamAccess && <div className="mt-4 rounded-xl bg-blue-50 px-4 pt-3 text-blue-950">
      <p><CheckCircle2 className="mr-2 inline-block" aria-hidden size={16} />{tr("Your verified account already has Teams course access.", "Votre compte vérifié donne déjà accès à des cours Teams.")}</p>
      <a href="/dashboard" className={linkClass}>{tr("Open my courses", "Consulter mes cours")}<ArrowUpRight aria-hidden size={15} /></a>
    </div>}
    {notice && <p role="status" className="mt-3 text-emerald-800">{notice}</p>}
    {editing ? <form className="mt-4" onSubmit={event => { event.preventDefault(); void update("save"); }}>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <label className="block font-semibold">{tr("Employment status", "Situation professionnelle")}
          <select required className={inputClass} value={choice} onChange={event => {
            choose(event.target.value as typeof choice);
            setError("");
            setInterest(false);
          }}>
            <option value="">{tr("Choose one", "Sélectionnez une option")}</option>
            {Object.entries(situations).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {choice === "employed" && <>
          <div className="grid min-w-0 gap-4">
            <label className="block min-w-0 font-semibold">{tr("Employer or municipality", "Employeur ou municipalité")}
              <input className={inputClass} required minLength={2} maxLength={120} autoComplete="off" placeholder={tr("Organization name only", "Nom de l’organisation seulement")} value={employer} onChange={e => { setEmployer(e.target.value); setInterest(false); }} />
            </label>
            <label className="block min-w-0 font-semibold">{tr("Province, territory or state", "Province, territoire ou État")}
              <select className={inputClass} value={region} required onChange={event => { setRegion(event.target.value); setInterest(false); }}>
                <option value="">{tr("Select region", "Choisir la région")}</option>
                <optgroup label="Canada">{employerProvinces.map(([code, en, fr]) => <option key={code} value={"CA-" + code}>{tr(en, fr)}</option>)}</optgroup>
                <optgroup label={tr("United States", "États-Unis")}>{US_STATE_NAMES.map(({ code, name }) => <option key={code} value={"US-" + code}>{name}</option>)}</optgroup>
              </select>
            </label>
          </div>
          <label className="flex items-start gap-2">
            <input className={check} type="checkbox" checked={interest} onChange={e => setInterest(e.target.checked)} />
            {tr("Count me as interested in Echelon Teams for this workplace.", "Comptez-moi parmi les personnes intéressées par Echelon Teams pour ce milieu de travail.")}
          </label>
        </>}
        {!compact && <label className="flex items-start gap-2">
          <input className={check} type="checkbox" checked={ambassador} onChange={e => setAmbassador(e.target.checked)} />
          <span>{tr("Join the operator ambassador program.", "Devenir ambassadeur ou ambassadrice.")} <span className="block text-slate-600">
            {tr("Get a private checklist for helping coworkers study together. Leave at any time.", "Obtenez une liste privée pour aider vos collègues à étudier ensemble. Quittez le programme à tout moment.")}</span>
          </span>
        </label>}
        {choice && choice !== "skip" && <label className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
          <input type="checkbox" required className={check} />
          {tr("Save my answer on my account. Echelon may include it with purchase status in internal group totals for training planning.", "Enregistrez ma réponse dans mon compte. Echelon peut la regrouper avec le statut de mes achats dans des statistiques internes pour planifier la formation.")}
        </label>}
        <p className="flex items-start gap-2 text-xs leading-relaxed text-slate-600"><LockKeyhole aria-hidden size={15} className="mt-0.5 shrink-0" />
          {tr("Saving this profile won’t contact your employer or give them access to your records. Edit or delete it in Community.", "Ce profil ne déclenche aucun contact avec votre employeur et ne lui donne pas accès à votre dossier. Modifiez-le ou supprimez-le dans Communauté.")}
        </p>
        <a className="inline-block text-sm font-semibold text-blue-700 underline" href="/privacy#community-privacy" target="_blank" rel="noopener noreferrer">
          {tr("How we use community data (new tab)", "Utilisation des données communautaires (nouvel onglet)")}
        </a>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <button type="submit" className={primary}>{tr("Save preferences", "Enregistrer")}</button>
          <button type="button" className={linkClass} onClick={() => { edit(false); setError(""); }}>{tr("Cancel", "Annuler")}</button>
        </div>
      </fieldset>
    </form> : <>
      {saved && <div className="mt-4 space-y-1 rounded-lg bg-slate-50 p-3 [overflow-wrap:anywhere]">
        <strong className="text-slate-900">{saved.employer ? saved.employer + " · " + saved.region : situations[saved.situation]}</strong>
        {saved.teamsInterest && <p>{tr("Interested in Teams", "Intérêt pour Teams")}</p>}
      </div>}
      {!compact && !saved?.ambassador && <p className="mt-3 text-slate-600">{tr("You can also join the operator ambassador program without naming an employer.", "Vous pouvez aussi devenir ambassadeur ou ambassadrice sans nommer d’employeur.")}</p>}
      {saved?.ambassador && <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50 p-4">
        <h3 className="font-bold text-blue-950"><UsersRound size={17} aria-hidden className="mr-2 inline-block" />{tr("Ambassador checklist", "Liste de l’ambassadeur")}</h3>
        <ol className="mt-2 list-decimal pl-5">
          <li><a href="/crew-challenge" className={linkClass}>{tr("Try the crew challenge", "Essayer le défi d’équipe")}</a></li>
          <li><a href="#share" className={linkClass}>{tr("Invite a coworker to study", "Inviter un collègue à étudier")}</a></li>
          <li><a href="#manager" className={linkClass}>{tr("Prepare a note for your supervisor", "Préparer un message pour votre responsable")}</a></li>
        </ol>
      </div>}
      {confirming ? <div className="mt-4 rounded-xl bg-amber-50 p-3">
        <p>{tr("Delete your answer and withdraw your opt-ins? Your course access stays the same.", "Supprimer votre réponse et retirer vos consentements? Votre accès aux cours reste identique.")}</p>
        <div className="flex flex-wrap gap-x-5">
          <button type="button" disabled={busy} className="min-h-11 font-semibold text-red-800 underline" onClick={() => void update("remove")}>{tr("Yes, delete", "Oui, supprimer")}</button>
          <button type="button" disabled={busy} className={linkClass} onClick={() => confirm(false)}>{tr("Cancel", "Annuler")}</button>
        </div>
      </div> : <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" disabled={busy} className={primary} onClick={begin}>{saved ? tr("Edit preferences", "Modifier les préférences") : tr("Add work profile", "Ajouter un profil professionnel")}</button>
        {saved ? <button type="button" disabled={busy} className={linkClass} onClick={() => confirm(true)}>{tr("Remove profile", "Supprimer le profil")}</button>
          : <button type="button" disabled={busy} className={linkClass} onClick={() => void update("skip")}>{tr("Skip", "Passer")}</button>}
      </div>}
    </>}
    {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-800">{error}</p>}
  </section>;
}
