import { useState, type ReactNode } from "react";
import { Calculator, RotateCcw } from "lucide-react";
import { products, type Chemical } from "@shared/dosing";
import {
  calculateChlorine,
  formatChlorineValue as fmt,
  type ChlorineForm,
} from "@/lib/chlorineCalculation";
import {
  calculateAlum,
  calculateFluoride,
  calculateLime,
  calculatePolymer,
} from "@/lib/chemicalFeedCalculation";
import "./Calculators.css";

const examples = {
  chlorine: {
    component: ChlorineCalc,
    description:
      "Compare granular, gas and liquid products at the same applied chlorine dose. The product form determines whether feed is measured by mass or by volume.",
  },
  alum: {
    component: AlumCalc,
    description:
      "Start with dry alum equivalent. Convert the daily mass to a liquid volume using the mass fraction and an assumed density of 1.33 kg/L.",
  },
  lime: {
    component: LimeCalc,
    description:
      "Estimate the dry quicklime product for a fixed target of 100 mg/L as CaCO₃. The simulated station models hydrated lime slurry, which uses a different conversion.",
  },
  fluoride: {
    component: FluorideCalc,
    description:
      "Compare liquid and dry products for the same increase in fluoride. The target is an exercise value. The existing concentration counts toward it.",
  },
  polymer: {
    component: PolymerCalc,
    description:
      "Compare the active mass needed with the volume of prepared stock. The example assumes a uniform solution with a density of 1 kg/L.",
  },
};

export function Calculators({ chemical }: { chemical: Chemical }) {
  const { component: Example, description } = examples[chemical];
  const [revision, reset] = useState(0);
  return (
    <section className="pl-card dose-calc" aria-labelledby="dose-calc-heading">
      <div className="pl-row">
        <h2 id="dose-calc-heading">
          <Calculator aria-hidden />
          {products[chemical].name} calculator
        </h2>
        <button
          type="button"
          className="pl-text"
          onClick={() => reset(n => n + 1)}
        >
          <RotateCcw aria-hidden />
          Reset calculator
        </button>
      </div>
      <p>
        <b>Independent metric exercise. </b>Changing these inputs leaves the 3D
        station unchanged. {description}
      </p>
      <Example key={revision} />
      <p className="dose-calc-foot">
        Educational calculation tool using the stated assumptions. Results are
        for learning, not operational dosing instructions.
      </p>
    </section>
  );
}

function NumberField({
  id,
  label,
  value,
  set,
  percent,
  allowZero,
  disabled,
}: {
  id: string;
  label: string;
  value: string;
  set: (value: string) => void;
  percent?: boolean;
  allowZero?: boolean;
  disabled?: boolean;
}) {
  const n = Number(value);
  const invalid =
    !value.trim() ||
    !Number.isFinite(n) ||
    (allowZero ? n < 0 : n <= 0) ||
    (percent && n > 100);
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step="any"
        min="0"
        max={percent ? 100 : undefined}
        required
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? "dose-calc-hint" : undefined}
        value={value}
        onChange={e => set(e.target.value)}
      />
    </div>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <p role="status" id="dose-calc-hint">
      {children}
    </p>
  );
}

