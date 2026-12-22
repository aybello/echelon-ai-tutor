import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { tourPath } from "@shared/plantTourRoutes";
import {
  ArrowDownToLine,
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Droplet,
  MapPin,
  Play,
  Search,
  Waves,
  X,
} from "lucide-react";
import LandingNav from "@/components/LandingNav";
import SiteFooter from "@/components/SiteFooter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useT } from "@/lib/siteLanguage";
import {
  currentEdition,
  filmBase,
  filterTours,
  formatTime,
  galleryPath,
  poster,
  provinces,
  tours,
  type Edition,
  type PlantTour,
} from "../plantTours/library";
import Modes from "../plantTours/Modes";
import Player from "../plantTours/Player";
import "../plantTours/gallery.css";

// The optional original ZIP can live on a separate host.
const downloads = (import.meta.env.VITE_PLANT_VIDEO_BASE || "").replace(/\/$/, "");
const featured = ["saskatoon-recovery", "calgary-reuse", "quebec-gas"].map(id =>
  tours.find(t => t.id === id)!
);

function Feature({ open, edition }: { open: (tour: PlantTour) => void; edition: Edition }) {
  const [index, setIndex] = useState(0);
  const t = useT();
  const tour = featured[index];
  return (
    <section className="pt-feature" aria-label={t("Featured tours", "Visites en vedette")}>
      <button
        type="button"
        className="pt-feature-visual"
        onClick={() => open(tour)}
        aria-label={t("Play tour of " + tour.name, "Visiter " + tour.name)}
      >
        <img
          key={tour.id}
          src={poster(tour.id, edition)}
          width={1200}
          height={750}
          fetchPriority="high"
          alt={tour.name}
        />
      </button>
      <div className="pt-feature-copy" aria-live="polite">
        <div className="pt-overline">
          <span>{t("Featured tour", "En vedette")}</span>
          <i /> {tour.city}, {tour.province}
        </div>
        <h2>{t(tour.title, tour.titleFr)}</h2>
        <p>{t(tour.summary, tour.summaryFr)}</p>
        <div className="pt-actions">
          <button className="pt-primary" onClick={() => open(tour)}>
            <Play fill="currentColor" size={17} />
            {edition === "interactive"
              ? t("Play 3D tour", "Lancer la visite 3D")
              : edition === "original"
                ? t("Play original film", "Voir le film original")
                : t("Play cutaway film", "Voir le film en coupe")}
          </button>
          <span>
            <Clock3 size={16} />
            {formatTime(tour.duration)}
          </span>
        </div>
      </div>
      <div className="pt-pager">
        <button
          aria-label={t("Previous featured tour", "Visite précédente")}
          onClick={() => setIndex((index + featured.length - 1) % featured.length)}
        >
          <ChevronLeft />
        </button>
        <span>
          0{index + 1}
          <em>/</em>0{featured.length}
        </span>
        <button
          aria-label={t("Next featured tour", "Visite suivante")}
          onClick={() => setIndex((index + 1) % featured.length)}
        >
          <ChevronRight />
        </button>
      </div>
    </section>
  );
}

