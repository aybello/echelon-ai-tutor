/** Public teaching examples only. Each option changes one assumption.
 * Keep quantities numeric until display so the labels and geometry agree. */
type Measure = [name: string, value: number];
export type Graphic =
  | { kind: "bars" | "parts"; unit: string; values: Measure[]; max: number }
  | {
      kind: "vessels";
      left: Measure;
      right: Measure;
      unit: string;
      capacity: number;
    }
  | { kind: "handoff"; steps: string[] }
  | { kind: "air" | "surge" | "circle" | "lookup"; alternate: boolean };

type Experiment = {
  title: string;
  premise: string;
  choices: string[];
  read: (index: number) => { graphic: Graphic; result: string; detail: string };
};

export const experiments: Record<string, Experiment> = {
  "confined-atmosphere:concept-6": {
    title: "What can a single reading miss?",
    premise:
      "A fictional wet well has an uneven contaminant distribution. Compare the areas covered by two sampling patterns.",
    choices: ["Opening only", "Multiple levels"],
    read: i => ({
      graphic: { kind: "air", alternate: !!i },
      result: i
        ? "More of the space is represented"
        : "The lower pocket is unobserved",
      detail: i
        ? "Conditions can vary with depth, location and time. The approved plan governs testing, monitoring, entry and rescue. No pattern here grants clearance."
        : "A reading at the opening says little about the work area below. Gas pockets can occur anywhere. Follow the confined-space program.",
    }),
  },
  "friction-pumps:concept-6": {
    title: "How much suction margin remains?",
    premise:
      "At one duty point the pump requires 3 m of head. This example specifies 1 m of additional margin. Change the available head.",
    choices: ["3 m", "3.5 m", "4.5 m"],
    read: i => {
      const head = [3, 3.5, 4.5][i];
      return {
        graphic: {
          kind: "bars",
          unit: "m",
          max: 5,
          values: [
            ["Pump requires", 3],
            ["With margin", 4],
            ["Available", head],
          ],
        },
        result: (head - 3).toFixed(1) + " m above the pump requirement",
        detail:
          head >= 4
            ? "The example margin is met at this point. Check the full operating range against the applicable curve."
            : "This falls short of the example margin. Check the supplier’s requirement at the actual flow and speed.",
      };
    },
  },
  "areas-volumes:concept-5": {
    title: "Spot the diameter mistake",
    premise:
      "Keep the depth at 11 ft. Compare the 44 ft diameter tank with the one implied by treating 44 ft as the radius.",
    choices: ["44 ft diameter", "44 ft radius"],
    read: i => ({
      graphic: { kind: "circle", alternate: !!i },
      result: i ? "Four times the volume" : "About 125,000 US gal",
      detail: i
        ? "The implied diameter is 88 ft. Doubling diameter multiplies plan area by four, so volume also quadruples at fixed depth."
        : "Radius is half the diameter. Use π × 22² for area or use π/4 × 44². Both give the same area before rounding.",
    }),
  },
  "dose-calculations:concept-5": {
    title: "Follow the mass as flow changes",
    premise:
      "Hold the example concentration at 1.8 mg/L and compare the daily chlorine mass at three flows.",
    choices: ["900 gpm", "1,800 gpm", "2,700 gpm"],
    read: i => {
      const mgd = (i + 1) * 1.296;
      const mass = mgd * 1.8 * 8.34;
      return {
        graphic: {
          kind: "bars",
          unit: "lb/d",
          max: 60,
          values: [
            ["At 1,800 gpm", 2.592 * 1.8 * 8.34],
            ["Selected flow", mass],
          ],
        },
        result: mass.toFixed(1) + " lb/day as chlorine",
        detail: `${mgd.toFixed(3)} MGD × 1.8 mg/L × 8.34. At constant dose, doubling the flow doubles the daily mass. Product strength determines solution volume.`,
      };
    },
  },
  "operating-system:concept-5": {
    title: "See a pressure transient",
    premise:
      "Compare two changes in velocity in the same illustrative pipeline. The traces show the principle only.",
    choices: ["Gradual change", "Abrupt change"],
    read: i => ({
      graphic: { kind: "surge", alternate: !!i },
      result: i ? "A larger pressure swing" : "A smaller pressure swing",
      detail:
        "A sudden velocity change can launch a wave that reflects through the system. Actual peaks and safe operating times depend on pipe properties, protection and the approved operating sequence.",
    }),
  },
  "responsibility-accountability:concept-5": {
    title: "Where does a handover break down?",
    premise:
      "A supervisor receives a claim that a field task is complete. Compare the record paths.",
    choices: ["Verbal claim only", "Evidence checked"],
    read: i => ({
      graphic: {
        kind: "handoff",
        steps: i
          ? ["Work logged", "Evidence checked", "Scope confirmed"]
          : ["Claim received", "Record missing", "Assign follow-up"],
      },
      result: i ? "Sign only for the scope verified" : "Keep the task open",
      detail: i
        ? "Distinguish who did the work from who checked it. Preserve the original entry, time and evidence."
        : "Record the gap, name the person responsible and set a review time. Escalate any immediate risk without waiting for the paperwork.",
    }),
  },
  "filters:concept-3": {
    title: "The average hides a switch",
    premise:
      "Two filters share 414 m³/h across 60 m². Change the flow split and watch the individual loading rates.",
    choices: ["144 / 270 m³/h", "216 / 198 m³/h"],
    read: i => {
      const a = i ? 216 : 144;
      return {
        graphic: {
          kind: "bars",
          unit: "m/h",
          max: 10,
          values: [
            ["A · 24 m²", a / 24],
            ["B · 36 m²", (414 - a) / 36],
            ["Combined", 414 / 60],
          ],
        },
        result: `Filter ${i ? "A" : "B"} carries the higher rate`,
        detail:
          "The combined rate stays at 6.90 m/h. Divide each filter’s own flow by its active area to see the redistribution.",
      };
    },
  },
  "quality-control:concept-6": {
    title: "Same difference, different percentage",
    premise:
      "Both duplicate pairs differ by 0.004 mg/L. Change the concentration and compare the relative percent difference (RPD).",
    choices: ["0.014 and 0.018", "0.314 and 0.318"],
    read: i => {
      const rpd = (100 * 0.004) / (i ? 0.316 : 0.016);
      return {
        graphic: {
          kind: "bars",
          unit: "%",
          max: 25,
          values: [
            ["Lower pair", 25],
            ["Selected RPD", rpd],
          ],
        },
        result: rpd.toFixed(2) + "% relative difference",
        detail:
          "RPD divides the absolute gap by the pair mean. Near the reporting limit a small gap can look large. Use the criterion prescribed for that range.",
      };
    },
  },
  "ct-inputs:concept-5": {
    title: "Read between adjacent pH entries",
    premise:
      "At pH 7.6 the achieved CT is 80 mg·min/L. Compare the two teaching rules for this same table row.",
    choices: ["Next higher pH", "Interpolate"],
    read: i => {
      const required = i ? 88 + (105 - 88) * 0.2 : 105;
      return {
        graphic: { kind: "lookup", alternate: !!i },
        result: `80 ÷ ${required} ≈ ${(80 / required).toFixed(2)}`,
        detail: i
          ? "7.6 lies one fifth of the way from 7.5 to 8.0. Only interpolate if the governing method allows it."
          : "The next higher column is pH 8.0. Both ratios fall below 1.00. Use the rule required by the governing method.",
      };
    },
  },
  "storage-turnover:concept-5": {
    title: "How much of the tank cycles?",
    premise:
      "The reservoir has vertical sides and starts at 7.4 m. Change the low level for one drawdown before refill.",
    choices: ["6.1 m", "5.0 m", "3.7 m"],
    read: i => {
      const low = [6.1, 5, 3.7][i];
      return {
        graphic: {
          kind: "vessels",
          left: ["High level", 7.4],
          right: ["Low level", low],
          unit: "m",
          capacity: 7.4,
        },
        result: (((7.4 - low) / 7.4) * 100).toFixed(1) + "% drawn down",
        detail:
          "Drawdown divided by high depth gives the nominal exchange fraction for constant area. Mixing and short-circuiting affect the actual age of water leaving the tank.",
      };
    },
  },
  "storage-capacity:concept-3": {
    title: "What happens to the available time?",
    premise:
      "A wet well has 36 m³ of remaining storage and constant inflow of 40 L/s. Compare three delivered pump flows.",
    choices: ["30 L/s", "20 L/s", "0 L/s"],
    read: i => {
      const pump = [30, 20, 0][i],
        net = 40 - pump;
      return {
        graphic: {
          kind: "bars",
          unit: "L/s",
          max: 40,
          values: [
            ["Arriving", 40],
            ["Pumped", pump],
            ["Net fill", net],
          ],
        },
        result: 36000 / net / 60 + " min to fill the remaining volume",
        detail: `36,000 L ÷ ${net} L/s, converted to minutes. Recalculate as conditions change. Follow emergency and notification duties immediately when triggered.`,
      };
    },
  },
  "settling-diagnosis:concept-2": {
    title: "Read settling against solids mass",
    premise:
      "Compare two undiluted 1 L tests after 30 minutes at the same MLSS of 3,000 mg/L. Change the settled volume on the right.",
    choices: ["210 mL", "390 mL", "540 mL"],
    read: i => {
      const volume = [210, 390, 540][i];
      return {
        graphic: {
          kind: "vessels",
          left: ["Reference", 300],
          right: ["Selected", volume],
          unit: "mL",
          capacity: 1000,
        },
        result: volume / 3 + " mL/g sludge volume index",
        detail: `${volume} mL/L ÷ 3 g/L. A larger volume per gram means less compaction in this test. Use comparable procedures and investigate other evidence before assigning a cause.`,
      };
    },
  },
  "sludge-thickening-why-thicken:concept-7": {
    title: "Follow the same dry solids",
    premise:
      "Start with 100 m³ of 1% sludge. Assume constant density and complete solids capture. Change the final solids percentage.",
    choices: ["2% solids", "4% solids", "5% solids"],
    read: i => {
      const percent = [2, 4, 5][i];
      return {
        graphic: {
          kind: "vessels",
          left: ["Feed", 100],
          right: ["Thickened", 100 / percent],
          unit: "m³",
          capacity: 100,
        },
        result: 100 - 100 / percent + " m³ of liquid separated",
        detail:
          "At equal density and complete capture, multiplying concentration by a factor divides volume by the same factor. Check actual losses in the liquid stream.",
      };
    },
  },
  "sludge-digestion-why-stabilise:concept-9": {
    title: "Account for volatile solids",
    premise:
      "Track 600 kg of volatile solids entering over a matched interval. Assume steady inventory and include all exits.",
    choices: ["360 kg out", "300 kg out", "240 kg out"],
    read: i => {
      const out = 360 - 60 * i;
      return {
        graphic: {
          kind: "parts",
          unit: "kg",
          max: 600,
          values: [
            ["Leaving", out],
            ["Destroyed", 600 - out],
          ],
        },
        result: (600 - out) / 6 + "% volatile solids reduction",
        detail:
          "Divide the mass destroyed by the volatile mass fed. Comparing percentages in two grab samples alone ignores differences in the total mass of solids.",
      };
    },
  },
  "sludge-dewatering-why-dewater:concept-5": {
    title: "Compare the hauling load",
    premise:
      "Assume 6 dry tons of captured solids and a fictional hauling rate of $80 per wet ton. Change the cake solids content.",
    choices: ["15% cake", "20% cake", "25% cake"],
    read: i => {
      const wet = 600 / (15 + i * 5);
      return {
        graphic: {
          kind: "parts",
          unit: "tons",
          max: 40,
          values: [
            ["Dry solids", 6],
            ["Water", wet - 6],
          ],
        },
        result: `${wet} wet tons · $${wet * 80} to haul`,
        detail:
          "Dry tons divided by the solids fraction gives wet tons. With the same capture, a drier cake reduces the weight of water hauled.",
      };
    },
  },
  "effluent-filtration-granular-media:concept-4": {
    title: "Take one bed out of service",
    premise:
      "Four equal beds each have 100 ft² of media. The example flow stays at 1,200 gpm and splits evenly across active beds.",
    choices: ["4 online", "3 online", "2 online"],
    read: i => {
      const rate = 12 / (4 - i);
      return {
        graphic: {
          kind: "bars",
          unit: "gpm/ft²",
          max: 6,
          values: [
            ["All beds", 3],
            ["Active beds", rate],
          ],
        },
        result: rate + " gpm/ft² on each active bed",
        detail: `1,200 gpm ÷ ${(4 - i) * 100} ft². Less area increases loading at constant flow. Compare with the facility limit before changing service.`,
      };
    },
  },
  "reverse-osmosis-performance-arithmetic:concept-2": {
    title: "Split the membrane feed",
    premise:
      "A steady feed of 100 m³/h leaves by two paths. Compare three illustrative recovery values with no recycle.",
    choices: ["50% recovery", "65% recovery", "80% recovery"],
    read: i => {
      const permeate = 50 + 15 * i;
      return {
        graphic: {
          kind: "parts",
          unit: "m³/h",
          max: 100,
          values: [
            ["Permeate", permeate],
            ["Concentrate", 100 - permeate],
          ],
        },
        result: 100 - permeate + " m³/h of concentrate",
        detail:
          "Subtract permeate from feed to close the water balance. Recovery describes the water split. Salt rejection requires concentration data.",
      };
    },
  },
  "lime-softening-hardness-basics:concept-2": {
    title: "Compare equal masses of two ions",
    premise:
      "Convert equal concentrations of calcium and magnesium to their hardness contributions on the same CaCO₃ basis.",
    choices: ["10 mg/L each", "20 mg/L each", "30 mg/L each"],
    read: i => {
      const mg = 10 * (i + 1);
      return {
        graphic: {
          kind: "parts",
          unit: "mg/L",
          max: 200,
          values: [
            ["From calcium", mg * 2.5],
            ["From magnesium", mg * 4.12],
          ],
        },
        result: (mg * 6.62).toFixed(1) + " mg/L as CaCO₃",
        detail:
          "Using the lesson’s approximate factors, multiply calcium by 2.50 and magnesium by 4.12. Add only after converting both to equivalent hardness.",
      };
    },
  },
  "fluoride-feed-rate-math:concept-7": {
    title: "Separate background from addition",
    premise:
      "Keep an illustrative added contribution of 0.30 mg/L as fluoride ion. Change only the natural background and assume no losses.",
    choices: ["0.10 mg/L", "0.20 mg/L", "0.40 mg/L"],
    read: i => {
      const natural = [0.1, 0.2, 0.4][i];
      return {
        graphic: {
          kind: "parts",
          unit: "mg/L",
          max: 0.7,
          values: [
            ["Natural", natural],
            ["Added", 0.3],
          ],
        },
        result: (natural + 0.3).toFixed(2) + " mg/L expected total",
        detail:
          "This is a balance check only. Reconcile the measured result, raw water, chemical use and flow against the approved local program.",
      };
    },
  },
  "chloramines-dosing-arithmetic:concept-4": {
    title: "Two ways to report the same ammonia",
    premise:
      "Choose a concentration expressed as nitrogen. Compare the mass of N alone with the mass of the whole NH₃ molecule.",
    choices: ["0.62 mg/L as N", "1.40 mg/L as N"],
    read: i => {
      const n = i ? 1.4 : 0.62;
      return {
        graphic: {
          kind: "parts",
          unit: "mg/L",
          max: 1.7,
          values: [
            ["Nitrogen", n],
            ["Hydrogen", (n * 3) / 14],
          ],
        },
        result: ((n * 17) / 14).toFixed(2) + " mg/L as NH₃",
        detail:
          "For every 14 mass units of N there are 3 of H. Multiply by 17/14 to express the same ammonia as NH₃. Confirm the specified basis before applying a ratio.",
      };
    },
  },
};
