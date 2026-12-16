import { Link } from "wouter";
import { ArrowRight, Briefcase, FileSignature, Gauge, UserX } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { customers } from "@/lib/trustedOrganizations";
import { COURSE_PASS_BAND_PRICES, TEAMS_ALL_ACCESS_MIN_SEATS, VOLUME_BANDS } from "@shared/pricingCatalogue";
import { getTeamBasePriceCents } from "@shared/teamPricing";
import "./HomepageTeams.css";

const cad = (cents: number) => `CA$${(cents / 100).toLocaleString("en-CA", { maximumFractionDigits: 2 })}`;

/** Starting prices come from the live pricing catalogue, so the homepage never drifts from checkout. */
export function teamPriceSummary() {
  const annualFrom = getTeamBasePriceCents("ontario", "stream-water");
  const flexFrom = Math.min(...Object.values(COURSE_PASS_BAND_PRICES).map(band => band.threeMonthCents));
  const maxDiscount = Math.round(Math.max(...VOLUME_BANDS.map(band => band.rate)) * 100);
  return { annualFrom: cad(annualFrom), flexFrom: cad(flexFrom), minSeats: TEAMS_ALL_ACCESS_MIN_SEATS, maxDiscount };
}

type SampleOperator = { name: string; course: string; last: string; estimate: number; status: "ready" | "track" | "exam" | "stalled" };