export default function PlantTours() {
  const t = useT();
  const [province, setProvince] = useState("");
  const [stream, setStream] = useState("");
  const [query, setQuery] = useState("");
  const [clicked, setClicked] = useState("");
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const id = params.get("tour");
  const edition = currentEdition(params.get("edition"));
  const active = tours.find(tour => tour.id === id);
  useEffect(() => {
    if (!id) setClicked("");
  }, [id]);
  const visible = filterTours(query, province, stream);
  function galleryUrl(mode: Edition, tourId?: string) {
    const next = new URLSearchParams(search);
    if (tourId) next.set("tour", tourId);
    else next.delete("tour");
    if (filmBase) next.set("edition", mode);
    else next.delete("edition");
    return next.size ? galleryPath + "?" + next : galleryPath;
  }
  function changeEdition(mode: Edition) {
    navigate(galleryUrl(mode, active?.id), { replace: true });
  }
  function open(tour: PlantTour) {
    setClicked(tour.id);
    navigate(galleryUrl(edition, tour.id));
  }
  function close() {
    if (clicked === id) window.history.back();
    else navigate(galleryUrl(edition), { replace: true });
  }
  function clear() {
    setStream("");
    setProvince("");
    setQuery("");
  }
  const waterLabel = t("Drinking water", "Eau potable");
  const wasteLabel = t("Wastewater", "Eaux usées");
  usePageMeta({
    path: galleryPath,
    title: t(
      "3D Canadian Plant Tours | Echelon Institute",
      "Visites 3D d’usines canadiennes | Echelon Institute"
    ),
    description: t(
      "Explore 22 narrated 3D tours of drinking water and wastewater treatment across Canada's 10 provinces. Independent educational illustrations with English audio.",
      "Découvrez 22 visites 3D commentées sur le traitement de l’eau potable et des eaux usées dans les dix provinces canadiennes. Narration en anglais."
    ),
  });
  return (
    <>
      <LandingNav currentPath={galleryPath} />
      <main className="pt-page" data-edition={edition}>
        <div className="pt-inner">
          <header className="pt-heading">
            <div>
              <div className="pt-overline">
                <Box size={17} /> {t("3D training gallery", "Galerie de formation 3D")}
              </div>
              <h1>{t("Canadian plant tours", "Visites d’usines canadiennes")}</h1>
            </div>
            <div className="pt-heading-meta">
              <strong>{t("22 tours", "22 visites")}</strong> <i /> <strong>10 provinces</strong> <i />{" "}
              {t("English audio & captions", "Audio et sous-titres en anglais")}
            </div>
          </header>
          {filmBase && (
            <div className="pt-mode-row">
              <Modes edition={edition} onEdition={changeEdition} />
              <p>
                {edition === "cutaway"
                  ? t("Look inside the equipment with moving cutaways and magnified views.",
                      "Explorez les équipements en coupe avec des vues agrandies.")
                  : edition === "original"
                    ? t("Watch the original narrated walkthroughs.", "Regardez les visites commentées originales.")
                    : t("Rotate the models and explore each step at your own pace.",
                        "Faites pivoter les modèles et explorez chaque étape à votre rythme.")}
              </p>
            </div>
          )}
          <Feature open={open} edition={edition} />
          <section className="pt-library" aria-label={t("Tour library", "Bibliothèque de visites")}>
            <div className="pt-toolbar">
              <div className="pt-filters" role="group" aria-label={t("Treatment type", "Type de traitement")}>
                <button aria-pressed={!stream} onClick={() => setStream("")}>
                  {t("All tours", "Tout")}
                </button>
                <button aria-pressed={stream === "water"} onClick={() => setStream("water")}>
                  <Droplet />
                  {waterLabel}
                </button>
                <button aria-pressed={stream === "waste"} onClick={() => setStream("waste")}>
                  <Waves />
                  {wasteLabel}
                </button>
              </div>
              <div className="pt-fields">
                <label className="pt-select">
                  <MapPin />
                  <select
                    aria-label={t("Province", "Province")}
                    value={province}
                    onChange={e => setProvince(e.target.value)}
                  >
                    <option value="">{t("All provinces", "Toutes les provinces")}</option>
                    {Object.entries(provinces).map(([code, names]) => (
                      <option key={code} value={code}>
                        {t(...names)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </label>
                <label className="pt-search">
                  <Search />
                  <input
                    aria-label={t("Search tours", "Rechercher des visites")}
                    placeholder={t("Search tours", "Rechercher")}
                    type="search"
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      onClick={() => setQuery("")}
                      aria-label={t("Clear search", "Effacer la recherche")}
                    >
                      <X size={15} />
                    </button>
                  )}
                </label>
              </div>
            </div>
            <div className="pt-tally">
              <span role="status">
                {t(
                  `${visible.length} ${visible.length === 1 ? "tour" : "tours"}`,
                  `${visible.length} visite${visible.length === 1 ? "" : "s"}`
                )}
              </span>
              {(province || query || stream) && (
                <button onClick={clear}>{t("Clear filters", "Effacer les filtres")}</button>
              )}
            </div>
            {!visible.length && (
              <div className="pt-empty">
                <h2>{t("No matching tours", "Aucune visite trouvée")}</h2>
                <p>
                  {t(
                    "Try a different province or search for a process such as filtration.",
                    "Choisissez une autre province ou cherchez un procédé comme la filtration."
                  )}
                </p>
                <button className="pt-primary" onClick={clear}>
                  {t("Show all tours", "Voir toutes les visites")}
                </button>
              </div>
            )}
            <div className="pt-grid">
              {visible.map((tour, i) => (
                <article key={tour.id} className={"pt-card " + (tour.water ? "pt-water" : "pt-waste")}>
                  <button className="pt-card-button" onClick={() => open(tour)}>
                    <span className="pt-media">
                      <img
                        src={poster(tour.id, edition)}
                        width={1200}
                        height={750}
                        alt=""
                        loading={i < 3 ? "eager" : "lazy"}
                      />
                      <span className="pt-length">
                        <Play size={11} fill="currentColor" />
                        {formatTime(tour.duration)}
                      </span>
                    </span>
                    <span className="pt-description">
                      <span className="pt-overline">
                        {tour.water ? <Droplet /> : <Waves />}
                        {tour.water ? waterLabel : wasteLabel}
                        {tour.status === "upgrade" && <small>{t("Upgrade", "Projet")}</small>}
                      </span>
                      <strong>{t(tour.title, tour.titleFr)}</strong>
                      <span className="pt-name">{tour.name}</span>
                      <span className="pt-location">
                        <MapPin size={15} />
                        {tour.city}, {tour.province}
                      </span>
                    </span>
                  </button>
                  <Link className="pt-study-link" href={tourPath(tour.id)}>
                    {t("Chapters and practice", "Chapitres et exercice")}
                    <span className="sr-only"> · {t(tour.title, tour.titleFr)}</span>
                    <ChevronRight size={17} />
                  </Link>
                </article>
              ))}
            </div>
          </section>
          <div className="pt-endnote">
            <p>
              {t(
                "These independent educational models illustrate treatment concepts. Actual layouts and equipment vary. The featured utilities have not commissioned or endorsed these tours.",
                "Ces modèles pédagogiques indépendants illustrent les principes du traitement. L’aménagement et les équipements réels varient. Les services publics présentés n’ont ni commandé ni approuvé ces visites."
              )}
            </p>
            {downloads && (
              <a download href={downloads + "/Echelon-plant-tours.zip"}>
                <ArrowDownToLine size={18} />
                {t("Download 22 original films", "Télécharger les 22 films originaux")}
              </a>
            )}
          </div>
        </div>
        {active && (
          <Player
            key={active.id}
            tour={active}
            autoplay={clicked === id}
            close={close}
            edition={edition}
            onEdition={changeEdition}
            downloads={downloads}
          />
        )}
      </main>
      <SiteFooter />
    </>
  );
}
