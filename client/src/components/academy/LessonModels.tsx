import { useState } from "react";

const models = {
  "pressure-head": {
    name: "Gauge and absolute pressure",
    input: "Gauge pressure",
    unit: "psig",
    min: -14,
    max: 30,
    initial: -4,
    landmarks: ["Vacuum", "Atmospheric", "Above atmospheric"],
    text: "At standard atmospheric pressure, absolute pressure is gauge pressure plus about 14.7 psi. A negative gauge reading can still mean positive absolute pressure.",
    result: (v: number) => (v + 14.7).toFixed(1) + " psia",
    ratio: (v: number) => (v + 14.7) / 44.7,
  },
  "chemical-emergency": {
    name: "Gas concentration by volume",
    input: "Illustrative reading",
    unit: "ppm",
    min: 0,
    max: 10000,
    step: 100,
    initial: 2500,
    landmarks: ["0 ppm", "10,000 ppm"],
    text: "Divide parts per million by 10,000 for percent by volume. The scale illustrates units only and gives no exposure or entry limits.",
    result: (v: number) => (v / 10000).toFixed(2) + "% by volume",
    ratio: (v: number) => v / 10000,
  },
  "units-conversions": {
    name: "One part polymer plus water",
    input: "Parts of water",
    unit: "parts",
    min: 1,
    max: 49,
    initial: 24,
    landmarks: ["Polymer share", "Water share"],
    text: "One part polymer plus 24 parts water gives 25 total parts. For the finished share, divide one by the total number of parts.",
    result: (v: number) => (100 / (v + 1)).toFixed(1) + "% polymer",
    ratio: (v: number) => 1 / (v + 1),
  },
  "flow-velocity": {
    name: "Flow through a fixed area",
    input: "Flow",
    unit: "L/s",
    min: 0,
    max: 100,
    initial: 40,
    landmarks: ["0 m/s", "2 m/s"],
    text: "A pipe with 0.05 m² of flowing area carries this example flow. Convert L/s to m³/s, then divide by the area to get mean velocity.",
    result: (v: number) => (v / 1000 / 0.05).toFixed(2) + " m/s",
    ratio: (v: number) => v / 100,
  },
  filters: {
    name: "Filter loading at a constant flow",
    input: "Equal beds in service",
    unit: "beds",
    min: 1,
    max: 6,
    initial: 4,
    landmarks: ["0 m/h", "24 m/h"],
    text: "A fictional plant divides 600 m³/h evenly across beds of 25 m² each. Divide total flow by active area. Watch how the rate changes as fewer beds share the flow.",
    result: (v: number) => (600 / (25 * v)).toFixed(1) + " m/h",
    ratio: (v: number) => 1 / v,
  },
  "solids-age": {
    name: "Solids lost per day",
    input: "Daily solids loss",
    unit: "kg/d",
    min: 500,
    max: 2000,
    initial: 750,
    step: 50,
    landmarks: ["0 days", "24 days"],
    text: "Hold inventory at 12,000 kg. Divide it by the mass of solids leaving the system each day. Double the losses and compare the resulting solids age.",
    result: (v: number) => (12000 / v).toFixed(1) + " days",
    ratio: (v: number) => 500 / v,
  },
};

function Gauge({ model }: { model: keyof typeof models }) {
  const data = models[model];
  const [value, setValue] = useState(data.initial);
  const step = "step" in data ? data.step : 1;
  return (
    <>
      <h2>{data.name}</h2>
      <div className="field-reading">
        <label>
          {data.input} · {value} {data.unit}
          <input
            type="range"
            aria-label={data.input}
            aria-valuetext={value + " " + data.unit}
            min={data.min}
            max={data.max}
            value={value}
            step={step}
            onChange={event => setValue(event.currentTarget.valueAsNumber)}
          />
        </label>
        <output>{data.result(value)}</output>
      </div>
      <div className="field-scale" aria-hidden>
        <div style={{ width: data.ratio(value) * 100 + "%" }} />
        {model === "pressure-head" && (
          <i style={{ left: (14.7 / 44.7) * 100 + "%" }} />
        )}
      </div>
      <div className="field-ticks" aria-hidden>
        {data.landmarks.map(label => (
          <span key={label}>{label}</span>
        ))}
      </div>
      <p>{data.text}</p>
    </>
  );
}

function SystemBoundary() {
  const [include, setInclude] = useState(false);
  const mass = 11520 + (include ? 2031 : 0);
  return (
    <>
      <h2>What counts as solids inventory?</h2>
      <div className="field-boundary">
        <span>
          Aeration <b>11,520 kg</b>
        </span>
        <label data-active={include}>
          <input
            type="checkbox"
            checked={include}
            onChange={e => setInclude(e.target.checked)}
          />
          Include clarifiers <b>+2,031 kg</b>
        </label>
      </div>
      <output>
        {mass.toLocaleString("en-CA")} kg ÷ 753.8 kg/d ={" "}
        <b>{(mass / 753.8).toFixed(1)} days</b>
      </output>
      <p>
        Toggle the clarifiers in the calculation. The daily losses stay the
        same. Only the boundary changes.
      </p>
    </>
  );
}

const train = [
  ["Influent", "Incoming wastewater carries solids and dissolved material."],
  [
    "Screens and grit removal",
    "Separate large debris and dense grit to protect downstream equipment.",
  ],
  ["Primary clarification", "Settleable solids leave as primary sludge."],
  ["Biological treatment", "Microorganisms consume biodegradable material."],
  [
    "Secondary clarification",
    "Settled biomass can return to aeration or leave as waste sludge.",
  ],
  ["Disinfection", "The final barrier reduces viable pathogens."],
  [
    "Effluent",
    "Monitor the treated discharge against applicable requirements.",
  ],
];
function TreatmentTrain() {
  const [index, setIndex] = useState(2);
  return (
    <>
      <h2>Follow a conventional wastewater treatment train</h2>
      <div className="field-train">
        {train.map(([name], i) => (
          <button
            type="button"
            key={name}
            aria-pressed={index === i}
            onClick={() => setIndex(i)}
          >
            {i + 1}. {name}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        <strong>{train[index][0]}</strong> · {train[index][1]}
      </p>
    </>
  );
}

export const modelIds = [
  ...Object.keys(models),
  "inventory-boundary",
  "characteristics-and-train",
];

export function LessonModel({ id }: { id: string }) {
  if (id === "inventory-boundary") return <SystemBoundary />;
  if (id === "characteristics-and-train") return <TreatmentTrain />;
  if (Object.hasOwn(models, id))
    return <Gauge model={id as keyof typeof models} />;
  return null;
}
