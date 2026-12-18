import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useSiteLanguage, useT } from "@/lib/siteLanguage";

const questions = [
  ["What does Echelon include?", "Study tools and question totals vary by course. Depending on the course, tools may include practice questions, mock exams, explanations, formula resources, progress tracking, and AI-assisted tutoring. Check the matching course page for its inclusions and paid access terms before checkout; not every tool is included in Ontario 309A preparation."],
  ["Which certifications are supported?", "Echelon provides exam preparation for the skilled-trades workforce, starting with water and wastewater: Ontario operator certification courses, Quebec certificates of qualification in French, WPI-aligned water treatment, wastewater treatment, water distribution, and wastewater collection courses in Canada and supported US jurisdictions, plus Ontario 309A Construction Electrician preparation. Availability varies by course and jurisdiction, not every trade or exam is offered, and US state coverage is labelled full, partial, or limited on each state page. Confirm current requirements with your certifying authority."],
  ["Are you affiliated with a certifying authority?", "No. Echelon Institute is an independent exam-preparation provider and is not affiliated with MOECP, OWWCO, WPI, EOCP, Quebec's Ministère de l'Emploi et de la Solidarité sociale, or a US state certifying authority."],
  ["How many practice questions are available?", "The platform contains more than 18,000 practice questions across its current course catalogue. Individual course totals are shown on the pricing page."],
  ["How long does access last?", "For paid operator courses, an Individual Exam Pass provides 12 months of access to one selected course from successful payment. New Teams Flex passes give each operator 6 months of access from activation. Activate within 12 months of purchase. Flex is a one-time purchase. Teams 6-Month renews every six months for All Streams. Teams Annual renews yearly for one stream or all four. Ontario 309A practice and mock exams are free."],
  ["Can I try Echelon before paying?", "Yes. Paid operator courses include 15 free practice questions and 10 AI Tutor messages without an account or credit card. The OIT preview also includes 50 flashcards and 30 mock-exam questions. Full access to paid operator courses requires an Individual Exam Pass or an assigned team licence. Ontario 309A practice and mock exams are free."],
  ["Does Echelon guarantee that I will pass?", "No exam-preparation service can guarantee an outcome. Echelon helps you practise, identify weak areas, and prepare against the applicable exam blueprint."],
  ["How do refunds work?", "Refund eligibility depends on the product and timing. Review the Refund Policy before purchase or contact abello@echeloninstitute.ca."],
] as const;

const questionsFr = [
  ["Que comprend Echelon?", "Les outils d'étude et le nombre de questions varient selon le cours. Selon le cours, ils peuvent comprendre des questions de pratique, des examens blancs, des explications, des formules, le suivi de la progression et un tutorat assisté par l'IA. Consultez la page du cours pour connaître son contenu et ses conditions d'accès avant de payer."],
  ["Quelles certifications sont couvertes?", "Echelon prépare aux examens des métiers spécialisés, en commençant par l'eau potable et les eaux usées : certificats de qualification du Québec en français, cours de certification des opérateurs de l'Ontario, cours alignés sur le WPI en traitement de l'eau potable, traitement des eaux usées, distribution de l'eau et collecte des eaux usées au Canada et dans les États américains couverts, ainsi que la préparation à l'examen d'électricien 309A de l'Ontario. L'offre varie selon le cours et le territoire, et tous les métiers ou examens ne sont pas offerts. Confirmez les exigences en vigueur auprès de votre autorité de certification."],
  ["Êtes-vous affiliés à une autorité de certification?", "Non. Echelon Institute est un fournisseur indépendant de préparation aux examens. Il n'est affilié ni au ministère de l'Emploi et de la Solidarité sociale du Québec, ni au MEPP, à l'OWWCO, au WPI, à l'EOCP ou à une autorité de certification d'un État américain."],
  ["Combien de questions de pratique sont offertes?", "La plateforme compte plus de 18 000 questions de pratique dans l'ensemble de son catalogue. Le nombre de questions de chaque cours est indiqué à la page des tarifs."],
  ["Combien de temps dure l'accès?", "Pour les cours payants d'opérateur, un laissez-passer d'examen individuel donne 12 mois d'accès au cours choisi à partir du paiement. Les nouveaux laissez-passer Équipes Flex donnent à chaque opérateur 6 mois d’accès dès l’activation. Activez-les dans les 12 mois suivant l’achat."],
  ["Puis-je essayer Echelon avant de payer?", "Oui. Les cours payants d'opérateur comprennent 15 questions de pratique gratuites et 10 messages au tuteur IA, sans compte ni carte de crédit. L'accès complet exige un laissez-passer d'examen individuel ou une licence d'équipe attribuée."],
  ["Echelon garantit-il ma réussite?", "Aucun service de préparation ne peut garantir un résultat. Echelon vous aide à pratiquer, à repérer vos points faibles et à vous préparer selon le contenu de l'examen visé."],
  ["Comment fonctionnent les remboursements?", "L'admissibilité au remboursement dépend du produit et du délai. Consultez la politique de remboursement dans les conditions d'utilisation avant l'achat ou écrivez à abello@echeloninstitute.ca."],
] as const;

export default function FAQ() {
  const t = useT();
  const { language } = useSiteLanguage();
  usePageMeta({
    title: t("Frequently Asked Questions | Echelon Institute", "Foire aux questions | Echelon Institute"),
    description: t("Clear answers about Echelon courses, certification coverage, access terms, pricing, refunds, and institutional plans.", "Réponses claires sur les cours Echelon, les certifications couvertes, l'accès, les prix, les remboursements et les forfaits pour organisations."),
    keywords: t("Echelon Institute FAQ, operator certification exam prep", "FAQ Echelon Institute, préparation aux examens d'opérateur"),
  });
  return <><main className="public-redesign public-redesign-faq min-h-screen bg-slate-50 text-slate-900">
    <SiteNav currentPath="/faq" />
    <section className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">{t("Support", "Soutien")}</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">{t("Frequently asked questions", "Foire aux questions")}</h1>
      <p className="mt-4 text-lg text-slate-600">{t("Straight answers about coverage, access, and what Echelon can and cannot promise.", "Des réponses franches sur l'offre, l'accès et ce qu'Echelon peut promettre ou non.")}</p>
      <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-6">
        {(language === "fr" ? questionsFr : questions).map(([question, answer]) => <section key={question} className="py-6">
          <h2 className="text-lg font-semibold">{question}</h2>
          <p className="mt-2 leading-7 text-slate-600">{answer}</p>
        </section>)}
      </div>
      <p className="mt-8 text-slate-600">{t("Still need help?", "Besoin d'aide?")} <a className="font-semibold text-blue-700 underline" href="mailto:abello@echeloninstitute.ca">{t("Email Echelon", "Écrivez à Echelon")}</a> {t("or review our", "ou consultez nos")} <Link className="font-semibold text-blue-700 underline" href="/terms">{t("Terms", "conditions d'utilisation")}</Link>.</p>
    </section>
  </main><SiteFooter /></>;
}
