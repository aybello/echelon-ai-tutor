import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Captions,
  ChevronDown,
  CirclePlay,
  Download,
  Minus,
  Move3d,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scan,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { supportsWebGL2 } from "@/lib/webglSupport";
import { fallback, formatTime, narration, readTime, type PlantTour } from "./library";

type View = ReturnType<(typeof import("./scene"))["mountModel"]>;

function Equipment({
  model,
  playing,
  title,
  seconds,
}: {
  model: string;
  playing: boolean;
  title: string;
  seconds: number;
}) {
  const t = useT();
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useRef<View | null>(null);
  const [mode, setMode] = useState<"loading" | "model" | "image">("loading");
  useEffect(() => {
    let cancelled = false;
    if (!supportsWebGL2()) {
      setMode("image");
      return;
    }
    import("./scene")
      .then(({ mountModel }) => {
        if (cancelled || !ref.current) return;
        view.current = mountModel(ref.current, () => setMode("image"));
        setMode("model");
      })
      .catch(() => {
        if (!cancelled) setMode("image");
      });
    return () => {
      cancelled = true;
      view.current?.dispose();
      view.current = null;
    };
  }, []);
  useEffect(() => {
    if (mode === "model") {
      try {
        view.current?.set(model);
      } catch {
        view.current?.dispose();
        view.current = null;
        setMode("image");
      }
    }
  }, [mode, model]);
  useEffect(() => {
    view.current?.play(mode === "model" && playing);
  }, [playing, mode]);
  useEffect(() => {
    if (mode === "model") view.current?.position(seconds);
  }, [mode, model, seconds]);
  return (
    <div className="pt-equipment">
      {mode !== "model" && <img alt={title} src={fallback(model)} />}
      <canvas ref={ref} aria-label={title} role="img" hidden={mode !== "model"} />
      {mode === "model" && (
        <>
          <span className="pt-drag">
            <Move3d size={15} />
            {t("Drag to rotate", "Faites glisser pour tourner")}
          </span>
          <div className="pt-model-buttons">
            <button
              title={t("Rotate left", "Tourner à gauche")}
              aria-label={t("Rotate left", "Tourner à gauche")}
              onClick={() => view.current?.turn(-0.38)}
            >
              <RotateCcw />
            </button>
            <button
              title={t("Rotate right", "Tourner à droite")}
              aria-label={t("Rotate right", "Tourner à droite")}
              onClick={() => view.current?.turn(0.38)}
            >
              <RotateCw />
            </button>
            <button
              title={t("Zoom in", "Agrandir")}
              aria-label={t("Zoom in", "Agrandir")}
              onClick={() => view.current?.scale(1.2)}
            >
              <Plus />
            </button>
            <button
              title={t("Zoom out", "Réduire")}
              aria-label={t("Zoom out", "Réduire")}
              onClick={() => view.current?.scale(1 / 1.2)}
            >
              <Minus />
            </button>
            <button
              title={t("Reset view", "Vue initiale")}
              aria-label={t("Reset view", "Vue initiale")}
              onClick={() => view.current?.reset()}
            >
              <Scan />
            </button>
          </div>
        </>
      )}
      {mode === "image" && <span className="pt-drag">{t("Illustration", "Illustration")}</span>}
    </div>
  );
}

