import { useMemo, useRef, useState } from "react";
import SiteFooter from "@/components/SiteFooter";
import { Link, useLocation } from "wouter";
import { Building2, CheckCircle2, Users, FileText, FlaskConical, CalendarClock, ArrowRight } from "lucide-react";
import {
  type TeamStreamTier,
  type CanadianTeamRegion,
  TEAM_REGION_LABELS,
  CANADIAN_TEAM_REGION_VALUES,
  isCanadianTeamRegion,
  getTeamStreamDescription,
  getTeamStreamLabel,
  TEAM_VOLUME_TIERS,
  formatTeamPriceCAD,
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
import TrustedOrganizations from "@/components/TrustedOrganizations";
import { useT, tr, currentSiteLanguage } from "@/lib/siteLanguage";
import { frLabel } from "@/lib/frenchLabels";

const ANNUAL_TIERS: TeamStreamTier[] = [
  "stream-water",
  "stream-wastewater",
  "stream-water-dist",
  "stream-wastewater-coll",
  "all-access",
];

/** Whole-dollar CAD amount in the site language (449 $ in French, $449 in English; cents only when present). */
function money(cents: number): string {
  if (currentSiteLanguage() !== "fr") return formatTeamPriceCAD(cents);
  const digits = cents % 100 !== 0 ? 2 : 0;
  return new Intl.NumberFormat("fr-CA", { style: "currency", currency: "CAD", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(cents / 100);
}

// Built while rendering so the wording follows the site language.
const features = () => [
  tr("Released question banks, mock exams, flashcards, and AI Tutor access", "Banques de questions offertes, examens blancs, cartes mémoire et accès au tuteur IA"),
  tr("Manager dashboard for licence assignment and operator progress", "Tableau de bord du gestionnaire pour attribuer les licences et suivre les opérateurs"),
  tr("Named-operator licensing with practical onboarding controls", "Licences nominatives et outils simples pour intégrer les opérateurs"),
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
  const jurisdiction = readCheckoutJurisdiction(window.location.search);
  if (jurisdiction === "NS") return "nova-scotia";
  if (jurisdiction && jurisdiction !== "ON") return "western";
  return "ontario";
}

export default function Teams() {
  const [location] = useLocation();
  const [flexCheckoutBusy, setFlexCheckoutBusy] = useState(false);
  const t = useT();
  const [planType, setPlanType] = useState<"annual" | "flex">("annual");
  const [region, setRegion] = useState<CanadianTeamRegion>(() => readSavedTeamRegion());
  const [tier, setTier] = useState<TeamStreamTier>("all-access");
  const [seats, setSeats] = useState(5);
  const [seatInput, setSeatInput] = useState("5");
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
  const [quoteSnapshot, setQuoteSnapshot] = useState<{ organization: string; region: CanadianTeamRegion; tier: TeamStreamTier; seats: number } | null>(null);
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
        organization: variables.organization, region: variables.region, tier: variables.tier, seats: variables.seats,
      } : null);
      setRequestReceipt(data.receiptId);
      setConfirmedBeforeTaxCents(data.annualTotalBeforeTaxCents);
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
      sendInquiry.mutate({ ...common, kind: "quote", tier, seats });
    } else {
      sendInquiry.mutate({ ...common, kind: "pilot" });
    }
  };

  const createTeamCheckout = trpc.stripe.createTeamCheckout.useMutation({
    onSuccess: (result) => { if (result.url) window.location.href = result.url; },
    onError: (error) => toast.error(error.message),
  });

  const planSwitchDisabled = flexCheckoutBusy;
  const volumeTier = useMemo(() => getTeamVolumeTier(seats), [seats]);
  const basePrice = getTeamBasePriceCents(region, tier);
  const annualTotal = getTeamTotalPriceCents(region, tier, seats);
  const averageSeatPrice = getTeamEffectiveSeatPriceCents(region, tier, seats);
  const effectiveDiscount = getTeamEffectiveDiscountPct(region, tier, seats);
  const savings = getTeamSavingsCents(region, tier, seats);

  const commitSeats = () => {
    const nextSeats = Number.parseInt(seatInput, 10);
    if (!Number.isInteger(nextSeats) || nextSeats < 5 || nextSeats > 500) {
      setSeatInput(String(seats));
      toast.error(tr("Annual Teams plans require 5 to 500 operator licences.", "Les forfaits annuels Équipes exigent de 5 à 500 licences d'opérateur."));
      return;
    }
    setSeats(nextSeats);
    setSeatInput(String(nextSeats));
  };

  const startAnnualCheckout = () => {
    if (!organizationName.trim()) return toast.error(tr("Enter your organization name.", "Entrez le nom de votre organisation."));
    if (!managerEmail.trim() || !managerEmail.includes("@")) return toast.error(tr("Enter a valid manager email.", "Entrez un courriel de gestionnaire valide."));
    createTeamCheckout.mutate({
      orgName: organizationName.trim(),
      province: region,
      tier,
      seats,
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
      <section className="teams-redesign__hero px-6 text-center">
        <div className="mx-auto max-w-4xl">
          <div className="teams-hero-eyebrow"><Building2 aria-hidden="true" className="h-4 w-4" />{t("Teams for utilities & municipalities", "Équipes pour services publics et municipalités")}</div>
          <h1>{t("Train your crew. Track every operator.", "Formez votre équipe. Suivez chaque opérateur.")}</h1>
          <p className="teams-hero-intro">{t("Flexible exam preparation for utilities and employers.", "Préparation aux examens flexible pour les services publics et les employeurs.")}</p>
          <p className="teams-hero-assurance">{t("Named operator licences · Stripe checkout and paid invoice", "Licences nominatives · Paiement Stripe et facture acquittée")}</p>
        </div>
      </section>

      <TrustedOrganizations />

      <main className="teams-redesign__content mx-auto max-w-6xl px-6 py-12">
        <section className="teams-product-switch mx-auto mb-10">
          <div className="teams-product-intro">
            <h2>{t("Choose the right team product", "Choisissez la bonne formule d'équipe")}</h2>
            <p>{t("Annual plans support ongoing workforce development. Flex is for a defined exam-prep cohort.", "Les forfaits annuels soutiennent la formation continue du personnel. Flex convient à un groupe précis qui prépare un examen.")}</p>
          </div>
          <div className="teams-plan-grid mt-6 grid gap-5 md:grid-cols-2">
            <button type="button" disabled={planSwitchDisabled} aria-pressed={planType === "annual"} onClick={() => setPlanType("annual")} className={`teams-plan-card ${planType === "annual" ? "teams-plan-card--active" : ""} text-left transition`}>
              <span className="teams-plan-icon" aria-hidden="true"><Users /></span>
              <span className="teams-plan-copy">
                <span className="teams-plan-title">{t("Teams Annual", "Équipes Annuel")}</span>
                <span className="teams-plan-description">{t("Year-round access for a named operator across one stream or all streams. Best for workforce training programs.", "Accès toute l'année pour un opérateur nommé, dans un volet ou dans tous les volets. Idéal pour les programmes de formation du personnel.")}</span>
                <span className="teams-plan-price">{t(`Single stream: CA${formatTeamPriceCAD(getTeamBasePriceCents(region, "stream-water"))} · All streams: CA${formatTeamPriceCAD(getTeamBasePriceCents(region, "all-access"))}. Both are per operator per year, with a 5-seat minimum.`, `Un volet : ${money(getTeamBasePriceCents(region, "stream-water"))} CA · Tous les volets : ${money(getTeamBasePriceCents(region, "all-access"))} CA. Par opérateur par année, avec un minimum de 5 licences.`)}</span>
                <span className="teams-plan-action">{t("Explore annual", "Voir l'annuel")} <ArrowRight aria-hidden="true" /></span>
              </span>
            </button>
            <button type="button" disabled={planSwitchDisabled} aria-pressed={planType === "flex"} onClick={() => setPlanType("flex")} className={`teams-plan-card ${planType === "flex" ? "teams-plan-card--active" : ""} text-left transition`}>
              <span className="teams-plan-icon" aria-hidden="true"><CalendarClock /></span>
              <span className="teams-plan-copy">
                <span className="teams-plan-title">{t("Teams Flex", "Équipes Flex")}</span>
                <span className="teams-plan-description">{t("Each operator gets 6 months of access to one course. Combine courses in one order.", "Chaque opérateur a accès à un cours pendant 6 mois. Regroupez plusieurs cours dans une même commande.")}</span>
                <span className="teams-plan-price">{t(`Ontario OIT · CA${money(TEAM_FLEX_FROM_CENTS)} per operator for 6 months. Pay once. Prices vary by course and region.`, `OIT en Ontario · ${money(TEAM_FLEX_FROM_CENTS)} CA par opérateur pour 6 mois. Paiement unique. Les prix varient selon le cours et la région.`)}</span>
                <span className="teams-plan-action">{t("Explore Flex", "Voir Flex")} <ArrowRight aria-hidden="true" /></span>
              </span>
            </button>
          </div>
        </section>

        {planType === "flex" ? <section className="mx-auto max-w-2xl"><FlexOrderBuilder initialRegion={region} onCheckoutBusyChange={setFlexCheckoutBusy} /></section> : <section className="teams-annual-workspace grid items-start gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="teams-config-panel rounded-2xl border border-slate-200 bg-white p-7 shadow-xl shadow-slate-200/50">
            <h2 className="text-xl font-bold text-slate-900">{t("Configure an annual plan", "Configurer un forfait annuel")}</h2>
            <p className="mt-1 text-sm text-slate-600">{t("One annual licence is assigned to one named operator. Licences have a five-seat minimum and renew yearly until cancelled.", "Chaque licence annuelle est attribuée à un opérateur nommé. Le minimum est de cinq licences, renouvelées chaque année jusqu'à l'annulation.")}</p>
            <div className="mt-6 space-y-5">
              <div><Label htmlFor="annual-region">{t("Province or region", "Province ou région")}</Label><Select value={region} onValueChange={(value) => { if (isCanadianTeamRegion(value)) setRegion(value); }}><SelectTrigger id="annual-region" className="mt-2"><SelectValue /></SelectTrigger><SelectContent>{CANADIAN_TEAM_REGION_VALUES.map((teamRegion) => <SelectItem key={teamRegion} value={teamRegion}>{frLabel(TEAM_REGION_LABELS[teamRegion])}</SelectItem>)}</SelectContent></Select>{region === "nova-scotia" && <p className="mt-2 text-xs leading-relaxed text-slate-500">{t("Nova Scotia operators prepare with the shared WPI exam content. The province certifies Water Treatment and Wastewater Treatment Classes I to IV, and Water Distribution and Wastewater Collection Classes I to III.", "Les opérateurs de la Nouvelle-Écosse se préparent avec le contenu commun des examens WPI. La province certifie le traitement de l'eau potable et des eaux usées des classes I à IV, et la distribution de l'eau et la collecte des eaux usées des classes I à III.")}</p>}</div>
              <div><span id="annual-access-scope-label" className="flex items-center gap-2 text-sm leading-none font-medium select-none">{t("Annual access scope", "Portée de l'accès annuel")}</span><div role="group" aria-labelledby="annual-access-scope-label" className="mt-2 grid gap-2 sm:grid-cols-2">{ANNUAL_TIERS.map((annualTier) => <button key={annualTier} type="button" aria-pressed={tier === annualTier} onClick={() => setTier(annualTier)} className={`teams-tier-option ${tier === annualTier ? "teams-tier-option--active" : ""} rounded-xl border p-3 text-left transition ${tier === annualTier ? "border-blue-700 bg-blue-50 ring-1 ring-blue-700" : "border-slate-200 hover:border-slate-300"}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold text-slate-900">{frLabel(getTeamStreamLabel(region, annualTier))}</span><span className="text-sm font-bold text-blue-700">{money(getTeamBasePriceCents(region, annualTier))}</span></div><p className="mt-1 text-xs leading-relaxed text-slate-500">{frLabel(getTeamStreamDescription(region, annualTier))}</p></button>)}</div></div>
              <div><Label htmlFor="annual-operator-licences">{t("Annual operator licences", "Licences annuelles d'opérateur")}</Label><p id="annual-operator-licences-hint" className="mt-1 text-xs text-slate-500">{t("Graduated discounts apply only to licences in each volume band.", "Les rabais dégressifs s'appliquent seulement aux licences de chaque tranche de volume.")}</p><div className="mt-2 flex items-center gap-3"><Input id="annual-operator-licences" aria-describedby="annual-operator-licences-hint" type="number" min={5} max={500} value={seatInput} onChange={(event) => setSeatInput(event.target.value)} onBlur={commitSeats} onKeyDown={(event) => { if (event.key === "Enter") commitSeats(); }} className="w-28" /><span className="text-sm text-slate-500">{t("named operators", "opérateurs nommés")}</span></div><div role="group" aria-label={t("Preset licence quantities", "Quantités de licences suggérées")} className="mt-3 flex flex-wrap gap-2">{[5, 10, 25, 50, 100].map((count) => <button key={count} type="button" aria-pressed={seats === count} onClick={() => { setSeats(count); setSeatInput(String(count)); }} className={`teams-seat-chip ${seats === count ? "teams-seat-chip--active" : ""} rounded-full border px-3 py-1 text-xs font-semibold ${seats === count ? "border-blue-900 bg-blue-900 text-white" : "border-slate-200 text-slate-600 hover:border-blue-300"}`}>{count}</button>)}</div></div>
              <div className="teams-price-summary rounded-xl border border-blue-100 bg-gradient-to-br from-blue-50 to-blue-50 p-5"><div className="flex justify-between gap-5"><span className="text-sm text-slate-600">{t("Average per operator / year", "Moyenne par opérateur par année")}</span><span className="text-xl font-bold text-blue-700">{money(averageSeatPrice)}</span></div><div className="mt-3 flex justify-between gap-5 border-t border-blue-100 pt-3"><span className="text-sm font-medium text-slate-700">{t(`Total before tax (${seats} licences)`, `Total avant taxes (${seats} licences)`)}</span><span className="text-xl font-bold text-slate-900">{money(annualTotal)}</span></div>{savings > 0 && <p className="mt-3 text-xs font-semibold text-blue-700">{t(`Blended discount: ${effectiveDiscount}% · you save ${money(savings)} against list price.`, `Rabais moyen : ${effectiveDiscount} % · vous économisez ${money(savings)} par rapport au prix courant.`)}</p>}</div>

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => openInquiry("quote")}><FileText className="mr-2 h-4 w-4" /> Request official quote / PO</Button>
                <Button type="button" variant="outline" onClick={() => openInquiry("pilot")}><FlaskConical className="mr-2 h-4 w-4" /> Request 3-operator pilot</Button>
              </div>
              <p className="text-xs text-slate-500">{t("Requests are manually reviewed. No automatic invoices or pilot entitlements are issued.", "Les demandes sont examinées par notre équipe. Aucune facture ni aucun accès d'essai n'est créé automatiquement.")}</p>
              <div className="space-y-1"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t("Volume pricing", "Prix selon le volume")}</p>{TEAM_VOLUME_TIERS.map((band) => <div key={band.label} className={`flex justify-between rounded-lg px-3 py-2 text-sm ${band === volumeTier ? "bg-blue-50 font-semibold text-blue-950" : "text-slate-600"}`}><span>{frLabel(band.label)}{band.discountPct ? t(` · ${band.discountPct}% off those licences`, ` · ${band.discountPct} % de rabais sur ces licences`) : t(" · list price", " · prix courant")}</span><span>{money(Math.round(basePrice * (1 - band.discountPct / 100)))}{t("/yr", "/an")}</span></div>)}</div>
              <div className="grid gap-4 sm:grid-cols-2"><div><Label htmlFor="annual-organization-name">{t("Organization name", "Nom de l'organisation")}</Label><Input id="annual-organization-name" value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder={t("e.g. Utility name", "ex. nom du service public")} className="mt-2" /></div><div><Label htmlFor="annual-manager-email">{t("Manager email", "Courriel du gestionnaire")}</Label><Input id="annual-manager-email" type="email" value={managerEmail} onChange={(event) => setManagerEmail(event.target.value)} placeholder={t("e.g. operations manager email", "ex. courriel du gestionnaire des opérations")} className="mt-2" /></div></div>
              <Button onClick={startAnnualCheckout} disabled={createTeamCheckout.isPending} className="teams-checkout-button h-12 w-full bg-gradient-to-r from-blue-900 to-blue-700 text-base font-bold text-white hover:opacity-95">{createTeamCheckout.isPending ? t("Opening secure checkout…", "Ouverture du paiement sécurisé…") : t(`Start ${seats}-seat ${getTeamStreamLabel(region, tier)} plan — ${money(annualTotal)}/year`, `Commencer le forfait ${frLabel(getTeamStreamLabel(region, tier))} pour ${seats} licences — ${money(annualTotal)}/an`)}</Button>
            </div>
          </div>
          <aside className="space-y-5"><div className="teams-support-card rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h3 className="text-lg font-bold text-slate-900">{t("Annual plan includes", "Le forfait annuel comprend")}</h3><ul className="mt-4 space-y-3">{features().map((feature) => <li key={feature} className="flex gap-3 text-sm leading-relaxed text-slate-600"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />{feature}</li>)}</ul></div><div className="teams-support-card rounded-2xl border border-cyan-100 bg-cyan-50 p-6"><h3 className="text-base font-bold text-slate-900">{t("Need a specific exam only?", "Besoin d'un seul examen?")}</h3><p className="mt-2 text-sm leading-relaxed text-slate-600">{t("With Teams Flex, each operator gets a 6-month pass for their chosen course. Retake Extensions are available once per activated Course Pass.", "Avec Équipes Flex, chaque opérateur reçoit un laissez-passer de 6 mois pour le cours de son choix. Une prolongation pour reprise est offerte une fois par laissez-passer activé.")}</p><Button variant="outline" disabled={planSwitchDisabled} onClick={() => setPlanType("flex")} className="mt-4 border-blue-600 text-blue-800 hover:bg-blue-100">{t("Build a Flex order", "Préparer une commande Flex")}</Button></div></aside>
        </section>}
        <div className="mt-10 text-center text-sm text-slate-600">{t("Training one operator? Flex Course Passes are available for a single operator with supervisor reporting. Annual plans have a five-seat minimum.", "Vous formez un seul opérateur? Les laissez-passer Flex sont offerts pour un seul opérateur, avec suivi par le superviseur. Les forfaits annuels exigent au moins cinq licences.")}</div>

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
                    <p>{t("Named annual operator licences:", "Licences annuelles nominatives :")} {quoteSnapshot.seats}</p>
                    <p className="pt-2 font-semibold">{t("Annual amount before applicable taxes:", "Montant annuel avant taxes applicables :")} {money(confirmedBeforeTaxCents)}</p>
                  </div>
                  <p className="mt-4 border-t pt-3 text-xs text-slate-600">
                    {t("For budgeting only. This is NOT a signed or binding quotation, purchase order, invoice, proof of payment, or promise of entitlement. Taxes, procurement terms, and payment method require confirmation from Echelon Institute.", "Pour la planification budgétaire seulement. Ce document N'EST PAS une soumission signée ou ferme, un bon de commande, une facture, une preuve de paiement ni une promesse d'accès. Les taxes, les conditions d'achat et le mode de paiement doivent être confirmés par Echelon Institute.")}
                  </p>
                  <Button type="button" className="municipal-print-hidden mt-3" variant="outline" onClick={() => window.print()}>{t("Print / Save PDF summary", "Imprimer / enregistrer le résumé en PDF")}</Button>
                </div>
              )}
            </div> :
            <form className="mt-4 space-y-3" onSubmit={event => {event.preventDefault();requestInquiry();}}>
              <div><Label htmlFor="inquiry-organization">{t("Organization", "Organisation")}</Label><Input id="inquiry-organization" required maxLength={200} value={organizationName} onChange={e=>setOrganizationName(e.target.value)} /></div>
              <div>
                <Label htmlFor="inquiry-region">{t("Province or region", "Province ou région")}</Label>
                <Select value={region} disabled={sendInquiry.isPending} onValueChange={value => { if (isCanadianTeamRegion(value)) setRegion(value); }}>
                  <SelectTrigger id="inquiry-region" className="mt-2"><SelectValue /></SelectTrigger>
                  <SelectContent>{CANADIAN_TEAM_REGION_VALUES.map(teamRegion => <SelectItem key={teamRegion} value={teamRegion}>{frLabel(TEAM_REGION_LABELS[teamRegion])}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div><Label htmlFor="inquiry-contact-name">{t("Contact name", "Personne-ressource")}</Label><Input id="inquiry-contact-name" required maxLength={100} value={contactName} onChange={e=>setContactName(e.target.value)} /></div>
              <div><Label htmlFor="inquiry-work-email">{t("Work email", "Courriel professionnel")}</Label><Input id="inquiry-work-email" required type="email" maxLength={320} value={managerEmail} onChange={e=>setManagerEmail(e.target.value)} /></div>
              <div>
                <Label htmlFor="callback-phone">{t("Phone for a callback", "Téléphone pour un rappel")}</Label>
                <Input id="callback-phone" type="tel" autoComplete="tel" disabled={!callbackRequested} required={callbackRequested} maxLength={32} value={callbackPhone} onChange={e=>setCallbackPhone(e.target.value)} />
                {!callbackRequested && <p className="mt-1 text-xs text-slate-500">{t("If you would like a callback, check the box below to enter your number.", "Pour demander un rappel, cochez la case ci-dessous avant de saisir votre numéro.")}</p>}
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
              {inquiryOpen === "quote" && <p className="rounded-lg bg-slate-50 p-3 text-sm">{t(`${seats} annual ${getTeamStreamLabel(region,tier)} seats: ${formatTeamPriceCAD(annualTotal)} before tax (indicative, not a formal quote).`, `${seats} licences annuelles ${frLabel(getTeamStreamLabel(region,tier))} : ${money(annualTotal)} avant taxes (à titre indicatif, pas une soumission officielle).`)}</p>}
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
