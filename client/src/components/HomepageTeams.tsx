import { Link } from "wouter";
import { ArrowRight, Briefcase, ChevronDown, FileSignature, Gauge, UserX } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { customers } from "@/lib/trustedOrganizations";
import { TEAM_FLEX_FROM_CENTS, TEAMS_ALL_ACCESS_MIN_SEATS, VOLUME_BANDS } from "@shared/pricingCatalogue";
import { getTeamBasePriceCents } from "@shared/teamPricing";
import "./HomepageTeams.css";

const cad = (cents: number) => `CA$${(cents / 100).toLocaleString("en-CA", { maximumFractionDigits: 2 })}`;

/** Starting prices use the shared catalogue; course and term limits stay visible below. */
export function teamPriceSummary() {
  const annualFrom = getTeamBasePriceCents("ontario", "stream-water");
  const maxDiscount = Math.round(Math.max(...VOLUME_BANDS.map(band => band.rate)) * 100);
  return { sixMonth: cad(getTeamBasePriceCents("ontario", "all-access", 6)), annualAll: cad(getTeamBasePriceCents("ontario", "all-access")), annualFrom: cad(annualFrom), flexFrom: cad(TEAM_FLEX_FROM_CENTS), minSeats: TEAMS_ALL_ACCESS_MIN_SEATS, maxDiscount };
}

type SampleOperator = { name: string; course: string; last: string; estimate: number; status: "ready" | "track" | "exam" | "stalled" };