export default function Player({
  tour,
  close,
  autoplay,
  films,
}: {
  tour: PlantTour;
  close: () => void;
  autoplay: boolean;
  films: string;
}) {
  const t = useT();
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cc, setCc] = useState(true);
  const [broken, setBroken] = useState(false);
  const { index, stage, caption } = readTime(tour, time);
  const atEnd = time >= tour.duration - 0.05;
  const link = films && films + "/" + tour.id + ".mp4";
  useEffect(() => {
    const modal = dialog.current!,
      sound = audio.current!;
    const oldOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    document.body.style.overflow = "hidden";
    modal.showModal();
    // Start loading only after React has connected the player. A fast error on
    // a detached audio element can otherwise arrive before its React handler.
    sound.src = narration(tour.id);
    const pauseHidden = () => {
      if (document.hidden) sound.pause();
    };
    document.addEventListener("visibilitychange", pauseHidden);
    if (autoplay) void sound.play().catch(() => setPlaying(false));
    return () => {
      document.removeEventListener("visibilitychange", pauseHidden);
      sound.pause();
      modal.close();
      document.body.style.overflow = oldOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [autoplay, tour.id]);
  function seek(seconds: number) {
    const target = Math.max(0, Math.min(tour.duration, seconds));
    if (audio.current && !broken) audio.current.currentTime = target;
    setTime(target);
  }
  function toggle() {
    const el = audio.current!;
    if (playing) {
      el.pause();
      return;
    }
    if (atEnd) seek(0);
    if (broken) {
      el.load();
      el.currentTime = atEnd ? 0 : time;
      setBroken(false);
    }
    void el.play().catch(() => {
      if (el.error) {
        setBroken(true);
        setPlaying(false);
      }
    });
  }
  const label = broken
    ? t("Retry narration", "Réessayer la narration")
    : playing
      ? t("Pause", "Pause")
      : atEnd
        ? t("Replay", "Revoir")
        : t("Play", "Lecture");
  return (
    <dialog
      ref={dialog}
      className="pt-dialog"
      aria-labelledby="tour-heading"
      onCancel={event => {
        event.preventDefault();
        close();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="pt-window">
        <audio
          ref={audio}
          preload="auto"
          muted={muted}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => {
            setBroken(true);
            setPlaying(false);
          }}
          onEnded={() => {
            setTime(tour.duration);
            setPlaying(false);
          }}
          onTimeUpdate={event => {
            if (!broken) setTime(event.currentTarget.currentTime);
          }}
        />
        <header className="pt-window-head">
          <div>
            <div className="pt-overline">
              {tour.city} · {tour.province} &nbsp; / &nbsp; {t("English audio", "Audio en anglais")}
            </div>
            <h2 id="tour-heading">{t(tour.title, tour.titleFr)}</h2>
            <p>{tour.name}</p>
          </div>
          <button className="pt-close" onClick={close} aria-label={t("Close tour", "Fermer la visite")}>
            <X />
          </button>
        </header>
        <div className="pt-screen">
          <div className="pt-script" lang="en">
            <span className="pt-overline">
              {String(index + 1).padStart(2, "0")} / 04 &nbsp; {stage.label}
            </span>
            <h3>{stage.title}</h3>
            <p>{stage.note}</p>
          </div>
          <Equipment seconds={time - stage.start} model={stage.model} title={stage.label} playing={playing} />
        </div>
        {cc && !broken && (
          <p lang="en" className="pt-caption">
            {caption}
          </p>
        )}
        {broken && (
          <p role="status" className="pt-warning">
            {t(
              "The audio could not load. Select a chapter or read the transcript below.",
              "Le son est indisponible. Sélectionnez un chapitre ou lisez la transcription ci-dessous."
            )}
          </p>
        )}
        <div className="pt-transport">
          <button
            aria-label={t("Previous chapter", "Chapitre précédent")}
            disabled={index === 0}
            onClick={() => seek(tour.stages[index - 1].start)}
          >
            <SkipBack />
          </button>
          <button className="pt-play" aria-label={label} onClick={toggle}>
            {playing ? <Pause fill="currentColor" /> : atEnd ? <RotateCcw /> : <Play fill="currentColor" />}
          </button>
          <button
            aria-label={t("Next chapter", "Chapitre suivant")}
            disabled={index === 3}
            onClick={() => seek(tour.stages[index + 1].start)}
          >
            <SkipForward />
          </button>
          <input
            aria-label={t("Tour position", "Position dans la visite")}
            type="range"
            min={0}
            max={tour.duration}
            step=".1"
            value={time}
            onChange={e => seek(Number(e.target.value))}
            aria-valuetext={formatTime(time) + " / " + formatTime(tour.duration)}
            style={{
              background: "linear-gradient(90deg,#62d9d8 " + (100 * time) / tour.duration + "%,#536a80 0)",
            }}
          />
          <span>
            {formatTime(time)} / {formatTime(tour.duration)}
          </span>
          <button
            aria-label={t("English captions", "Sous-titres en anglais")}
            aria-pressed={cc}
            onClick={() => setCc(!cc)}
          >
            <Captions />
          </button>
          <button
            aria-label={muted ? t("Unmute", "Rétablir le son") : t("Mute", "Couper le son")}
            onClick={() => setMuted(!muted)}
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
        </div>
        <div className="pt-chapters" aria-label={t("Chapters", "Chapitres")} role="group" lang="en">
          {tour.stages.map((s, i) => (
            <button
              key={s.model}
              aria-current={i === index ? "step" : undefined}
              onClick={() => seek(s.start)}
            >
              <span>
                0{i + 1} &nbsp; {formatTime(s.start)}
              </span>
              {s.label}
            </button>
          ))}
        </div>
        <div className="pt-extras">
          <details>
            <summary>
              {t("English transcript", "Transcription en anglais")} <ChevronDown size={16} />
            </summary>
            {tour.stages.map((s, i) => (
              <div key={s.model} lang="en">
                <button
                  onClick={() => {
                    seek(s.start);
                    dialog.current?.scrollTo(0, 0);
                  }}
                >
                  <CirclePlay size={16} />
                  {formatTime(s.start)} · {s.title}
                </button>
                <p>{s.captions.map(c => c.text).join(" ")}</p>
              </div>
            ))}
          </details>
          {link && (
            <a href={link} download>
              <Download size={16} />
              {t("Download MP4", "Télécharger le MP4")}
            </a>
          )}
        </div>
        <footer className="pt-sources">
          <b>{t("Sources", "Sources")}</b>
          <a href={tour.source} target="_blank" rel="noreferrer">
            {tour.sourceLabel} <ArrowUpRight size={14} />
          </a>
          {tour.source2 && (
            <a href={tour.source2} target="_blank" rel="noreferrer">
              {tour.sourceLabel2} <ArrowUpRight size={14} />
            </a>
          )}
          <p>
            {t(
              "Illustrative models. Follow your facility’s approved procedures.",
              "Modèles illustratifs. Suivez les procédures approuvées de votre installation."
            )}
          </p>
        </footer>
      </div>
    </dialog>
  );
}
