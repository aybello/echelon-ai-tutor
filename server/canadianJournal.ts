import { journalArticle } from "../shared/journalArticle";
import type { BlogPost } from "../drizzle/schema";

type Language = "en" | "fr";
const operatorOffice = "https://owwco.ca";
const alberta = "https://www.alberta.ca/water-wastewater-operator-certification";
const eocp = "https://eocp.ca/news/applying-for-an-eocp-exam-in-2027-read-this/";

// One slug and one date per article. Keep titles, examples, links and
// instructions available in both languages without manufacturing DB rows.
const edition = [
  {
    slug: "ontario-oit-module-choice",
    publishedAt: "2026-12-24",
    en: {
      title: "How many Ontario OIT modules should you write?",
      excerpt: "One sitting, one mark and four possible modules. Work backwards from a job posting before you choose your Ontario operator-in-training exam.",
      tags: "Operator Guides, Ontario, OIT, OWWCO, Water, Wastewater",
      body: `
<p>A municipal posting asks for a wastewater collection operator-in-training licence. Your study partner is writing wastewater treatment. Does that cover you too?</p>
<p>In Ontario, collection and treatment are separate OIT modules. Passing only the wastewater treatment module makes you eligible for the corresponding treatment licence. If the job requires collection, include the collection module in your plan.</p>
<h2>Read the posting twice</h2>
<p>First, highlight the work. Sewer mains and lift stations are clues that the crew works in collection. Clarifiers and effluent sampling suggest treatment. Second, find the exact certificate or licence required. A small municipality may assign both kinds of work to the same position. Ask which credentials you need at hiring and which you can obtain later.</p>
<p>The Ontario Water Wastewater Certification Office lists four choices. Water treatment and water distribution and supply lead to drinking water certificates. Wastewater treatment and wastewater collection lead to wastewater licences.</p>
<h2>Budget the same three hours</h2>
<p>OWWCO describes 40 general questions plus the modules you select. You can write one through four modules in a single sitting. The exam lasts three hours and the exam fee stays the same across those choices. You receive one overall mark. Every added module uses part of the same time budget.</p>
<p>Try a rehearsal for a job that calls for both wastewater modules. Suppose the general section takes you 55 minutes. Set aside 15 minutes for review. That leaves 110 minutes, or 55 minutes per module if you divide it evenly. If one takes much longer, shift time between the two and try again. These are practice targets you can adjust.</p>
<h2>Before sending the application</h2>
<ul>
<li>Read back the exact module names against the job posting.</li>
<li>Check the current registration form, proof of Grade 12 or equivalent, payment and exam schedule. OWWCO asks for applications at least one month before the requested date.</li>
<li>Confirm how to obtain the certificate or licence after passing. Keep the exam result and the credential as separate records.</li>
</ul>
<p>If you are comparing openings, <a href="/jobs">check Canadian operator jobs</a> and tally the credentials requested in the places where you can work.</p>`,
      sources: [["OWWCO, getting your first certificate or licence and writing the OIT exam", operatorOffice + "/operators/"]],
    },
    fr: {
      title: "Combien de modules choisir pour l’examen d’EF en Ontario?",
      excerpt: "Une seule séance, une seule note et quatre modules possibles. Partez de l’offre d’emploi pour choisir vos modules d’exploitant en formation.",
      tags: "Operator Guides, Ontario, EF, OIT, OWWCO, Eau potable, Eaux usées",
      body: `
<p>Une municipalité exige un permis d’exploitant en formation (EF) pour la collecte des eaux usées. Votre collègue prépare le module de traitement des eaux usées. Ce module vous permettrait-il aussi de répondre à l’exigence?</p>
<p>En Ontario, la collecte et le traitement font l’objet de modules distincts. Si vous réussissez uniquement le module de traitement des eaux usées, vous êtes admissible au permis de traitement correspondant. Pour un poste qui exige le permis de collecte, prévoyez le module de collecte.</p>
<h2>Lisez l’offre deux fois</h2>
<p>À la première lecture, repérez les tâches. Les conduites d’égout et les postes de relèvement évoquent la collecte. Les clarificateurs et les prélèvements à la sortie de la station évoquent le traitement. À la seconde lecture, relevez le nom exact du certificat ou du permis exigé. Dans une petite municipalité, une même personne peut exercer les deux fonctions. Demandez quels titres sont requis à l’embauche et lesquels vous pourrez obtenir par la suite.</p>
<p>Le bureau ontarien d’accréditation (OWWCO) propose quatre modules. Le traitement de l’eau et la distribution ou l’adduction d’eau donnent accès à des certificats d’eau potable. Le traitement et la collecte des eaux usées donnent accès à des permis.</p>
<h2>Répartissez les trois heures</h2>
<p>L’examen comprend 40 questions générales auxquelles s’ajoutent de un à quatre modules au choix. La durée de trois heures et les droits d’examen restent les mêmes. Vous obtenez une note globale. Chaque module ajouté réduit donc le temps disponible pour les autres.</p>
<p>Prenons un poste qui exige les deux modules d’eaux usées. Si les questions générales vous prennent 55 minutes et que vous réservez 15 minutes à la révision, il reste 110 minutes, soit 55 minutes par module à parts égales. Ajustez cette répartition lors de votre prochain exercice selon le temps réellement utilisé.</p>
<h2>Avant d’envoyer votre demande</h2>
<ul>
<li>Comparez les noms des modules choisis à ceux de l’offre.</li>
<li>Vérifiez le formulaire, la preuve de 12e année ou l’équivalent, les droits et le calendrier. L’OWWCO demande de présenter la demande au moins un mois avant la date souhaitée.</li>
<li>Vérifiez comment obtenir le certificat ou le permis après la réussite. Conservez le résultat et le titre délivré séparément.</li>
</ul>
<p><a href="/jobs">Consultez les offres d’emploi au Canada</a> pour repérer les titres demandés dans votre région.</p>`,
      sources: [["OWWCO, premier certificat ou permis et examen d’EF", operatorOffice + "/fr/exploitants/"]],
    },
  },
  {
    slug: "alberta-operator-experience-record",
    publishedAt: "2026-12-24",
    en: {
      title: "A better work record for Alberta operator certification",
      excerpt: "A week split between plant rounds, maintenance and lab work can be hard to document. Here’s how to give a supervisor a record they can check.",
      tags: "Employer Resources, Alberta, Operating experience, Certification",
      body: `
<p>Imagine asking a supervisor to verify a year of work from a timesheet that says “utilities, 40 hours” every week. The hours may be right, but the sheet says very little about what you operated, where you worked or which duties your supervisor observed.</p>
<p>Alberta distinguishes operating experience from related experience. The province describes operations duties and supervision of people performing those duties. It may grant partial credit for other relevant work, including maintenance, laboratory work and experience in another category. Applicants need to explain the connection.</p>
<h2>Reconstruct a week while you still remember it</h2>
<p>Suppose you work 40 paid hours at a wastewater facility. The example below records the tasks once each. The province decides how much experience qualifies.</p>
<ul>
<li><strong>24 hours on treatment rounds.</strong> Record the process area, the readings you took, the observations you reported and who supervised the work. Reference the appropriate shift logs.</li>
<li><strong>10 hours on maintenance.</strong> Identify the equipment and the work you actually performed. Explain how the equipment supports the treatment process.</li>
<li><strong>6 hours on lab work.</strong> Identify the analyses, how you recorded the results and how the operating crew used them. If that time already appears in your rounds, remove the overlap.</li>
</ul>
<p>The total is 40. Claiming 40 hours of rounds and then adding another 16 hours for maintenance and the lab would overstate the week. Keep related work visible so the province can assess it.</p>
<h2>Make the monthly review quick</h2>
<p>Give your supervisor a short summary grouped by facility, certification category and dates. Ask them to flag duties they cannot confirm. Resolve discrepancies against the roster and authorized records while the people involved are available. Store operational records in the employer’s approved system and keep only information you are allowed to retain.</p>
<p>For experience outside Canada, Alberta may require supporting documents such as employer references. Ask the program what it needs before paying for additional documentation. Check education and mandatory training requirements separately, especially for Small Systems and Level I.</p>
<p>Managers can pair this review with a <a href="/teams">team study plan</a>. Keep preparation time separate from experience records.</p>`,
      sources: [["Government of Alberta, water and wastewater operator certification and operating experience", alberta]],
    },
    fr: {
      title: "Consigner son expérience d’exploitation en Alberta",
      excerpt: "Comment documenter une semaine partagée entre les rondes, l’entretien et le laboratoire pour que votre responsable puisse vérifier les heures.",
      tags: "Employer Resources, Alberta, Expérience, Accréditation",
      body: `
<p>Imaginez que vous devez faire confirmer une année de travail à partir de feuilles de temps qui indiquent chaque semaine « services publics, 40 heures ». Le total a beau être exact, il renseigne peu sur les installations, les tâches accomplies et les activités observées par votre responsable.</p>
<p>L’Alberta distingue l’expérience d’exploitation des activités connexes. La province tient compte des tâches d’exploitation et de la supervision des personnes qui les exécutent. Elle peut reconnaître en partie d’autres activités pertinentes, dont l’entretien, les travaux de laboratoire et l’expérience dans une autre catégorie. Il faut en expliquer le lien avec l’exploitation.</p>
<h2>Reconstituez la semaine pendant que les faits sont frais</h2>
<p>Supposons que vous avez travaillé 40 heures dans une station d’épuration. Dans cet exemple, chaque heure figure une seule fois. La province détermine la part admissible.</p>
<ul>
<li><strong>24 heures de rondes.</strong> Indiquez les étapes du traitement, les mesures prises, les observations signalées et le nom de la personne qui vous supervisait. Notez les références aux journaux de quart.</li>
<li><strong>10 heures d’entretien.</strong> Précisez les appareils et vos tâches. Expliquez le rôle des appareils dans le traitement.</li>
<li><strong>6 heures au laboratoire.</strong> Notez les analyses, la façon de consigner les résultats et leur utilisation par l’équipe. Si ces heures font déjà partie des rondes, éliminez le double compte.</li>
</ul>
<p>Le total est de 40 heures. Déclarer 40 heures de rondes puis ajouter 16 heures d’entretien et de laboratoire gonflerait le total. Laissez les tâches connexes bien visibles pour faciliter leur évaluation.</p>
<h2>Facilitez la vérification mensuelle</h2>
<p>Regroupez les heures par installation, catégorie et période. Demandez à votre responsable de signaler les tâches difficiles à confirmer. Vérifiez ensemble les horaires et les documents autorisés. Gardez les dossiers d’exploitation dans le système de l’employeur et conservez uniquement les renseignements permis.</p>
<p>Pour l’expérience acquise à l’étranger, l’Alberta peut demander des références d’employeurs. Vérifiez les pièces exigées avant d’engager des frais. Vérifiez aussi les exigences de scolarité et de formation, surtout pour les petits réseaux et le niveau I.</p>
<p>Vous pouvez accompagner cette vérification d’un <a href="/teams">plan d’étude en équipe</a>. Consignez le temps d’étude séparément.</p>`,
      sources: [["Gouvernement de l’Alberta, accréditation et expérience d’exploitation (en anglais)", alberta]],
    },
  },
  {
    slug: "eocp-2027-application-and-booking",
    publishedAt: "2026-12-24",
    en: {
      title: "Booking a 2027 EOCP exam in BC or Yukon",
      excerpt: "Follow the experience check, application payment and exam booking in C365. Each step leaves you with a different confirmation.",
      tags: "Operator Guides, British Columbia, BC, Yukon, EOCP, C365",
      body: `
<p>You entered your hours, paid a fee and marked an exam date on the kitchen calendar. Do you have a seat? Check the receipt. Under the Environmental Operators Certification Program’s published process for 2027, the application fee and the exam fee are separate transactions.</p>
<h2>Start with the person verifying your hours</h2>
<p>EOCP asks applicants to record hours or a percentage of time in the applicable utility categories in C365. Your supervisor receives the information through their own profile. Confirm who will review it and when they will be available. If you are new to the program, follow EOCP’s instructions to have a profile created first.</p>
<p>For example, suppose your records show 120 hours in one category and 40 in another for a 160-hour period. That is a 75% and 25% split. Bring the underlying dates and duty records to your supervisor so the two of you can check the allocation. These figures illustrate the arithmetic only. EOCP decides which experience qualifies. Contact EOCP directly for experience outside Canada.</p>
<h2>Know which confirmation you have</h2>
<ul>
<li><strong>Hours approved.</strong> Your supervisor has verified your submission. If they decline it, resolve the discrepancies together and resubmit the corrected hours.</li>
<li><strong>Application fee paid.</strong> The application goes to EOCP for assessment. Check the portal for the decision and any requests for information.</li>
<li><strong>Exam booked.</strong> After approval, choose an available session and pay the exam fee to secure the seat. Keep the booking details with the second receipt.</li>
</ul>
<h2>Leave room for a correction</h2>
<p>EOCP estimates about five weeks for the process through writing the exam when the paperwork is complete. A supervisor away on leave or missing records can change your timeline. Check with EOCP early if you need accommodations or cannot find a session nearby.</p>
<p>Before arranging a shift swap, confirm the date, time and location in your booking. Compare them with the final instructions when they arrive. If your employer reimburses fees, ask whether it wants the two receipts together or as separate claims.</p>
<p>Once you have your category and level, <a href="/#find-course">find a course</a> and set your practice schedule around the confirmed date.</p>`,
      sources: [["EOCP, applying for an exam in 2027", eocp]],
    },
    fr: {
      title: "Réserver un examen de l’EOCP en 2027 en Colombie-Britannique ou au Yukon",
      excerpt: "Comprenez les étapes dans C365, de la vérification des heures à la réservation, et sachez ce que confirme chaque paiement.",
      tags: "Operator Guides, Colombie-Britannique, BC, Yukon, EOCP, C365",
      body: `
<p>Vous avez inscrit vos heures, payé des frais et encerclé une date au calendrier. Votre place est-elle réservée? Vérifiez le reçu. Selon la démarche publiée pour 2027 par l’Environmental Operators Certification Program (EOCP), les frais de demande et les droits d’examen se paient séparément.</p>
<h2>Commencez par la personne qui validera vos heures</h2>
<p>L’EOCP demande d’indiquer dans C365 les heures ou le pourcentage du temps consacré à chaque catégorie pertinente. Votre responsable reçoit les renseignements dans son propre profil. Confirmez qui les vérifiera et à quel moment. À votre première inscription, suivez d’abord les consignes de l’EOCP pour faire créer votre profil.</p>
<p>Prenons une période de 160 heures, dont 120 dans une catégorie et 40 dans une autre. Cela donne une répartition de 75 % et 25 %. Apportez les dates et le relevé des tâches pour que votre responsable puisse vérifier cette répartition avec vous. Cet exemple illustre le calcul. L’EOCP détermine l’expérience admissible. Communiquez directement avec l’organisme pour l’expérience acquise à l’étranger.</p>
<h2>Repérez la confirmation reçue</h2>
<ul>
<li><strong>Heures approuvées.</strong> Votre responsable a validé les renseignements. En cas de refus, vérifiez ensemble les écarts et soumettez les heures corrigées.</li>
<li><strong>Frais de demande payés.</strong> L’EOCP reçoit la demande pour évaluation. Surveillez la décision et les demandes de précisions dans le portail.</li>
<li><strong>Examen réservé.</strong> Après approbation, choisissez une séance disponible et payez les droits d’examen pour retenir votre place. Conservez les détails de la réservation avec le deuxième reçu.</li>
</ul>
<h2>Prévoyez du temps pour les corrections</h2>
<p>L’EOCP estime à environ cinq semaines le délai jusqu’à l’examen lorsque le dossier est complet. Des vacances ou des pièces manquantes peuvent le prolonger. Contactez l’organisme tôt si vous avez besoin de mesures d’adaptation ou si aucune séance n’est offerte à proximité.</p>
<p>Avant d’échanger un quart, confirmez la date, l’heure et le lieu. Comparez ces détails aux dernières consignes dès leur réception. Demandez à votre employeur s’il préfère recevoir les deux reçus ensemble ou séparément.</p>
<p>Une fois la catégorie et le niveau confirmés, <a href="/#find-course">trouvez un cours</a> et planifiez vos révisions selon la date réservée.</p>`,
      sources: [["EOCP, demande d’examen en 2027 (en anglais)", eocp]],
    },
  },
  {
    slug: "ontario-class-1-study-outline",
    publishedAt: "2026-12-24",
    en: {
      title: "Moving from Ontario OIT to Class 1 study material",
      excerpt: "Keep the useful parts of your old notes and match them to the right Ontario exam outline with a three-column study sheet.",
      tags: "Study Strategy, Ontario, Class 1, OIT, WPI, OWWCO",
      body: `
<p>Your OIT binder has a good drawing of a pump station and a page of flow conversions. You have started preparing for Ontario Class 1. Which pages should you keep?</p>
<p>OWWCO identifies Ontario-specific content for the operator-in-training exam. For Classes 1 through 4 in water treatment, water distribution and supply, wastewater treatment and wastewater collection, it points to standardized Water Professionals International (WPI) exams. A familiar topic can appear in both places, but the task you need to perform may change.</p>
<h2>Find the right row first</h2>
<p>Copy the discipline and class from your exam paperwork. On the OWWCO preparation page, locate that combination and open the corresponding topic outline. Write its title and version on your study sheet. Distribution and collection both involve pipes, so check whether the document covers drinking water or wastewater before saving it.</p>
<h2>Turn one page into three columns</h2>
<p>Use the headings “What I can explain,” “What I can calculate” and “What I need to check.” Here is an original metric exercise for the flow page of your binder.</p>
<ul>
<li><strong>Explain.</strong> A flow rate tells you how much passes a point per unit of time. A totalizer records a cumulative volume. Identify the units for each on a sample log.</li>
<li><strong>Calculate.</strong> A constant 25 L/s for 40 minutes gives 25 × 40 × 60 = 60,000 litres, or 60 m³. Reversing the calculation, 60,000 litres divided by 2,400 seconds returns 25 L/s.</li>
<li><strong>Check.</strong> Which reference sheets and units apply to your exam? Does the topic outline ask you to interpret a reading, perform a conversion or apply the result to equipment?</li>
</ul>
<p>If the arithmetic is easy but you cannot explain the units, write a fresh question around a meter reading. If a page in the binder has no match in your current outline, file it for later.</p>
<h2>Keep the application on a separate checklist</h2>
<p>A study outline covers exam content. Check experience, training and application requirements with OWWCO before planning an upgrade. Then <a href="/#find-course">choose the matching course</a> using the full discipline and class.</p>`,
      sources: [
        ["OWWCO, preparing for your exam", operatorOffice + "/preparing-for-your-exam/"],
        ["OWWCO, certificates, licences and upgrades", operatorOffice + "/operators/"],
      ],
    },
    fr: {
      title: "En Ontario, passer des notes d’EF à la préparation de catégorie 1",
      excerpt: "Triez vos notes d’exploitant en formation et reliez-les aux sujets de votre prochain examen avec une fiche d’étude en trois colonnes.",
      tags: "Study Strategy, Ontario, Catégorie 1, EF, OIT, WPI, OWWCO",
      body: `
<p>Votre cahier d’exploitant en formation (EF) contient un bon croquis d’une station de pompage et une page sur les conversions de débit. Vous préparez maintenant un examen de catégorie 1 en Ontario. Quelles pages garder?</p>
<p>L’Ontario conserve son propre contenu pour l’examen d’EF. Pour les catégories 1 à 4, l’OWWCO renvoie aux examens normalisés de Water Professionals International (WPI, auparavant ABC) en traitement de l’eau, en distribution et adduction d’eau, en traitement des eaux usées et en collecte des eaux usées. Un sujet familier peut revenir sous la forme d’une tâche différente.</p>
<h2>Trouvez d’abord la bonne ligne</h2>
<p>Relevez le domaine et la catégorie sur votre document d’inscription. Dans le tableau de préparation de l’OWWCO, ouvrez le document sur les sujets à connaître pour cette combinaison. Inscrivez son titre et sa version sur votre fiche. La distribution et la collecte font toutes deux appel à des conduites. Vérifiez si le document concerne l’eau potable ou les eaux usées.</p>
<h2>Répartissez une page en trois colonnes</h2>
<p>Intitulez les colonnes « Ce que je peux expliquer », « Ce que je peux calculer » et « Ce que je dois vérifier ». Essayez cet exercice sur le débit.</p>
<ul>
<li><strong>Expliquer.</strong> Le débit indique le volume qui passe en un point par unité de temps. Un totalisateur indique un volume cumulé. Repérez les unités de chaque mesure sur un relevé.</li>
<li><strong>Calculer.</strong> Un débit constant de 25 L/s pendant 40 minutes donne 25 × 40 × 60 = 60 000 litres, soit 60 m³. Pour vérifier, divisez 60 000 litres par 2 400 secondes. Vous retrouvez 25 L/s.</li>
<li><strong>Vérifier.</strong> Quels aide-mémoire et quelles unités s’appliquent à l’examen? Faut-il interpréter une lecture, réaliser une conversion ou appliquer le résultat au fonctionnement d’un appareil?</li>
</ul>
<p>Si le calcul vous paraît facile mais que les unités vous posent problème, créez un exercice à partir d’un relevé de compteur. Classez à part les pages sans lien avec les sujets actuels.</p>
<h2>Suivez la demande séparément</h2>
<p>Vérifiez les exigences d’expérience, de formation et de présentation de la demande auprès de l’OWWCO. Ensuite, <a href="/#find-course">choisissez le cours</a> selon le domaine et la catégorie.</p>`,
      sources: [
        ["OWWCO, se préparer à l’examen", operatorOffice + "/fr/se-preparer-a-lexamen/"],
        ["OWWCO, certificats, permis et changement de catégorie", operatorOffice + "/fr/exploitants/"],
      ],
    },
  },
] satisfies Array<{
  slug: string;
  publishedAt: string;
} & Record<Language, Omit<Parameters<typeof journalArticle>[0], "slug" | "publishedAt">>>;

function buildEdition(language: Language): (BlogPost & { language: Language })[] {
  return edition.map((copy, index) => {
    const { slug, publishedAt } = copy;
    const post = journalArticle({ slug, publishedAt, ...copy[language] }, language);
    const date = new Date(publishedAt);
    return { ...post, id: -(index + 1), published: 1, publishedAt: date, createdAt: date, updatedAt: date };
  });
}

export const canadianJournal = buildEdition("en");
const frenchJournal = buildEdition("fr");

export function canadianJournalArticle(slug: string, language: Language = "en") {
  return (language === "fr" ? frenchJournal : canadianJournal).find(post => post.slug === slug);
}

export function canadianJournalSummaries(language: Language = "en") {
  return (language === "fr" ? frenchJournal : canadianJournal).map(
    ({ id, slug, title, excerpt, author, tags, readingTimeMinutes, publishedAt, language }) =>
      ({ id, slug, title, excerpt, author, tags, readingTimeMinutes, publishedAt, language })
  );
}
