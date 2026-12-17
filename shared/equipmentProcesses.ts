import type {
  EquipmentDefinition,
  EquipmentStream,
  EquipmentFormula,
  EquipmentSymptom,
} from "./equipmentRegistry";

const courses: Record<EquipmentStream, [string, string]> = {
  "water-treatment": ["/process", "/class1-water"],
  "water-distribution": ["/distribution-guide", "/class1-water-dist"],
  "wastewater-treatment": ["/wastewater", "/class1-ww"],
  "wastewater-collection": ["/collection-guide", "/class1-wastewater-coll"],
};

type Component = [
  id: string,
  label: string,
  purpose: string,
  watch: string,
  principle: string,
  step: string,
];
const colors = ["#0369a1", "#0f766e", "#7c3aed", "#b45309", "#0e7490"];

function unit(
  moduleNumber: string,
  slug: EquipmentDefinition["sceneId"],
  title: string,
  stream: EquipmentStream,
  eyebrow: string,
  summary: string,
  relatedTopics: string[],
  components: Component[],
  formula: EquipmentFormula,
  symptoms: EquipmentSymptom[],
  concept: string,
  question: string,
  answer: string
): EquipmentDefinition {
  const [guideRoute, practiceRoute] = courses[stream];
  const parts = components.map(
    ([id, label, purpose, operatorLens, examConnection], i) => ({
      id,
      label,
      color: colors[i],
      function: purpose,
      operatorLens,
      examConnection,
    })
  );
  return {
    id: slug,
    slug,
    sceneId: slug,
    moduleNumber,
    title,
    shortTitle: title,
    stream,
    eyebrow,
    summary,
    relatedTopics,
    guideRoute,
    practiceRoute,
    accent: colors[1],
    parts,
    stages: components.map(([id, , , , , description], i) => ({
      id,
      step: String(i + 1).padStart(2, "0"),
      title: parts[i].label,
      description,
      accent: colors[i],
    })),
    formulas: [formula],
    symptoms,
    ...(slug === "belt-filter-press" && {
      sources: [
        {
          title:
            "U.S. EPA · Biosolids Technology Fact Sheet, Belt Filter Press",
          url: "https://www.epa.gov/sites/default/files/2018-11/documents/belt-filter-press-factsheet.pdf",
          reviewedAt: "2026-12-17",
          supports:
            "Section sequence, belt washing, tracking and roller arrangement in Figure 1",
        },
      ],
    }),
    seo: {
      title: title + " | Interactive 3D Equipment Lab | Echelon",
      h1: title,
      description: summary,
      sections: [{ heading: eyebrow, paragraphs: [concept] }],
      faq: [{ question, answer }],
    },
  };
}

function example(
  name: string,
  expression: string,
  terms: [string, string, string][],
  scenario: string,
  substitution: string,
  result: string,
  interpretation: string
): EquipmentFormula {
  return {
    id: "worked",
    name,
    expression,
    terms: terms.map(([symbol, meaning, units]) => ({
      symbol,
      meaning,
      units,
    })),
    worked: { scenario, substitution, result },
    interpretation,
  };
}

function symptom(
  id: string,
  observation: string,
  likelyCauses: string[],
  examPoint: string
): EquipmentSymptom {
  return { id, observation, likelyCauses, examPoint };
}

