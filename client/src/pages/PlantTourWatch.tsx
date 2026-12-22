import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpenCheck, ChevronDown } from "lucide-react";
import { Link, useParams, useSearch } from "wouter";
import { findEquipment } from "@shared/equipmentRegistry";
import { galleryPath, plantTourIds } from "@shared/plantTourRoutes";
import LandingNav from "@/components/LandingNav";
import SiteFooter from "@/components/SiteFooter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useStructuredData } from "@/hooks/useStructuredData";
import { useT } from "@/lib/siteLanguage";
import { trpc } from "@/lib/trpc";
import { currentEdition, filmBase, tours, type PlantTour } from "../plantTours/library";
import { tourMedia, tourStart } from "../plantTours/media";
import Player from "../plantTours/Player";
import NotFound from "./NotFound";
import "../plantTours/gallery.css";

type Action = "viewed" | "started" | "answer_revealed" | "lab_opened";

function Watch({ tour }: { tour: PlantTour }) {
  const t = useT();
  const search = new URLSearchParams(useSearch());
  const [edition, setEdition] = useState(() => currentEdition(search.get("edition")));
  const initialTime = tourStart(search.get("t"), tour.duration);
  const media = tourMedia(tour, filmBase);
  const { practice } = tour;
  const lab = findEquipment(practice.equipment)!;
  const events = useRef(new Set<Action>());
  const { mutate } = trpc.funnelAnalytics.track.useMutation();
  function count(action: Action) {
    const tourId = plantTourIds.find(id => id === tour.id);
    if (!tourId || events.current.has(action)) return;
    events.current.add(action);
    mutate({ event: "plant_tour_engagement", tourId, action });
  }
  useEffect(() => {
    // Gallery links can be several screens below the fold.
    window.scrollTo({ top: 0, behavior: "instant" });
    count("viewed");
  }, [tour.id]);
  usePageMeta({
    path: media.path,
    title: t(tour.title + " | 3D plant tour", tour.titleFr + " | Visite 3D"),
    description: t(tour.summary, tour.summaryFr),
    image: media.schema.thumbnailUrl,
  });
  useStructuredData([media.schema]);

  return (
    <>
      <LandingNav currentPath={galleryPath} />
      <main className="pt-page pt-study" data-edition={edition}>
        <div className="pt-inner">
          <Link href={galleryPath} className="pt-back">
            <ArrowLeft size={16} /> {t("All Canadian plant tours", "Toutes les visites d’usines canadiennes")}
          </Link>
          <Player
            key={initialTime}
            tour={tour}
            edition={edition}
            onEdition={setEdition}
            initialTime={initialTime}
            autoplay={false}
            onStarted={() => count("started")}
            downloads={(import.meta.env.VITE_PLANT_VIDEO_BASE || "").replace(/\/$/, "")}
          />
          <div className="pt-review">
            <div>
              <p className="pt-overline">{t("About this tour", "À propos de la visite")}</p>
              <p>{t(tour.summary, tour.summaryFr)}</p>
              <p className="pt-illustration">
                {t(
                  "Independent educational illustration. The featured utility has not commissioned or endorsed this tour.",
                  "Illustration pédagogique indépendante. Le service public présenté n’a ni commandé ni approuvé cette visite."
                )}
              </p>
            </div>
            <section aria-labelledby="pt-question">
              <p className="pt-overline">
                <BookOpenCheck size={17} /> {t("Check your understanding", "Vérifiez vos connaissances")}
              </p>
              <h2 id="pt-question">{t(practice.question, practice.questionFr)}</h2>
              <details onToggle={event => { if (event.currentTarget.open) count("answer_revealed"); }}>
                <summary>
                  {t("Show explanation", "Voir l’explication")}
                  <ChevronDown size={17} />
                </summary>
                <p>{t(practice.answer, practice.answerFr)}</p>
              </details>
              <Link href={"/equipment-lab/" + lab.slug} onClick={() => count("lab_opened")}>
                {t("Related 3D model", "Modèle 3D associé")} · <span lang="en">{lab.shortTitle}</span>
                <ArrowRight size={16} />
              </Link>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

export default function PlantTourWatch() {
  const { slug } = useParams<{ slug: string }>();
  const tour = tours.find(t => t.id === slug);
  return tour ? <Watch key={tour.id} tour={tour} /> : <NotFound />;
}
