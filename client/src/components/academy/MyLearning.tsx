import { Link } from "wouter";
import { ArrowRight, Award, BookOpenCheck, Printer } from "lucide-react";
import { tr, useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { signInHref } from "@shared/funnelNavigation";
import { getCeuCourseByKey } from "@shared/ceuCourses";
import type { AcademyProgress } from "@shared/ceuAcademy";

export function useMyLearning() {
  const identity = trpc.ceu.identity.useQuery(undefined, {
    retry: false,
    staleTime: 0,
  });
  const signedIn = identity.data?.signedIn === true;
  const learning = trpc.ceu.myLearning.useQuery(undefined, {
    enabled: signedIn && !identity.isFetching,
    gcTime: 0,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  const pending = identity.isFetching || (signedIn && learning.isFetching);
  const failed = identity.isError || (signedIn && learning.isError);
  return {
    signedIn,
    pending,
    failed,
    retry: () => (identity.isError ? identity.refetch() : learning.refetch()),
    entries:
      (!pending && !failed && signedIn ? learning.data : undefined) ?? [],
  };
}

export function progressLabel(state: AcademyProgress["state"]) {
  switch (state) {
    case "certificate":
      return tr("View certificate", "Voir l’attestation");
    case "draft":
      return tr("Resume exam", "Reprendre l’examen");
    case "ready":
      return tr("Final exam ready", "Examen final accessible");
    case "results":
      return tr("Review results", "Voir les résultats");
    default:
      return tr("Continue learning", "Reprendre le cours");
  }
}

export function courseHref(key: string, entry?: AcademyProgress) {
  return "/continuing-education/" + key + (entry ? "?resume=1" : "");
}

export function LearningRow({ entry }: { entry: AcademyProgress }) {
  const t = useT();
  const course = getCeuCourseByKey(entry.courseKey);
  if (!course) return null;
  const { completed, total, certificate, slide, moduleTitle } = entry;
  const date = new Date(
    certificate?.date ?? entry.updatedAt
  ).toLocaleDateString(t("en-CA", "fr-CA"), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <article className="academy-record">
      {certificate ? (
        <Award size={32} aria-hidden />
      ) : (
        <BookOpenCheck size={32} aria-hidden />
      )}
      <div>
        <span className="academy-tag">
          {certificate
            ? t("Completed", "Terminé")
            : t("Last studied", "Dernière activité")}{" "}
          · {date}
        </span>
        <h3>{course.shortTitle}</h3>
        <p>
          {certificate
            ? t("Final exam", "Examen final") +
              " · " +
              certificate.score +
              "/" +
              certificate.total
            : entry.state === "lesson"
              ? moduleTitle + " · " + t("Slide", "Diapositive") + " " + slide
              : progressLabel(entry.state)}
        </p>
      </div>
      <div className="academy-completed">
        <span>
          {completed}/{total} modules
        </span>
        <progress
          value={completed}
          max={total}
          aria-label={t("Modules completed", "Modules terminés")}
        />
      </div>
      <Link className="academy-link" href={courseHref(course.key, entry)}>
        {progressLabel(entry.state)}
        <ArrowRight size={16} />
      </Link>
    </article>
  );
}

export function MyLearning({
  learning,
  browse,
}: {
  learning: ReturnType<typeof useMyLearning>;
  browse: () => void;
}) {
  const t = useT();
  const { pending, failed, entries, signedIn } = learning;
  if (pending)
    return (
      <p role="status">
        {t("Loading your learning record…", "Chargement de votre dossier…")}
      </p>
    );
  if (failed)
    return (
      <div className="academy-empty" role="alert">
        <p>
          {t(
            "We couldn’t load your learning record.",
            "Impossible de charger votre dossier."
          )}
        </p>
        <button onClick={learning.retry}>{t("Try again", "Réessayer")}</button>
      </div>
    );
  if (!signedIn || !entries.length)
    return (
      <div className="academy-empty">
        <BookOpenCheck size={32} aria-hidden />
        <h2>{t("Your learning record", "Votre dossier de formation")}</h2>
        {!signedIn ? (
          <>
            <p>
              {t(
                "Sign in to save your place, resume exams and find your pilot certificates.",
                "Connectez-vous pour enregistrer votre progression, reprendre vos examens et retrouver vos attestations pilotes."
              )}
            </p>
            <Link
              className="academy-link"
              href={signInHref("/continuing-education")}
            >
              {t("Sign in", "Se connecter")} <ArrowRight size={16} />
            </Link>
          </>
        ) : (
          <p>
            {t(
              "Open a course and start saving your learning to see it here.",
              "Ouvrez un cours et enregistrez votre progression pour le retrouver ici."
            )}
          </p>
        )}
        <button onClick={browse}>
          {t("Browse courses", "Parcourir les cours")}
        </button>
      </div>
    );
  return (
    <section className="academy-transcript">
      <div>
        <h2>{t("My learning record", "Mon dossier de formation")}</h2>
        <button onClick={() => window.print()}>
          <Printer size={16} />
          {t("Print record", "Imprimer le dossier")}
        </button>
      </div>
      <p>
        {t(
          "Echelon Operator Academy · Non-credit pilot. No approved CEUs, contact hours or regulatory recognition are awarded.",
          "Académie des opérateurs Echelon · Projet pilote sans crédits. Aucune UEC approuvée, heure de formation ou reconnaissance réglementaire n’est accordée."
        )}
      </p>
      {[false, true].map(done => {
        const rows = entries.filter(
          entry => Boolean(entry.certificate) === done
        );
        return rows.length ? (
          <div key={String(done)} className="academy-list">
            <h3>
              {done
                ? t("Certificates", "Attestations")
                : t("In progress", "En cours")}{" "}
              ({rows.length})
            </h3>
            {rows.map(entry => (
              <LearningRow key={entry.courseKey} entry={entry} />
            ))}
          </div>
        ) : null;
      })}
    </section>
  );
}