export const EQUIPMENT_PROCESSES = [
  unit(
    "11",
    "belt-filter-press",
    "Belt filter press",
    "wastewater-treatment",
    "Sludge dewatering",
    "Follow conditioned sludge from free drainage through a narrowing belt gap to a dewatered cake. Compare the solids leaving both ways.",
    ["dewatering", "cake solids", "filtrate", "solids capture", "polymer"],
    [
      [
        "feed",
        "Feed box",
        "Distributes conditioned sludge across the lower porous belt.",
        "Watch for one-sided loading and floc that falls apart on entry.",
        "Floc size affects whether solids stay on the fabric.",
        "Spread a uniform layer across the belt width.",
      ],
      [
        "gravity",
        "Gravity belt",
        "Supports floc while free water drains through the weave.",
        "Compare pooling along the belt with changes in feed solids.",
        "Free water leaves before significant squeezing starts.",
        "Let free liquid fall into the tray below.",
      ],
      [
        "rollers",
        "Pressure rolls",
        "Bring two belts together and bend them around successive rolls.",
        "Look for lateral squeeze-out and uneven cake thickness.",
        "Belt tension and curvature produce pressure on the trapped solids.",
        "Trace the paired belts as the trapped layer gets thinner.",
      ],
      [
        "cake",
        "Cake discharge",
        "Separates compacted solids from the returning belt at the end roll.",
        "Compare cake mass with a measured dry-solids percentage.",
        "Removing water reduces wet mass without destroying dry solids.",
        "Follow separated cake down the discharge chute.",
      ],
      [
        "filtrate",
        "Filtrate tray",
        "Catches liquid passing through the belt for return or treatment.",
        "Check changes in suspended solids and the return load.",
        "High cake dryness alone does not establish high solids capture.",
        "Account for the fine particles that escaped in the liquid.",
      ],
    ],
    example(
      "Dry solids capture",
      "Capture = 100 × C / F",
      [
        ["C", "Cake dry solids rate", "kg/h"],
        ["F", "Feed dry solids rate", "kg/h"],
      ],
      "The feed delivers 120 kg of dry solids per hour. The cake carries away 114 kg/h.",
      "100 × (114 kg/h) / (120 kg/h)",
      "95% capture",
      "At steady state the remaining 6 kg/h leaves with liquid if there are no other outlets. Wet cake tonnage cannot replace either dry rate."
    ),
    [
      symptom(
        "wet",
        "Cake becomes wetter",
        ["Less free drainage", "Higher hydraulic loading"],
        "Check for pooling before attributing a wet cake to the last roller."
      ),
      symptom(
        "cloudy",
        "Filtrate carries visible floc",
        ["Weakened floc", "Damaged belt fabric"],
        "Lost solids increase the load returned to the liquid process."
      ),
    ],
    "A press divides one wet stream into two. In the gravity zone, liquid needs a path through the fabric. In the pressure zone, a layer strong enough to resist sideways movement allows the belts to squeeze out more water.",
    "Can a dry cake coincide with poor capture?",
    "Yes. A small amount of very dry cake can leave while a large fraction of the incoming solids escapes with the filtrate."
  ),
  unit(
    "12",
    "anaerobic-digester",
    "Anaerobic digester",
    "wastewater-treatment",
    "Stabilizing residual solids",
    "Explore a covered tank where microorganisms convert part of the volatile solids to biogas. Compare hydraulic residence with solids destruction.",
    ["digestion", "biogas", "volatile solids", "retention time"],
    [
      [
        "feed",
        "Sludge inlet",
        "Brings organic matter and water into the enclosed vessel.",
        "Compare feed volume and volatile-solids concentration over the same period.",
        "Equal feed volumes can carry very different organic loads.",
        "Follow the incoming stream below the liquid surface.",
      ],
      [
        "tank",
        "Digestion tank",
        "Holds the oxygen-free liquid and its active microbial community.",
        "Read volatile acids and alkalinity together with pH trends.",
        "Buffering can delay a visible change in pH.",
        "Identify the working liquid volume beneath the gas space.",
      ],
      [
        "mixing",
        "Mixing loop",
        "Recirculates tank contents to distribute heat and solids.",
        "Look for temperature gradients and evidence of poor circulation.",
        "Inactive volume reduces effective contact.",
        "Trace the liquid that returns without leaving the process.",
      ],
      [
        "gas",
        "Gas dome",
        "Collects biogas above the liquid for a separate closed handling system.",
        "Use installed gas monitoring and treat gas alarms as safety events.",
        "Biogas can be combustible, toxic and oxygen-displacing.",
        "Distinguish the overhead gas path from liquid withdrawal.",
      ],
      [
        "outlet",
        "Digestate line",
        "Carries stabilized material onward for solids handling.",
        "Compare volatile solids entering and leaving on a mass basis.",
        "Digestion still leaves water, mineral solids and residual organics.",
        "Follow the remaining slurry to its next treatment step.",
      ],
    ],
    example(
      "Nominal residence time",
      "HRT = V / Q",
      [
        ["V", "Working liquid volume", "m3"],
        ["Q", "Daily feed flow", "m3/day"],
      ],
      "A digester holds 1,500 m³ of liquid and receives 75 m³ each day.",
      "1,500 m³ / (75 m³/day)",
      "20 days",
      "The nominal value uses external feed. Internal mixing flow does not add new material, and dead zones can reduce effective residence."
    ),
    [
      symptom(
        "buffer",
        "Volatile acids rise while pH is stable",
        ["Changing organic load", "Declining buffering reserve"],
        "A stable pH can conceal a shift in the acid balance."
      ),
      symptom(
        "volume",
        "Gas production falls",
        [
          "Lower incoming volatile load",
          "A change in biological activity",
          "Measurement fault",
        ],
        "Interpret gas output against the incoming mass and instrument status."
      ),
    ],
    "The liquid, the solids and the gas have different paths. A material balance includes the gas stream as well as the remaining slurry. The dome is excluded from the working volume in a hydraulic calculation.",
    "Does hydraulic residence equal solids retention?",
    "Only under particular mixing and withdrawal assumptions. Selective retention or recycling of solids changes their average time in the vessel."
  ),
  unit(
    "13",
    "positive-displacement-pump",
    "Positive displacement pump",
    "wastewater-collection",
    "Progressive cavity pumping",
    "Trace a moving cavity from inlet to discharge and see why a restricted outlet can raise pressure even at constant speed.",
    ["progressive cavity", "rotor", "slip", "displacement", "pumping"],
    [
      [
        "inlet",
        "Inlet housing",
        "Admits viscous liquid to the first open cavity.",
        "Compare available inlet supply with fluctuations in delivered flow.",
        "Incomplete filling reduces the volume carried each revolution.",
        "Locate the space where a new cavity fills.",
      ],
      [
        "drive",
        "Drive assembly",
        "Transfers shaft rotation through a coupling to the eccentric rotor.",
        "Compare actual shaft speed with the indicated command.",
        "Speed controls the theoretical number of displacements per minute.",
        "Follow the drive into the pumping element.",
      ],
      [
        "rotor",
        "Helical rotor",
        "Turns eccentrically inside a mating stator to advance pockets of liquid.",
        "Compare measured delivery per turn with its historical value.",
        "Each revolution displaces an approximately fixed volume when filled.",
        "Trace the helical surface along the pump axis.",
      ],
      [
        "stator",
        "Fixed stator",
        "Forms sealing lines against the rotor along its internal helix.",
        "Watch for rising slip at a similar pressure difference.",
        "Internal leakage reduces the delivered flow below theoretical flow.",
        "Find the stationary surface enclosing the moving cavities.",
      ],
      [
        "outlet",
        "Discharge port",
        "Receives the liquid as each cavity opens at the far end.",
        "Treat rapid pressure rise as a protection issue under site procedures.",
        "A blocked outlet can cause dangerous pressure. Independent overpressure protection is essential.",
        "Follow the displaced liquid to the downstream pipe.",
      ],
    ],
    example(
      "Theoretical capacity",
      "Q = V × N",
      [
        ["V", "Volume displaced per turn", "m3/rev"],
        ["N", "Shaft speed", "rev/min"],
      ],
      "The pump displaces 0.8 L per revolution at 150 revolutions per minute.",
      "0.0008 m³/rev × 150 rev/min",
      "0.12 m³/min (120 L/min)",
      "This assumes complete filling and no slip. The discharge pressure depends on the system resistance and the installed protective devices."
    ),
    [
      symptom(
        "slip",
        "Flow falls at the same speed",
        ["Incomplete cavity filling", "Internal slip"],
        "Compare pressure and inlet conditions before concluding that the drive slowed."
      ),
      symptom(
        "restriction",
        "Discharge pressure rises quickly",
        ["Obstructed discharge", "Higher downstream resistance"],
        "A displacement pump can keep moving liquid against rising resistance. Never deadhead it."
      ),
    ],
    "A single helical rotor works inside a double-helical stator. Their contact lines divide the space into cavities. The illustration separates the parts for inspection and omits external pressure protection.",
    "Why does resistance matter if speed fixes displacement?",
    "The required torque and discharge pressure increase with resistance. Actual flow can fall through slip even while theoretical displacement stays constant."
  ),
  unit(
    "14",
    "membrane-filtration",
    "Membrane filtration system",
    "water-treatment",
    "Hollow-fibre separation",
    "Follow feed water around hollow fibres, across a porous wall and out through the clean header. Relate flux to transmembrane pressure.",
    [
      "ultrafiltration",
      "microfiltration",
      "permeate",
      "TMP",
      "flux",
      "membrane integrity",
    ],
    [
      [
        "inlet",
        "Feed inlet",
        "Directs untreated water to the outside of a bundle of fibres.",
        "Compare changes in feed turbidity with the rate of pressure rise.",
        "The feed side holds material rejected by the membrane.",
        "Enter the shell around the fibre bundle.",
      ],
      [
        "housing",
        "Module shell",
        "Contains feed pressure and directs water around the fibres.",
        "Compare feed and retentate pressures along the shell.",
        "A pressure drop along the shell differs from pressure across a fibre wall.",
        "Find the pressurized region outside the fibres.",
      ],
      [
        "fibres",
        "Hollow fibres",
        "Pass water through a porous wall into internal channels called lumens.",
        "Trend pressure at comparable flux and temperature.",
        "Fouling increases resistance while a breach can compromise separation.",
        "Cross the wall from outside to inside.",
      ],
      [
        "permeate",
        "Clean header",
        "Collects the water leaving the open ends of the fibre lumens.",
        "Review permeate quality alongside required integrity testing.",
        "A low pressure difference alone cannot establish barrier integrity.",
        "Follow filtered water out of the header.",
      ],
      [
        "reject",
        "Retentate port",
        "Carries concentrated feed away in this crossflow arrangement.",
        "Compare feed and permeate volumes with the concentrate stream.",
        "Rejected material stays on the feed side until it leaves or is removed.",
        "Trace the feed that did not cross the wall.",
      ],
    ],
    example(
      "Membrane flux",
      "J = Q / A",
      [
        ["Q", "Permeate flow", "L/h"],
        ["A", "Active membrane area", "m2"],
      ],
      "A module produces 4,800 L/h through 120 m² of active area.",
      "(4,800 L/h) / (120 m²)",
      "40 L/(m²·h)",
      "Flux describes production per unit of active fibre area. Compare at similar temperature and pressure before attributing a change to fouling."
    ),
    [
      symptom(
        "resistance",
        "Pressure rises at constant flux",
        ["Surface deposits", "Colder feed water"],
        "Increased resistance or viscosity requires a larger driving force."
      ),
      symptom(
        "quality",
        "Permeate turbidity rises unexpectedly",
        ["Possible fibre or seal defect", "Sample or instrument problem"],
        "Apply the facility response for suspected loss of integrity. Flow alone cannot confirm safety."
      ),
    ],
    "In this outside-in crossflow example, feed moves along the shell and permeate crosses each fibre wall. The potting at the top separates the feed from the open fibre ends. Other modules use different flow patterns.",
    "Is higher flux proof of better filtration?",
    "Flux measures throughput. Barrier performance requires separate water quality and integrity evidence."
  ),
  unit(
    "15",
    "chemical-dosing-system",
    "Chemical dosing system",
    "water-treatment",
    "Metered addition and mixing",
    "Connect the solution supply, metering pump and injection point to the downstream sample. Separate a calculated dose from a measured residual.",
    ["chemical feed", "metering pump", "dose calculation", "residual"],
    [
      [
        "tank",
        "Day tank",
        "Holds a known solution for the dedicated feed system.",
        "Compare indicated inventory with independently recorded usage.",
        "Solution volume and active chemical mass have different units.",
        "Find the solution inventory and its concentration basis.",
      ],
      [
        "suction",
        "Suction line",
        "Carries solution to the pump head.",
        "Look for a mismatch between indicated strokes and delivered volume.",
        "A gas pocket can displace liquid in a metering head.",
        "Trace the small feed line to the pump.",
      ],
      [
        "meter",
        "Metering pump",
        "Delivers small controlled volumes into the feed line.",
        "Read verified delivery against treated water flow.",
        "The same feed mass gives a lower dose at higher water flow.",
        "Compare the solution rate with the larger process flow.",
      ],
      [
        "injection",
        "Injection point",
        "Introduces the measured feed into the water main.",
        "Check site records for injection faults and changes in water demand.",
        "The local concentration near injection may be unrepresentative.",
        "Locate where the two streams meet.",
      ],
      [
        "sample",
        "Sample point",
        "Provides a downstream measurement after mixing and transit.",
        "Account for sample delay and reaction time when comparing trends.",
        "Demand and reactions can make residual lower than applied dose.",
        "Follow the mixed water to a representative sample.",
      ],
    ],
    example(
      "Applied mass per day",
      "M = D × Q / 1,000",
      [
        ["D", "Applied active dose", "mg/L"],
        ["Q", "Water flow", "m3/day"],
      ],
      "An exam problem gives an applied dose of 2 mg/L and a flow of 3,500 m³/day.",
      "2 mg/L × 3,500 m³/day / 1,000",
      "7 kg/day",
      "The result is active mass per day. Actual solution volume depends on the solution strength and density. This example is not a dosing instruction."
    ),
    [
      symptom(
        "demand",
        "Residual falls at constant feed",
        ["Higher water flow", "Higher demand", "Sample error"],
        "Relate the observation to applied dose and process conditions."
      ),
      symptom(
        "usage",
        "Tank drawdown disagrees with indicated delivery",
        ["Meter calibration drift", "Incomplete metering strokes"],
        "A pump command is only indirect evidence of delivered mass."
      ),
    ],
    "Read the equipment as two lines that meet once. One carries a small amount of solution. The other carries a much larger quantity of process water. Downstream conditions also depend on mixing, travel time and reactions.",
    "Why is the sample downstream?",
    "A sample taken beside the injection point may contain an unevenly mixed plume. A representative sampling location accounts for mixing and the parameter being measured."
  ),
  unit(
    "16",
    "ozone-generator",
    "Ozone generator",
    "water-treatment",
    "Gas generation and water contact",
    "Separate gas generation, transfer into water and off-gas treatment. See why gas production alone cannot establish disinfection performance.",
    ["ozonation", "ozone contact", "off-gas", "oxidation"],
    [
      [
        "supply",
        "Gas supply",
        "Provides prepared oxygen-bearing gas to the enclosed generator.",
        "Compare supply quality alarms with changes in output.",
        "This stream is gas, separate from the water being treated.",
        "Find the gas line before it reaches the cabinet.",
      ],
      [
        "generator",
        "Generator",
        "Converts a fraction of the oxygen to ozone using electrical energy.",
        "Use remote instrument readings and observe high-voltage and gas safeguards.",
        "Production describes gas generated per unit time.",
        "Identify the enclosed electrical treatment stage.",
      ],
      [
        "transfer",
        "Gas transfer",
        "Conveys ozone-bearing gas to the submerged distribution system.",
        "Compare gas delivery trends with dissolved ozone measurements.",
        "Only the fraction transferred into water is available for reaction there.",
        "Trace the pipe from the cabinet to the submerged distributor.",
      ],
      [
        "contact",
        "Contact vessel",
        "Provides time and space for dissolution and reaction with water constituents.",
        "Compare residual measurements with water demand and hydraulic conditions.",
        "Reaction and decay can lower residual along the contact path.",
        "Look for the separate water inlet and outlet.",
      ],
      [
        "destruct",
        "Off-gas unit",
        "Treats unused ozone in the collected exhaust before release.",
        "Treat ambient ozone alarms as exposure events under the emergency plan.",
        "Ozone is an inhalation hazard even when the water process appears normal.",
        "Follow remaining gas from the headspace to the destruction unit.",
      ],
    ],
    example(
      "Apparent gas transfer",
      "Transfer = 100 × (G − E) / G",
      [
        ["G", "Ozone mass entering contactor", "kg/h"],
        ["E", "Ozone mass in untreated exhaust", "kg/h"],
      ],
      "In an ideal steady balance 2 kg/h enters and 0.3 kg/h remains in the exhaust before destruction.",
      "100 × (2.0 − 0.3) kg/h / (2.0 kg/h)",
      "85% transferred",
      "The difference estimates transfer assuming negligible gas-side losses or storage. It cannot establish dissolved residual, exposure or compliance."
    ),
    [
      symptom(
        "residual",
        "Residual drops at similar output",
        ["More oxidant demand", "Poorer gas transfer"],
        "Compare gas and liquid measurements before identifying the cause."
      ),
      symptom(
        "alarm",
        "A room ozone monitor alarms",
        ["Possible gas release", "Ventilation fault"],
        "Follow the site emergency plan. Odour is an unreliable measure of exposure."
      ),
    ],
    "Gas enters a closed contactor and any unused gas travels to dedicated destruction equipment. The transfer calculation stops before that destruction stage. Counting only what escapes the final exhaust would overstate transfer into water.",
    "Can generator output stand in for disinfectant exposure?",
    "No. The dissolved concentration over effective contact time, system validation and applicable requirements determine what credit is available."
  ),
  unit(
    "17",
    "dissolved-air-flotation",
    "Dissolved air flotation unit",
    "water-treatment",
    "Separation by buoyancy",
    "Follow a clarified recycle stream into the contact zone and see how fine bubbles carry attached particles to the surface for removal.",
    ["DAF", "flotation", "recycle", "microbubbles", "float solids"],
    [
      [
        "recycle",
        "Recycle line",
        "Diverts a portion of clarified water to the air dissolution loop.",
        "Compare recycle flow with raw feed on the same time basis.",
        "Internal recycle adds to the hydraulic flow through the contact zone.",
        "Follow a portion of the clarified water back toward the inlet.",
      ],
      [
        "saturator",
        "Saturator",
        "Holds the recycle stream under pressure so air can dissolve.",
        "Read pressure and air supply trends together with recycle flow.",
        "Dissolved air can come out of solution when pressure falls.",
        "Locate the vessel where air dissolves into recycle water.",
      ],
      [
        "release",
        "Release zone",
        "Brings depressurized recycle and incoming floc together in a cloud of fine bubbles.",
        "Observe bubble distribution and signs of floc breakup.",
        "Bubble attachment reduces the effective density of an aggregate.",
        "Follow the newly formed bubbles upward.",
      ],
      [
        "skimmer",
        "Float skimmer",
        "Moves the accumulated surface layer into a collection trough.",
        "Compare surface coverage with floated solids leaving the tank.",
        "The separated material rises in this process.",
        "Find the surface blade carrying light solids to the trough.",
      ],
      [
        "outlet",
        "Water outlet",
        "Collects water from below the floating layer.",
        "Compare outlet turbidity with surface carryover and hydraulic load.",
        "Withdrawal beneath the float helps separate the two products.",
        "Trace the lower water path to the product and recycle split.",
      ],
    ],
    example(
      "Recycle ratio",
      "R = 100 × Qr / Qf",
      [
        ["Qr", "Recycle flow", "m3/h"],
        ["Qf", "Incoming feed", "m3/h"],
      ],
      "A flotation unit receives 200 m³/h of feed and recirculates 30 m³/h.",
      "100 × (30 m³/h) / (200 m³/h)",
      "15% recycle",
      "The contact zone sees 230 m³/h in this example. Using that combined flow as the denominator answers a different question."
    ),
    [
      symptom(
        "cloud",
        "An uneven bubble cloud appears",
        ["Unequal recycle distribution", "Partial obstruction"],
        "Compare coverage across the width of the contact zone."
      ),
      symptom(
        "carry",
        "Float escapes with the outlet water",
        ["Hydraulic disturbance", "Float removal lag"],
        "The interface position and the withdrawal location both matter."
      ),
    ],
    "Light floc that settles slowly may rise effectively once bubbles attach. A portion of the water has already passed through the separator. Drawing the recycle around the unit helps explain why the total internal flow exceeds the incoming feed.",
    "Why draw water from below the surface?",
    "The concentrated float accumulates on top. Submerged withdrawal leaves this layer available for separate mechanical removal."
  ),
  unit(
    "18",
    "sludge-thickener",
    "Sludge thickener",
    "wastewater-treatment",
    "Gravity thickening",
    "Inspect the settling zone, slow rake and thickened underflow. Balance dry solids while reducing the volume sent to downstream treatment.",
    ["gravity thickening", "solids loading", "underflow", "supernatant"],
    [
      [
        "feed",
        "Feed cylinder",
        "Distributes incoming slurry at low velocity in the central region.",
        "Compare inlet surges with blanket movement.",
        "Excessive inlet energy can disturb the settling zone.",
        "Follow the feed down the central cylinder.",
      ],
      [
        "blanket",
        "Solids layer",
        "Holds settled particles that compress under their own weight.",
        "Read layer depth together with underflow concentration.",
        "Settled solids expel water during compression.",
        "Find the transition between clearer liquid and concentrated solids.",
      ],
      [
        "rake",
        "Rake assembly",
        "Guides concentrated material toward the central withdrawal point.",
        "Compare torque trends with solids depth and withdrawal history.",
        "Rakes move settled material and can provide paths for water release.",
        "Trace the inclined blades along the floor.",
      ],
      [
        "underflow",
        "Underflow",
        "Removes a smaller volume of concentrated slurry from the base.",
        "Compare dry mass withdrawn with dry mass entering.",
        "An increase in solids concentration can reduce the volume needing further processing.",
        "Follow the concentrated product out of the hopper.",
      ],
      [
        "overflow",
        "Overflow weir",
        "Collects displaced liquid around the upper rim.",
        "Check for escaping solids and uneven flow around the circumference.",
        "Solids in the overflow reduce capture and add return load.",
        "Identify where the separated liquid exits the vessel.",
      ],
    ],
    example(
      "Underflow volume",
      "Qu = Qf × Cf / Cu",
      [
        ["Qf", "Feed flow", "m3/day"],
        ["Cf", "Feed dry solids", "kg/m3"],
        ["Cu", "Underflow dry solids", "kg/m3"],
      ],
      "A feed of 100 m³/day at 10 kg/m³ is thickened to 40 kg/m³ with complete capture.",
      "100 m³/day × (10 kg/m³) / (40 kg/m³)",
      "25 m³/day",
      "Both streams carry 1,000 kg/day of dry solids in this ideal balance. Any solids lost over the weir reduce the mass available to the underflow."
    ),
    [
      symptom(
        "rise",
        "The layer rises steadily",
        ["More incoming solids", "Reduced withdrawal"],
        "Accumulation means dry solids are entering faster than they leave."
      ),
      symptom(
        "torque",
        "Rake torque climbs",
        ["Denser material", "Possible obstruction"],
        "Torque is a mechanical load indicator. Follow equipment protection procedures."
      ),
    ],
    "The objective is to concentrate slurry while keeping it pumpable. Liquid is released as the particles settle and compress. A complete balance includes solids lost in the overflow and any change in inventory inside the tank.",
    "Does thickening destroy solids?",
    "Gravity thickening mainly removes water from the slurry. It reduces wet volume while retaining most of the incoming dry material."
  ),
  unit(
    "19",
    "air-compressor",
    "Air compressor",
    "water-treatment",
    "Compressed air for instruments",
    "Trace air from the intake through a reciprocating compressor, aftercooler and receiver to the instruments that depend on steady pressure.",
    ["compressed air", "instrument air", "receiver", "pneumatics"],
    [
      [
        "intake",
        "Intake filter",
        "Intercepts particles before air enters the compressor.",
        "Compare intake restriction with delivered air capacity.",
        "A restricted intake reduces the mass drawn into each stroke.",
        "Find the atmospheric inlet upstream of compression.",
      ],
      [
        "cylinder",
        "Compression",
        "Reduces the trapped air volume during the compression stroke.",
        "Trend discharge temperature alongside pressure and duty cycle.",
        "Compression raises gas temperature as work is added.",
        "Locate the piston and the space above it.",
      ],
      [
        "cooler",
        "Aftercooler",
        "Rejects heat from compressed air before storage.",
        "Review outlet temperature and condensate handling.",
        "Cooling can cause water vapour to condense.",
        "Follow the finned cooling section downstream of the cylinder.",
      ],
      [
        "receiver",
        "Air receiver",
        "Stores pressurized air to buffer short changes in demand.",
        "Read pressure trends and observe pressure-vessel safeguards.",
        "Stored air contains hazardous energy even with the motor stopped.",
        "Identify the large vessel below the compression head.",
      ],
      [
        "outlet",
        "Service line",
        "Supplies downstream air treatment and pneumatic devices.",
        "Compare pressure at the receiver and at the end user under load.",
        "Restrictions cause pressure losses that grow with flow.",
        "Follow air toward the dryer and instrument network.",
      ],
    ],
    example(
      "Absolute compression ratio",
      "r = (Pd + Pa) / (Pi + Pa)",
      [
        ["Pd", "Discharge gauge pressure", "kPa"],
        ["Pi", "Intake gauge pressure", "kPa"],
        ["Pa", "Local atmospheric pressure", "kPa"],
      ],
      "Discharge is 600 kPa gauge, intake is 0 kPa gauge and local atmospheric pressure is 100 kPa.",
      "(600 + 100) kPa / (0 + 100) kPa",
      "7 to 1 (absolute)",
      "Absolute pressures share a true zero. A zero gauge reading still represents atmospheric pressure at the intake."
    ),
    [
      symptom(
        "cycle",
        "The compressor cycles frequently",
        ["Air leaks", "Changing demand"],
        "Compare behaviour during similar demand periods."
      ),
      symptom(
        "moisture",
        "Moisture reaches instruments",
        ["Condensate carryover", "Downstream dryer fault"],
        "Cooling can condense moisture. A receiver alone does not guarantee dry air."
      ),
    ],
    "A receiver provides short-term storage between production and demand. Even when the compressor stops, the network can draw on this stored air. Drying, regulation and protective devices depend on the installation and are simplified here.",
    "Why compare two pressure readings under load?",
    "When little air is moving even a restricted line may show similar pressures at both ends. A larger loss can appear as demand increases."
  ),
  unit(
    "20",
    "backflow-preventer",
    "Backflow preventer",
    "water-distribution",
    "Reduced pressure principle assembly",
    "Trace forward flow through two independent checks and examine how the intermediate zone and relief outlet protect a potable water supply.",
    ["backflow", "cross connection", "RPZ", "backsiphonage", "backpressure"],
    [
      [
        "inlet",
        "Supply inlet",
        "Brings potable water to the upstream side of the first check.",
        "Compare supply pressure with pressure in the intermediate zone.",
        "A drop in supply pressure can create a backsiphonage risk.",
        "Identify the protected side of the connection.",
      ],
      [
        "first",
        "First check",
        "Allows forward flow against a spring and resists reverse flow.",
        "Consider the differential across the first check during an approved test.",
        "The first check creates a pressure difference between supply and zone.",
        "Trace the drop in pressure into the middle chamber.",
      ],
      [
        "zone",
        "Reduced zone",
        "Provides a monitored space between the independent checks.",
        "Interpret zone pressure relative to supply pressure.",
        "The pressure difference governs the relief mechanism.",
        "Find the volume isolated between the check seats.",
      ],
      [
        "second",
        "Second check",
        "Opposes a reversal from the downstream system into the zone.",
        "Compare downstream pressure with zone pressure when interpreting test data.",
        "Backpressure may arise even when supply pressure remains steady.",
        "Follow forward flow toward the connected equipment.",
      ],
      [
        "relief",
        "Relief outlet",
        "Opens to atmosphere when the required supply-to-zone differential is lost.",
        "Observe discharge safely and follow the approved response for assessment.",
        "An unobstructed relief path and suitable drainage are essential. Never cap it.",
        "Locate the independent downward discharge path.",
      ],
    ],
    example(
      "Supply to zone differential",
      "ΔP = Ps − Pz",
      [
        ["Ps", "Supply pressure", "kPa"],
        ["Pz", "Zone pressure", "kPa"],
      ],
      "Simultaneous readings show 430 kPa on the supply and 390 kPa in the zone.",
      "430 kPa − 390 kPa = ΔP",
      "40 kPa",
      "This arithmetic describes a pressure difference only. Assembly selection and pass criteria depend on the applicable standards and an authorized test."
    ),
    [
      symptom(
        "water",
        "The relief outlet discharges",
        ["Changing supply pressure", "A leaking check"],
        "Discharge can be a protective response. It needs evaluation by a qualified tester."
      ),
      symptom(
        "loss",
        "Forward pressure loss grows",
        ["Debris restriction", "Higher flow"],
        "Compare at similar flow and distinguish entire assembly loss from the first check differential."
      ),
    ],
    "In normal forward flow, the first check maintains the zone below supply pressure. A downstream reversal challenges the second check. If zone pressure approaches supply pressure, the differential relief mechanism provides a separate path to atmosphere.",
    "Can a pressure reducing valve replace this assembly?",
    "No. Regulation controls downstream pressure. Cross-connection protection requires the device or separation specified for the hazard and jurisdiction."
  ),
];
