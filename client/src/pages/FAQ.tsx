import { publicFaq, publicFaqSchema } from "@shared/publicFaq";
import { useStructuredData } from "@/hooks/useStructuredData";
import { useOperatorInventory } from "@/hooks/useOperatorInventory";
import { Link } from "wouter";
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useSiteLanguage, useT } from "@/lib/siteLanguage";

export default function FAQ() {
  const t = useT();
  const inventory = useOperatorInventory();
  const { language } = useSiteLanguage();
  usePageMeta({
    title: t("Frequently Asked Questions | Echelon Institute", "Foire aux questions | Echelon Institute"),
    description: t("Clear answers about Echelon courses, certification coverage, access terms, pricing, refunds, and institutional plans.", "Réponses claires sur les cours Echelon, les certifications couvertes, l'accès, les prix, les remboursements et les forfaits pour organisations."),
    keywords: t("Echelon Institute FAQ, operator certification exam prep", "FAQ Echelon Institute, préparation aux examens d'opérateur"),
  });
  const rows = publicFaq(inventory, language);
  useStructuredData([publicFaqSchema(rows)]);
  return <><main className="public-redesign public-redesign-faq min-h-screen bg-slate-50 text-slate-900">
    <SiteNav currentPath="/faq" />
    <section className="mx-auto max-w-3xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">{t("Support", "Soutien")}</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">{t("Frequently asked questions", "Foire aux questions")}</h1>
      <p className="mt-4 text-lg text-slate-600">{t("Straight answers about coverage, access, and what Echelon can and cannot promise.", "Des réponses franches sur l'offre, l'accès et ce qu'Echelon peut promettre ou non.")}</p>
      <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white px-6">
        {rows.map(({ question, answer, source }) => <section key={question} className="py-6">
          <h2 className="text-lg font-semibold">{question}</h2>
          <p className="mt-2 leading-7 text-slate-600">{answer}</p>
          {source && <a className="mt-2 inline-block font-semibold text-blue-700 underline" href={source}>{t("Check OWWCO’s official exam requirements", "Consulter les exigences officielles de l’OWWCO")}</a>}
        </section>)}
      </div>
      <p className="mt-8 text-slate-600">{t("Still need help?", "Besoin d'aide?")} <a className="font-semibold text-blue-700 underline" href="mailto:abello@echeloninstitute.ca">{t("Email Echelon", "Écrivez à Echelon")}</a> {t("or review our", "ou consultez nos")} <Link className="font-semibold text-blue-700 underline" href="/terms">{t("Terms", "conditions d'utilisation")}</Link>.</p>
    </section>
  </main><SiteFooter /></>;
}
