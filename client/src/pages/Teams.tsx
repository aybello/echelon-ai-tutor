import { useMemo, useRef, useState } from "react";
import SiteFooter from "@/components/SiteFooter";
import { Link, useLocation } from "wouter";
import { CheckCircle2, Users, FileText, CalendarClock, ArrowRight, BookOpen, Check, LockKeyhole, ChevronDown, Layers3, RotateCw, ArrowDown } from "lucide-react";
import {
  type TeamStreamTier,
  type CanadianTeamRegion,
  TEAM_REGION_LABELS,
  CANADIAN_TEAM_REGION_VALUES,
  isCanadianTeamRegion,
  getTeamStreamDescription,
  getTeamStreamLabel,
  TEAM_VOLUME_TIERS,
  getTeamBasePriceCents,
  getTeamEffectiveDiscountPct,
  getTeamEffectiveSeatPriceCents,
  getTeamSavingsCents,
  getTeamTotalPriceCents,
  getTeamVolumeTier,
} from "@shared/teamPricing";
import { trpc } from "@/lib/trpc";
import { getAnonymousAnalyticsId } from "@/lib/anonymousAnalytics";
import { getMarketingAttribution } from "@/lib/marketingAnalytics";
import { readCheckoutJurisdiction } from "@/lib/checkoutJurisdiction";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import SiteNav from "@/components/SiteNav";
import { TEAM_FLEX_FROM_CENTS } from "@shared/pricingCatalogue";
import { FlexOrderBuilder } from "@/components/FlexOrderBuilder";
import { MUNICIPAL_CALLBACK_NOTICE } from "@shared/municipalCallback";
import TeamsHero from "@/components/TeamsHero";
import { TeamsHiring } from "@/components/TeamsHiring";
import TrustedOrganizations from "@/components/TrustedOrganizations";
import { useT, tr } from "@/lib/siteLanguage";
import { teamAmount as money, teamCad as cad } from "@/lib/teamCad";
import { frLabel } from "@/lib/frenchLabels";

type Plan = "annual" | "six-month" | "flex";

const ANNUAL_TIERS: TeamStreamTier[] = [
  "stream-water",
  "stream-wastewater",
  "stream-water-dist",
  "stream-wastewater-coll",
  "all-access",
];

// Built while rendering so the wording follows the site language.
const features = () => [
  tr("Released question banks, mock exams, flashcards, and AI Tutor access", "Banques de questions offertes, examens blancs, cartes mémoire et accès au tuteur IA"),
  tr("Manager dashboard for licence assignment and operator progress", "Tableau de bord du gestionnaire pour attribuer les licences et suivre les opérateurs"),
  tr("Invite operators by email and manage their access", "Invitez les opérateurs par courriel et gérez leur accès"),
  tr("Graduated volume pricing calculated before checkout", "Prix dégressifs selon le volume, calculés avant le paiement"),
];

/**
 * A manager who already chose a province should not have to find it again on
 * the team page. Nova Scotia and the western provinces share the WPI exam
 * family but stay distinct regions, because Nova Scotia certifies a narrower
 * set of distribution and collection classes.
 */
function readSavedTeamRegion(): CanadianTeamRegion {
  if (typeof window === "undefined") return "ontario";
  const region = new URLSearchParams(window.location.search).get("region");
  if (isCanadianTeamRegion(region)) return region;
  const jurisdiction = readCheckoutJurisdiction(window.location.search);
  if (jurisdiction === "NS") return "nova-scotia";
  if (jurisdiction && jurisdiction !== "ON") return "western";
  return "ontario";
}