export default function HomepageTeams() {
  const t = useT();
  const price = teamPriceSummary();
  const sample: SampleOperator[] = [
    { name: "M. Tremblay", course: t("Class 2 Water", "Eau potable, classe 2"), last: t("Today", "Aujourd'hui"), estimate: 82, status: "ready" },
    { name: "J. Singh", course: t("Class 1 Wastewater", "Eaux usées, classe 1"), last: t("2 days ago", "Il y a 2 jours"), estimate: 66, status: "track" },
    { name: "R. Chen", course: t("Water OIT", "OIT eau potable"), last: t("Yesterday", "Hier"), estimate: 58, status: "exam" },
    { name: "A. Okafor", course: t("Class 1 Distribution", "Distribution, classe 1"), last: t("19 days ago", "Il y a 19 jours"), estimate: 41, status: "stalled" },
  ];
  const statusLabel: Record<SampleOperator["status"], string> = {
    ready: t("Ready", "Prêt"),
    track: t("On track", "En bonne voie"),
    exam: t("Exam in 12 days", "Examen dans 12 jours"),
    stalled: t("Stalled", "Inactif"),
  };
  const benefits = [
    { icon: Gauge, title: t("Know who is ready before exam day", "Sachez qui est prêt avant l'examen"), body: t("Each operator's study estimate, your team's pass rate this term and alerts when an exam date is close.", "L'estimation d'étude de chaque opérateur, le taux de réussite de l'équipe et des alertes à l'approche d'un examen.") },
    { icon: UserX, title: t("Catch stalled operators early", "Repérez tôt les opérateurs inactifs"), body: t("See who has stopped practising while there is still time to help.", "Voyez qui a cessé de pratiquer pendant qu'il est encore temps d'aider.") },
    { icon: FileSignature, title: t("Training-hour records you can sign", "Des heures de formation que vous pouvez signer"), body: t("Study time is recorded by the platform. Managers review it and sign a frozen record for their files.", "Le temps d'étude est enregistré par la plateforme. Le gestionnaire le révise et signe un relevé figé pour ses dossiers.") },
    { icon: Briefcase, title: t("Check knowledge when hiring", "Vérifiez les connaissances à l'embauche"), body: t("Invite applicants to a knowledge assessment. It informs your decision and never makes it.", "Invitez les candidats à une évaluation des connaissances. Elle éclaire votre décision sans jamais la prendre.") },
  ];
  const customerNames = customers.map(customer => customer.name);
  return (
    <section id="teams" className="homepage-teams" aria-labelledby="homepage-team-title">
      <div className="homepage-teams-inner">
        <div className="homepage-teams-copy">
          <span className="homepage-kicker">{t("For utilities and employers", "Pour les municipalités et les employeurs")}</span>
          <h2 id="homepage-team-title">{t("Get your crew certified. Keep the proof.", "Faites certifier votre équipe. Gardez la preuve.")}</h2>
          <p className="homepage-teams-lead">{t("One manager dashboard for every operator's exam preparation: assign licences, see who is ready and who has stalled, and sign off training-hour records when the work is done. Set-up is self-serve: buy licences online, assign your operators, and they can start practising right away.", "Un seul tableau de bord pour la préparation de tous vos opérateurs : attribuez les licences, voyez qui est prêt ou inactif, et signez les relevés d'heures de formation. L'installation est autonome : achetez les licences en ligne, attribuez-les à vos opérateurs et ils peuvent pratiquer aussitôt.")}</p>
          <ul className="homepage-teams-benefits">
            {benefits.map(({ icon: Icon, title, body }) => (
              <li key={title}><span className="homepage-teams-icon" aria-hidden="true"><Icon size={20} /></span><span><strong>{title}</strong><small>{body}</small></span></li>
            ))}
          </ul>
        </div>

        <figure className="homepage-teams-dashboard" aria-label={t("Example manager dashboard with sample data", "Exemple de tableau de bord avec données fictives")}>
          <div className="homepage-teams-dash-head">
            <strong>{t("Manager dashboard", "Tableau de bord du gestionnaire")}</strong>
            <span>{t("Sample data", "Données fictives")}</span>
          </div>
          <dl className="homepage-teams-stats">
            <div><dt>{t("Operators", "Opérateurs")}</dt><dd>12</dd></div>
            <div><dt>{t("Practised this week", "Actifs cette semaine")}</dt><dd>9</dd></div>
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
          <figcaption><FileSignature size={15} aria-hidden="true" /> {t("Training-hour records ready to sign for 3 operators", "Relevés d'heures prêts à signer pour 3 opérateurs")}</figcaption>
        </figure>
      </div>

      <div className="homepage-teams-offer">
        <dl className="homepage-teams-plans">
          <div><dt>{t("Teams Annual", "Équipes annuel")}</dt><dd><strong>{t(`From ${price.annualFrom}`, `À partir de ${price.annualFrom}`)}</strong> {t("per operator / year", "par opérateur / an")}</dd><dd><small>{t(`${price.minSeats}-licence minimum · up to ${price.maxDiscount}% volume discount`, `Minimum de ${price.minSeats} licences · jusqu'à ${price.maxDiscount} % de rabais sur volume`)}</small></dd></div>
          <div><dt>{t("Teams Flex", "Équipes Flex")}</dt><dd><strong>{t(`From ${price.flexFrom}`, `À partir de ${price.flexFrom}`)}</strong> {t("per operator", "par opérateur")}</dd><dd><small>{t("3- or 6-month course licences for one exam cohort", "Licences de 3 ou 6 mois pour une cohorte d'examen")}</small></dd></div>
          <div><dt>{t("Municipalities", "Municipalités")}</dt><dd><strong>{t("Quote, PO or pilot", "Soumission, bon de commande ou projet pilote")}</strong></dd><dd><small>{t("Try it with 3 operators before you commit", "Essayez avec 3 opérateurs avant de vous engager")}</small></dd></div>
        </dl>
        <div className="homepage-teams-actions">
          <Link href="/teams" className="homepage-primary-button">{t("See team plans and pricing", "Voir les forfaits d'équipe")} <ArrowRight size={17} aria-hidden="true" /></Link>
          <Link href="/teams?request=pilot" className="homepage-teams-secondary">{t("Request a 3-operator pilot", "Demander un projet pilote")} <ArrowRight size={16} aria-hidden="true" /></Link>
          <a href="mailto:abello@echeloninstitute.ca?subject=Employer%20training%20enquiry" className="homepage-teams-email">{t("Or email us about your team", "Ou écrivez-nous au sujet de votre équipe")}</a>
        </div>
        <p className="homepage-teams-reassure">{t("Quote and pilot requests are reviewed by a person. Nothing is invoiced and no access is created until you approve.", "Les demandes de soumission et de projet pilote sont revues par une personne. Rien n'est facturé et aucun accès n'est créé sans votre approbation.")}</p>
        {customerNames.length > 0 && <p className="homepage-teams-proof">{t("Used by operators at", "Utilisé par des opérateurs de")} {customerNames.join(" · ")}. {t("The signable training-hours record and the hiring assessments both exist because the managers who use Echelon asked for them.", "Le relevé d'heures à signer et les évaluations d'embauche existent parce que les gestionnaires qui utilisent Echelon les ont demandés.")}</p>}
      </div>
    </section>
  );
}
