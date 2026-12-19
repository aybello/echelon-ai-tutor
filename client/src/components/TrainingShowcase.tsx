import { useRef, useState, type SyntheticEvent } from "react";
import { TRAINING_EXAMPLES } from "@/lib/trainingExamples";
import { useSiteLanguage, useT } from "@/lib/siteLanguage";
import "./TrainingShowcase.css";

type TrainingShowcaseProps = { compact?: boolean; us?: boolean; playlist?: boolean };

type TrainingCardProps = {
  example: (typeof TRAINING_EXAMPLES)[number];
  onPlay: (event: SyntheticEvent<HTMLVideoElement>) => void;
};

function TrainingCard({ example, onPlay }: TrainingCardProps) {
  const [failed, setFailed] = useState(false);
  const t = useT();
  const fr = useSiteLanguage().language === "fr";
  const titleId = `training-example-${example.id}-title`;

  return (
    <article className="training-showcase__card" aria-labelledby={titleId}>
      <header className="training-showcase__card-header">
        <p className="training-showcase__meta">
          {example.location} · {example.durationLabel}{fr ? " · narration en anglais" : ""}
        </p>
        <h3 id={titleId}>{example.title}</h3>
        <p>{fr ? example.descriptionFr : example.description}</p>
      </header>
      <video
        className="training-showcase__video"
        aria-label={t(`${example.title} video walkthrough`, `Visite vidéo : ${example.title}`)}
        controls
        crossOrigin="anonymous"
        playsInline
        preload="none"
        poster={example.posterSrc}
        src={example.videoSrc}
        onPlay={onPlay}
        onError={(event) => {
          if (event.target === event.currentTarget) setFailed(true);
        }}
        onLoadedData={() => setFailed(false)}
      >
        {example.captionsSrc && (
          <track kind="captions" srcLang="en" label="English" src={example.captionsSrc} />
        )}
      </video>
      {failed && (
        <p className="training-showcase__status" role="status">
          {t("This video could not be loaded here.", "Cette vidéo n'a pas pu être chargée ici.")}{" "}
          <a href={example.videoSrc} aria-label={t(`Open video: ${example.title}`, `Ouvrir la vidéo : ${example.title}`)}>
            {t("Open video", "Ouvrir la vidéo")}
          </a>
        </p>
      )}
    </article>
  );
}

function PlantTourLink() {
  const t = useT();
  return (
    <div className="training-showcase__gallery">
      <a className="training-showcase__cta" href="/plant-tours">
        {t("Explore 22 Canadian plant tours", "Voir les 22 visites en 3D au Canada")}
        <span aria-hidden="true">→</span>
      </a>
      <span>{t("10 provinces · English narration", "10 provinces · Narration en anglais")}</span>
    </div>
  );
}

