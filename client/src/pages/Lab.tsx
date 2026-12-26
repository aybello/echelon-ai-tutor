// ECHELON — Lab & Sampling Module
// Chain of custody simulator, QA/QC controls, parameter reference, and calculators

import { lazy, Suspense, useState } from "react";
import {
  calculateRpd,
  calculateSpikeRecovery,
  calculateDilution,
  calculateBod,
  formatLabReading,
  formatLabPercent,
} from "@/lib/labCalculation";
import { Link, useSearch, useLocation } from "wouter";
import { BookOpen, ChevronDown, ClipboardCheck } from "lucide-react";
import { useT } from "@/lib/siteLanguage";
import { guideNavigation } from "@/lib/guideNavigation";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import JarTest, { useJarTrial } from "@/components/jarTest/JarTest";
import SettlingLab, { useSettling } from "@/components/settling/SettlingLab";
import { settlingQuestions } from "@/components/settling/questions";
import TurbidityLab, {
  useTurbidity,
} from "@/components/turbidity/TurbidityLab";
import { turbidityQuestions } from "@/components/turbidity/questions";
import ResidualLab, { useResidual } from "@/components/residual/ResidualLab";
import OxygenLab, { useOxygen } from "@/components/oxygen/OxygenLab";
import ProbesLab, { useProbes } from "@/components/probes/ProbesLab";
import { residualQuestions } from "@/components/residual/questions";
import { oxygenQuestions } from "@/components/oxygen/questions";
import { probesQuestions } from "@/components/probes/questions";
import { labLink } from "@/lib/processLabLinks";
import { jarQuestions } from "@/components/jarTest/questions";
import "@/components/processLab/ProcessLab.css";
import "@/components/jarTest/JarTest.css";
import { usePageMeta } from "@/hooks/usePageMeta";

const Quiz = lazy(() => import("./USGuideQuiz"));
// One entry owns the activity, its practice set and the return destination.
// Bench sessions stay mounted here while a learner reads the reference or takes a quiz.
const BENCHES = [
  {
    id: "bench",
    en: "Jar test",
    fr: "Essai en bécher",
    title: "Jar testing and coagulation",
    description:
      "Run a virtual six-jar test and compare alum doses with the settled water quality.",
    pool: jarQuestions,
    back: "Back to the jar test",
  },
  {
    id: "turbidity",
    en: "Turbidity",
    fr: "Turbidité",
    title: "Turbidity and filter sampling",
    description:
      "Verify a simulated turbidimeter, compare field duplicates and investigate individual filter readings.",
    pool: turbidityQuestions,
    back: "Back to turbidity",
  },
  {
    id: "residual",
    en: "Chlorine",
    fr: "Chlore",
    title: "Chlorine residual",
    description:
      "Use a simulated DPD colorimeter to compare free, total and combined chlorine with an online reading.",
    pool: residualQuestions,
    back: "Back to chlorine residual",
  },
  {
    id: "settling",
    en: "Sludge settling",
    fr: "Décantation des boues",
    title: "Activated sludge and settling",
    description:
      "Compare simulated settling patterns, calculate sludge volume index and interpret secondary clarifier observations.",
    pool: settlingQuestions,
    back: "Back to sludge settling",
  },
  {
    id: "oxygen",
    en: "DO & BOD₅",
    fr: "OD et DBO₅",
    title: "Dissolved oxygen and BOD₅",
    description:
      "Read archived dissolved oxygen results, check data quality and interpret five-day oxygen demand.",
    pool: oxygenQuestions,
    back: "Back to DO and BOD₅",
  },
  {
    id: "probes",
    en: "pH & conductivity",
    fr: "pH et conductivité",
    title: "pH and conductivity",
    description:
      "Check a simulated meter against independent standards and compare readings at different temperatures.",
    pool: probesQuestions,
    back: "Back to pH and conductivity",
  },
] as const;

const REFERENCES = [
  ["sampling", "Sampling", "Échantillonnage"],
  ["coc", "Chain of custody", "Traçabilité"],
  ["qaqc", "QA/QC", "AQ/CQ"],
  ["parameters", "Parameters", "Paramètres"],
  ["calc", "Calculators", "Calculatrices"],
] as const;
const REFERENCE_IDS = new Set<string>(REFERENCES.map(([id]) => id));
type LabTab = (typeof BENCHES)[number]["id"] | (typeof REFERENCES)[number][0];