export default function Teams() {
  const [location] = useLocation();
  const [flexCheckoutBusy, setFlexCheckoutBusy] = useState(false);
  const t = useT();
  const [initial] = useState<{ plan: Plan; seats: number; tier: TeamStreamTier }>(() => {
    const query = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
    const plan = query.get("plan");
    const count = Number(query.get("seats"));
    const seats = Number.isInteger(count) && count >= 5 && count <= 500 ? count : 5;
    const tier = ANNUAL_TIERS.find(option => option === query.get("tier")) ?? "all-access";
    return { plan: plan === "six-month" || plan === "flex" ? plan : "annual", seats, tier };
  });
  const [planType, setPlanType] = useState<Plan>(initial.plan);
  const [region, setRegion] = useState<CanadianTeamRegion>(() => readSavedTeamRegion());
  const [annualTier, setAnnualTier] = useState<TeamStreamTier>(initial.tier);
  const sixMonth = planType === "six-month";
  const termMonths = sixMonth ? 6 : 12;
  const tier = sixMonth ? "all-access" : annualTier;
  const [seatInput, setSeatInput] = useState(String(initial.seats));
  const count = Number(seatInput);
  const validSeats = Number.isInteger(count) && count >= 5 && count <= 500;
  const seats = validSeats ? count : 5;
  const workspace = useRef<HTMLDivElement>(null);
  const [organizationName, setOrganizationName] = useState("");
  const [managerEmail, setManagerEmail] = useState("");
  // /teams?request=pilot or ?request=quote (linked from the homepage) opens that request form directly.
  const [inquiryOpen, setInquiryOpen] = useState<"quote" | "pilot" | null>(() => {
    try { const request = new URLSearchParams(window.location.search).get("request"); return request === "pilot" || request === "quote" ? request : null; } catch { return null; }
  });
  const [contactName, setContactName] = useState("");
  const [inquiryNotes, setInquiryNotes] = useState("");
  const [callbackPhone, setCallbackPhone] = useState("");
  const [callbackRequested, setCallbackRequested] = useState(false);
  const [preferredCallbackTime, setPreferredCallbackTime] = useState("");
  const [inquirySaved, setInquirySaved] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [honeypot, setHoneypot] = useState("");
  const [requestReceipt, setRequestReceipt] = useState<number | null>(null);
  const [confirmedBeforeTaxCents, setConfirmedBeforeTaxCents] = useState<number | null>(null);
  const activeRequestKey = useRef<string | null>(inquiryOpen ? requestKey : null);
  const [quoteSnapshot, setQuoteSnapshot] = useState<{ organization: string; region: CanadianTeamRegion; tier: TeamStreamTier; seats: number; termMonths: 6 | 12 } | null>(null);
  const openInquiry = (kind: "quote" | "pilot") => {
    const key = crypto.randomUUID();
    activeRequestKey.current = key;
    setRequestKey(key);
    setCallbackRequested(false);
    setCallbackPhone("");
    setPreferredCallbackTime("");
    setInquirySaved(false);
    setRequestReceipt(null);
    setConfirmedBeforeTaxCents(null);
    setQuoteSnapshot(null);
    setInquiryOpen(kind);
  };
  const closeInquiry = () => {
    activeRequestKey.current = null;
    setInquiryOpen(null);
  };
  const sendInquiry = trpc.municipal.request.useMutation({
    onSuccess: (data, variables) => {
      if (variables.requestKey !== activeRequestKey.current) return;
      setQuoteSnapshot(variables.kind === "quote" ? {
        organization: variables.organization, region: variables.region, tier: variables.tier, seats: variables.seats, termMonths: variables.termMonths ?? 12,
      } : null);
      setRequestReceipt(data.receiptId);
      setConfirmedBeforeTaxCents(data.totalBeforeTaxCents ?? (variables.kind === "quote" && variables.termMonths !== 6 ? data.annualTotalBeforeTaxCents : null));
      setInquirySaved(true);
      toast.success(tr("Request #" + data.receiptId + " received for staff review.", "Demande no " + data.receiptId + " reçue pour examen par notre équipe."));
    },
    onError: error => toast.error(error.message),
  });
  const requestInquiry = () => {
    if (!inquiryOpen || !organizationName.trim() || !contactName.trim() || !managerEmail.includes("@")) {
      return toast.error(tr("Enter your organization, contact name and valid email.", "Entrez votre organisation, le nom de la personne-ressource et un courriel valide."));
    }
    const common = {
      requestKey,
      name: contactName.trim(),
      email: managerEmail.trim(),
      organization: organizationName.trim().slice(0,128),
      region,
      notes: inquiryNotes.trim(),
      website: honeypot,
      phone: callbackRequested ? callbackPhone.trim() : "",
      callbackRequested,
      preferredCallbackTime: callbackRequested ? preferredCallbackTime.trim() : "",
    };
    if (inquiryOpen === "quote") {
      if (!validSeats) return;
      sendInquiry.mutate({ ...common, kind: "quote", tier, seats, termMonths });
    } else {
      sendInquiry.mutate({ ...common, kind: "pilot" });
    }
  };

  const createTeamCheckout = trpc.stripe.createTeamCheckout.useMutation({
    onSuccess: (result) => { if (result.url) window.location.href = result.url; },
    onError: (error) => {
      if (error.data?.code !== "CONFLICT") toast.error(error.message);
    },
  });

  const stalePrice = createTeamCheckout.error?.data?.code === "CONFLICT" &&
    createTeamCheckout.variables?.tier === tier && createTeamCheckout.variables.termMonths === termMonths;
  const planSwitchDisabled = flexCheckoutBusy || createTeamCheckout.isPending;
  const volumeTier = useMemo(() => getTeamVolumeTier(seats), [seats]);
  const basePrice = getTeamBasePriceCents(region, tier, termMonths);
  const total = getTeamTotalPriceCents(region, tier, seats, termMonths);
  const averageSeatPrice = getTeamEffectiveSeatPriceCents(region, tier, seats, termMonths);
  const effectiveDiscount = getTeamEffectiveDiscountPct(region, tier, seats, termMonths);
  const savings = getTeamSavingsCents(region, tier, seats, termMonths);
  const annualSaving = 2 * getTeamTotalPriceCents(region, "all-access", seats, 6)
    - getTeamTotalPriceCents(region, "all-access", seats, 12);
  const scope = frLabel(getTeamStreamLabel(region, tier));
  const cadence = sixMonth ? t("6 months", "6 mois") : t("12 months", "12 mois");
  const renewal = sixMonth
    ? t("Renews every 6 months until cancelled.", "Renouvellement tous les 6 mois jusqu’à l’annulation.")
    : t("Renews yearly until cancelled.", "Renouvellement annuel jusqu’à l’annulation.");
  const showOrder = (plan: Plan) => {
    if (planSwitchDisabled) return;
    setPlanType(plan);
    requestAnimationFrame(() => {
      workspace.current?.focus({ preventScroll: true });
      workspace.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    });
  };

  const startCheckout = () => {
    if (!validSeats || planSwitchDisabled || stalePrice || planType === "flex") return;
    if (organizationName.trim().length < 2) return toast.error(tr("Enter your organization name.", "Entrez le nom de votre organisation."));
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(managerEmail.trim())) return toast.error(tr("Enter a valid manager email.", "Entrez un courriel de gestionnaire valide."));
    createTeamCheckout.mutate({
      orgName: organizationName.trim(),
      province: region,
      tier,
      termMonths,
      seats,
      expectedTotalBeforeTaxCents: total,
      managerEmail: managerEmail.trim().toLowerCase(),
      analyticsContext: {
        ...getMarketingAttribution("/teams"),
        province: region,
        visitorId: getAnonymousAnalyticsId(),
      },
    });
  };

  return (
    <div className="teams-redesign teams-redesign--public min-h-screen bg-slate-50 text-gray-900">
      <SiteNav currentPath={location} />
      <TeamsHero
        eyebrow={t("Echelon for Teams", "Echelon pour les équipes")}
        heading={t("Train your crew. Track every operator.", "Formez votre équipe. Suivez chaque opérateur.").replace(". ", ".\n")}
        intro={t("Prepare water and wastewater operators for their exams. Assign courses, track progress and sign off on training hours in one place.", "Préparez les opérateurs de l’eau potable et des eaux usées aux examens. Attribuez des cours, suivez les progrès et validez les heures de formation.")}
        actions={<>
          <a href="#team-plans">{t("Compare plans", "Comparer les forfaits")} <ArrowDown size={17} aria-hidden="true" /></a>
          <button type="button" disabled={planSwitchDisabled} onClick={() => openInquiry("pilot")}>{t("Request 3-operator pilot", "Essai pour 3 opérateurs")} <ArrowRight size={16} aria-hidden="true" /></button>
        </>}
      >
        <a className="teams-hiring__jump" href="#hiring">{t("Hiring operators? See a sample assessment report ↓", "Vous recrutez ? Consultez un exemple de rapport ↓")}</a>
      </TeamsHero>
      <TrustedOrganizations />
      <main className="teams-redesign__content" id="team-plans">
        <section aria-labelledby="team-plans-title">
          <div className="teams-product-intro">
            <h2 id="team-plans-title">{t("Choose a plan for your crew", "Choisissez un forfait pour votre équipe")}</h2>
            <p>{t("Prices for new plans in CAD per operator, before tax.", "Prix des nouveaux forfaits en dollars canadiens par opérateur, avant taxes.")}</p>
          </div>
          <div className="teams-plan-grid">
            <button type="button" disabled={planSwitchDisabled} aria-pressed={planType === "flex"} onClick={() => showOrder("flex")} className="teams-plan-card">
              <span className="teams-plan-title"><BookOpen aria-hidden="true" />{t("Teams Flex", "Équipes Flex")}</span>
              <span className="teams-plan-price">{t("From", "Dès")} <strong>{cad(TEAM_FLEX_FROM_CENTS)}</strong> {t("/ course", "/ cours")}</span>
              <span className="teams-plan-description">{t("Each operator gets 6 months of access to one course. Combine courses in one order.", "Chaque opérateur a accès à un cours pendant 6 mois. Regroupez plusieurs cours dans une même commande.")}</span>
              <span className="teams-plan-detail">{t("Ontario OIT · 1+ operators · Other prices vary", "OIT en Ontario · Dès 1 opérateur · Tarif variable")}</span>
              <span className="teams-plan-renewal">{t("Pay once · 6 months from activation", "Paiement unique · 6 mois dès l’activation")}</span>
              <span className="teams-plan-action">{t("Explore Flex", "Voir Flex")} <ArrowRight aria-hidden="true" /></span>
            </button>
            <button type="button" disabled={planSwitchDisabled} aria-pressed={sixMonth} onClick={() => showOrder("six-month")} className="teams-plan-card">
              <span className="teams-plan-title"><CalendarClock aria-hidden="true" />{t("Teams 6-Month", "Équipes 6 mois")}</span>
              <span className="teams-plan-price"><strong>{cad(getTeamBasePriceCents(region, "all-access", 6))}</strong> {t("/ 6 months", "/ 6 mois")}</span>
              <span className="teams-plan-description">{t("Assign courses across all four streams to operators preparing for multiple exams.", "Donnez accès aux quatre volets. Attribuez plusieurs examens selon les objectifs de chaque opérateur.")}</span>
              <span className="teams-plan-detail">{t("All Streams · 5+ operators", "Tous les volets · 5 opérateurs ou plus")}</span>
              <span className="teams-plan-renewal">{t("Renews every 6 months until cancelled", "Renouvellement tous les 6 mois jusqu’à l’annulation")}</span>
              <span className="teams-plan-action">{t("Explore 6 months", "Voir le forfait de 6 mois")} <ArrowRight aria-hidden="true" /></span>
            </button>
            <button type="button" disabled={planSwitchDisabled} aria-pressed={planType === "annual"} onClick={() => showOrder("annual")} className="teams-plan-card">
              <span className="teams-plan-title"><Layers3 aria-hidden="true" />{t("Teams Annual", "Équipes Annuel")}</span>
              <span className="teams-plan-price teams-annual-prices">
                <span>{t("Single stream", "Un volet")}<strong>{cad(getTeamBasePriceCents(region, "stream-water"))}</strong></span>
                <span>{t("All Streams", "Tous les volets")}<strong>{cad(getTeamBasePriceCents(region, "all-access"))}</strong></span>
              </span>
              <span className="teams-plan-description">{t("Choose one stream for the whole crew or cover all four for a full year.", "Choisissez un volet pour toute l’équipe ou les quatre pour l’année.")}</span>
              <span className="teams-plan-detail">{t("12 months · 5+ operators", "12 mois · 5 opérateurs ou plus")}</span>
              <span className="teams-plan-renewal">{t("Renews yearly until cancelled", "Renouvellement annuel jusqu’à l’annulation")}</span>
              <span className="teams-plan-action">{t("Explore annual", "Voir l'annuel")} <ArrowRight aria-hidden="true" /></span>
            </button>
          </div>
        </section>
        <div className="teams-workspace" ref={workspace} tabIndex={-1} id="team-order">
          {planType === "flex" ? <FlexOrderBuilder initialRegion={region} onCheckoutBusyChange={setFlexCheckoutBusy} /> : (
            <section className="teams-config-panel">
              <h2>{sixMonth ? t("Set up six-month access", "Configurer l’accès de six mois") : t("Configure an annual plan", "Configurer un forfait annuel")}</h2>
              <p>{t("Each licence is for one named operator. Manager access is included.", "Chaque licence est attribuée à un opérateur nommé. L’accès du gestionnaire est inclus.")}</p>
              <div className="teams-config-row">
                <Label htmlFor="annual-region">{t("Province or region", "Province ou région")}</Label>
                <Select value={region} disabled={planSwitchDisabled} onValueChange={value => { if (isCanadianTeamRegion(value)) setRegion(value); }}>
                  <SelectTrigger id="annual-region"><SelectValue /></SelectTrigger>
                  <SelectContent>{CANADIAN_TEAM_REGION_VALUES.map(r => <SelectItem key={r} value={r}>{frLabel(TEAM_REGION_LABELS[r])}</SelectItem>)}</SelectContent>
                </Select>
                {region === "nova-scotia" && <small>{t("Nova Scotia uses WPI exam content. Treatment covers Classes I to IV. Distribution and collection cover Classes I to III.", "La Nouvelle-Écosse utilise les examens WPI. Le traitement couvre les classes I à IV. La distribution et la collecte couvrent les classes I à III.")}</small>}
              </div>
              <div className="teams-config-row">
                <span id="annual-access-scope-label">{t("Course access", "Accès aux cours")}</span>
                {sixMonth ? <div className="teams-included">
                  <strong><Check size={16} aria-hidden="true"/> {scope}</strong>
                  <p>{ANNUAL_TIERS.slice(0,4).map(item => frLabel(getTeamStreamLabel(region,item))).join(" · ")}</p>
                </div> : <>
                  <div role="group" aria-labelledby="annual-access-scope-label" className="teams-scope">
                    <button type="button" disabled={planSwitchDisabled} aria-pressed={tier === "all-access"} onClick={() => setAnnualTier("all-access")}>{t("All Streams","Tous les volets")} <strong>{money(getTeamBasePriceCents(region,"all-access"))}</strong></button>
                    <button type="button" disabled={planSwitchDisabled} aria-pressed={tier !== "all-access"} onClick={() => { if (tier === "all-access") setAnnualTier("stream-water"); }}>{t("Single stream","Un volet")} <strong>{money(getTeamBasePriceCents(region,"stream-water"))}</strong></button>
                  </div>
                  {tier !== "all-access" && <Select disabled={planSwitchDisabled} value={tier} onValueChange={value => { const selected = ANNUAL_TIERS.find(tier => tier === value); if (selected) setAnnualTier(selected); }}>
                    <SelectTrigger aria-label={t("Choose a stream", "Choisir un volet")}><SelectValue /></SelectTrigger>
                    <SelectContent>{ANNUAL_TIERS.slice(0,4).map(option => <SelectItem key={option} value={option}>{frLabel(getTeamStreamLabel(region,option))}</SelectItem>)}</SelectContent>
                  </Select>}
                  <small>{frLabel(getTeamStreamDescription(region, tier))}</small>
                </>}
              </div>
              <div className="teams-config-row">
                <Label htmlFor="annual-operator-licences">{t("Number of operators", "Nombre d’opérateurs")}</Label>
                <div className="teams-quantities">
                  <Input id="annual-operator-licences" type="number" min={5} max={500} step={1} required disabled={planSwitchDisabled} aria-invalid={!validSeats} aria-describedby="licence-hint" value={seatInput} onChange={e=>setSeatInput(e.target.value)} />
                  <div role="group" aria-label={t("Preset licence quantities", "Quantités de licences suggérées")}>
                    {[5, 10, 25, 50, 100].map(n => <button key={n} type="button" disabled={planSwitchDisabled} aria-pressed={validSeats && seats === n} onClick={() => setSeatInput(String(n))}>{n}</button>)}
                  </div>
                </div>
                <small role={validSeats ? undefined : "alert"} id="licence-hint">{t("Enter 5 to 500 operators. Volume discounts start with the 10th licence.", "Entrez de 5 à 500 opérateurs. Les rabais commencent à la 10ᵉ licence.")}</small>
              </div>
              <details className="teams-bands">
                <summary>{t("Volume pricing", "Prix selon le volume")} <ChevronDown size={17} aria-hidden="true"/></summary>
                <small>{t("Graduated discounts apply only to licences in each volume band.", "Les rabais dégressifs s’appliquent seulement aux licences de chaque tranche.")}</small>
                {TEAM_VOLUME_TIERS.map(band => <div key={band.label} data-current={validSeats && band === volumeTier}>
                  <span>{frLabel(band.label)} · {band.discountPct ? t(`${band.discountPct}% off`, `${band.discountPct} % de rabais`) : t("list price", "prix courant")}</span>
                  <strong>{money(Math.round(basePrice * (1 - band.discountPct / 100)))}</strong>
                </div>)}
              </details>
              <div className="teams-config-help">
                <Button type="button" disabled={!validSeats || planSwitchDisabled} variant="outline" onClick={() => openInquiry("quote")}><FileText size={16} aria-hidden="true" />{t("Request official quote / PO", "Soumission officielle ou bon de commande")}</Button>
                <p>{t("Our team reviews purchasing requests before issuing an invoice.", "Notre équipe examine chaque demande avant d’émettre une facture.")}</p>
              </div>
            </section>
          )}
          {planType !== "flex" ? <aside className="teams-invoice">
            <h2>{t("Order summary", "Sommaire de la commande")}</h2>
            <div className="teams-bill" aria-live="polite" aria-atomic="true">
              <div><strong>{scope}</strong><span>{cadence}</span></div>
              {validSeats ? <>
                <div><span>{t(`${seats} operators × ${money(basePrice)}`, `${seats} opérateurs × ${money(basePrice)}`)}</span><span>{money(seats * basePrice)}</span></div>
                {savings > 0 && <div className="teams-discount"><span>{t(`Blended discount: ${effectiveDiscount}%`, `Rabais moyen de ${effectiveDiscount} %`)}</span><span>−{money(savings)}</span></div>}
                <div className="teams-bill-total"><span>{t("Total before tax", "Total avant taxes")}</span><strong>{cad(total)}</strong></div>
                <small>{t(`${money(averageSeatPrice)} per operator on average`, `${money(averageSeatPrice)} par opérateur en moyenne`)}</small>
              </> : <p>{t("Enter a valid operator count to see your total.", "Entrez un nombre valide pour voir le total.")}</p>}
            </div>
            <div className="teams-renewal"><RotateCw size={16} aria-hidden="true"/>{renewal}</div>
            {!sixMonth && tier === "all-access" && <small className="mt-2 block leading-relaxed">
              {t("This price applies to new subscriptions. Existing subscribers keep their current rate at renewal.",
                "Ce tarif s’applique aux nouveaux abonnements. Les abonnés actuels conservent leur tarif au renouvellement.")}
            </small>}
            {validSeats && tier === "all-access" && <div className="teams-comparison">
              {sixMonth ? <button type="button" disabled={planSwitchDisabled} onClick={() => {setAnnualTier("all-access"); setPlanType("annual");}}>
                {t(`Switch to annual and save ${cad(annualSaving)} over 12 months`, `Passez au forfait annuel et économisez ${cad(annualSaving)} sur 12 mois`)} <ArrowRight size={16} aria-hidden="true"/>
              </button> : t(`You save ${cad(annualSaving)} compared with two six-month terms.`, `Vous économisez ${cad(annualSaving)} par rapport à deux périodes de six mois.`)}
            </div>}
            <div className="teams-config-row">
              <Label htmlFor="annual-organization-name">{t("Organization name", "Nom de l’organisation")}</Label>
              <Input id="annual-organization-name" autoComplete="organization" maxLength={200} disabled={planSwitchDisabled} value={organizationName} onChange={event=>setOrganizationName(event.target.value)} placeholder={t("City or utility", "Ville ou service public")} />
              <Label htmlFor="annual-manager-email">{t("Manager email", "Courriel du gestionnaire")}</Label>
              <Input id="annual-manager-email" type="email" autoComplete="email" maxLength={320} disabled={planSwitchDisabled} value={managerEmail} onChange={event=>setManagerEmail(event.target.value)} placeholder={t("Work email", "Courriel professionnel")} />
            </div>
            {stalePrice && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
              {t("The price has changed. Refresh the page and review the new total before checking out.",
                "Le prix a changé. Actualisez la page et vérifiez le nouveau total avant de payer.")}
            </p>}
            <Button onClick={startCheckout} disabled={!validSeats || planSwitchDisabled || stalePrice} className="teams-checkout-button">
              {createTeamCheckout.isPending ? t("Opening secure checkout…","Ouverture du paiement sécurisé…") : validSeats ? t(`Start ${seats}-seat ${sixMonth ? "6-month" : "annual"} plan`, `Commencer le forfait de ${cadence} pour ${seats} opérateurs`) : t("Continue to checkout", "Passer au paiement")} <ArrowRight size={18} aria-hidden="true"/>
            </Button>
            <small className="teams-secure"><LockKeyhole size={13} aria-hidden="true"/>{t("Stripe checkout and paid invoice", "Paiement Stripe et facture acquittée")}</small>
          </aside> : <aside className="teams-invoice">
            <h2>{t("How Flex works", "Comment fonctionne Flex")}</h2>
            <ul className="teams-benefits">{[
              t("Choose a course and quantity for each group of operators.", "Choisissez un cours et une quantité par groupe d’opérateurs."),
              t("Combine different exams on one invoice. Each pass covers one operator and one course.", "Regroupez plusieurs examens sur une facture. Chaque accès couvre un opérateur et un cours."),
              t("Invite operators from the manager dashboard. Their six months start at activation.", "Invitez les opérateurs depuis votre tableau de bord. Les six mois commencent à l’activation."),
              t("Pay once. Flex passes do not renew automatically.", "Payez une seule fois. Les accès Flex ne se renouvellent pas automatiquement."),
            ].map(item=><li key={item}><CheckCircle2 size={18} aria-hidden="true"/>{item}</li>)}</ul>
          </aside>}
        </div>
        {planType !== "flex" && <div className="teams-cta"><Users aria-hidden="true" size={20}/>{t("Preparing for one exam per operator?", "Un seul examen par opérateur?")} <button disabled={planSwitchDisabled} onClick={()=>showOrder("flex")}>{t("Build a Flex order", "Préparer une commande Flex")}</button></div>}
        <section className="teams-features">
          <h2>{t("Included with every plan", "Inclus dans chaque forfait")}</h2>
          <ul className="teams-benefits">{features().map(feature => <li key={feature}><CheckCircle2 size={19} aria-hidden="true"/>{feature}</li>)}</ul>
        </section>
        <TeamsHiring />
        <p className="mt-8 flex flex-wrap items-baseline gap-x-2 gap-y-2 text-sm text-slate-600">
          {t("Need custom software or training for your water utility?", "Besoin de logiciels ou de formations sur mesure pour votre service des eaux?")}
          <Link href="/municipal-solutions" className="font-semibold text-[#1757b8] underline underline-offset-4 hover:text-[#10458f]">
            {t("Explore municipal solutions", "Découvrez nos solutions municipales")}
          </Link>
        </p>
      </main>
      {inquiryOpen && <Dialog open onOpenChange={open => { if (!open) closeInquiry(); }}>
        <DialogContent className="teams-redesign-dialog w-[calc(100vw-2rem)] max-w-lg max-h-[90vh] overflow-y-auto bg-white">
        <style>{`@media print {
          @page { size: A4; margin: 16mm; }
          body * { visibility: hidden !important; }
          .municipal-pricing-summary, .municipal-pricing-summary * { visibility: visible !important; }
          .municipal-pricing-summary { position: fixed !important; inset: 0; width: 100%; padding: 24px; background: white !important; border: 0 !important; }
          .municipal-print-hidden { display: none !important; }
        }`}</style>
        <DialogHeader>
          <DialogTitle>{inquiryOpen === "quote" ? t("Municipal quotation request", "Demande de soumission municipale") : t("14-day three-operator evaluation request", "Demande d'essai de 14 jours pour trois opérateurs")}</DialogTitle>
          <DialogDescription>{t("Send a nonbinding request to Echelon Institute for staff review. No operator access or payment is created.", "Envoyez une demande sans engagement à Echelon Institute pour examen par notre équipe. Aucun accès ni paiement n'est créé.")}</DialogDescription>
        </DialogHeader>
          {inquirySaved ? <div className="mt-4 space-y-4">
              <p className="text-sm">{t(`Request #${requestReceipt ?? "—"} received for staff review. No access or invoice has been issued.`, `Demande no ${requestReceipt ?? "—"} reçue pour examen par notre équipe. Aucun accès ni aucune facture n'a été émis.`)}</p>
              {inquiryOpen === "quote" && quoteSnapshot && confirmedBeforeTaxCents !== null && (
                <div className="municipal-pricing-summary rounded-lg border border-slate-200 bg-white p-5 text-sm">
                  <div className="text-base font-bold text-slate-900">{t("Echelon Institute — Municipal Pricing Estimate", "Echelon Institute — Estimation de prix municipale")}</div>
                  <p className="mt-1 text-slate-600">{t(`Request reference: #${requestReceipt} · Status: Pending review`, `Référence de la demande : no ${requestReceipt} · Statut : en attente d'examen`)}</p>
                  <div className="mt-4 space-y-1">
                    <p>{t("Organization:", "Organisation :")} {quoteSnapshot.organization}</p>
                    <p>{t("Region:", "Région :")} {frLabel(TEAM_REGION_LABELS[quoteSnapshot.region])}</p>
                    <p>{t("Requested product:", "Produit demandé :")} {frLabel(getTeamStreamLabel(quoteSnapshot.region, quoteSnapshot.tier))}</p>
                    <p>{quoteSnapshot.termMonths === 6 ? t("Named six-month operator licences:", "Licences nominatives de six mois :") : t("Named annual operator licences:", "Licences annuelles nominatives :")} {quoteSnapshot.seats}</p>
                    <p className="pt-2 font-semibold">{quoteSnapshot.termMonths === 6 ? t("Six-month amount before tax:", "Montant pour six mois avant taxes :") : t("Annual amount before applicable taxes:", "Montant annuel avant taxes applicables :")} {money(confirmedBeforeTaxCents)}</p>
                  </div>
                  <p className="mt-4 border-t pt-3 text-xs text-slate-600">
                    {t("For budgeting only. This is NOT a signed or binding quotation, purchase order, invoice, proof of payment, or promise of entitlement. Taxes, procurement terms, and payment method require confirmation from Echelon Institute.", "Pour la planification budgétaire seulement. Ce document N'EST PAS une soumission signée ou ferme, un bon de commande, une facture, une preuve de paiement ni une promesse d'accès. Les taxes, les conditions d'achat et le mode de paiement doivent être confirmés par Echelon Institute.")}
                  </p>
                  <Button type="button" className="municipal-print-hidden mt-3" variant="outline" onClick={() => window.print()}>{t("Print / Save PDF summary", "Imprimer / enregistrer le résumé en PDF")}</Button>
                </div>
              )}
            </div> :
            <form className="space-y-4" onSubmit={event => {event.preventDefault();requestInquiry();}}>
              <div><Label htmlFor="inquiry-organization">{t("Organization", "Organisation")}</Label><Input id="inquiry-organization" required maxLength={200} value={organizationName} onChange={e=>setOrganizationName(e.target.value)} /></div>
              <div>
                <Label htmlFor="inquiry-region">{t("Province or region", "Province ou région")}</Label>
                <Select value={region} disabled={sendInquiry.isPending} onValueChange={value => { if (isCanadianTeamRegion(value)) setRegion(value); }}>
                  <SelectTrigger id="inquiry-region" className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent className="z-[203]">{CANADIAN_TEAM_REGION_VALUES.map(teamRegion => <SelectItem key={teamRegion} value={teamRegion}>{frLabel(TEAM_REGION_LABELS[teamRegion])}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="inquiry-contact-name">{t("Contact name", "Personne-ressource")}</Label><Input id="inquiry-contact-name" required maxLength={100} value={contactName} onChange={e=>setContactName(e.target.value)} /></div>
              <div><Label htmlFor="inquiry-work-email">{t("Work email", "Courriel professionnel")}</Label><Input id="inquiry-work-email" required type="email" maxLength={320} value={managerEmail} onChange={e=>setManagerEmail(e.target.value)} /></div>
              <div>
                <Label htmlFor="callback-phone">{t("Phone for a callback", "Téléphone pour un rappel")}</Label>
                <Input id="callback-phone" type="tel" autoComplete="tel" disabled={!callbackRequested} required={callbackRequested} maxLength={32} value={callbackPhone} onChange={e=>setCallbackPhone(e.target.value)} />
                {!callbackRequested && <p className="mt-2 text-xs text-slate-500">{t("If you would like a callback, check the box below to enter your number.", "Pour demander un rappel, cochez la case ci-dessous avant de saisir votre numéro.")}</p>}
              </div>
              <label className="flex items-start gap-2 text-sm text-slate-600"><input type="checkbox" checked={callbackRequested} onChange={e => {
                const checked = e.target.checked;
                setCallbackRequested(checked);
                if (!checked) {
                  setCallbackPhone("");
                  setPreferredCallbackTime("");
                }
              }} className="mt-1" />{t(MUNICIPAL_CALLBACK_NOTICE, "Vous pouvez m'appeler au numéro ci-dessus au sujet de cette demande. Cela ne m'inscrit pas aux appels ni aux textos promotionnels.")}</label>
              {callbackRequested && <div><Label htmlFor="callback-time">{t("Preferred callback time and time zone (optional)", "Moment et fuseau horaire préférés pour le rappel (facultatif)")}</Label><Input id="callback-time" maxLength={120} value={preferredCallbackTime} onChange={e=>setPreferredCallbackTime(e.target.value)} placeholder={t("e.g. weekdays 9–11 a.m. Eastern", "ex. en semaine de 9 h à 11 h, heure de l'Est")} /></div>}
              {inquiryOpen === "quote" && <p className="rounded-lg bg-slate-50 p-3 text-sm">{t(`${seats} ${scope} licences · ${cadence} · ${cad(total)} before tax. ${renewal} This is an estimate.`, `${seats} licences · ${scope} · ${cadence} · ${cad(total)} avant taxes. ${renewal} Estimation seulement.`)}</p>}
              <div><Label htmlFor="inquiry-requirements">{t("Requirements (optional)", "Besoins (facultatif)")}</Label><textarea id="inquiry-requirements" maxLength={500} rows={3} className="w-full rounded-lg border p-2" value={inquiryNotes} onChange={e=>setInquiryNotes(e.target.value)} /></div>
              <div className="hidden" aria-hidden="true"><label htmlFor="request-website">Website (leave blank)</label><input id="request-website" type="text" tabIndex={-1} autoComplete="off" value={honeypot} onChange={e=>setHoneypot(e.target.value)} /></div>
              <Button type="submit" disabled={sendInquiry.isPending}>{sendInquiry.isPending ? t("Submitting…", "Envoi…") : t("Submit request", "Envoyer la demande")}</Button>
            </form>}
          <Button className="mt-3" type="button" variant="ghost" onClick={closeInquiry}>{t("Close", "Fermer")}</Button>
        </DialogContent>
      </Dialog>}
      <SiteFooter />
    </div>
  );
}