export default function TrainingShowcase({ compact = false, us = false, playlist = false }: TrainingShowcaseProps) {
  const t = useT();
  const sectionRef = useRef<HTMLElement>(null);
  const [selected, setSelected] = useState(0);
  const examples = compact
    ? TRAINING_EXAMPLES.filter(({ id }) => id === "peel-water-treatment" || id === "peel-wastewater-treatment")
    : TRAINING_EXAMPLES;

  function pauseOthers(current?: HTMLVideoElement) {
    sectionRef.current?.querySelectorAll<HTMLVideoElement>("video").forEach((video) => {
      if (video !== current && !video.paused) video.pause();
    });
  }

  function handlePlay(event: SyntheticEvent<HTMLVideoElement>) {
    pauseOthers(event.currentTarget);
  }

  if (playlist) {
    return (
      <section ref={sectionRef} id="training-examples" className="partners-wrap partners-tours"
        aria-labelledby="training-examples-title">
        <p className="partners-label">{t("3D training examples", "Exemples de formation 3D")}</p>
        <h2 id="training-examples-title">{t("Take a tour of a treatment plant", "Visitez une usine de traitement")}</h2>
        <p>{t("Choose a walkthrough to see how operators can follow a process or look inside a machine. Each video includes English captions.",
          "Choisissez une visite pour suivre un procédé ou voir l’intérieur d’une machine. La narration et les sous-titres sont en anglais.")}</p>
        <PlantTourLink />
        <div className="partners-playlist">
          <div id="partners-player" aria-live="polite">
            {examples.map((example, i) => (
              <div key={example.id} hidden={selected !== i}>
                <TrainingCard example={example} onPlay={handlePlay} />
              </div>
            ))}
          </div>
          <div role="group" aria-label={t("Choose a video", "Choisissez une vidéo")}>
            {examples.map((example, i) => (
              <button type="button" key={example.id} aria-pressed={selected === i} aria-controls="partners-player"
                onClick={() => {
                  if (selected === i) return;
                  pauseOthers();
                  setSelected(i);
                }}>
                <img loading="lazy" src={example.posterSrc} alt="" width="112" height="63" />
                <span>{example.title}
                  <small>{selected === i && t("Selected · ", "Sélection · ")}{example.durationLabel}</small>
                </span>
              </button>
            ))}
          </div>
        </div>
        <p className="partners-caption">{t("These independent examples illustrate equipment and processes. They are not operating procedures. The featured municipalities did not commission or endorse them.",
          "Ces exemples indépendants illustrent des procédés et des équipements. Ils ne remplacent pas les procédures d’exploitation. Les municipalités présentées n’ont ni commandé ni approuvé ces vidéos.")}</p>
        <aside className="partners-custom">
          <div>
            <h3>{t("Need a walkthrough of your own?", "Une visite de votre installation ?")}</h3>
            <p>{t("We can model your equipment in 3D, show a cutaway or animate an assembly step by step.",
              "Nous pouvons modéliser vos équipements en 3D, montrer une vue en coupe ou animer un assemblage étape par étape.")}</p>
          </div>
          <a className="partners-button" href="#contact">{t("Discuss a walkthrough", "Parler d’une visite 3D")}</a>
        </aside>
      </section>
    );
  }

  return (
    <section
      ref={sectionRef}
      id="training-examples"
      aria-labelledby="training-examples-title"
      className={compact ? "training-showcase compact" : "training-showcase"}
    >
      <header className="training-showcase__header">
        <p className="training-showcase__eyebrow">{t("3D training walkthroughs", "Visites de formation en 3D")}</p>
        <h2 id="training-examples-title">{t("See the process. Understand the equipment.", "Voyez le procédé. Comprenez l'équipement.")}</h2>
        <p className="training-showcase__intro">
          {t("Explore full-length narrated plant and equipment walkthroughs for operator learning and commissioning preparation.", "Explorez des visites complètes et commentées d'installations et d'équipement pour la formation des opérateurs et la préparation à la mise en service. Narration en anglais.")}
        </p>
        {compact && <PlantTourLink />}
      </header>

      <aside className="training-showcase__equipment-offer" aria-label={t("Custom equipment visualisation", "Visualisation d'équipement sur mesure")}>
        <div>
          <h3>{t("Need to show how your equipment is built?", "Vous voulez montrer comment votre équipement est assemblé?")}</h3>
          <p>{t("We can help with custom 3D equipment models, animated assembly and build-up sequences, cutaways, and plant walkthroughs. Show how your equipment works, explain a process or train your team.", "Nous pouvons créer des modèles 3D d'équipement sur mesure, des séquences animées d'assemblage, des vues en coupe et des visites d'installations. Montrez le fonctionnement de votre équipement, expliquez un procédé ou formez votre équipe.")}</p>
        </div>
        <a className="training-showcase__cta" href={us ? "/us/teams#contact" : compact ? "/partnerships#contact" : "#contact"}>
          {t("Discuss your equipment project", "Parlons de votre projet d'équipement")}
        </a>
      </aside>

      <div className="training-showcase__grid">
        {examples.map((example) => (
          <TrainingCard key={example.id} example={example} onPlay={handlePlay} />
        ))}
      </div>

      <footer className="training-showcase__footer">
        {!compact && (
          <div className="training-showcase__audiences">
            <p>{t("Utility operators can trace plant process flow during onboarding.", "Les opérateurs peuvent suivre le procédé de l'installation pendant leur intégration.")}</p>
            <p>{t("Equipment manufacturers and commissioning teams can review how individual machines work.", "Les fabricants d'équipement et les équipes de mise en service peuvent revoir le fonctionnement de chaque machine.")}</p>
          </div>
        )}
        <p className="training-showcase__disclaimer">
          {t("Independent educational examples. Plant layouts and equipment are illustrative, not operating procedures. Not commissioned or endorsed by the featured municipalities.", "Exemples éducatifs indépendants. Les aménagements et l'équipement sont illustratifs et ne sont pas des procédures d'exploitation. Ni commandés ni approuvés par les municipalités présentées.")}
        </p>
        <div className="training-showcase__actions">
          <a
            className="training-showcase__cta"
            href={us ? "/us/teams#contact" : compact ? "/partnerships#contact" : "#contact"}
          >
            {t("Talk about your plant or equipment", "Parlez-nous de votre installation ou de votre équipement")}
          </a>
          {compact && (
            <a className="training-showcase__more" href={us ? "/us/teams#training-examples" : "/partnerships#training-examples"}>
              {t("See all training examples", "Voir tous les exemples de formation")}
            </a>
          )}
        </div>
      </footer>
    </section>
  );
}