// ── SAMPLING PROCEDURES ──
const SAMPLING_PROCEDURES = [
  {
    title: "Turbidity",
    activity: {
      tab: "turbidity" as const,
      label: "Check turbidity on the bench",
    },
    steps: [
      "Identify the sampling point. Raw, settled and filtered water answer different questions.",
      "Compare jar samples at the same depth after the same settling time. Disturbing settled floc can raise a reading.",
      "Check the instrument verification record and units. Bubbles, scratches and fingerprints can scatter extra light.",
      "Record the reading, sample ID, time, location and instrument ID.",
    ],
    examTip:
      "A lower settled turbidity can mean less particle carryover. Check the trial’s pH and alkalinity constraints before choosing a candidate for further testing.",
  },
  {
    title: "pH",
    activity: { tab: "probes" as const, label: "Check pH and conductivity" },
    steps: [
      "Check that calibration buffers cover the expected sample range. Record the calibration check and sample temperature.",
      "Use the meter’s stability criterion and report the pH with the sample point and time.",
      "If readings drift, review electrode condition, storage and calibration records against the instrument instructions.",
    ],
    examTip:
      "Alkalinity measures buffering capacity. Two waters with the same starting pH can respond very differently to the same alum dose.",
  },
  {
    title: "Chlorine residual",
    activity: { tab: "residual" as const, label: "Check chlorine residual" },
    steps: [
      "Identify whether the question asks for free, combined or total chlorine. Residual is the amount remaining at the stated time and location.",
      "Review the field reading promptly. Check that the recorded test, reagent sequence, range and reading time match the approved method.",
      "Record results on the same basis, typically mg/L as Cl₂. Compare only readings taken under matching conditions.",
    ],
    examTip:
      "Total minus free gives the estimated combined residual. A negative difference calls for a review of the measurements.",
  },
  {
    title: "Microbiological sampling records",
    steps: [
      "Match the sample identifier and collection point to the monitoring plan.",
      "Check the record against the receiving laboratory’s acceptance requirements, including collection and receipt times.",
      "Flag missing information for review. Follow the local reporting procedure for an adverse result.",
    ],
    examTip:
      "A presence or absence report and a count per 100 mL express different kinds of results. Keep the method and reporting basis with the result.",
  },
];

// ── CHAIN OF CUSTODY ──
const custodyFields = [
  ["parameter", "Parameter", "text", "Turbidity"],
  ["location", "Sample location", "text", "Settling basin A"],
  ["collector", "Collector code", "text", "Operator 01"],
  ["date", "Collection date", "date", ""],
  ["time", "Collection time", "time", ""],
  ["temp", "Temperature (°C)", "number", "12.4"],
  ["bottleType", "Container", "text", "Bottle A"],
  ["preservation", "Preservation", "text", "Training method A"],
  ["holdTime", "Maximum hold time (hours)", "number", "Per practice worksheet"],
  ["receiver", "Received by (code)", "text", "Analyst 02"],
  ["receivedDate", "Receipt date", "date", ""],
  ["receivedTime", "Receipt time", "time", ""],
] as const;
type CoCField = (typeof custodyFields)[number][0];
type CoCEntry = { id: number } & Partial<Record<CoCField, string>>;
const sampleCode = (id: number) => "S" + String(id).padStart(3, "0");

