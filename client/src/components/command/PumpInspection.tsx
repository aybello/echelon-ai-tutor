import { useRef, useState, type ComponentProps } from "react";
import { Gauge, RotateCcw, ScanSearch } from "lucide-react";
import { pumpSnapshot, pumpTrial, type PumpId } from "@shared/commandPump";
import { details, viewNames } from "@shared/pumpLessons";
import { pins } from "../pumping/pins";
import Scene from "../processLab/Scene";
import PumpSound from "./PumpSound";
import "./PumpInspection.css";

const rig = {
  view: "impeller" as const,
  name: viewNames.impeller,
  labels: details.impeller.map(part => part[0]),
  anchors: pins.impeller,
};
const paths: PumpId[] = ["P-101", "P-102"];
type SceneControls = Omit<
  ComponentProps<typeof Scene>,
  "frame" | "unit" | "rig" | "plant" | "camera"
>;

type Props = {
  index: number;
  check: string;
  choiceId?: string;
  cut: boolean;
  paused: boolean;
  controls: SceneControls;
  onBack: () => void;
};

export default function PumpInspection({
  index,
  check,
  choiceId,
  cut,
  paused,
  controls,
  onBack,
}: Props) {
  const camera = useRef({
    az: 0.18,
    el: 0.29,
    zoom:
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 600px)").matches
        ? 1
        : 1.14,
  });
  const alarm = pumpSnapshot(index);
  // The lead intervenes on a missed stop. Only an approved changeover
  // decision earns the immediate standby response.
  const stopped = index === 0 && !!choiceId;
  const transferred = choiceId === "changeover";
  const initialPump = transferred ? "P-102" : alarm.pump;
  const [path, setPath] = useState<PumpId>(initialPump);
  const [speed, setSpeed] = useState(alarm.speed);
  const [replay, setReplay] = useState(false);
  const off = stopped && !replay;
  const model = pumpTrial(path, off ? 0 : speed);
  const changed = path !== initialPump || speed !== alarm.speed;
  const stage = off
    ? "Stopped"
    : changed
      ? "Trial"
      : path === "P-101"
        ? "Alarm replay"
        : "On duty";
  const part =
    controls.selected == null ? undefined : details.impeller[controls.selected];
  const risk = model.cavitating;
  const partNote = part && (
    <div className="ec-observe" role="status">
      <ScanSearch aria-hidden />
      <div>
        <strong>{part[0]}</strong>
        <p>{part[1]}</p>
        <button type="button" onClick={onBack}>
          Back to incident
        </button>
      </div>
    </div>
  );
  const note = off
    ? "The rotor has stopped. Hydraulic pressure may remain. A stopped motor does not prove isolation."
    : risk
      ? "Available suction head falls short. In the cutaway, blue bubbles form near the eye and white rings mark their collapse."
      : path === "P-101"
        ? "Reducing speed clears the model shortfall. The inlet restriction remains, and the vibration stop still applies."
        : "This model assumes a clear, separate inlet. Verify actual suction reserve and delivery before relying on it.";
  function reset() {
    setPath(initialPump);
    setSpeed(alarm.speed);
    setReplay(false);
    onBack();
  }
  return (
    <div className="process-lab ec-inspection ec-pump" tabIndex={-1}>
      <div className="pl-body">
        <Scene
          {...controls}
          onCut={next => {
            controls.onCut(next);
            if (!next) onBack();
          }}
          onPin={i => {
            controls.onCut(true);
            controls.onPin(i);
          }}
          camera={camera}
          unit="pump"
          plant="field"
          rig={rig}
          stationLabel={path + " · " + stage}
          frame={{
            cut,
            paused,
            flow: 6000,
            drop: -1,
            layer: 0,
            rigState: off ? { ...model, fault: "trip" } : model,
          }}
        />
        {partNote}
        <div
          className="ec-pump-controls"
          role="group"
          aria-label="Unscored pump comparison"
        >
          <div className="ec-trial-head">
            <b>
              <Gauge aria-hidden />
              {off ? "P-101 stopped" : "Compare pumps"}{" "}
            </b>
            {!off && <span>Unscored</span>}
            <div>
              {!off && (
                <PumpSound speed={speed} cavitating={risk} stopped={off} />
              )}
              {stopped ? (
                <button
                  type="button"
                  onClick={off ? () => setReplay(true) : reset}
                >
                  {off ? "Replay alarm" : "View stop"}
                </button>
              ) : (
                <button type="button" onClick={reset} disabled={!changed}>
                  <RotateCcw aria-hidden />
                  Reset trial
                </button>
              )}
            </div>
          </div>
          {!off && (
            <>
              <div className="ec-pump-sliders">
                <div role="group" aria-label="Simulated inlet">
                  {paths.map(id => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={path === id}
                      onClick={() => setPath(id)}
                    >
                      {id}
                    </button>
                  ))}
                </div>
                <label>
                  Speed
                  <input
                    type="range"
                    min="75"
                    max="100"
                    step="1"
                    value={speed}
                    aria-label="Simulated speed"
                    aria-valuetext={speed + "% of reference speed"}
                    onChange={e => setSpeed(e.currentTarget.valueAsNumber)}
                  />
                  <b>{speed}%</b>
                </label>
              </div>
              <dl
                className="ec-pump-metrics"
                aria-label="Hydraulic model"
                aria-live="polite"
                aria-atomic="true"
              >
                <div>
                  <dt>Nominal flow</dt>
                  <dd>
                    {model.flow.toFixed(1)} <small>L/s</small>
                  </dd>
                </div>
                <div>
                  <dt>NPSH available</dt>
                  <dd>
                    {model.npsha.toFixed(2)} <small>m</small>
                  </dd>
                </div>
                <div>
                  <dt>NPSH required</dt>
                  <dd>
                    {model.npshr.toFixed(2)} <small>m</small>
                  </dd>
                </div>
                <div data-risk={risk}>
                  <dt>NPSH margin</dt>
                  <dd>
                    {risk ? "" : "+"}
                    {model.margin.toFixed(2)} <small>m</small>
                  </dd>
                </div>
              </dl>
            </>
          )}
          <p role="status">{note}</p>
          {!off && (
            <details>
              <summary>How to read NPSH</summary>
              <p>
                Available net positive suction head (NPSH) is the absolute total
                head at the inlet minus the liquid’s vapour pressure head.
                Subtract the pump’s required NPSH from the available NPSH to
                find the margin. A shortfall signals cavitation risk.
              </p>
              <p>
                These estimates use steady flow. During cavitation, the meter
                can read less than the model predicts. Always check actual
                conditions and the manufacturer’s required reserve.
              </p>
            </details>
          )}
        </div>
        {!part && !choiceId && (
          <div className="ec-observe">
            <ScanSearch aria-hidden />
            <div>
              <strong>What to check</strong>
              <p>{check}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
