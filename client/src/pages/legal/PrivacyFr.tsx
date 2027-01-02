// Politique de confidentialité, version française de client/src/pages/Privacy.tsx.
// Garder les deux versions alignées : toute modification de l'une doit être reportée dans l'autre.
import { PrivacyAdsControls } from "@/components/GoogleAdsNotice";
import { LegalHeader, LegalSection } from "./LegalSection";

const LINK = { color: "#3B82F6" } as const;
const PRIVACY_MAIL = "mailto:abello@echeloninstitute.ca?subject=Demande%20de%20confidentialit%C3%A9";

export default function PrivacyFr() {
  return (
    <>
      <LegalHeader title="Confidentialité et sécurité" updated="Mise à jour le 28 décembre 2026" />

      <LegalSection title="1. Qui nous sommes">
        <p>Echelon Institute est une plateforme indépendante de préparation aux examens pour les opérateurs en eau potable et en eaux usées au Canada et aux États-Unis. Nous ne sommes pas une autorité de certification.</p>
        <p>Personne-ressource pour la confidentialité : <a href={PRIVACY_MAIL} style={LINK}>abello@echeloninstitute.ca</a>. Nous répondons aux demandes d'accès, de rectification et aux plaintes dans un délai raisonnable.</p>
      </LegalSection>

      <LegalSection title="2. Renseignements que nous recueillons">
        <p>Nous recueillons les renseignements suivants lorsque vous utilisez Echelon :</p>
        <ul>
          <li><strong>Adresse courriel :</strong> sert à identifier votre compte, à rétablir l'accès et à envoyer les reçus d'achat et les rappels d'étude.</li>
          <li><strong>Numéro de téléphone et demandes de rappel :</strong> recueillis pour le soutien lié à un achat ou, si vous le choisissez, lorsque vous nous demandez de vous appeler au sujet d'une soumission municipale ou d'une demande d'essai. Pour un rappel demandé, nous conservons avec la demande le numéro, le moment préféré, la version de l'avis d'autorisation et l'heure d'acceptation enregistrée par le serveur. Un numéro de téléphone ne vous inscrit pas aux appels ni aux textos promotionnels.</li>
          <li><strong>Renseignements de paiement :</strong> traités entièrement par Stripe. Echelon ne conserve jamais votre numéro de carte de crédit, votre code de sécurité ni vos renseignements de paiement complets.</li>
          <li><strong>Activité de pratique et de formation :</strong> questions répondues, exactitude, niveaux de confiance, signets, type d'activité, temps d'étude enregistré par la plateforme et dates des séances. Ces données alimentent votre plan d'étude, votre score de préparation et votre relevé d'heures de formation.</li>
          <li><strong>Date d'examen :</strong> si vous choisissez de l'indiquer, elle sert à calculer votre compte à rebours et vos recommandations de rythme, à envoyer des rappels d'étude avant l'examen, puis un ou deux courriels après l'examen pour vous demander votre résultat et vos commentaires facultatifs.</li>
          <li><strong>Renseignements sur l'appareil, le navigateur, l'adresse IP et les événements de sécurité :</strong> servent à sécuriser les comptes, à prévenir les abus et à diagnostiquer les problèmes du service.</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Utilisation de vos renseignements">
        <ul>
          <li>Donner accès aux cours que vous avez achetés.</li>
          <li>Personnaliser votre plan d'étude, votre score de préparation et les réponses du tuteur IA.</li>
          <li>Envoyer les reçus d'achat, les liens de rétablissement d'accès et les rappels d'étude.</li>
          <li>Répondre à votre demande et, seulement si vous le demandez, vous appeler à ce sujet.</li>
          <li>Aider les gestionnaires d'équipe à suivre la progression des opérateurs (forfaits Équipes seulement).</li>
          <li>Détecter et prévenir la fraude et les abus.</li>
        </ul>
        <p>Nous ne vendons pas vos renseignements personnels à des tiers.</p>
      </LegalSection>

      <LegalSection title="4. Stockage et sécurité des données">
        <ul>
          <li>Les renseignements peuvent être traités ou stockés au Canada, aux États-Unis ou dans un autre pays où un fournisseur de services exerce ses activités. Ils peuvent donc être assujettis aux lois de ce territoire.</li>
          <li>Aucun mot de passe n'est conservé. Nous utilisons des liens magiques et des codes à usage unique pour l'authentification.</li>
          <li>Toutes les connexions sont chiffrées par HTTPS/TLS.</li>
          <li>Le traitement des paiements est assuré par Stripe, certifié PCI DSS de niveau 1.</li>
          <li>Les jetons d'accès sont de courte durée et signés avec un secret conservé sur le serveur.</li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Tuteur IA et données">
        <p>Lorsque vous utilisez le tuteur IA, vos questions et ses réponses sont conservées pour garder le fil de la conversation pendant votre séance. Des résumés de séance sont conservés pour améliorer les réponses futures du tuteur pour votre compte. Vos conversations ne servent pas à entraîner des modèles d'IA publics.</p>
      </LegalSection>

      <LegalSection title="6. Données des équipes et des organisations">
        <p>Si un employeur ou un service public vous donne accès, les gestionnaires autorisés peuvent voir l'activation des cours, l'activité de pratique, le temps d'étude enregistré par la plateforme, les dates et durées des séances, les indicateurs de préparation, les résumés des sujets faibles, les dates d'examen que vous indiquez et les résultats d'examen enregistrés dans la plateforme. Un gestionnaire ou un ORO peut signer un instantané immuable du relevé de formation, qui reste accessible à l'opérateur. Les gestionnaires ne reçoivent pas le texte des conversations privées avec le tuteur IA ni le contenu des réponses individuelles. Certains dossiers peuvent devoir être conservés après une demande de suppression pour des raisons contractuelles, de relevés de formation, de sécurité, juridiques ou de rapports globaux.</p>
      </LegalSection>

      <LegalSection title="6a. Fonctions facultatives de la communauté">
        <div id="community-privacy" style={{ scrollMarginTop: 96 }}>
          <p><strong>Profil professionnel.</strong> Vous pouvez indiquer votre situation professionnelle, votre employeur, votre région, votre intérêt pour Teams et votre choix de participer au programme des ambassadeurs. Un code dérivé de votre courriel vérifié relie vos choix à votre compte. Pour planifier la formation, nous comparons les noms des employeurs aux abonnements Teams actifs et comptons les personnes qui détiennent un accès individuel payé en cours. Le rapport interne masque les groupes et les totaux inférieurs à trois. L’enregistrement du profil ne déclenche aucun contact avec votre employeur et ne lui donne pas accès à votre dossier. Vous pouvez passer la question ou <a href="/community#employer" style={LINK}>modifier ou supprimer votre profil</a>.</p>
          <p><strong>Groupes d’étude.</strong> Nous enregistrons un identifiant codé pour chaque membre, l’état des invitations, la date d’adhésion et la participation hebdomadaire. Nous vérifions vos réponses pour confirmer la fin du défi. Les autres membres voient la taille du groupe, ses progrès et ses séries, sans noms, réponses ni résultats individuels. Dans un petit groupe, les autres pourraient deviner qui a participé. Partagez les invitations seulement avec des personnes de confiance. Vous pouvez quitter un groupe dans Communauté.</p>
          <p><strong>Offres de parrainage.</strong> Lorsque ces offres sont disponibles, nous utilisons votre courriel vérifié, les codes, les tentatives de vérification, les références d’achat et l’état du paiement pour vérifier l’admissibilité, éviter les demandes en double et accorder ou retirer les récompenses. Les personnes qui parrainent voient le total des récompenses sans les noms ni les courriels des acheteurs.</p>
          <p><strong>Partage.</strong> Vous décidez de partager une invitation, un message de réussite à un examen ou une demande de remboursement ou de formation en équipe. Vérifiez le texte et tout reçu avant l’envoi. L’application choisie et les destinataires reçoivent les renseignements que vous envoyez.</p>
        </div>
      </LegalSection>

      <LegalSection title="7. Vos droits">
        <ul>
          <li><strong>Accès :</strong> demander une copie des données que nous détenons à votre sujet.</li>
          <li><strong>Rectification :</strong> demander la correction de données inexactes.</li>
          <li><strong>Suppression :</strong> demander la suppression de votre compte et des données associées.</li>
          <li><strong>Portabilité :</strong> télécharger ou demander une copie de votre historique de pratique et d'heures de formation.</li>
        </ul>
        <p>Pour exercer un droit ou déposer une plainte relative à la confidentialité, écrivez à <a href={PRIVACY_MAIL} style={LINK}>abello@echeloninstitute.ca</a>. Nous pourrions devoir vérifier votre identité. Si notre réponse ne vous satisfait pas, vous pouvez communiquer avec le Commissariat à la protection de la vie privée du Canada ou avec l'autorité provinciale ou étatique compétente, comme la Commission d'accès à l'information au Québec.</p>
      </LegalSection>

      <LegalSection title="8. Témoins et stockage pour l'analyse">
        <p>Lorsque la mesure de l’activité est permise, nous conservons dans votre onglet, pour la durée de la session, un code court associé à une publicité Meta reconnue au Canada ou aux États-Unis. Un nouveau lien de campagne remplace l’attribution précédente. Les administrateurs d’Echelon peuvent comparer les visites, les débuts de pratique, les nouvelles demandes de plan d’étude et les achats de cours par campagne. Nous utilisons un hachage à sens unique du courriel pour les nouvelles demandes. Nous transmettons le code de la publicité à Stripe lors du paiement individuel et le conservons avec la commande payée. Ces rapports ne transmettent aucun événement à Meta. Le refus de la mesure et les signaux Do Not Track et Global Privacy Control désactivent cette attribution.</p>
        <p>Les administrateurs autorisés d'Echelon peuvent consulter l'activité d'apprentissage enregistrée ainsi que les dates et méthodes des connexions réussies, afin de soutenir les apprenants et d'exploiter le service. Les nouveaux rapports internes de connexion conservent un identifiant de compte dérivé par le serveur ou un hachage à sens unique du courriel vérifié, la méthode et l'heure, et non les mots de passe, codes, jetons, adresses IP, historiques de navigation ni le texte des conversations avec le tuteur. Ils respectent les refus de mesure existants, Do Not Track et Global Privacy Control. L'historique des connexions peut être incomplet; le temps d'étude enregistré n'est pas le temps total passé en ligne. Ces rapports ne sont pas transmis à des services publicitaires ou d'analyse publique.</p>
        <p>Nous pouvons conserver une invitation à un groupe ou un code de parrainage dans le stockage de session de votre onglet pendant la connexion ou le paiement. Si vous vérifiez votre courriel pour une offre de parrainage, un témoin signé qui contient votre courriel et le code de l’offre peut confirmer cette vérification pendant 30 minutes au maximum.</p>
        <p>Echelon utilise des témoins pour maintenir votre session après la connexion. Les rapports internes sur le produit conservent aussi, dans le stockage local, un identifiant de navigateur pseudonyme persistant; le serveur le hache avant d'enregistrer les événements. Les catégories d'acquisition sont conservées pour la session du navigateur. Vous pouvez effacer les témoins et le stockage local dans les paramètres de votre navigateur; la <a href="/account" style={LINK}>page Compte</a> offre aussi des commandes de déconnexion.</p>
        <p>Notre outil d'analyse publique ne reçoit que des chemins de page et des catégories autorisés, les valeurs dynamiques étant remplacées par des modèles de route. Il ne reçoit ni chaînes de requête, ni fragments, ni référents, ni titres de page personnels, ni champs d'événement arbitraires. Les pages d'authentification, d'invitation, de réclamation, d'activation, de confirmation d'achat et les pages privées des apprenants sont exclues des rapports de pages.</p>
        <p>La mesure Google Ads démarre automatiquement sur les pages publiques approuvées et pour les achats vérifiés, sans demande d'autorisation à l'écran. Elle mesure quelles annonces mènent à des visites et à des achats. Nos paramètres de consentement Google par défaut autorisent les témoins publicitaires et l'attribution des clics publicitaires au Canada, sauf au Québec, et aux États-Unis. Toutes les autres régions, dont l'EEE, le Royaume-Uni, la Suisse et le Québec, conservent par défaut le refus du stockage publicitaire et des données publicitaires des utilisateurs. Google peut envoyer des signaux limités sans témoins dans ces régions; aucune autorisation de témoins n'est déduite de la navigation ni du bouton de mesure de cette page.</p>
        <p>Google peut recevoir des renseignements sur le navigateur, l'appareil et le réseau, dont votre adresse IP, et traiter des données à l'extérieur du Canada. Les URL des pages d'arrivée publiques ne contiennent que des chemins approuvés et des identifiants de clic Google Ads limités. Les requêtes d'URL générales, fragments, courriels, numéros de téléphone, jetons d'accès et l'activité privée des apprenants ne sont pas envoyés dans nos données de mesure. La mesure d'un achat confirmé contient le montant réel, la devise de paiement et un identifiant de commande à sens unique pour éviter les doublons, et non votre identifiant de session Stripe ni vos coordonnées. Nous n'activons pas les conversions améliorées, la publicité personnalisée ni les audiences de remarketing.</p>
        <p>Vous pouvez désactiver la mesure Google ci-dessous sans perdre l'accès à vos études. Les refus existants et les signaux de refus Global Privacy Control et Do Not Track du navigateur sont respectés; pour ces navigateurs, notre balise Google ne se charge pas et n'envoie aucun signal sans témoins. La désactivation efface ses témoins d'attribution internes et actualise la page. Votre préférence et des marqueurs non personnels servant à éviter les doublons sont enregistrés dans le stockage local de ce navigateur. Si cette préférence ne peut pas être lue, la mesure Google reste désactivée. La <a href="https://policies.google.com/privacy?hl=fr" style={LINK}>Politique de confidentialité de Google</a> explique ses traitements.</p>
        <PrivacyAdsControls />
      </LegalSection>

      <LegalSection title="9. Fournisseurs de services, conservation et transferts">
        <p>Nous faisons appel à des fournisseurs de services pour le traitement des paiements, l'hébergement et l'infrastructure de base de données, l'envoi de courriels, l'analyse, la surveillance des erreurs et les fonctions d'IA. Ils ne peuvent traiter que les renseignements nécessaires à leur service, selon leurs propres obligations contractuelles et légales.</p>
        <p>Les dossiers de compte, d'achat et d'apprentissage sont conservés tant qu'un compte ou une relation institutionnelle est active, puis seulement le temps raisonnablement nécessaire au rétablissement de l'accès, aux rapports contractuels, à la sécurité, à la fiscalité, aux différends et aux obligations légales. Les codes d'authentification sont de courte durée. Nous révisons périodiquement les dossiers qui n'ont plus d'utilité commerciale ou légale afin de les supprimer ou de les dépersonnaliser.</p>
      </LegalSection>

      <LegalSection title="10. Communications marketing">
        <p>Les messages transactionnels, comme les reçus, les liens d'accès, les avis de sécurité et les communications liées au service, sont nécessaires au fonctionnement de la plateforme. Les messages promotionnels ne sont envoyés que lorsque la loi le permet et comprennent un moyen de se désabonner. Vous pouvez refuser les courriels promotionnels ou les rappels d'étude sans perdre l'accès à vos cours.</p>
      </LegalSection>

      <LegalSection title="11. Modification de la politique">
        <p>Nous pouvons mettre à jour cette politique de temps à autre. Les changements importants seront communiqués par courriel aux abonnés actifs. La date de « dernière mise à jour » en haut de cette page indique la plus récente révision.</p>
      </LegalSection>

      <div className="public-legal-contact" style={{ marginTop: 48, padding: "20px 24px", background: "#fff", borderRadius: 12, border: "1px solid #E2E8F0", textAlign: "center" }}>
        <p style={{ color: "#5B6B82", fontSize: 13, margin: "0 0 8px" }}>Des questions sur la confidentialité ou le traitement des données?</p>
        <a href="mailto:abello@echeloninstitute.ca?subject=Question%20de%20confidentialit%C3%A9" style={{ color: "#3B82F6", fontWeight: 700, fontSize: 13 }}>Écrire à abello@echeloninstitute.ca →</a>
      </div>
    </>
  );
}
