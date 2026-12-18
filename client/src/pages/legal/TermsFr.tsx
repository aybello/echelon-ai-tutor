// Conditions d'utilisation, version française de client/src/pages/Terms.tsx.
// Garder les deux versions alignées : toute modification de l'une doit être reportée dans l'autre.
import { INDIVIDUAL_REFUND_SUMMARY_FR, REFUND_CONTACT_EMAIL, TEAM_REFUND_SUMMARY_FR } from "@shared/refundPolicy";
import { LegalHeader, LegalSection } from "./LegalSection";

export default function TermsFr() {
  return (
    <>
      <LegalHeader title="Conditions d'utilisation" updated="Dernière mise à jour : 28 août 2026" />

      <LegalSection title="1. Acceptation des conditions">
        <p>En accédant à Echelon Institute (« Echelon », « nous ») ou en l'utilisant, vous acceptez d'être lié par les présentes conditions d'utilisation. Si vous ne les acceptez pas, n'utilisez pas la plateforme.</p>
      </LegalSection>

      <LegalSection title="2. Description du service">
        <p>Echelon Institute est une plateforme indépendante de préparation aux examens pour les opérateurs en eau potable et en eaux usées au Canada et aux États-Unis. Nous offrons des questions de pratique, des examens blancs, un tutorat assisté par l'IA, des cartes mémoire et des ressources d'étude.</p>
        <p><strong>Echelon n'est ni affilié au MEPP, à l'OWWCO, au WPI, à l'EOCP, au ministère de l'Emploi et de la Solidarité sociale du Québec ou à une autorité de certification d'un État américain, ni approuvé par ces organismes.</strong> En Ontario, la certification relève du cadre ontarien de certification des opérateurs; l'EOCP dessert la Colombie-Britannique et le Yukon; au Québec, les certificats de qualification sont délivrés par le ministère de l'Emploi et de la Solidarité sociale. Les candidats doivent confirmer les exigences en vigueur auprès de leur propre autorité.</p>
      </LegalSection>

      <LegalSection title="3. Comptes et accès">
        <ul>
          <li>L'accès est lié à l'adresse courriel utilisée lors du paiement. Vous devez garder votre adresse courriel à jour.</li>
          <li>Vous pouvez rétablir l'accès sur n'importe quel appareil en entrant votre courriel d'achat à la page Compte.</li>
          <li>Vous ne pouvez pas partager, vendre ou transférer votre accès à une autre personne.</li>
          <li>L'accès dure pendant la période indiquée au paiement. Les nouveaux laissez-passer Équipes Flex donnent accès au cours pendant six mois à compter de l’activation. Les laissez-passer existants conservent leur durée initiale.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Utilisation acceptable">
        <p>Vous vous engagez à ne pas :</p>
        <ul>
          <li>reproduire, distribuer ou revendre du contenu d'Echelon sans autorisation écrite;</li>
          <li>utiliser des outils automatisés pour extraire ou télécharger en masse des questions ou du contenu;</li>
          <li>tenter de décompiler, de contourner ou de déjouer les contrôles d'accès;</li>
          <li>utiliser le tuteur IA pour produire du contenu à des fins commerciales en dehors de votre propre préparation à l'examen;</li>
          <li>vous faire passer pour un autre utilisateur ou déformer votre identité.</li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Propriété intellectuelle">
        <p>Tout le contenu d'Echelon, y compris les questions, explications, cartes mémoire, notes d'étude et réponses produites par l'IA, appartient à Echelon Institute ou à ses concédants. Vous pouvez l'utiliser uniquement pour votre préparation personnelle à l'examen. Aucun contenu ne peut être reproduit ou distribué sans autorisation écrite.</p>
      </LegalSection>

      <LegalSection title="6. Paiements et remboursements">
        <p>Tous les paiements sont traités par Stripe. La page de paiement indique la devise avant le paiement. Des taxes peuvent s'ajouter lorsque la loi l'exige.</p>
        <p><strong>Remboursement d'un laissez-passer d'examen individuel :</strong> {INDIVIDUAL_REFUND_SUMMARY_FR}</p>
        <p><strong>Remboursement Équipes :</strong> {TEAM_REFUND_SUMMARY_FR}</p>
        <p>Pour demander un remboursement, écrivez à <a href={`mailto:${REFUND_CONTACT_EMAIL}`} style={{ color: "#3B82F6" }}>{REFUND_CONTACT_EMAIL}</a> en indiquant votre courriel d'achat et votre reçu Stripe.</p>
        <p>Les abonnements se renouvellent automatiquement chaque année, sauf s'ils sont annulés avant la date de renouvellement. Vous pouvez annuler en tout temps à partir de votre page Compte.</p>
      </LegalSection>

      <LegalSection title="7. Exclusion de garanties">
        <p>Echelon est fourni « tel quel », sans garantie d'aucune sorte. Nous ne garantissons pas que l'utilisation d'Echelon mènera à la réussite d'un examen de certification. Le contenu et le format des examens peuvent changer; nous nous efforçons de garder notre banque de questions à jour, mais nous ne pouvons pas garantir qu'elle reflète en tout temps le plus récent programme d'examen.</p>
        <p>Les rapports d'heures de formation indiquent le temps d'étude enregistré par la plateforme. À eux seuls, ils n'établissent pas l'admissibilité à une formation en cours d'emploi ni à des crédits de formation continue. L'employeur, le gestionnaire ou l'ORO et l'autorité de réglementation applicable décident si un relevé signé répond à leurs exigences.</p>
      </LegalSection>

      <LegalSection title="8. Limitation de responsabilité">
        <p>Dans toute la mesure permise par la loi, Echelon Institute n'est pas responsable des dommages indirects, accessoires, spéciaux ou consécutifs découlant de votre utilisation de la plateforme. Notre responsabilité totale envers vous ne peut dépasser le montant que vous avez payé pour votre abonnement ou laissez-passer en cours au cours des 12 mois précédant la réclamation.</p>
      </LegalSection>

      <LegalSection title="9. Droit applicable">
        <p>Les présentes conditions sont régies par les lois de la province d'Ontario, au Canada. Tout différend sera tranché par les tribunaux de l'Ontario.</p>
      </LegalSection>

      <LegalSection title="10. Modification des conditions">
        <p>Nous pouvons mettre à jour ces conditions de temps à autre. Les changements importants seront communiqués par courriel aux abonnés actifs. Continuer d'utiliser Echelon après ces changements constitue une acceptation des conditions mises à jour.</p>
      </LegalSection>

      <LegalSection title="11. Nous joindre">
        <p>Des questions sur ces conditions? Écrivez à <a href="mailto:abello@echeloninstitute.ca" style={{ color: "#3B82F6" }}>abello@echeloninstitute.ca</a>.</p>
      </LegalSection>
    </>
  );
}