function Results({ items }: { items: [string, string, string][] }) {
  return (
    <dl className="dose-calc-results" aria-live="polite" aria-atomic="true">
      {items.map(([name, value, detail]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
          <dd>{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function Working({ children }: { children: ReactNode }) {
  return (
    <div className="dose-calc-work">
      <h3>How the calculation works</h3>
      {children}
    </div>
  );
}

const flowLabel = "Flow Rate (m³/day)";

function ChlorineCalc() {
  const [flow, setFlow] = useState("10000");
  const [dose, setDose] = useState("2.5");
  const [purity, setPurity] = useState("65");
  const [form, setForm] = useState<ChlorineForm>("granular");
  const result = calculateChlorine({
    flow,
    dose,
    granularPurity: purity,
    form,
  });
  const liquid = form === "liquid";
  const gas = form === "gas";
  return (
    <>
      <div className="dose-calc-fields">
        <NumberField
          id="chlorine-flow"
          label={flowLabel}
          value={flow}
          set={setFlow}
        />
        <NumberField
          id="chlorine-dose"
          label="Target Dose (mg/L)"
          value={dose}
          set={setDose}
        />
        <div>
          <label htmlFor="chem-form-select">Chemical Form</label>
          <select
            id="chem-form-select"
            value={form}
            onChange={e => setForm(e.target.value as ChlorineForm)}
          >
            <option value="gas">Chlorine Gas (99.5% Cl₂)</option>
            <option value="liquid">Sodium Hypochlorite (12.5%)</option>
            <option value="granular">HTH Granular (65% Cl₂)</option>
          </select>
        </div>
        <NumberField
          id="chlorine-purity"
          label={`Available Cl₂ (%) — ${gas ? "99.5" : liquid ? "12.5" : "65"}% typical`}
          value={gas ? "99.5" : liquid ? "12.5" : purity}
          set={setPurity}
          percent
          disabled={gas || liquid}
        />
      </div>
      {result ? (
        <Results
          items={[
            [
              "Active Cl₂ Mass Needed",
              `${fmt(result.activeMassKgDay)} kg/day`,
              `${fmt(result.activeMassGDay)} g/day as Cl₂`,
            ],
            liquid
              ? [
                  "Hypochlorite Volume",
                  `${fmt(result.liquidVolumeLDay!)} L/day`,
                  `${fmt(result.liquidVolumeLDay! / 24)} L/hr`,
                ]
              : [
                  "Product Mass",
                  `${fmt(result.productMassKgDay)} kg/day`,
                  `${fmt(result.productMassKgDay / 24, 3)} kg/hr`,
                ],
            [
              liquid
                ? "Solution Feed Rate"
                : gas
                  ? "Gas Product Feed Rate"
                  : "Dry Product Feed Rate",
              liquid
                ? `${fmt(result.liquidFeedMlMin!)} mL/min`
                : `${fmt(result.productFeedGMin)} g/min`,
              "Continuous product feed",
            ],
          ]}
        />
      ) : (
        <Hint>
          Enter finite positive flow and dose values, and an available Cl₂
          purity greater than 0% and at most 100%. Values must produce finite
          positive results.
        </Hint>
      )}
      <Working>
        <p>Active Cl₂ (kg/day) = flow (m³/day) × dose (mg/L) ÷ 1,000.</p>
        {liquid ? (
          <>
            <p>Solution (L/day) = active Cl₂ (kg/day) ÷ (1.2 kg/L × 0.125).</p>
            <p>Liquid feed (mL/min) = solution (L/day) × 1,000 ÷ 1,440.</p>
          </>
        ) : (
          <>
            <p>
              Product (kg/day) = active Cl₂ (kg/day) ÷{" "}
              {gas ? "0.995 (99.5% purity)" : "(entered available Cl₂ % ÷ 100)"}
              .
            </p>
            <p>Product feed (g/min) = product (kg/day) × 1,000 ÷ 1,440.</p>
          </>
        )}
      </Working>
    </>
  );
}

function AlumCalc() {
  const [flow, setFlow] = useState("10000");
  const [dose, setDose] = useState("30");
  const [conc, setConc] = useState("48");
  const result = calculateAlum({ flow, dose, concentration: conc });
  return (
    <>
      <div className="dose-calc-fields">
        <NumberField
          id="alum-flow"
          label={flowLabel}
          value={flow}
          set={setFlow}
        />
        <NumberField
          id="alum-dose"
          label="Alum Dose (mg/L)"
          value={dose}
          set={setDose}
        />
        <NumberField
          id="alum-concentration"
          label="Liquid Alum Conc. (%)"
          value={conc}
          set={setConc}
          percent
        />
      </div>
      {result && result.massNeededKgDay > 0 && result.volumeNeededLDay > 0 ? (
        <Results
          items={[
            [
              "Alum Mass Needed",
              `${fmt(result.massNeededKgDay)} kg/day`,
              `${fmt(result.massNeededKgDay / 24)} kg/hr`,
            ],
            [
              "Liquid Volume",
              `${fmt(result.volumeNeededLDay)} L/day`,
              `${fmt(result.feedRateMlMin)} mL/min`,
            ],
            [
              "Alkalinity Consumed",
              `${fmt(result.alkalinityConsumedMgL)} mg/L`,
              "Estimated as CaCO₃",
            ],
            [
              "Sludge Produced",
              `${fmt(result.sludgeKgDay)} kg dry/day`,
              "Estimated dry solids",
            ],
          ]}
        />
      ) : (
        <Hint>
          Enter finite positive flow and dose values with a liquid alum
          concentration greater than 0% and at most 100%.
        </Hint>
      )}
      <Working>
        <p>Dry alum (kg/day) = flow (m³/day) × dose (mg/L) ÷ 1,000.</p>
        <p>Liquid (L/day) = dry alum (kg/day) ÷ (1.33 kg/L × mass fraction).</p>
        <p>
          The exercise estimates 0.5 mg/L of alkalinity as CaCO₃ per mg/L of
          alum and 0.44 kg of dry solids per kg of alum. Actual yields vary with
          water chemistry.
        </p>
      </Working>
    </>
  );
}

function LimeCalc() {
  const [flow, setFlow] = useState("10000");
  const [currentAlk, setCurrentAlk] = useState("80");
  const [purity, setPurity] = useState("90");
  const result = calculateLime({
    flow,
    currentAlkalinity: currentAlk,
    targetAlkalinity: "100",
    purity,
  });
  return (
    <>
      <div className="dose-calc-fields">
        <NumberField
          id="lime-flow"
          label={flowLabel}
          value={flow}
          set={setFlow}
        />
        <NumberField
          id="lime-current-alkalinity"
          label="Current Alkalinity (mg/L as CaCO₃)"
          value={currentAlk}
          set={setCurrentAlk}
          allowZero
        />
        <NumberField
          id="lime-purity"
          label="Lime Purity (% CaO)"
          value={purity}
          set={setPurity}
          percent
        />
      </div>
      {!result || (result.alkalinityDeficitMgL > 0 && !result.limeMassKgDay) ? (
        <Hint>
          Enter finite positive flow and lime purity values. Purity may be at
          most 100%. Current alkalinity may be zero.
        </Hint>
      ) : result.alkalinityDeficitMgL === 0 ? (
        <p role="status">
          No alkalinity deficit in this educational estimate. Current alkalinity
          meets or exceeds the 100 mg/L target.
        </p>
      ) : (
        <Results
          items={[
            [
              "Lime Dose",
              `${fmt(result.limeDoseMgL)} mg/L`,
              "CaO product at entered purity",
            ],
            [
              "Lime Mass",
              `${fmt(result.limeMassKgDay)} kg/day`,
              `${fmt(result.limeMassKgDay / 24)} kg/hr`,
            ],
            ["Feed Rate", `${fmt(result.feedRateGMin)} g/min`, "Dry feeder"],
          ]}
        />
      )}
      <Working>
        <p>
          Product dose (mg/L) = max(0, 100 − current alkalinity as CaCO₃) × 0.56
          ÷ (CaO purity % / 100).
        </p>
        <p>
          Product mass (kg/day) = flow (m³/day) × product dose (mg/L) ÷ 1,000.
        </p>
        <p>
          CaO/CaCO₃ = 56/100 = 0.56. Hydrated lime uses 74/100.{" "}
          <a
            href="https://www.mrwa.com/wp-content/uploads/2021/04/16-Lime-Softening.pdf#page=6"
            target="_blank"
            rel="noopener noreferrer"
          >
            MRWA Lime Softening, page 6
          </a>
          .
        </p>
        <p>
          Educational estimate only — not a complete softening demand, design
          calculation, or operational dosing instruction.
        </p>
      </Working>
    </>
  );
}

const fluorideProducts = {
  hfs: { name: "Hydrofluosilicic Acid", fraction: 0.23, density: 1.22 },
  naf: { name: "Sodium Fluoride", fraction: 0.45, density: 1 },
  fsa: { name: "Sodium Fluorosilicate", fraction: 0.607, density: 1 },
};

function FluorideCalc() {
  const [flow, setFlow] = useState("10000");
  const [existing, setExisting] = useState("0.1");
  const [target, setTarget] = useState("0.7");
  const [chemical, setChemical] =
    useState<keyof typeof fluorideProducts>("hfs");
  const product = fluorideProducts[chemical];
  const liquid = chemical === "hfs";
  const result = calculateFluoride({
    flow,
    existing,
    target,
    concentration: product.fraction,
    density: product.density,
    form: liquid ? "liquid" : "dry",
  });
  return (
    <>
      <div className="dose-calc-fields">
        <NumberField
          id="fluoride-flow"
          label={flowLabel}
          value={flow}
          set={setFlow}
        />
        <div>
          <label htmlFor="fluoride-chem-select">Fluoride Chemical</label>
          <select
            id="fluoride-chem-select"
            value={chemical}
            onChange={e =>
              setChemical(e.target.value as keyof typeof fluorideProducts)
            }
          >
            <option value="hfs">Hydrofluosilicic Acid (23% F)</option>
            <option value="naf">Sodium Fluoride (45% F)</option>
            <option value="fsa">Sodium Fluorosilicate (60.7% F)</option>
          </select>
        </div>
        <NumberField
          id="fluoride-existing"
          label="Existing Fluoride (mg/L)"
          value={existing}
          set={setExisting}
          allowZero
        />
        <NumberField
          id="fluoride-target"
          label="Target Fluoride (mg/L)"
          value={target}
          set={setTarget}
        />
      </div>
      {!result ||
      !Number.isFinite(result.massFKgDay * 1000) ||
      (result.doseMgL > 0 && !result.massFKgDay) ? (
        <Hint>
          Enter finite positive flow and target values, plus a finite existing
          fluoride value of zero or more.
        </Hint>
      ) : result.doseMgL === 0 ? (
        <p role="status">
          The existing fluoride meets or exceeds the example target. The
          calculated increase is 0 mg/L F⁻.
        </p>
      ) : (
        <Results
          items={[
            [
              "Fluoride Dose Required",
              `${fmt(result.doseMgL, 3)} mg/L F⁻`,
              `${target} − ${existing} mg/L`,
            ],
            [
              "F⁻ Mass Needed",
              `${fmt(result.massFKgDay * 1000)} g/day`,
              `${fmt(result.massFKgDay, 3)} kg/day`,
            ],
            [
              liquid ? "Chemical Volume" : "Chemical Mass",
              `${fmt(result.productAmountDay)} ${result.productUnit}`,
              product.name,
            ],
            [
              liquid ? "Solution Feed Rate" : "Dry Product Feed Rate",
              `${fmt(result.feedRatePerMin)} ${result.feedRateUnit}`,
              liquid ? "metering pump" : "dry feeder",
            ],
          ]}
        />
      )}
      <Working>
        <p>
          The percentages represent elemental F by product mass. The liquid
          option uses 23% F, not 23% H₂SiF₆.
        </p>
        <p>
          F⁻ (kg/day) = flow (m³/day) × max(0, target − existing) (mg/L) ÷
          1,000. Product (kg/day) = F⁻ mass (kg/day) ÷ F mass fraction.
        </p>
        {liquid ? (
          <p>
            Liquid volume (L/day) = product (kg/day) ÷ 1.22 kg/L. Feed (mL/min)
            = volume × 1,000 ÷ 1,440.
          </p>
        ) : (
          <p>
            Dry product feed (g/min) = product (kg/day) × 1,000 ÷ 1,440. This
            estimate needs no bulk density.
          </p>
        )}
      </Working>
    </>
  );
}

function PolymerCalc() {
  const [flow, setFlow] = useState("10000");
  const [dose, setDose] = useState("0.5");
  const [stock, setStock] = useState("0.5");
  const result = calculatePolymer({ flow, dose, stockConcentration: stock });
  return (
    <>
      <div className="dose-calc-fields">
        <NumberField
          id="polymer-flow"
          label={flowLabel}
          value={flow}
          set={setFlow}
        />
        <NumberField
          id="polymer-dose"
          label="Polymer Dose (mg/L)"
          value={dose}
          set={setDose}
        />
        <NumberField
          id="polymer-concentration"
          label="Stock Solution Conc. (%)"
          value={stock}
          set={setStock}
          percent
        />
      </div>
      {result && result.massNeededKgDay > 0 && result.stockVolumeLDay > 0 ? (
        <Results
          items={[
            [
              "Polymer Mass",
              `${fmt(result.massNeededGDay)} g/day`,
              `${fmt(result.massNeededKgDay, 3)} kg/day`,
            ],
            [
              "Stock Solution",
              `${fmt(result.stockVolumeLDay)} L/day`,
              `At ${stock}% by mass`,
            ],
            [
              "Feed Rate",
              `${fmt(result.feedRateMlMin)} mL/min`,
              "metering pump",
            ],
          ]}
        />
      ) : (
        <Hint>
          Enter finite positive flow and polymer dose values with a stock
          concentration greater than 0% and at most 100%.
        </Hint>
      )}
      <Working>
        <p>Active polymer (g/day) = flow (m³/day) × dose (mg/L).</p>
        <p>
          Stock volume (L/day) = active polymer (kg/day) ÷ (1 kg/L × mass
          fraction).
        </p>
        <p>Feed (mL/min) = stock volume (L/day) × 1,000 ÷ 1,440.</p>
      </Working>
    </>
  );
}
