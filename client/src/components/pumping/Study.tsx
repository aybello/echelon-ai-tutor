import { useState } from "react";
import { type Settings, solve } from "@shared/pumpHydraulics";
import { measures } from "@shared/pumpLessons";
import { RotateCcw, Calculator } from "lucide-react";

export function MathNotes({ s, us }: { s: Settings; us: boolean }) {
  const v = solve(s),
    u = measures(us);
  const units = us
    ? "The equations use metres and litres per second. Convert with 3.28084 ft/m and 15.8503 US gpm per L/s."
    : "Flow Q is in L/s. Head H is in metres of water.";
  return (
    <div className="rig-math">
      <h2>Read the operating point</h2>
      <p>
        At steady flow the pump supplies just enough head to lift the water and
        overcome losses. Raise the static lift to move the system curve upward.
      </p>
      <div className="rig-equation">
        <b>
          {v.status === "tripped"
            ? "Drive stopped"
            : v.status === "shutoff"
              ? "Check valve closed"
              : "Static lift + losses"}
        </b>
        <strong>
          {!v.flow
            ? u.head(v.head) + " ≤ " + u.head(s.staticHead)
            : u.head(s.staticHead) +
              " + " +
              u.head(v.loss) +
              " ≈ " +
              u.head(v.head)}
        </strong>
      </div>
      <p>
        {v.flow
          ? "In the Head view, the blue dot marks the operating point. Drag across the chart to inspect other flows without changing the station."
          : "There is no positive-flow intersection. The downstream water column can still exert pressure."}
      </p>
      <details>
        <summary>See the calculation</summary>
        <p>
          {units} At the reference speed each pump follows H = 45 − 0.004q²,
          where q is flow per pump. For a speed ratio r, the first term becomes
          45r².
        </p>
        <p>
          {s.mode === "parallel"
            ? "Each parallel pump carries q = Q/2 at equal head."
            : s.mode === "series"
              ? "Both pumps carry q = Q. Add their heads."
              : "The one duty pump carries q = Q."}{" "}
          {s.fault === "trip" ? (
            "With the drives tripped, no pump head is produced."
          ) : (
            <>
              Here the combined curve is H = {v.shutoffHead.toFixed(2)} −{" "}
              {s.mode === "single"
                ? "0.004"
                : s.mode === "parallel"
                  ? "0.001"
                  : "0.008"}
              Q² up to zero head.
            </>
          )}
        </p>
        <p>
          System head = {s.staticHead} + {v.resistance.toFixed(5)}Q².{" "}
          {v.flow
            ? "Solving for Q gives " + v.flow.toFixed(2) + " L/s."
            : "There is no forward delivery."}
        </p>
        {v.flow > 0 && (
          <p>
            Hydraulic power = 9.81 × {v.flow.toFixed(2)} × {v.head.toFixed(2)} /
            1000 ≈ {v.hydraulicPower.toFixed(2)} kW. Divide by pump efficiency
            as a fraction ({(v.efficiency / 100).toFixed(3)}) for about{" "}
            {v.power.toFixed(2)} kW of shaft input.{" "}
            {us && (
              <>Divide shaft kW by 0.7457 kW/hp to get {u.power(v.power)}. </>
            )}
            This excludes motor and drive losses.
          </p>
        )}
      </details>
      <details>
        <summary>Check suction margin</summary>
        {v.flow > 0 ? (
          <p>
            Available net positive suction head (NPSH) at the first inlet is{" "}
            {u.head(v.npsha, 2)}. Required NPSH at this speed and per-pump flow
            is {u.head(v.npshr, 2)}. The difference is {u.head(v.margin, 2)}. A
            shortfall warns of possible vapour formation near the eye. A
            positive result still needs the manufacturer’s margin and site
            review.
          </p>
        ) : (
          <p>
            Assess the available and required suction head at a flowing duty
            point.
          </p>
        )}
        <p>
          In the example, available head equals 5.5 m minus suction losses. The
          required curve scales with speed and flow per pump. The model does not
          predict damage or performance loss.
        </p>
      </details>
    </div>
  );
}
export function Affinity({ us }: { us: boolean }) {
  const start = us ? [1450, 1750, 1268, 98.4] : [1450, 1750, 80, 30];
  const [values, set] = useState(() => start.map(String));
  const [n1, n2, q, h] = values.map(Number);
  const valid = values.every(
    (v, i) =>
      v.trim() !== "" &&
      Number.isFinite(+v) &&
      +v >= (i < 2 ? 1 : 0.001) &&
      +v <= (i < 2 ? 10000 : 1000000)
  );
  const r = n2 / n1,
    u = measures(us);
  return (
    <div className="pl-card rig-affinity">
      <div className="pl-row">
        <h2>
          <Calculator /> Affinity laws
        </h2>
        <button className="pl-text" onClick={() => set(start.map(String))}>
          <RotateCcw />
          Reset calculator
        </button>
      </div>
      <p>
        Compare corresponding points on the same impeller at similar efficiency.
        These inputs are independent of the station. Its actual flow also
        depends on the system curve.
      </p>
      <div className="rig-fields">
        {[
          "Initial rpm",
          "New rpm",
          "Initial flow (" + u.fu + ")",
          "Initial head (" + u.hu + ")",
        ].map((title, i) => (
          <label key={title}>
            {title}
            <input
              type="number"
              step="any"
              min={i < 2 ? 1 : 0.001}
              max={i < 2 ? 10000 : 1000000}
              value={values[i]}
              onChange={e =>
                set(values.map((v, j) => (i === j ? e.target.value : v)))
              }
            />
          </label>
        ))}
      </div>
      <div className="rig-results" aria-live="polite">
        {valid && Number.isFinite(r ** 3) ? (
          <>
            <span>
              Speed ratio <b>{r.toFixed(3)}×</b>
            </span>
            <span>
              Flow × r{" "}
              <b>
                {(q * r).toFixed(1)} {u.fu}
              </b>
            </span>
            <span>
              Head × r²{" "}
              <b>
                {(h * r ** 2).toFixed(1)} {u.hu}
              </b>
            </span>
            <span>
              Shaft power × r³ <b>{(r ** 3).toFixed(3)}×</b>
            </span>
          </>
        ) : (
          <p>
            Use 1–10,000 rpm and values between 0.001 and 1,000,000 for flow and
            head.
          </p>
        )}
      </div>
    </div>
  );
}
export const notes = [
  [
    "1",
    "Head and pressure",
    "Head is energy per unit weight. For water, one metre of head is about 9.81 kPa, and one foot is about 0.433 psi. Include pressure, elevation and velocity differences across the pump.",
  ],
  [
    "2",
    "Series and parallel",
    "Add head at equal flow in series. Add flow at equal head in parallel. The new operating point is where that combined curve intersects the system curve.",
  ],
  [
    "3",
    "Cavitation and air",
    "Vapour forms when local pressure falls below vapour pressure. A surface vortex reaching the intake can draw air into the pump. Compare inlet conditions and the required NPSH at actual duty.",
  ],
  [
    "4",
    "Power and efficiency",
    "Hydraulic power is density × gravity × flow × head in consistent units. Shaft input is hydraulic power divided by pump efficiency. Electrical input also covers motor and drive losses.",
  ],
  [
    "5",
    "Shutoff and isolation",
    "At shutoff, zero delivery can coexist with a turning shaft, pressure and heating. A check valve limits reverse flow. It does not prove safe isolation.",
  ],
  [
    "6",
    "Best efficiency point",
    "The best efficiency point (BEP) is where a pump converts shaft power most efficiently at a given speed and impeller diameter. Check the maker’s allowable operating range.",
  ],
];
