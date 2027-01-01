import { useState, useId } from "react";
import { lookup, type Mode } from "./steamLookup";
import type { Properties } from "./steam";

const props: [keyof Properties, string, string, number][] = [
  ["h", "Enthalpy", "kJ/kg", 2],
  ["v", "Specific volume", "m³/kg", 6],
  ["u", "Internal energy", "kJ/kg", 2],
  ["s", "Entropy", "kJ/(kg·K)", 4],
];
const fmt = (value: number) => Number(value.toFixed(6)).toString();
type Result = ReturnType<typeof lookup>;

function Interpolation({ result }: { result: Result }) {
  const { sample, x, unit, isSuper, sat } = result;
  if (!sample)
    return <p>This value falls on a table row. No interpolation is needed.</p>;
  const { left: a, right: b, fraction, estimate } = sample;
  return (
    <div className="pe-work">
      <h4>Interpolate vapour enthalpy</h4>
      <p>
        Use the nearest two rows{" "}
        {isSuper
          ? "at " + fmt(sat.pressureKPa) + " kPa"
          : "on the saturation line"}
        . These practice rows come from IF97. Printed tables may use different
        spacing.
      </p>
      <ol>
        <li>
          Find the surrounding values.
          <div>
            {fmt(a.x)} {unit} → {fmt(a.h)} kJ/kg
            <br />
            {fmt(b.x)} {unit} → {fmt(b.h)} kJ/kg
          </div>
        </li>
        <li>
          Find the fraction of the interval.
          <div>
            ({fmt(x)} − {fmt(a.x)}) ÷ ({fmt(b.x)} − {fmt(a.x)}) ≈{" "}
            {fmt(fraction)}
          </div>
        </li>
        <li>
          Apply that fraction to the enthalpy change.
          <div>
            {fmt(a.h)} + {fmt(fraction)} × ({fmt(b.h)} − {fmt(a.h)}) ≈{" "}
            <strong>{estimate.toFixed(2)} kJ/kg</strong>
          </div>
        </li>
      </ol>
      <small>
        Linear estimate. The table above uses the equations directly. Workings
        are rounded for display.
      </small>
    </div>
  );
}

function calculate(mode: Mode, p: string, t: string) {
  try {
    return lookup(mode, p, t);
  } catch (error) {
    if (error instanceof RangeError) return error.message;
    throw error;
  }
}

export function SteamTable() {
  const [mode, setMode] = useState<Mode>("pressure");
  const [pressure, setPressure] = useState("825");
  const [satT, setSatT] = useState("168");
  const [superT, setSuperT] = useState("287");
  const id = useId();
  const superMode = mode === "superheated";
  const t = superMode ? superT : satT;
  const reading = calculate(mode, pressure, t);
  const invalid = typeof reading === "string";
  const errorId = invalid ? id : undefined;
  return (
    <div className="pe-layout pe-steam">
      <section className="pe-panel pe-set">
        <h3>Steam state</h3>
        <div className="pe-toggle" role="group" aria-label="Steam state">
          <button
            type="button"
            aria-pressed={!superMode}
            onClick={() => setMode("pressure")}
          >
            Saturated
          </button>
          <button
            type="button"
            aria-pressed={superMode}
            onClick={() => setMode("superheated")}
          >
            Superheated
          </button>
        </div>
        {!superMode && (
          <label>
            Look up by
            <select
              value={mode}
              onChange={e =>
                setMode(
                  e.target.value === "temperature" ? "temperature" : "pressure"
                )
              }
            >
              <option value="pressure">Absolute pressure</option>
              <option value="temperature">Temperature</option>
            </select>
          </label>
        )}
        {mode !== "temperature" && (
          <label>
            Absolute pressure
            <span className="pe-unit">
              <input
                aria-describedby={errorId}
                aria-invalid={invalid}
                inputMode="decimal"
                value={pressure}
                onChange={e => setPressure(e.target.value)}
              />
              <span>kPa</span>
            </span>
          </label>
        )}
        {mode !== "pressure" && (
          <label>
            Temperature
            <span className="pe-unit">
              <input
                aria-describedby={errorId}
                aria-invalid={invalid}
                inputMode="decimal"
                value={t}
                onChange={e =>
                  (superMode ? setSuperT : setSatT)(e.target.value)
                }
              />
              <span>°C</span>
            </span>
          </label>
        )}
        {invalid && (
          <p role="alert" id={id}>
            {reading}
          </p>
        )}
        <small>Use a decimal point or comma. Leave thousands ungrouped.</small>
        {mode !== "temperature" && (
          <p className="pe-tip">
            <strong>Using a gauge?</strong> Add local atmospheric pressure to
            gauge pressure first.
          </p>
        )}
        <small>
          {superMode
            ? "1–16000 kPa, above saturation to 800 °C."
            : mode === "temperature"
              ? "0–350 °C."
              : "1–16529 kPa."}
        </small>
      </section>
      <section className="pe-panel pe-result" aria-label="Steam properties">
        {invalid ? (
          <p>Correct the input to see properties for this state.</p>
        ) : (
          <>
            <div className="pe-reading" role="status">
              <span>
                {superMode ? "Superheated steam" : "Saturation point"}
              </span>
              <strong>
                {fmt(reading.sat.pressureKPa)} kPa <i>·</i>{" "}
                {superMode
                  ? fmt(reading.x)
                  : reading.sat.temperatureC.toFixed(2)}{" "}
                °C
              </strong>
            </div>
            <table aria-label="Specific properties">
              <thead>
                <tr>
                  <th scope="col">Property</th>
                  {!superMode && <th scope="col">Liquid</th>}
                  <th scope="col">Vapour</th>
                </tr>
              </thead>
              <tbody>
                {props.map(([key, label, units, places]) => (
                  <tr key={key}>
                    <th scope="row">
                      {label}
                      <small>{units}</small>
                    </th>
                    {!superMode && (
                      <td>{reading.sat.liquid[key].toFixed(places)}</td>
                    )}
                    <td>{reading.vapour[key].toFixed(places)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="pe-latent">
              {superMode ? "Degrees of superheat" : "Latent heat"}
              <strong>
                {superMode
                  ? (reading.x - reading.sat.temperatureC).toFixed(2) + " °C"
                  : reading.sat.hfg.toFixed(2) + " kJ/kg"}
              </strong>
            </p>
            <Interpolation result={reading} />
          </>
        )}
      </section>
    </div>
  );
}