function ChainOfCustody() {
  const [entries, setEntries] = useState<CoCEntry[]>([{ id: 1 }]);
  const [nextId, setNextId] = useState(2);
  const [review, setReview] = useState(false);
  const [invalidReceipt, setInvalidReceipt] = useState<number | null>(null);
  const focus = (id: string) =>
    requestAnimationFrame(() => document.getElementById(id)?.focus());

  if (review) {
    return (
      <section aria-labelledby="custody-review" className="grid gap-4">
        <h2
          id="custody-review"
          tabIndex={-1}
          className="text-xl font-semibold text-slate-900"
        >
          Practice handoff review
        </h2>
        <p role="status">
          This exercise checked required fields and time order. Nothing was sent
          to a laboratory or saved as a record.
        </p>
        <p>
          Compare each sample code, transfer time and handling requirement with
          your practice worksheet. This check cannot establish sample
          acceptance.
        </p>
        {entries.map((entry) => (
          <section
            key={entry.id}
            className="min-w-0 rounded-xl border border-blue-100 bg-blue-50/50 p-4"
          >
            <h3 className="mb-3 font-semibold text-blue-900">
              Sample {sampleCode(entry.id)}
            </h3>
            <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {custodyFields.map(([field, label]) => (
                <div key={field} className="min-w-0">
                  <dt className="text-sm text-slate-600">{label}</dt>
                  <dd className="font-semibold text-slate-900 [overflow-wrap:anywhere]">
                    {entry[field]}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="pl-text"
            onClick={() => {
              setReview(false);
              focus("custody-" + entries[0].id + "-parameter");
            }}
          >
            Edit samples
          </button>
          <button
            type="button"
            className="pl-primary"
            onClick={() => {
              setEntries([{ id: 1 }]);
              setNextId(2);
              setReview(false);
              focus("custody-1-parameter");
            }}
          >
            Start a new form
          </button>
        </div>
      </section>
    );
  }

  return (
    <form
      className="grid gap-4"
      autoComplete="off"
      aria-labelledby="custody-title"
      onSubmit={(event) => {
        event.preventDefault();
        for (const row of entries) {
          // Native inputs use consistent local calendar dates and clock times.
          if (
            `${row.receivedDate}T${row.receivedTime}` <
            `${row.date}T${row.time}`
          ) {
            setInvalidReceipt(row.id);
            focus("custody-" + row.id + "-receivedDate");
            return;
          }
        }
        setInvalidReceipt(null);
        setReview(true);
        focus("custody-review");
      }}
    >
      <h2 id="custody-title" className="text-xl font-semibold text-slate-900">
        Chain of custody practice
      </h2>
      <p>
        Trace a fictional sample from collection to receipt. Use invented
        locations and staff codes. Complete all fields using the same local time
        zone.
      </p>
      <p className="text-sm text-slate-600">
        Entries stay in this exercise while it is open. Switching topics or
        reloading clears them. Use your laboratory’s official forms for real
        samples.
      </p>
      {entries.map((entry, index) => (
        <fieldset
          key={entry.id}
          className="min-w-0 rounded-xl border border-slate-200 p-4"
        >
          <legend className="px-1 font-semibold text-blue-900">
            Sample {sampleCode(entry.id)}
          </legend>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {custodyFields.map(([field, label, type, placeholder]) => (
              <label
                className="grid min-w-0 gap-2 text-sm font-semibold text-slate-700"
                key={field}
              >
                {label}
                <input
                  id={"custody-" + entry.id + "-" + field}
                  type={type}
                  required
                  autoComplete="off"
                  placeholder={placeholder}
                  pattern={type === "text" ? ".*\\S.*" : undefined}
                  title={
                    type === "text"
                      ? "Include at least one visible character."
                      : undefined
                  }
                  step={type === "number" ? "any" : undefined}
                  min={field === "holdTime" ? 0 : undefined}
                  max={type === "date" ? "9999-12-31" : undefined}
                  maxLength={type === "text" ? 100 : undefined}
                  aria-invalid={
                    (invalidReceipt === entry.id && field === "receivedDate") ||
                    undefined
                  }
                  aria-describedby={
                    invalidReceipt === entry.id && field === "receivedDate"
                      ? "receipt-error"
                      : undefined
                  }
                  value={entry[field] ?? ""}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (invalidReceipt === entry.id) setInvalidReceipt(null);
                    setEntries((rows) =>
                      rows.map((row) =>
                        row.id === entry.id ? { ...row, [field]: value } : row,
                      ),
                    );
                  }}
                  className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </label>
            ))}
          </div>
          {invalidReceipt === entry.id && (
            <p
              role="alert"
              id="receipt-error"
              className="mt-3 font-semibold text-red-800"
            >
              Sample {sampleCode(entry.id)} was received before collection.
              Check both dates and times.
            </p>
          )}
          {entries.length > 1 && (
            <button
              type="button"
              className="mt-3 min-h-11 text-sm font-semibold text-red-800"
              onClick={() => {
                const remaining = entries.filter((row) => row.id !== entry.id);
                setEntries(remaining);
                if (invalidReceipt === entry.id) setInvalidReceipt(null);
                focus(
                  "custody-" +
                    (remaining[index] ?? remaining[index - 1]).id +
                    "-parameter",
                );
              }}
            >
              Remove sample {sampleCode(entry.id)}
            </button>
          )}
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className="pl-text"
          onClick={() => {
            setEntries((rows) => [...rows, { id: nextId }]);
            setNextId((n) => n + 1);
            focus("custody-" + nextId + "-parameter");
          }}
        >
          Add sample
        </button>
        <button type="submit" className="pl-primary">
          Review handoff
        </button>
      </div>
    </form>
  );
}

// ── QA/QC CONTROLS ──
const QAQC_CONTROLS = [
  [
    "Field blank",
    "Could field handling or transport have introduced contamination?",
    "Compare the blank result with the method’s acceptance criterion. Trace shared handling and transport before assigning a cause.",
  ],
  [
    "Equipment blank",
    "Could reusable equipment contribute to the result?",
    "Review which samples shared equipment and whether its blank met the project criterion.",
  ],
  [
    "Field duplicate",
    "How closely do independently collected results agree?",
    "Compare like units. Relative percent difference can become misleading near the reporting limit.",
  ],
  [
    "Matrix spike",
    "How much of a known addition does the method recover in this sample?",
    "Compare recovery with the laboratory’s method limits and other batch controls. A single result cannot identify the cause of a discrepancy.",
  ],
  [
    "Method blank",
    "Could laboratory processing introduce a signal?",
    "Review affected batches against method criteria. Distinguish this check from a field blank.",
  ],
  [
    "Calibration verification",
    "Does the instrument still return the expected value for a check standard?",
    "Review the reference value, allowed tolerance and timing. Verification checks the existing calibration.",
  ],
] as const;

// ── PARAMETER REFERENCE ──
const PARAMETERS = [
  [
    "Turbidity",
    "NTU for the example instrument",
    "Nephelometry",
    "Settled and filtered readings refer to different treatment stages. Record the instrument method and units.",
  ],
  [
    "pH",
    "pH units",
    "Electrode",
    "Compare temperature, calibration and time of reading. A one-unit change represents a tenfold change in hydrogen ion activity.",
  ],
  [
    "Alkalinity",
    "mg/L as CaCO₃",
    "Titration",
    "A measure of acid-neutralizing capacity. A loss of buffering can change the pH response to alum.",
  ],
  [
    "Free chlorine residual",
    "mg/L as Cl₂",
    "DPD colorimetry",
    "Distinguish applied dose from residual at a known time and location. Free and total readings use different method steps.",
  ],
  [
    "Total coliform",
    "Presence/absence or count per 100 mL",
    "Laboratory indicator report",
    "Check the sample location, report type and applicable notification rules.",
  ],
  [
    "E. coli",
    "Presence/absence or count per 100 mL",
    "Laboratory indicator report",
    "An indicator of fecal contamination. Follow the applicable immediate reporting and response requirements.",
  ],
  [
    "Nitrate",
    "mg/L as N",
    "Ion chromatography",
    "Check whether the report expresses nitrate as nitrogen or as the entire nitrate ion before comparing values.",
  ],
  [
    "Lead",
    "µg/L",
    "Trace metal analysis",
    "The collection protocol and sampling location affect interpretation. Check the applicable monitoring plan.",
  ],
  [
    "Fluoride",
    "mg/L as F⁻",
    "Ion-selective electrode",
    "Compare the total in the water with the increase attributable to dosing. Confirm the chemical basis.",
  ],
  [
    "Total hardness",
    "mg/L as CaCO₃",
    "EDTA titration",
    "Mainly reflects calcium and magnesium. Hardness and alkalinity can share reporting units while measuring different properties.",
  ],
  [
    "BOD₅",
    "mg/L as O₂",
    "Biochemical oxygen demand",
    "Compare only results that meet the approved method’s quality checks. Check whether the permit specifies BOD₅ or carbonaceous BOD₅.",
  ],
  [
    "Total suspended solids (TSS)",
    "mg/L",
    "Gravimetry",
    "The approved method defines the filter and weighing procedure. Turbidity cannot directly substitute for a TSS result.",
  ],
] as const;

// ── LAB CALCULATORS ──
function CalculationFields({
  fields,
}: {
  fields: [
    label: string,
    value: string,
    onChange: (value: string) => void,
    min?: number,
  ][];
}) {
  return (
    <div
      className={
        fields.length === 2
          ? "grid gap-4 sm:grid-cols-2"
          : "grid gap-4 md:grid-cols-3"
      }
    >
      {fields.map(([label, value, onChange, min = 0]) => (
        <label
          key={label}
          className="grid min-w-0 content-end gap-2 text-sm font-semibold text-slate-700"
        >
          {label}
          <input
            aria-label={label}
            type="number"
            min={min}
            step="any"
            required
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600"
          />
        </label>
      ))}
    </div>
  );
}

export function LabCalculators() {
  const [calcType, setCalcType] = useState<
    "rpd" | "recovery" | "dilution" | "bod"
  >("rpd");

  // RPD
  const [rpd1, setRpd1] = useState("12.5");
  const [rpd2, setRpd2] = useState("13.1");
  const rpdResult = calculateRpd({ sample: rpd1, duplicate: rpd2 });

  // Spike Recovery
  const [spikeUnspiked, setSpikeUnspiked] = useState("10.2");
  const [spikeSpiked, setSpikeSpiked] = useState("14.8");
  const [spikeAdded, setSpikeAdded] = useState("5.0");
  const recoveryResult = calculateSpikeRecovery({
    unspiked: spikeUnspiked,
    spiked: spikeSpiked,
    added: spikeAdded,
  });

  // Dilution
  const [c1, setC1] = useState("100");
  const [v1, setV1] = useState("10");
  const [v2, setV2] = useState("100");
  const dilutionResult = calculateDilution({
    initialConcentration: c1,
    initialVolume: v1,
    finalVolume: v2,
  });

  // BOD Calculation
  const [initialDO, setInitialDO] = useState("8.5");
  const [finalDO, setFinalDO] = useState("3.2");
  const [dilutionFactor, setDilutionFactor] = useState("20");
  const bodResult = calculateBod({
    initialDo: initialDO,
    finalDo: finalDO,
    dilutionFactor,
  });

  const calcTabs = [
    { id: "rpd", label: "RPD" },
    { id: "recovery", label: "Spike Recovery" },
    { id: "dilution", label: "Dilution (C₁V₁=C₂V₂)" },
    { id: "bod", label: "BOD₅" },
  ] as const;

  return (
    <section
      className="grid min-w-0 gap-4 text-slate-700"
      aria-labelledby="lab-calculators-title"
    >
      <h2
        id="lab-calculators-title"
        className="text-xl font-semibold text-slate-900"
      >
        Lab calculators
      </h2>
      <div
        role="group"
        aria-label="Choose a calculation"
        className="flex flex-wrap gap-2"
      >
        {calcTabs.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setCalcType(id)}
            aria-pressed={calcType === id}
            className="min-h-11 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold hover:border-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 aria-pressed:border-blue-700 aria-pressed:bg-blue-700 aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
      </div>

      {calcType === "rpd" && (
        <>
          <h3 className="text-lg font-semibold text-slate-900">
            Relative Percent Difference (RPD)
          </h3>
          <p>
            Compare two duplicate results in the same units. This exercise uses
            an example limit of 20%. Actual limits depend on the method and
            project. Use caution near the reporting limit.
          </p>
          <CalculationFields
            fields={[
              ["Sample Result", rpd1, setRpd1],
              ["Duplicate Result", rpd2, setRpd2],
            ]}
          />
          <p className="text-sm">RPD = |A − B| ÷ [(A + B) ÷ 2] × 100</p>
          <div
            role="status"
            className="rounded-xl bg-blue-50 p-4 text-blue-950 [overflow-wrap:anywhere]"
          >
            {rpdResult ? (
              <>
                <strong className="mb-1 block text-2xl">
                  {formatLabPercent(rpdResult)}%
                </strong>
                {rpdResult.passes
                  ? "Within the example limit."
                  : "Above the example limit. Review the pair against the quality plan."}
              </>
            ) : (
              "Enter two non-negative results, of which at least one must be greater than zero."
            )}
          </div>
        </>
      )}

      {calcType === "recovery" && (
        <>
          <h3 className="text-lg font-semibold text-slate-900">
            Matrix Spike Recovery
          </h3>
          <p>
            Enter all three concentrations in the same units on the same volume
            basis. Spike Added is the expected increase. The example range of
            70–130% applies only to this exercise.
          </p>
          <CalculationFields
            fields={[
              ["Unspiked Sample", spikeUnspiked, setSpikeUnspiked],
              ["Spiked Sample", spikeSpiked, setSpikeSpiked],
              ["Spike Added", spikeAdded, setSpikeAdded],
            ]}
          />
          <p className="text-sm">
            Recovery = (Spiked − Unspiked) ÷ Spike Added × 100
          </p>
          <div
            role="status"
            className="rounded-xl bg-blue-50 p-4 text-blue-950 [overflow-wrap:anywhere]"
          >
            {recoveryResult ? (
              <>
                <strong className="mb-1 block text-2xl">
                  {formatLabPercent(recoveryResult)}%
                </strong>
                {recoveryResult.passes
                  ? "Within the example range."
                  : "Outside the example range. Review method criteria and other batch controls before drawing conclusions."}
              </>
            ) : (
              "Enter non-negative sample results and a spike-added value greater than zero."
            )}
          </div>
        </>
      )}

      {calcType === "dilution" && (
        <>
          <h3 className="text-lg font-semibold text-slate-900">
            Dilution Calculator (C₁V₁ = C₂V₂)
          </h3>
          <p>
            Assume the amount of solute stays constant. V₂ is the total final
            volume, including the original V₁.
          </p>
          <CalculationFields
            fields={[
              ["Initial Conc. C₁ (mg/L)", c1, setC1],
              ["Initial Volume V₁ (mL)", v1, setV1],
              ["Final Volume V₂ (mL)", v2, setV2],
            ]}
          />
          <p className="text-sm">Final concentration C₂ = C₁ × V₁ ÷ V₂</p>
          <div
            role="status"
            className="rounded-xl bg-blue-50 p-4 text-blue-950 [overflow-wrap:anywhere]"
          >
            {dilutionResult ? (
              <strong className="text-2xl">
                {formatLabReading(dilutionResult.finalConcentration, 3)} mg/L
              </strong>
            ) : (
              "Enter a non-negative concentration, a positive initial volume and a final volume at least as large as initial volume."
            )}
          </div>
        </>
      )}

      {calcType === "bod" && (
        <>
          <h3 className="text-lg font-semibold text-slate-900">
            BOD₅ Calculation
          </h3>
          <p>
            Estimate biochemical oxygen demand from the change in dissolved
            oxygen (DO). The dilution factor is the reciprocal of the sample
            fraction.
          </p>
          <CalculationFields
            fields={[
              ["Initial DO (mg/L)", initialDO, setInitialDO],
              ["Final DO after 5 days (mg/L)", finalDO, setFinalDO],
              ["Dilution Factor", dilutionFactor, setDilutionFactor, 1],
            ]}
          />
          <p className="text-sm">
            Simplified BOD₅ = (initial DO − final DO) × dilution factor
          </p>
          <div
            role="status"
            className="rounded-xl bg-blue-50 p-4 text-blue-950 [overflow-wrap:anywhere]"
          >
            {bodResult ? (
              <>
                <strong className="mb-1 block text-2xl">
                  {formatLabReading(bodResult.mgL)} mg/L
                </strong>
                Educational BOD₅ arithmetic estimate
              </>
            ) : (
              "Enter non-negative DO values with final DO no greater than initial DO, and a dilution factor of at least 1."
            )}
          </div>
          <p className="text-sm">
            This arithmetic alone is not a valid analytical BOD₅ result or a
            compliance determination. It omits method validity checks,
            blank/seed corrections, acceptable DO depletion and residual, and
            regulatory requirements.
          </p>
        </>
      )}
    </section>
  );
}

export default function Lab() {
  const search = useSearch(),
    params = new URLSearchParams(search);
  const t = useT();
  const { link, isUS, originCourse } = guideNavigation(
    search,
    typeof window === "undefined" ? undefined : window.location.hostname,
  );
  const [, navigate] = useLocation();
  const requested = params.get("tab");
  const reference = REFERENCES.find(([id]) => id === requested);
  const bench =
    BENCHES.find(
      (b) => b.id === (reference ? params.get("from") : requested),
    ) ?? BENCHES[0];
  const activeTab = reference?.[0] ?? bench.id;
  const quiz = params.get("quiz") === "1";
  const session = useJarTrial(activeTab === "bench" && !quiz);
  const meter = useTurbidity();
  const comparison = useSettling(activeTab === "settling" && !quiz);
  const chlorine = useResidual(activeTab === "residual" && !quiz);
  const oxygen = useOxygen(activeTab === "oxygen" && !quiz);
  const probes = useProbes(activeTab === "probes" && !quiz);
  const path = (tab: LabTab, practice = false) => {
    const p = new URLSearchParams(link("/lab").split("?")[1]);
    if (tab !== "bench") p.set("tab", tab);
    if (REFERENCE_IDS.has(tab) && bench.id !== "bench") p.set("from", bench.id);
    if (practice) p.set("quiz", "1");
    return "/lab" + (p.size ? "?" + p : "");
  };
  const tools = t("Lab tools", "Outils");
  usePageMeta({
    title:
      reference && !quiz
        ? reference[1] + " | Lab & sampling"
        : bench.id === "bench"
          ? "Lab & sampling | Water operator study guide"
          : bench.title + " | Operator lab",
    description:
      reference && !quiz
        ? "Review sampling records, chain of custody, quality controls and operator calculations."
        : bench.description,
    noindex: quiz,
  });
  if (quiz)
    return (
      <Suspense fallback={<p role="status">Loading…</p>}>
        <Quiz
          key={bench.id}
          title={bench.title}
          currentPath="/lab"
          immediateQuick10
          pool={bench.pool}
          returnHref={path(bench.id)}
          returnLabel={bench.back}
        />
      </Suspense>
    );
  return (
    <QuizWorkspacePage
      className="process-lab jt-lab"
      title={t("Lab & sampling", "Laboratoire et échantillonnage")}
      subtitle={t(
        "Study guides / Operator lab",
        "Guides / Laboratoire en anglais",
      )}
      currentPath="/lab"
      navigation={
        <nav
          className="pl-nav"
          aria-label={t("Lab activities", "Activités de laboratoire")}
        >
          <div className="pl-switch">
            {BENCHES.map(({ id, en, fr }) => (
              <Link
                key={id}
                href={path(id)}
                data-lab-tab={id}
                aria-current={activeTab === id ? "page" : undefined}
              >
                {t(en, fr)}
              </Link>
            ))}
          </div>
          <label className="lab-tools" data-selected={!!reference}>
            <BookOpen aria-hidden />
            <span>{reference ? t(reference[1], reference[2]) : tools}</span>
            <ChevronDown aria-hidden />
            <select
              value={reference?.[0] ?? ""}
              aria-label={tools}
              onChange={(event) => {
                const next = REFERENCES.find(
                  ([id]) => id === event.target.value,
                );
                navigate(path(next?.[0] ?? bench.id));
              }}
            >
              <option value="">
                {reference
                  ? t("Back to ", "Retour à ") + t(bench.en, bench.fr)
                  : tools}
              </option>
              {REFERENCES.map(([id, en, fr]) => (
                <option key={id} value={id}>
                  {t(en, fr)}
                </option>
              ))}
            </select>
          </label>
          <Link className="pl-primary" href={path(bench.id, true)}>
            <ClipboardCheck />
            {t("Practice quiz", "Quiz")}
          </Link>
        </nav>
      }
    >
      <div className="pl-body" lang="en">
        {activeTab === "bench" ? (
          <JarTest session={session} link={link} />
        ) : activeTab === "turbidity" ? (
          <TurbidityLab
            session={meter}
            quiz={path("turbidity", true)}
            filterLink={labLink(search, {
              unit: "filters",
              course: originCourse?.courseKey,
              us: isUS,
            })}
          />
        ) : activeTab === "settling" ? (
          <SettlingLab
            session={comparison}
            quiz={path("settling", true)}
            clarifier={labLink(search, {
              unit: "secondary",
              course: originCourse?.courseKey,
              us: isUS,
            })}
          />
        ) : activeTab === "residual" ? (
          <ResidualLab
            session={chlorine}
            quiz={path("residual", true)}
            related={link("/chem-calc", true, "chlorine")}
          />
        ) : activeTab === "oxygen" ? (
          <OxygenLab
            session={oxygen}
            quiz={path("oxygen", true)}
            related={path("settling")}
          />
        ) : activeTab === "probes" ? (
          <ProbesLab
            session={probes}
            quiz={path("probes", true)}
            related={link("/instrumentation", true, "instruments")}
          />
        ) : (
          <div key={activeTab} className="lab-page jt-reference">
            <Link className="pl-text lab-reference-back" href={path(bench.id)}>
              ← {bench.back}
            </Link>
            {/* SAMPLING PROCEDURES */}
            {activeTab === "sampling" && (
              <section className="grid gap-4" aria-labelledby="sampling-title">
                <h2
                  id="sampling-title"
                  className="text-xl font-semibold text-slate-900"
                >
                  Review a sampling record
                </h2>
                <p>
                  Use these checks to interpret practice records. For actual
                  work, follow the approved sampling plan, instrument
                  instructions and receiving laboratory’s method.
                </p>
                <div className="grid gap-4 lg:grid-cols-2">
                  {SAMPLING_PROCEDURES.map((proc) => (
                    <article
                      key={proc.title}
                      className="lab-content-panel min-w-0 rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <h3 className="text-lg font-semibold text-slate-900">
                        {proc.title}
                      </h3>
                      <ol className="my-4 list-decimal space-y-2 pl-5 leading-relaxed text-slate-700">
                        {proc.steps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                      <p className="rounded-lg bg-blue-50 p-3 text-sm leading-relaxed text-blue-950">
                        <strong>Exam tip. </strong>
                        {proc.examTip}
                      </p>
                      {proc.activity && (
                        <Link
                          className="pl-text"
                          href={path(proc.activity.tab)}
                        >
                          {proc.activity.label} →
                        </Link>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* CHAIN OF CUSTODY */}
            {activeTab === "coc" && (
              <div className="lab-content-panel min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <ChainOfCustody />
              </div>
            )}

            {/* QA/QC */}
            {activeTab === "qaqc" && (
              <section className="grid gap-4" aria-labelledby="controls-title">
                <h2
                  id="controls-title"
                  className="text-xl font-semibold text-slate-900"
                >
                  Quality assurance and quality control
                </h2>
                <p>
                  Quality assurance sets the plan and acceptance criteria.
                  Quality controls help test whether the data meet that plan.
                  Frequencies, limits and corrective actions depend on the
                  method and project.
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  {QAQC_CONTROLS.map(([name, question, explanation]) => (
                    <article
                      key={name}
                      className="lab-content-panel min-w-0 rounded-2xl border border-slate-200 bg-white p-5"
                    >
                      <h3 className="text-lg font-semibold text-slate-900">
                        {name}
                      </h3>
                      <p className="my-3 font-semibold text-blue-800">
                        {question}
                      </p>
                      <p className="leading-relaxed text-slate-700">
                        {explanation}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* PARAMETER REFERENCE */}
            {activeTab === "parameters" && (
              <section className="lab-content-panel min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
                <h2
                  id="parameters-title"
                  className="text-xl font-semibold text-slate-900"
                >
                  Water and wastewater parameter reference
                </h2>
                <p className="my-4">
                  These examples help you read results. Check the approved
                  method for containers, preservation and holding times.
                  Regulatory limits depend on the jurisdiction, sample point,
                  permit and averaging period.
                </p>
                <div
                  role="region"
                  aria-labelledby="parameters-title"
                  tabIndex={0}
                  className="overflow-x-auto rounded-lg focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <table className="w-full min-w-[660px] border-collapse text-left text-sm leading-relaxed text-slate-700">
                    <caption className="sr-only">
                      Example units, methods and interpretation for twelve
                      common parameters
                    </caption>
                    <thead>
                      <tr className="bg-blue-50 text-blue-950">
                        {[
                          "Parameter",
                          "Example reporting basis",
                          "Method or report",
                          "Interpretation",
                        ].map((h) => (
                          <th key={h} scope="col" className="p-3 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {PARAMETERS.map(([name, unit, method, note]) => (
                        <tr
                          key={name}
                          className="border-b border-slate-200 align-top even:bg-slate-50"
                        >
                          <th
                            className="p-3 font-semibold text-slate-900"
                            scope="row"
                          >
                            {name}
                          </th>
                          <td className="p-3">{unit}</td>
                          <td className="p-3">{method}</td>
                          <td className="w-2/5 p-3">{note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {/* LAB CALCULATORS */}
            {activeTab === "calc" && (
              <div
                className="lab-content-panel"
                style={{
                  background: "#fff",
                  borderRadius: 20,
                  padding: "32px",
                  boxShadow: "0 4px 24px rgba(0,0,0,0.07)",
                }}
              >
                <LabCalculators />
                <Link className="pl-text" href={path("oxygen")}>
                  Interpret a BOD₅ record →
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </QuizWorkspacePage>
  );
}
