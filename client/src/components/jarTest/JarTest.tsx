import { useEffect, useState, useRef, useMemo } from "react";
import { Link } from "wouter";
import {
  ArrowRight,
  ArrowLeft,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  FlaskConical,
  ChartColumn,
  FastForward,
} from "lucide-react";
import {
  defaults,
  evaluate,
  waters,
  NTU_LIMIT,
  PH_MIN,
  PH_MAX,
  type JarSettings,
} from "@shared/jarTest";
import Bench from "./Bench";

const stages = [
  [
    "Rapid mix",
    "Disperse alum quickly. Jar 1 receives no alum and follows the same mixing cycle.",
  ],
  [
    "Flocculation",
    "Gentle collisions build larger flocs. Excessive paddle speed can break them apart.",
  ],
  [
    "Settling",
    "Stop mixing. Watch the floc fall and look for a clear layer above the sediment.",
  ],
  [
    "Compare",
    "Compare samples from the same depth. Pick the lowest tested dose that meets both exercise targets.",
  ],
] as const;
const marks = [0, 8, 13, 16];
type Run = {
  settings: JarSettings;
  time: number;
  selected: number;
  decision: number | null;
};
export function useJarTrial(active: boolean) {
  const [trial, update] = useState<Run>(() => ({
    settings: defaults(),
    time: 16,
    selected: 1,
    decision: null,
  }));
  const [playing, play] = useState(false);
  const [previous, save] = useState<JarSettings | null>(null);
  const finished = trial.time === 16;
  useEffect(() => {
    if (!active || finished || !playing) {
      play(false);
      return;
    }
    const onHide = () => {
      if (document.hidden) play(false);
    };
    document.addEventListener("visibilitychange", onHide);
    onHide();
    let last = performance.now(),
      frame: number;
    const run = (now: number) => {
      const dt = (now - last) / 1000;
      if (dt >= 1 / 30) {
        last = now;
        update(t => ({
          ...t,
          time: Math.min(16, t.time + Math.min(dt, 0.25)),
        }));
      }
      frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [active, finished, playing]);
  return { trial, update, playing, play, previous, save };
}
type Session = ReturnType<typeof useJarTrial>;
type Row = ReturnType<typeof evaluate>["jars"][number];
function Setting({
  name,
  value,
  min,
  max,
  step,
  unit,
  change,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  change: (v: number) => void;
}) {
  return (
    <label className="jt-setting">
      <span>
        {name}
        <b>
          {value} {unit}
        </b>
      </span>
      <input
        type="range"
        aria-label={name}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={value + " " + unit}
        onChange={e => change(+e.target.value)}
      />
    </label>
  );
}

function Comparison({
  settings,
  previous,
}: {
  settings: JarSettings;
  previous: JarSettings;
}) {
  const before = evaluate(previous),
    after = evaluate(settings);
  const summary = (s: JarSettings, r: typeof before) => {
    const best = r.best === null ? null : r.jars[r.best];
    return (
      <div>
        <b>
          {waters.find(w => w.id === s.water)?.name} ·{" "}
          {best ? best.dose + " mg/L" : "No qualifying jar"}
        </b>
        <p>
          {s.rapid} / {s.slow} rpm · {s.settle} min · Doses {s.doses.join(", ")}{" "}
          mg/L
        </p>
        {best && (
          <p>
            {best.ntu.toFixed(1)} NTU · pH {best.ph.toFixed(2)}
          </p>
        )}
      </div>
    );
  };
  return (
    <section className="pl-card jt-compare">
      <h2>Lowest qualifying dose</h2>
      <div>
        <strong>Saved run</strong>
        {summary(previous, before)}
      </div>
      <div>
        <strong>Current run</strong>
        {summary(settings, after)}
      </div>
      <p>
        Keep the source and doses fixed when comparing one change to mixing or
        settling.
      </p>
    </section>
  );
}

export default function JarTest({
  session,
  link,
}: {
  session: Session;
  link: (route: string, resume?: boolean, step?: string) => string;
}) {
  const { trial, update, playing, play, previous, save } = session;
  const { settings, time, selected, decision } = trial;
  const { jars, best } = useMemo(() => evaluate(settings), [settings]);
  const source = waters.find(w => w.id === settings.water)!;
  const phase = time < 4 ? 0 : time < 10 ? 1 : time < 16 ? 2 : 3;
  const done = phase === 3;
  const chosen = jars[selected];
  const pass =
    decision === null
      ? false
      : decision === -1
        ? best === null
        : best !== null && jars[decision].dose === jars[best].dose;
  const zone = useRef<HTMLDivElement>(null);
  const report = useRef<HTMLDivElement>(null);
  const controls = useRef<HTMLElement>(null);
  function showBench() {
    if (zone.current && zone.current.getBoundingClientRect().top < -50)
      zone.current.scrollIntoView({ block: "start" });
  }
  useEffect(() => {
    const target = zone.current;
    if (!target || !playing || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) play(false);
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [play, playing]);
  function change(values: Partial<JarSettings>) {
    play(false);
    update(t => ({
      ...t,
      settings: { ...t.settings, ...values },
      time: 0,
      decision: null,
    }));
  }
  function inspect(index: number) {
    update(t => ({ ...t, selected: index, decision: null }));
  }
  function seek(t: number) {
    play(false);
    update(old => ({ ...old, time: t, decision: null }));
  }
  function toggle() {
    if (done) seek(0);
    play(!playing);
  }
  function decide(index: number) {
    const origin = document.activeElement;
    update(t => ({ ...t, decision: index }));
    requestAnimationFrame(() => {
      // The learner may already have moved to another jar before this frame.
      if (document.activeElement !== origin) return;
      report.current?.focus({ preventScroll: true });
      report.current?.scrollIntoView({ block: "nearest" });
    });
  }
  function reject(row: Row) {
    if (!row.passes)
      return [
        row.ntu > NTU_LIMIT ? "Turbidity is above the target." : "",
        row.ph < PH_MIN
          ? "The pH is too low."
          : row.ph > PH_MAX
            ? "The pH is too high."
            : "",
      ]
        .filter(Boolean)
        .join(" ");
    return "This jar meets both targets. Look for a smaller dose that also meets them.";
  }
  return (
    <>
      <div className="jt-samples">
        <div role="group" aria-label="Raw water sample">
          {waters.map(w => (
            <button
              key={w.id}
              aria-pressed={settings.water === w.id}
              onClick={() => change(defaults(w.id))}
            >
              {w.name}
            </button>
          ))}
        </div>
        <button
          className="pl-text jt-jump"
          onClick={() => controls.current?.scrollIntoView({ block: "start" })}
        >
          <SlidersHorizontal />
          Adjust test
        </button>
        <button
          className="pl-text"
          onClick={() => {
            change(defaults(settings.water));
            inspect(1);
          }}
        >
          <RotateCcw />
          Reset sample
        </button>
      </div>
      <div className="pl-grid jt-grid">
        <section
          className="pl-card jt-work"
          aria-label="Six-jar test"
          ref={zone}
        >
          <Bench {...{ time, settings, phase, selected }} choose={inspect} />
          <div className="jt-play">
            <div className="jt-stages">
              {stages.map(([title], i) => (
                <button
                  key={title}
                  aria-pressed={phase === i}
                  onClick={() => seek(marks[i])}
                >
                  <span>{i + 1}</span>
                  {title}
                </button>
              ))}
            </div>
            <progress max="16" value={time} aria-label="Simulation progress" />
            <div className="jt-actions">
              <div>
                <button className="pl-primary" onClick={toggle}>
                  {playing ? <Pause /> : <Play />}
                  {playing
                    ? "Pause"
                    : done
                      ? "Replay test"
                      : time > 0
                        ? "Resume"
                        : "Run test"}
                </button>
                {!done && (
                  <button className="pl-text" onClick={() => seek(16)}>
                    <FastForward />
                    See results
                  </button>
                )}
              </div>
              <span>16 s playback · Time compressed</span>
            </div>
            <p role="status">{stages[phase][1]}</p>
          </div>
          <div className="jt-reads" aria-label="Jar readings" role="group">
            {jars.map((j, i) => (
              <button
                key={i}
                aria-pressed={selected === i}
                onClick={() => inspect(i)}
              >
                <span>Jar {i + 1}</span>
                <strong>
                  {j.dose} <small>mg/L</small>
                </strong>
                {done ? (
                  <>
                    <span>{j.ntu.toFixed(1)} NTU</span>
                    <span>pH {j.ph.toFixed(2)}</span>
                  </>
                ) : (
                  <span>{i === 0 ? "Control" : j.ml.toFixed(1) + " mL"}</span>
                )}
              </button>
            ))}
          </div>
        </section>
        <aside
          ref={controls}
          className="pl-card jt-panel"
          aria-label="Test conditions"
        >
          <div className="jt-source">
            <span>
              <FlaskConical /> {source.name} · Raw sample
            </span>
            <div>
              <strong>
                {source.ntu} <small>NTU</small>
              </strong>
              <strong>pH {source.ph.toFixed(2)}</strong>
            </div>
            <p>{source.description}</p>
          </div>
          <div className="jt-adjust">
            <h2>
              <SlidersHorizontal /> Test conditions
            </h2>
            <label className="jt-inspect">
              Inspect
              <select value={selected} onChange={e => inspect(+e.target.value)}>
                {jars.map((j, i) => (
                  <option value={i} key={i}>
                    Jar {i + 1} · {i === 0 ? "Control" : j.dose + " mg/L"}
                  </option>
                ))}
              </select>
            </label>
            {selected === 0 ? (
              <p className="jt-control">
                Jar 1 is the untreated control. Its dose stays at 0 mg/L.
              </p>
            ) : (
              <Setting
                name={"Jar " + (selected + 1) + " alum dose"}
                value={chosen.dose}
                min={0}
                max={78}
                step={3}
                unit="mg/L"
                change={dose =>
                  change({
                    doses: settings.doses.map((v, i) =>
                      selected === i ? dose : v
                    ),
                  })
                }
              />
            )}
            <p className="jt-stock">
              {chosen.ml.toFixed(1)} mL of 10 mg/mL stock per 1 L sample
            </p>
            <Setting
              name="Rapid mix"
              min={60}
              max={200}
              value={settings.rapid}
              unit="rpm"
              step={5}
              change={rapid => change({ rapid })}
            />
            <Setting
              name="Slow mix"
              min={10}
              max={80}
              value={settings.slow}
              unit="rpm"
              step={5}
              change={slow => change({ slow })}
            />
            {settings.slow >= settings.rapid && (
              <p className="jt-control" role="status">
                The second stage is as fast as or faster than the first. Check
                the floc for signs of shear, then try gentler mixing.
              </p>
            )}
            <Setting
              name="Settling time"
              min={5}
              max={30}
              value={settings.settle}
              unit="min"
              step={1}
              change={settle => change({ settle })}
            />
            <button
              className="pl-primary jt-jump"
              onClick={() => {
                showBench();
                if (!done && !playing) toggle();
              }}
            >
              {done || playing ? "View bench" : "Run on bench"}
              <ArrowRight />
            </button>
            <div className="jt-target">
              <b>Exercise targets</b>
              <span>
                ≤ {NTU_LIMIT.toFixed(1)} NTU · pH {PH_MIN}–{PH_MAX}
              </span>
            </div>
          </div>
        </aside>
      </div>
      {done && (
        <>
          <div className="jt-results pl-grid">
            <section className="pl-card jt-graph">
              <div className="pl-row">
                <h2>
                  <ChartColumn /> Settled turbidity
                </h2>
                {previous && previous !== settings && (
                  <button className="pl-text" onClick={() => save(null)}>
                    Clear saved run
                  </button>
                )}
                <button
                  className="pl-text"
                  onClick={() => save(previous === settings ? null : settings)}
                >
                  {previous === settings
                    ? "Clear saved run"
                    : previous
                      ? "Replace saved run"
                      : "Save for comparison"}
                </button>
              </div>
              <div className="jt-plot">
                {jars.map((j, i) => (
                  <button
                    key={i}
                    onClick={() => inspect(i)}
                    aria-pressed={selected === i}
                    aria-label={
                      "Jar " +
                      (i + 1) +
                      ", " +
                      j.ntu.toFixed(1) +
                      " NTU at " +
                      j.dose +
                      " mg/L"
                    }
                  >
                    <span>{j.ntu.toFixed(1)}</span>
                    <i
                      style={{
                        height:
                          (100 * j.ntu) /
                            Math.max(...jars.map(r => r.ntu), NTU_LIMIT) +
                          "px",
                      }}
                    />
                    <span>Jar {i + 1}</span>
                  </button>
                ))}
              </div>
              <p>
                NTU stands for nephelometric turbidity units. Check the pH
                before choosing a jar.
              </p>
            </section>
            <section className="pl-card jt-choice">
              <h2>Which dose would you test again?</h2>
              <p>
                Choose the lowest dose that meets both targets. Select a jar
                above or in the chart.
              </p>
              <button className="pl-primary" onClick={() => decide(selected)}>
                Choose jar {selected + 1} · {chosen.dose} mg/L
              </button>
              <button className="pl-text" onClick={() => decide(-1)}>
                No jar meets both targets
              </button>
              {decision !== null && (
                <div
                  ref={report}
                  tabIndex={-1}
                  role="status"
                  className="jt-feedback"
                  data-pass={pass}
                >
                  <b>{pass ? "Correct" : "Try again"}</b>
                  <p>
                    {pass
                      ? best === null
                        ? "No dose met both targets. Change one condition, then repeat the test."
                        : "This is the lowest qualifying dose in the tested set. Repeat the trial and check alkalinity and downstream filter performance."
                      : decision === -1
                        ? "At least one sample meets both targets. Compare each pair of readings."
                        : reject(jars[decision])}
                  </p>
                  {pass && best !== null && (
                    <Link
                      href={
                        link("/chem-calc", true, "alum") +
                        "&jarDose=" +
                        jars[best].dose
                      }
                    >
                      Try {jars[best].dose} mg/L in the dosing simulator{" "}
                      <ArrowRight />
                    </Link>
                  )}
                </div>
              )}
            </section>
          </div>
          {previous && previous !== settings && (
            <Comparison settings={settings} previous={previous} />
          )}
        </>
      )}
      <section className="pl-card jt-guide">
        <h2>How the bench works</h2>
        <p>
          Use the same raw water in all six jars. Compare the untreated control
          with five alum doses, then adjust one variable at a time. Your
          comparison lasts until you leave or reload the lab.
        </p>
        <details>
          <summary>Calculate the stock volume for jar {selected + 1}</summary>
          <p>
            Dry alum mass = {chosen.dose} mg/L × 1 L = {chosen.dose} mg. Divide
            by the stock concentration to get {chosen.dose} mg ÷ 10 mg/mL ={" "}
            {chosen.ml.toFixed(1)} mL. This exercise neglects the small change
            in sample volume.
          </p>
          <p>
            Only the dry alum dose carries into the dosing simulator. Its pump
            delivers a different liquid stock, so the volume must be calculated
            again.
          </p>
        </details>
        <details>
          <summary>What to look for at each stage</summary>
          <p>
            Rapid mixing spreads alum throughout the sample. With gentle mixing,
            fine particles collide and form visible clusters called floc.
            Excessive shear can break these clusters. Turn the paddles off to
            compare settling at equal times and sampling depths.
          </p>
          <p>
            Alum can consume alkalinity and lower pH. Each sample here uses a
            different simulated pH response. Additional alum can make the water
            cloudier again. A clear jar alone tells you little about pathogen
            removal.
          </p>
        </details>
        <p>
          <b>Training only.</b> Readings come from fictional sample curves.
          Colours and mixing times are illustrative. These targets do not
          establish compliance, drinking water safety or a plant feed setting.
        </p>
        <div className="pl-row">
          <Link href={link("/guides")}>
            <ArrowLeft />
            Study guides
          </Link>
          <Link href={link("/chem-calc", true, "alum")}>
            Alum feed station <ArrowRight />
          </Link>
        </div>
      </section>
    </>
  );
}