export default function HomepageTeams() {
  const t = useT();
  const price = teamPriceSummary();
  const benefits = [
    { icon: Gauge, title: t("Know who is ready before exam day", "Sachez qui est prêt avant l'examen"), body: t("Each operator's study estimate, your team's pass rate from manager-recorded exam outcomes and alerts when an exam date is close.", "L'estimation d'étude de chaque opérateur, le taux de réussite selon les résultats d'examen consignés par le gestionnaire et des alertes à l'approche d'un examen.") },
    { icon: UserX, title: t("Catch stalled operators early", "Repérez tôt les opérateurs inactifs"), body: t("See who has stopped practising while there is still time to help.", "Voyez qui a cessé de pratiquer pendant qu'il est encore temps d'aider.") },
    { icon: FileSignature, title: t("Training-hour records you can sign", "Des heures de formation que vous pouvez signer"), body: t("Study time is recorded by the platform. Managers review it and sign a frozen record for their files.", "Le temps d'étude est enregistré par la plateforme. Le gestionnaire le révise et signe un relevé figé pour ses dossiers.") },
    { icon: Briefcase, title: t("Check knowledge when hiring", "Vérifiez les connaissances à l'embauche"), body: t("Invite applicants to a knowledge assessment. It informs your decision and never makes it.", "Invitez les candidats à une évaluation des connaissances. Elle éclaire votre décision sans jamais la prendre.") },
  ];
  const customerNames = customers.map(customer => customer.name);
  return (
    <section id="teams" className="homepage-teams" aria-labelledby="homepage-team-title">
      <div className="homepage-teams-summary">
        <div>
          <span className="homepage-kicker">{t("For utilities and employers", "Pour les municipalités et les employeurs")}</span>
          <h2 id="homepage-team-title">{t("Prepare your crew for the certification exam", "Préparez votre équipe à l’examen de certification")}</h2>
          <p className="homepage-teams-lead">{t("Assign licences, see who is ready and who has stalled, and sign off on training hours.", "Attribuez des licences, suivez les progrès de votre équipe et signez les relevés d’heures.")}</p>
        </div>
        <Link href="/teams" className="homepage-primary-button">{t("See team plans and pricing", "Voir les forfaits d'équipe")} <ArrowRight size={17} aria-hidden="true" /></Link>
      </div>
      <details className="homepage-disclosure">
        <summary>{t("Preview the manager dashboard and compare plans", "Découvrir le tableau de bord et comparer les forfaits")} <ChevronDown size={18} aria-hidden="true" /></summary>
        <div className="homepage-teams-inner">
          <div className="homepage-teams-copy">
            <p className="homepage-teams-lead">{t("Self-serve team plans cover Ontario, Western Canada and Nova Scotia. For Quebec employer training needs, email us to confirm course coverage before committing.", "Les forfaits d’équipe en libre-service couvrent l’Ontario, l’Ouest canadien et la Nouvelle-Écosse. Les employeurs du Québec peuvent nous écrire pour confirmer les cours offerts avant de s’engager.")}</p>
            <ul className="homepage-teams-benefits">
              {benefits.map(({ icon: Icon, title, body }) => (
                <li key={title}><span className="homepage-teams-icon" aria-hidden="true"><Icon size={20} /></span><span><strong>{title}</strong><small>{body}</small></span></li>
              ))}
            </ul>
          </div>

          <ManagerDashboardExample />
        </div>

        <div className="homepage-teams-offer">
          <dl className="homepage-teams-plans">
            <div><dt>{t("Teams Flex", "Équipes Flex")}</dt><dd><strong>{t(`From ${price.flexFrom}`, `À partir de ${price.flexFrom}`)}</strong> {t("per operator", "par opérateur")}</dd><dd><small>{t("Ontario OIT, 6-month licence. Pay once. Prices vary by course and region.", "OIT en Ontario, licence de 6 mois. Paiement unique. Les prix varient selon le cours et la région.")}</small></dd></div>
            <div><dt>{t("Teams 6-Month", "Équipes 6 mois")}</dt><dd><strong>{price.sixMonth}</strong> {t("per operator / 6 months", "par opérateur / 6 mois")}</dd><dd><small>{t(`All four streams. ${price.minSeats}-licence minimum. Renews every six months until cancelled.`, `Les quatre volets. Minimum de ${price.minSeats} licences. Renouvellement tous les six mois jusqu’à l’annulation.`)}</small></dd></div>
            <div><dt>{t("Teams Annual", "Équipes annuel")}</dt><dd><strong>{t(`From ${price.annualFrom}`, `À partir de ${price.annualFrom}`)}</strong> {t("per operator / year for one stream", "par opérateur / an pour une filière")}</dd><dd><small>{t(`All Streams ${price.annualAll}. Renews yearly. ${price.minSeats}-licence minimum. Graduated pricing: ${price.maxDiscount}% off licences 50 onward, not the whole order.`, `Tous les volets ${price.annualAll}. Renouvellement annuel. Minimum de ${price.minSeats} licences. Tarification progressive : rabais de ${price.maxDiscount} % dès la 50e licence, pas sur toute la commande.`)}</small></dd></div>
            <div><dt>{t("Municipalities", "Municipalités")}</dt><dd><strong>{t("Quote, PO or pilot", "Soumission, bon de commande ou projet pilote")}</strong></dd><dd><small>{t("Try it with 3 operators before you commit", "Essayez avec 3 opérateurs avant de vous engager")}</small></dd></div>
          </dl>
          <div className="homepage-teams-actions">
            <Link href="/teams?request=pilot" className="homepage-teams-secondary">{t("Request a 3-operator pilot", "Demander un projet pilote")} <ArrowRight size={16} aria-hidden="true" /></Link>
            <a href="mailto:abello@echeloninstitute.ca?subject=Employer%20training%20enquiry" className="homepage-teams-email">{t("Or email us about your team", "Ou écrivez-nous au sujet de votre équipe")}</a>
          </div>
          <p className="homepage-teams-reassure">{t("Quote and pilot requests are reviewed by a person. Nothing is invoiced and no access is created until you approve.", "Les demandes de soumission et de projet pilote sont revues par une personne. Rien n'est facturé et aucun accès n'est créé sans votre approbation.")}</p>
          <p className="homepage-teams-reassure">{t("Echelon provides exam preparation and study-hour records. It does not issue operator certification or award approved training credit.", "Echelon offre la préparation aux examens et des relevés d'heures d'étude. Echelon ne délivre pas de certification d'opérateur ni de crédits de formation approuvés.")}</p>
          {customerNames.length > 0 && <p className="homepage-teams-proof">{t("Used by operators at", "Utilisé par des opérateurs de")} {customerNames.join(" · ")}. {t("Keep manager-reviewed study records and hiring assessments in the same workspace.", "Gardez les relevés d'étude révisés par le gestionnaire et les évaluations d'embauche dans le même espace.")}</p>}
        </div>
      </details>
    </section>
  );
}

