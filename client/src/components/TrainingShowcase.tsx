import { useRef, useState, type SyntheticEvent } from "react";
import { TRAINING_EXAMPLES } from "@/lib/trainingExamples";
import "./TrainingShowcase.css";

type TrainingShowcaseProps = { compact?: boolean };

type TrainingCardProps = {
  example: (typeof TRAINING_EXAMPLES)[number];
  onPlay: (event: SyntheticEvent<HTMLVideoElement>) => void;
};

function TrainingCard({ example, onPlay }: TrainingCardProps) {
  const [failed, setFailed] = useState(false);
  const titleId = `training-example-${example.id}-title`;

  return (
    <article className="training-showcase__card" aria-labelledby={titleId}>
      <header className="training-showcase__card-header">
        <p className="training-showcase__meta">
          {example.location} · {example.durationLabel}
        </p>
        <h3 id={titleId}>{example.title}</h3>
        <p>{example.description}</p>
      </header>
      <video
        className="training-showcase__video"
        aria-label={`${example.title} video walkthrough`}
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
          This video could not be loaded here.{" "}
          <a href={example.videoSrc} aria-label={`Open video: ${example.title}`}>
            Open video
          </a>
        </p>
      )}
    </article>
  );
}

export default function TrainingShowcase({ compact = false }: TrainingShowcaseProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const examples = compact
    ? TRAINING_EXAMPLES.filter(({ id }) => id === "peel-water-treatment" || id === "peel-wastewater-treatment")
    : TRAINING_EXAMPLES;

  function handlePlay(event: SyntheticEvent<HTMLVideoElement>) {
    const current = event.currentTarget;
    sectionRef.current?.querySelectorAll<HTMLVideoElement>("video").forEach((video) => {
      if (video !== current && !video.paused) video.pause();
    });
  }

  return (
    <section
      ref={sectionRef}
      id="training-examples"
      aria-labelledby="training-examples-title"
      className={compact ? "training-showcase compact" : "training-showcase"}
    >
      <header className="training-showcase__header">
        <p className="training-showcase__eyebrow">3D training walkthroughs</p>
        <h2 id="training-examples-title">See the process. Understand the equipment.</h2>
        <p className="training-showcase__intro">
          Explore full-length narrated plant and equipment walkthroughs for operator learning
          and commissioning preparation.
        </p>
      </header>

      <div className="training-showcase__grid">
        {examples.map((example) => (
          <TrainingCard key={example.id} example={example} onPlay={handlePlay} />
        ))}
      </div>

      <footer className="training-showcase__footer">
        {!compact && (
          <div className="training-showcase__audiences">
            <p>Utility operators can trace plant process flow during onboarding.</p>
            <p>Equipment manufacturers and commissioning teams can review how individual machines work.</p>
          </div>
        )}
        <p className="training-showcase__disclaimer">
          Independent educational examples. Plant layouts and equipment are illustrative, not
          operating procedures. Not commissioned or endorsed by the featured municipalities.
        </p>
        <div className="training-showcase__actions">
          <a
            className="training-showcase__cta"
            href={compact ? "/partnerships#contact" : "#contact"}
          >
            Talk about your plant or equipment
          </a>
          {compact && (
            <a className="training-showcase__more" href="/partnerships#training-examples">
              See all training examples
            </a>
          )}
        </div>
      </footer>
    </section>
  );
}
