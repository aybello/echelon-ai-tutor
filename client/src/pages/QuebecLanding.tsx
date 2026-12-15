/**
 * Quebec section landing page.
 *
 * Written in French literals rather than through the locale catalogue: this
 * page only ever renders in French, so a two-locale lookup would add
 * indirection without ever choosing the other branch. The catalogue exists for
 * the study screens, which are shared between Ontario, the US and Quebec.
 */
import SiteFooter from "@/components/SiteFooter";
import SiteNav from "@/components/SiteNav";
import { usePageMeta } from "@/hooks/usePageMeta";
import QcCoursePurchase from "@/components/QcCoursePurchase";
import { QUEBEC_PRACTICE_BANKS, QUEBEC_OFFICIAL_EXAM } from "@shared/quebecBanks";
import { getCourseByKey } from "@shared/courseRegistry";

const MINISTRY = "https://www.quebec.ca/emploi/informer-metier-profession/profession-metier-reglemente/connaitre-certificats-qualification-obligatoire/certifications-domaine-eau-potable";

export default function QuebecLanding() {
  const courses = QUEBEC_PRACTICE_BANKS.map(bank => ({ bank, course: getCourseByKey(bank.courseKey) }));
  const anyLive = courses.some(({ course }) => course?.isActive);

  usePageMeta({
    title: "Préparation aux examens des opérateurs en eau potable du Québec",
    description: "Questions de pratique en français pour les certificats de qualification des opérateurs en eau potable du Québec : préposé à l'aqueduc (OPA) et réseau de distribution (ORD).",
    locale: "fr",
    // Indexed once a course is on; hidden only if none is.
    noindex: !anyLive,
  });

  // Same shell as the rest of the public site: the shared header, the shared
  // footer and the site's own type, colours and card styles.
  return <><main className="public-redesign min-h-screen bg-slate-50 text-slate-900" lang="fr">
    <SiteNav currentPath="/quebec" />
    <section className="mx-auto max-w-4xl px-6 py-16">
      <p className="text-sm font-semibold uppercase tracking-wider text-blue-700">Québec</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight">Préparez l'examen de qualification des opérateurs en eau potable</h1>
      <p className="mt-4 text-lg leading-8 text-slate-600">
        Au Québec, les certificats de qualification sont délivrés par le ministère du Travail, de l'Emploi
        et de la Solidarité sociale, et l'examen se passe en français. Nos questions de pratique sont
        rédigées en français, selon la répartition des questions que le Ministère publie pour chaque examen.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <a href="#qc-certificats" className="inline-flex rounded-full bg-blue-700 px-6 py-3 font-semibold text-white hover:bg-blue-800">Trouver mon cours</a>
        {courses[0]?.course?.isActive && <a href={courses[0].course.quizPath} className="inline-flex rounded-full border border-blue-700 px-6 py-3 font-semibold text-blue-700 hover:bg-blue-50">Essayer des questions gratuites</a>}
      </div>

      <h2 id="qc-certificats" className="mt-12 text-2xl font-bold tracking-tight">Les certificats couverts</h2>
      <div className="mt-6 grid gap-5 md:grid-cols-2" aria-labelledby="qc-certificats">
        {courses.map(({ bank, course }) => {
          const exam = QUEBEC_OFFICIAL_EXAM[bank.courseKey];
          return <article key={bank.courseKey} id={`achat-${bank.courseKey}`} className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">{bank.certificate}</p>
            <h3 className="mt-2 text-lg font-semibold">{bank.label}</h3>
            <p className="mt-2 text-slate-600">{bank.count} questions de pratique, dont {bank.count - bank.conceptualCount} calculs.</p>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-slate-700">
              <dt className="font-semibold">Examen officiel</dt><dd>{exam.minQuestions} à {exam.maxQuestions} questions</dd>
              <dt className="font-semibold">Durée</dt><dd>{exam.durationHours} heures</dd>
              <dt className="font-semibold">Note de passage</dt><dd>{Math.round(exam.passMark * 100)} %</dd>
            </dl>
            {course?.isActive
              ? <>
                <ul className="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600">
                  <li>Toutes les questions avec solutions expliquées</li>
                  <li>Examen blanc chronométré</li>
                  <li>Cartes mémoire</li>
                  <li>Explications du Tuteur IA</li>
                </ul>
                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                  <a className="text-blue-700 underline" href={course.quizPath}>Pratique gratuite</a>
                  {course.mockExamPath && <a className="text-blue-700 underline" href={course.mockExamPath}>Examen blanc</a>}
                  {course.flashcardPath && <a className="text-blue-700 underline" href={course.flashcardPath}>Cartes mémoire</a>}
                </div>
                <QcCoursePurchase courseKey={bank.courseKey} />
              </>
              : <p className="mt-5 text-sm font-semibold text-slate-500">Bientôt offert</p>}
          </article>;
        })}
      </div>

      <h2 id="qc-portee" className="mt-12 text-2xl font-bold tracking-tight">Portée et limites</h2>
      <ul className="mt-4 list-disc space-y-2 rounded-2xl border border-slate-200 bg-white py-6 pl-10 pr-6 leading-7 text-slate-600">
        <li>Ce sont des questions de pratique originales. Ce n'est pas l'examen officiel, ni une reproduction de la banque du Ministère, ni un document gouvernemental.</li>
        <li>Échelon n'est ni affilié au ministère du Travail, de l'Emploi et de la Solidarité sociale, ni approuvé par lui. Réussir cette pratique ne donne droit à aucun certificat.</li>
        <li>La formation obligatoire reste obligatoire. Cette banque la complète, elle ne la remplace pas.</li>
        <li>Pour les conditions d'admissibilité, l'inscription, les droits exigibles et le renouvellement, consultez le <a href={MINISTRY} rel="noopener noreferrer" className="font-semibold text-blue-700 underline">site du Ministère</a>.</li>
      </ul>
      <p className="mt-8 text-slate-600">Les cours de l'Ontario et des États-Unis sont offerts en anglais.</p>
    </section>
  </main><SiteFooter locale="fr" /></>;
}