export function ManagerDashboardExample({ us = false }: { us?: boolean }) {
  const t = useT();
  const sample: SampleOperator[] = [
    { name: "M. Tremblay", course: t("Class 2 Water", "Eau potable, classe 2"), last: t("Today", "Aujourd'hui"), estimate: 82, status: "ready" },
    { name: "J. Singh", course: t("Class 1 Wastewater", "Eaux usées, classe 1"), last: t("2 days ago", "Il y a 2 jours"), estimate: 66, status: "track" },
    { name: "R. Chen", course: us ? "Class I Collection" : t("Water OIT", "OIT eau potable"), last: t("Yesterday", "Hier"), estimate: 58, status: "exam" },
    { name: "A. Okafor", course: t("Class 1 Distribution", "Distribution, classe 1"), last: t("19 days ago", "Il y a 19 jours"), estimate: 41, status: "stalled" },
  ];
  const statusLabel: Record<SampleOperator["status"], string> = {
    ready: t("Ready", "Prêt"),
    track: t("On track", "En bonne voie"),
    exam: t("Exam in 12 days", "Examen dans 12 jours"),
    stalled: t("Stalled", "Inactif"),
  };
  return (
    <figure className="homepage-teams-dashboard" aria-label={t("Example manager dashboard with sample data", "Exemple de tableau de bord avec données fictives")}>
      <div className="homepage-teams-dash-head">
        <strong>{t("Manager dashboard", "Tableau de bord du gestionnaire")}</strong>
        <span>{t("Sample data", "Données fictives")}</span>
      </div>
      <dl className="homepage-teams-stats">
        <div><dt>{t("Operators", "Opérateurs")}</dt><dd>12</dd></div>
        <div><dt>{us ? "Practiced this week" : t("Practised this week", "Actifs cette semaine")}</dt><dd>9</dd></div>
        <div><dt>{t("Pass rate this term", "Taux de réussite")}</dt><dd>86%</dd></div>
        <div><dt>{t("Need attention", "À surveiller")}</dt><dd className="is-alert">2</dd></div>
      </dl>
      <table className="homepage-teams-table">
        <thead><tr><th scope="col">{t("Operator", "Opérateur")}</th><th scope="col">{t("Last practice", "Dernière pratique")}</th><th scope="col">{t("Study estimate", "Estimation")}</th><th scope="col"><span className="sr-only">{t("Status", "Statut")}</span></th></tr></thead>
        <tbody>
          {sample.map(operator => (
            <tr key={operator.name}>
              <th scope="row"><span>{operator.name}</span><small>{operator.course}</small></th>
              <td>{operator.last}</td>
              <td><span className="homepage-teams-bar" role="img" aria-label={`${operator.estimate}%`}><span style={{ width: `${operator.estimate}%` }} data-status={operator.status} /></span><small>{operator.estimate}%</small></td>
              <td><span className="homepage-teams-chip" data-status={operator.status}>{statusLabel[operator.status]}</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption><FileSignature size={15} aria-hidden="true" /> {us ? "Example study activity for four members of the crew" : t("Training-hour records ready to sign for 3 operators", "Relevés d'heures prêts à signer pour 3 opérateurs")}</figcaption>
    </figure>
  );
}
