import {
  Activity,
  Calculator,
  ChevronDown,
  ArrowUpRight,
  CloudRain,
  Gauge,
  RotateCcw,
} from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import {
  distribution,
  collection,
  networkReadings,
  workedExample,
  networkNote,
  waterBreak,
  westClosed,
  eastClosed,
  toggleValve,
  validMode,
  type Mode,
  type Network,
} from "@shared/municipality";
import type { MunicipalId } from "@shared/municipality";
import type { UnitId } from "@shared/processLab";
import "./Municipality.css";

type Trial = [Mode, string, MunicipalId];
const water: Trial[] = [
  ["normal", "Normal demand", "zones"],
  ["demand", "Peak demand", "highlift"],
  ["low", "Low tower", "reservoir"],
  ["break", "Main break", "mains"],
];
const sewer: Trial[] = [
  ["dry", "Dry weather", "lift"],
  ["storm", "Heavy rain", "lift"],
  ["assist", "Rain + assist pump", "lift"],
  ["blockage", "Blockage", "gravity"],
  ["trip", "Pumps offline", "force"],
];
export default function NetworkExperiment({
  network,
  mode,
  change,
  us,
  open,
  unit,
}: {
  network: Network;
  mode: Mode;
  change: (mode: Mode) => void;
  us: boolean;
  open: (unit: UnitId) => void;
  unit?: UnitId;
}) {
  const t = useT();
  const supply = network === "supply";
  const options = supply ? water : sewer;
  const baseline = supply ? "normal" : "dry";
  const base = networkReadings(baseline, us),
    data = networkReadings(mode, us);
  const split = waterBreak(mode);
  const current = options.find(([m]) => m === (split ? "break" : mode))!;
  const level = validMode("supply", mode)
    ? distribution(mode).fill
    : collection(mode).fill;
  return (
    <section
      className="pl-card town-experiment"
      aria-label={t("Network simulation", "Simulation du réseau")}
    >
      <div className="town-actions">
        <div className="pl-row">
          <h2>
            {supply ? <Gauge /> : <CloudRain />}
            {supply
              ? t("Change the demand", "Modifier la demande")
              : t("Test the wet well", "Tester le puits de pompage")}
          </h2>
          <button className="pl-text" onClick={() => change(baseline)}>
            <RotateCcw />
            {t("Reset", "Réinitialiser")}
          </button>
        </div>
        <div
          className="town-buttons"
          lang="en"
          role="group"
          aria-label="Operating conditions"
        >
          {options.map(([m, name]) => (
            <button
              key={m}
              aria-pressed={m === current[0]}
              onClick={() => change(m)}
            >
              {name}
            </button>
          ))}
        </div>
        {split && validMode("supply", mode) && (
          <div
            className="town-valves"
            lang="en"
            role="group"
            aria-label="Isolate the break"
          >
            {(["west", "east"] as const).map(side => {
              const closed =
                side === "west" ? westClosed(mode) : eastClosed(mode);
              return (
                <button
                  key={side}
                  aria-pressed={closed}
                  onClick={() => change(toggleValve(mode, side))}
                >
                  <i aria-hidden className={closed ? "closed" : ""} />
                  {side === "west" ? "West" : "East"} valve ·{" "}
                  {closed ? "Closed" : "Open"}
                </button>
              );
            })}
          </div>
        )}
        <div className="town-explain" lang="en">
          <p>{networkNote[mode]}</p>
          {unit !== current[2] && (
            <button onClick={() => open(current[2])} className="pl-text">
              {supply
                ? split
                  ? "Inspect the valves"
                  : mode === "low"
                    ? "Inspect the tower"
                    : mode === "demand"
                      ? "Inspect the pumps"
                      : "Inspect pressure control"
                : mode === "blockage"
                  ? "Inspect the restriction"
                  : mode === "trip"
                    ? "Inspect the force main"
                    : "Inspect the lift station"}
              <ArrowUpRight />
            </button>
          )}
        </div>
      </div>
      <div className="town-data">
        <div className="town-caption">
          <Activity />
          {supply
            ? t("Network readings", "Mesures du réseau")
            : t("10-minute trial", "Essai de 10 minutes")}
          <span>{us ? "US" : "SI"}</span>
        </div>
        <div role="status" lang="en" aria-atomic="true">
          <div className="town-meters">
            {data.map(([k, v], i) => (
              <div key={k}>
                <span>{k}</span>
                <strong>{v}</strong>
                <small>
                  {supply ? "Normal" : "Dry"} · {base[i][1]}
                </small>
              </div>
            ))}
          </div>
          <div className="town-gauge">
            <span>{supply ? "Tower" : "Wet well"}</span>
            <div>
              <i style={{ width: level * 100 + "%" }} />
            </div>
            <b>{Math.round(level * 100)}% full</b>
          </div>
        </div>
        <details>
          <summary>
            <Calculator />
            {t("Check the calculation", "Voir le calcul")}
            <ChevronDown />
          </summary>
          <p lang="en">{workedExample(mode, us)}</p>
        </details>
      </div>
    </section>
  );
}
