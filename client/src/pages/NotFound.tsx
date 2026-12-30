import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";

/** A wrong address still gets the site menu and two useful ways on. */
export default function NotFound() {
  const t = useT();
  usePageMeta({
    title: "Page Not Found",
    description: "The page you're looking for doesn't exist.",
    noindex: true
  });

  return (
    <div className="min-h-screen" style={{ background: "var(--echelon-canvas)" }}>
      <SiteNav currentPath="/404" variant="marketing" />
      <main className="mx-auto max-w-xl px-5 py-16 text-center sm:py-24">
        <p className="text-sm font-bold uppercase tracking-widest" style={{ color: "var(--echelon-blue)" }}>{t("Error 404", "Erreur 404")}</p>
        <h1 className="mt-3 text-3xl font-extrabold sm:text-4xl" style={{ color: "var(--echelon-ink)", fontFamily: "Manrope, system-ui, sans-serif" }}>
          {t("Page Not Found", "Page introuvable")}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-700">
          {t(
            "This address does not match a page on the site. The link may be out of date, or the address may have a typing mistake.",
            "Cette adresse ne correspond à aucune page du site. Le lien est peut-être périmé, ou l’adresse contient une erreur.",
          )}
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <a href="/" className="inline-flex min-h-[48px] items-center justify-center rounded-lg px-6 text-base font-bold text-white no-underline"
            style={{ background: "var(--echelon-blue)" }}>
            {t("Go to the home page", "Aller à l’accueil")}
          </a>
          <a href="/#find-course" className="inline-flex min-h-[48px] items-center justify-center rounded-lg border bg-white px-6 text-base font-bold no-underline"
            style={{ borderColor: "var(--echelon-line)", color: "var(--echelon-ink)" }}>
            {t("Find your course", "Trouver mon cours")}
          </a>
        </div>
      </main>
    </div>
  );
}
