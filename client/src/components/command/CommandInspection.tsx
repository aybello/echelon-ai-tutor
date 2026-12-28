import { useState } from "react";
import { ScanSearch } from "lucide-react";
import { plantFor } from "@shared/processLab";
import { parts } from "@shared/processParts";
import {
  eastClosed,
  toggleValve,
  westClosed,
  type WaterMode,
} from "@shared/municipality";
import PumpInspection from "./PumpInspection";
import Scene from "../processLab/Scene";
import "../processLab/ProcessLab.css";
import type { inspectionFor } from "./inspection";

const noop = () => {};
const feeds: Partial<Record<WaterMode, string>> = {
  break: "Both sides feed the break.",
  west: "The east side still feeds the break.",
  east: "The west side still feeds the break.",
  isolated:
    "Both paths are closed in the model. Field isolation still needs verification.",
};

type Props = {
  station: NonNullable<ReturnType<typeof inspectionFor>>;
  stepId: string;
  choiceId?: string;
  paused: boolean;
  onPause: () => void;
};

export default function CommandInspection({
  station,
  stepId,
  choiceId,
  paused,
  onPause,
}: Props) {
  const [selected, select] = useState<number | null>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [seen, setSeen] = useState<number[]>([]);
  const [cut, setCut] = useState(true);
  const [trial, setTrial] = useState<WaterMode>("break");
  const [before, setBefore] = useState(false);
  const { unit, title, reading, check } = station;
  const valves = stepId === "pressure-drop";
  const offline = !before && choiceId === "isolate-filter";
  const isolated = !before && choiceId === "isolate-zone";
  const fault =
    stepId === "customer-impact"
      ? "service-offline"
      : stepId === "filter-breakthrough"
        ? offline
          ? "filter-offline"
          : "breakthrough"
        : undefined;
  function networkMode(): WaterMode | undefined {
    if (unit !== "mains") return;
    if (valves && !choiceId) return trial;
    if (valves) return isolated ? "isolated" : "break";
    return stepId === "service-restoration" ? "normal" : "isolated";
  }
  const mode = networkMode();
  const part = selected === null ? null : parts[unit][selected];
  const question = offline
    ? "Flow through the bed has stopped. Compare the original outlet reading with the combined effluent."
    : isolated
      ? "The boundary valves are closed. Verify isolation before any work on the damaged section."
      : check;
  function inspect(i: number) {
    select(i);
    setSeen(last => (last.includes(i) ? last : [...last, i]));
  }

  const controls = {
    inspected: seen,
    selected,
    onPin: inspect,
    onLayer: noop,
    onCut: setCut,
    onPause,
    home: noop,
    onMarkers: noop,
    highlight,
    onHighlight: setHighlight,
  };

  if (station.pumpIndex != null) {
    return (
      <PumpInspection
        key={choiceId}
        index={station.pumpIndex}
        check={check}
        choiceId={choiceId}
        cut={cut}
        paused={paused}
        controls={controls}
        onBack={() => select(null)}
      />
    );
  }

  return (
    <div className="process-lab ec-inspection" tabIndex={-1}>
      <div className="pl-body">
        <Scene
          stationLabel={
            choiceId && !offline && !isolated ? title + " · Before" : title
          }
          {...controls}
          unit={unit}
          plant={plantFor(unit)}
          frame={{
            cut,
            flow: offline ? 0 : 6000,
            drop: -1,
            layer: 0,
            paused,
            mode,
            fault,
          }}
        />
        {valves && !choiceId && (
          <div className="ec-valves">
            <span>Try isolation · unscored</span>
            {(["west", "east"] as const).map((side, i) => {
              const closed = i === 0 ? westClosed(trial) : eastClosed(trial);
              return (
                <button
                  key={side}
                  type="button"
                  aria-pressed={closed}
                  onClick={() => {
                    setTrial(old => toggleValve(old, side));
                    inspect(i);
                  }}
                >
                  {i === 0 ? "West" : "East"} · {closed ? "Closed" : "Open"}
                </button>
              );
            })}
            <p role="status">{feeds[trial]} Incident readings stay fixed.</p>
          </div>
        )}
        {(choiceId === "isolate-filter" || choiceId === "isolate-zone") && (
          <div className="ec-valves">
            <strong role="status">
              {before
                ? "Before response"
                : offline
                  ? "Filter 2 offline"
                  : "Break isolated"}
            </strong>
            <button
              type="button"
              onClick={() => {
                setBefore(v => !v);
                select(null);
              }}
            >
              {before ? "View response" : "View before"}
            </button>
            <p>Readings show the original alarm.</p>
          </div>
        )}
        <div className="ec-observe" aria-live="polite">
          <ScanSearch size={20} aria-hidden />
          <div>
            <strong>
              {part
                ? part[0]
                : reading.label + " · " + reading.value + " " + reading.unit}
            </strong>
            <p>{part ? part[1] : question}</p>
            {part && (
              <button type="button" onClick={() => select(null)}>
                Back to incident
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
