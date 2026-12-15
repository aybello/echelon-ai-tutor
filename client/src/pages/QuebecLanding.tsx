/**
 * Quebec section landing page.
 *
 * Written in French literals rather than through the locale catalogue: this
 * page only ever renders in French, so a two-locale lookup would add
 * indirection without ever choosing the other branch. The catalogue exists for
 * the study screens, which are shared between Ontario, the US and Quebec.
 */
import { usePageMeta } from "@/hooks/usePageMeta";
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
    // Nothing is on sale until a bank is reviewed and activated, so the page is
    // kept out of search results until it has something to offer.
    noindex: !anyLive,
  });

  return (
    <main className="qc-page" style={{ maxWidth: 960, margin: "0 auto", padding: "32px 16px", fontFamily: "'Sora', sans-serif", color: "#0F172A" }}>
      <nav aria-label="Fil d'Ariane" style={{ marginBottom: 20, fontSize: 14 }}>
        <a href="/" style={{ color: "#0B6B4F", fontWeight: 600 }}>Échelon Institute</a>
        <span style={{ color: "#94A3B8" }}> / Québec</span>
      </nav>

      <header style={{ marginBottom: 28 }}>
        <p style={{ textTransform: "uppercase", letterSpacing: "0.08em", fontSize: 12, color: "#0B6B4F", fontWeight: 800, margin: 0 }}>Québec</p>
        <h1 style={{ fontSize: 32, lineHeight: 1.2, margin: "8px 0 12px" }}>
          Préparez l'examen de qualification des opérateurs en eau potable
        </h1>
        <p style={{ fontSize: 17, color: "#334155", margin: 0, lineHeight: 1.55 }}>
          Au Québec, les certificats de qualification sont délivrés par le ministère du Travail, de l'Emploi
          et de la Solidarité sociale, et l'examen se passe en français. Nos questions de pratique sont
          rédigées en français, selon la répartition des questions que le Ministère publie pour chaque examen.
        </p>
      </header>

      {!anyLive && (
        <section role="status" style={{ background: "#FEF9C3", border: "1px solid #FDE047", borderRadius: 12, padding: "14px 16px", marginBottom: 28 }}>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>
            <strong>En préparation.</strong> Les banques de questions sont rédigées mais n'ont pas encore été
            révisées par un opérateur titulaire du certificat. Elles ne sont pas encore offertes à la vente.
          </p>
        </section>
      )}

      <section aria-labelledby="qc-certificats" style={{ marginBottom: 32 }}>
        <h2 id="qc-certificats" style={{ fontSize: 22, margin: "0 0 14px" }}>Les certificats couverts</h2>
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))" }}>
          {courses.map(({ bank, course }) => {
            const exam = QUEBEC_OFFICIAL_EXAM[bank.courseKey];
            return (
              <article key={bank.courseKey} style={{ border: "1px solid #E2E8F0", borderRadius: 12, padding: 18, background: "#fff" }}>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 800, color: "#0B6B4F", letterSpacing: "0.06em" }}>{bank.certificate}</p>
                <h3 style={{ fontSize: 18, margin: "6px 0 10px", lineHeight: 1.35 }}>{bank.label}</h3>
                <p style={{ margin: "0 0 10px", color: "#475569", fontSize: 14, lineHeight: 1.5 }}>
                  {bank.count} questions de pratique, dont {bank.count - bank.conceptualCount} calculs.
                </p>
                <dl style={{ margin: 0, fontSize: 14, color: "#334155", display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 10px" }}>
                  <dt style={{ fontWeight: 700 }}>Examen officiel</dt>
                  <dd style={{ margin: 0 }}>{exam.minQuestions} à {exam.maxQuestions} questions</dd>
                  <dt style={{ fontWeight: 700 }}>Durée</dt>
                  <dd style={{ margin: 0 }}>{exam.durationHours} heures</dd>
                  <dt style={{ fontWeight: 700 }}>Note de passage</dt>
                  <dd style={{ margin: 0 }}>{Math.round(exam.passMark * 100)} %</dd>
                </dl>
                {course?.isActive
                  ? <a href={course.quizPath} style={{ display: "inline-block", marginTop: 14, fontWeight: 700, color: "#0B6B4F" }}>
                      Commencer la pratique →
                    </a>
                  : <p style={{ marginTop: 14, marginBottom: 0, fontSize: 14, color: "#64748B" }}>Bientôt offert</p>}
              </article>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="qc-portee" style={{ marginBottom: 8 }}>
        <h2 id="qc-portee" style={{ fontSize: 22, margin: "0 0 12px" }}>Portée et limites</h2>
        <ul style={{ margin: 0, paddingLeft: 22, listStyle: "disc", color: "#334155", fontSize: 15, lineHeight: 1.65 }}>
          <li>
            Ce sont des questions de pratique originales. Ce n'est pas l'examen officiel, ni une reproduction
            de la banque du Ministère, ni un document gouvernemental.
          </li>
          <li>
            Échelon n'est ni affilié au ministère du Travail, de l'Emploi et de la Solidarité sociale,
            ni approuvé par lui. Réussir cette pratique ne donne droit à aucun certificat.
          </li>
          <li>
            La formation obligatoire reste obligatoire. Cette banque la complète, elle ne la remplace pas.
          </li>
          <li>
            Pour les conditions d'admissibilité, l'inscription, les droits exigibles et le renouvellement,
            consultez le <a href={MINISTRY} rel="noopener noreferrer" style={{ color: "#0B6B4F", fontWeight: 600 }}>site du Ministère</a>.
          </li>
        </ul>
      </section>

      <footer style={{ marginTop: 36, paddingTop: 18, borderTop: "1px solid #E2E8F0", fontSize: 14, color: "#64748B" }}>
        <a href="/" style={{ color: "#0B6B4F", fontWeight: 600 }}>← Retour au site principal</a>
        <p style={{ margin: "8px 0 0" }}>
          Les cours de l'Ontario et des États-Unis sont offerts en anglais.
        </p>
      </footer>
    </main>
  );
}
