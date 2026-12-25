import { municipalChecks } from "@shared/municipalChecks";
import USGuideQuiz from "@/pages/USGuideQuiz";
import { GUIDE_CHECKS } from "@/lib/guideChecks";
import type { StudyQuestion } from "@/lib/wastewaterGuides/types";
import {
  paths,
  lessonFor,
  type PathKey,
  type UnitId,
} from "@shared/processLab";
import { parts } from "@shared/processParts";

type Props = {
  plant: PathKey;
  back: string;
  us: boolean;
  reviewHref: (unit: UnitId, part?: number) => string;
};

const titles: Record<PathKey, string> = {
  wastewater: "Wastewater treatment",
  water: "Drinking water treatment",
  supply: "Water distribution",
  sewer: "Wastewater collection",
  field: "Field and laboratory equipment",
};

type Check = { part: number; question: StudyQuestion };
function check(
  part: number,
  prompt: string,
  choices: StudyQuestion["choices"],
  correct: StudyQuestion["correct"],
  explanation: string
): Check {
  return { part, question: { prompt, choices, correct, explanation } };
}

const ww = GUIDE_CHECKS["wastewater-treatment"];
const water = GUIDE_CHECKS["drinking-water"];
const sewer = GUIDE_CHECKS["wastewater-collection"];

// Each pin is zero-based in the same order as the accessible cutaway labels.
// These public questions use short-lived session IDs, never paid bank IDs.
function checks(us: boolean): Record<UnitId, [Check, Check]> {
  return {
    ...municipalChecks,
    screens: [
      { part: 3, question: ww.screening },
      check(
        0,
        "Flow is steady. Water rises upstream of a bar screen while the level just downstream stays steady. What best explains the change?",
        [
          "Debris is restricting the openings",
          "A restriction in the downstream channel",
          "The rake has just cleared the bars",
          "A developing bypass around the screen",
        ],
        0,
        "As debris reduces the open area, more head is needed to move the same flow through the screen. A downstream backup would also raise the downstream level."
      ),
    ],
    primary: [
      check(
        2,
        "Floating grease reaches the primary overflow channel while sludge withdrawal remains steady. Which equipment deserves the closest look?",
        [
          "Bottom scraper and hopper",
          "Feed pump and inlet meter",
          "Return sludge pump and piping",
          "Scum baffle and skimmer",
        ],
        3,
        "The baffle holds back floating material and the skimmer collects it. The bottom scraper handles settled material."
      ),
      { part: 1, question: ww.primary },
    ],
    aeration: [
      check(
        0,
        "A lane loses its bubbles and two independent probes show falling dissolved oxygen. What evidence best distinguishes a blower trip from an increase in oxygen demand?",
        [
          "A higher effluent ammonia result",
          "A lower outlet oxygen reading",
          "A trip alarm and loss of measured airflow",
          "A change in influent organic load",
        ],
        2,
        "A large load can consume oxygen even with air still flowing. The trip alarm and lost airflow point to an interruption in air delivery."
      ),
      { part: 1, question: ww.biological },
    ],
    secondary: [
      us
        ? check(
            2,
            "One clarifier receives 3,000,000 gal/day of forward flow over 4,000 ft². What is its surface overflow rate?",
            [
              "375 gal/day/ft²",
              "750 gal/day/ft²",
              "1,500 gal/day/ft²",
              "3,000 gal/day/ft²",
            ],
            1,
            "Divide forward flow by surface area. 3,000,000 gal/day ÷ 4,000 ft² = 750 gal/day/ft². Doubling flow over the same area would double this rate."
          )
        : check(
            2,
            "One clarifier receives 12,000 m³/day of forward flow over 400 m². What is its surface overflow rate?",
            ["15 m/day", "30 m/day", "60 m/day", "120 m/day"],
            1,
            "Divide forward flow by surface area. 12,000 m³/day ÷ 400 m² = 30 m/day. Doubling flow over the same area doubles this rate."
          ),
      { part: 1, question: ww.secondary },
    ],
    uv: [
      { part: 0, question: ww.disinfection },
      check(
        1,
        "Lamp power and water UV transmittance are steady. Intensity falls gradually and recovers after a sleeve cleaning cycle. What best explains the trend?",
        [
          "Increased flow past the bank",
          "Higher water absorbance",
          "An upstream solids surge",
          "Deposits building up on sleeves",
        ],
        3,
        "A deposit on the quartz sleeve reduces light reaching the water. Recovery after cleaning points to fouling even with steady measured water transmittance."
      ),
    ],
    outfall: [
      check(
        1,
        "The permit calls for a final effluent sample before dilution. Which sampling point represents that water?",
        [
          "At the receiving stream upstream",
          "After treatment and before the stream",
          "At the inlet to disinfection",
          "After the effluent mixes with the stream",
        ],
        1,
        "The final effluent point captures the water after all treatment barriers and before mixing. Follow the permit and approved sampling method."
      ),
      check(
        3,
        "After a storm, stones have shifted and soil is exposed beneath the discharge jet. What should the operator document?",
        [
          "Scour at the rock apron",
          "Loss of UV transmittance",
          "An error in the sampler timer",
          "A rise in chlorine demand",
        ],
        0,
        "The rock apron protects the bed from discharge energy. Displaced rock and exposed soil indicate possible erosion and warrant a safe inspection under the site procedure."
      ),
    ],
    digester: [
      check(
        0,
        "Biogas production has fallen. Sludge feed volume is unchanged but the sludge is thinner. Which comparison helps assess whether less organic material arrived?",
        [
          "Feed temperature and digester pressure",
          "Gas temperature and cover pressure",
          "Feed volume and volatile solids content",
          "Recirculation speed and tank diameter",
        ],
        2,
        "At a given volume, a lower concentration of volatile solids means less organic material enters the digester. Compare gas production with the mass fed."
      ),
      check(
        2,
        "Which gases typically make up most of the biogas in an active anaerobic digester?",
        [
          "Oxygen and nitrogen from aeration",
          "Oxygen and carbon dioxide",
          "Nitrogen and water vapour",
          "Methane and carbon dioxide",
        ],
        3,
        "Anaerobic breakdown releases biogas rich in methane and carbon dioxide. A closed gas system collects it. Methane is flammable and hydrogen sulphide may also be present."
      ),
    ],
    intake: [
      { part: 0, question: water.intake },
      check(
        2,
        "An intake screen shows a sudden rise in indicated head loss. Flow is steady and the screen looks clear. What would most directly check the reading?",
        [
          "Compare water levels on both sides independently",
          "Compare two finished water turbidity results",
          "Compare the rake run time with yesterday",
          "Compare the raw water temperature with last week",
        ],
        0,
        "Screen head loss comes from the difference in water levels. Independent readings at both points can reveal an unreliable level sensor."
      ),
    ],
    rapid: [
      { part: 1, question: water.coagulation },
      check(
        0,
        "Raw water flow doubles while the measured mass of coagulant delivered per hour stays constant. What happens to the applied dose per unit volume?",
        [
          "It doubles",
          "It falls by half",
          "It stays the same",
          "It falls to one quarter",
        ],
        1,
        "Dose is mass delivered divided by water volume over the same interval. The same mass spread through twice the volume gives half the dose."
      ),
    ],
    floc: [
      { part: 3, question: water.flocculation },
      check(
        1,
        "What is the purpose of alternating the openings in the walls between flocculation cells?",
        [
          "Increase chemical feed strength",
          "Separate floating grease",
          "Direct water through successive mixing zones",
          "Collect settled sludge for return",
        ],
        2,
        "Alternating openings lengthen the path through the cells. A direct shortcut can reduce opportunities for particles to collide and grow."
      ),
    ],
    settling: [
      check(
        2,
        "Settled water turbidity increases with filter flow held steady. What change might operators see at the filters?",
        [
          "Longer runs from lower solids loading",
          "Less head loss from cleaner media",
          "Less demand for backwashing",
          "Shorter runs from faster solids buildup",
        ],
        3,
        "More suspended particles can reach the media and occupy flow paths. Compare individual filter head loss and effluent turbidity with the settled water trend."
      ),
      check(
        0,
        "Flocs look intact leaving the flocculator. They break into fragments near a strong jet inside the settling tank. Which component normally limits this disturbance?",
        [
          "The collection arm",
          "The inlet feedwell",
          "The overflow weir",
          "The sludge hopper",
        ],
        1,
        "The feedwell dissipates energy and distributes flow. Local turbulence at entry can break fragile flocs and make settling harder."
      ),
    ],
    filters: [
      { part: 3, question: water.filtration },
      check(
        1,
        "One filter’s effluent turbidity is rising while combined turbidity stays low. What most directly tests whether that filter is passing particles?",
        [
          "Check the combined outlet again",
          "Compare the levels in two storage tanks",
          "Verify a sample from the individual outlet",
          "Review only the backwash timer",
        ],
        2,
        "Other filters can dilute the problem in a combined sample. Confirm the individual trend and follow the plant’s filter response procedure."
      ),
    ],
    contact: [
      us
        ? check(
            2,
            "A 60,000 gal chlorine basin receives 2,880,000 gal/day. What is its nominal contact time?",
            ["15 min", "60 min", "30 min", "120 min"],
            2,
            "Convert flow to minutes. 2,880,000 gal/day ÷ 1,440 min/day = 2,000 gal/min. Then 60,000 gal ÷ 2,000 gal/min = 30 min. Effective contact time depends on hydraulics."
          )
        : check(
            2,
            "A 250 m³ chlorine basin receives 12,000 m³/day. What is its nominal contact time?",
            ["15 min", "60 min", "30 min", "120 min"],
            2,
            "Convert flow to hours. 12,000 m³/day ÷ 24 h/day = 500 m³/h. Then 250 m³ ÷ 500 m³/h = 0.5 h, or 30 min. Effective contact time depends on hydraulics."
          ),
      check(
        3,
        "The outlet free chlorine reading drops despite a steady feed command. Which check directly verifies the residual?",
        [
          "Measure actual chemical pump output",
          "Compare the residual with a daily average",
          "Check the contact basin level and volume",
          "Run an immediate free chlorine test at the outlet",
        ],
        3,
        "An independent residual test using the approved method can confirm the low reading. A feed command alone establishes neither actual delivery nor the disinfectant remaining after contact."
      ),
    ],
    tower: [
      check(
        0,
        "Customer demand exceeds incoming supply while the tank is above its minimum operating level. How does the common riser supply the difference?",
        [
          "Stored water flows down to the network",
          "Water flows up to fill the tank",
          "Water rises through the overflow",
          "Flow stops until the tank is full",
        ],
        0,
        "Water leaves storage through the riser during a supply deficit. The level falls as the network draws down the tank."
      ),
      check(
        3,
        "Network pressure drops at one high-demand hydrant. The tank level and two nearby gauges stay steady. What should the operator investigate first?",
        [
          "A loss of available tower volume",
          "A network-wide failure of the pumps",
          "A flow restriction on the local branch",
          "A sustained failure to refill the tank",
        ],
        2,
        "Stable tank level and nearby pressures point to a local effect. Check the gauge and compare pressure along that branch during similar demand."
      ),
    ],
    pump: [
      us
        ? check(
            0,
            "A wet well receives 120 gal/min while one pump discharges 200 gal/min. How long will it take to draw down 400 gal?",
            ["2 min", "5 min", "3.33 min", "1.25 min"],
            1,
            "Inflow continues during pumping. Net removal is 200 − 120 = 80 gal/min. Divide 400 gal by 80 gal/min for a five-minute drawdown."
          )
        : { part: 0, question: sewer.liftstation },
      check(
        2,
        "The duty pump runs while flow reverses through a stopped pump connected to the same header. Which component should limit that reversal?",
        [
          "The wet well float",
          "The level transmitter",
          "The idle pump’s check valve",
          "The running pump’s impeller",
        ],
        2,
        "A check valve allows discharge toward the header and limits reverse flow through the idle branch. It does not provide safe maintenance isolation."
      ),
    ],
    collection: [
      { part: 3, question: sewer.sources },
      { part: 0, question: sewer.lateral },
    ],
    distribution: [
      check(
        2,
        "What protects a dry-barrel hydrant from freezing after use when it is working as designed?",
        [
          "The barrel drains after the base valve closes",
          "Water stays pressurized up to the cap",
          "The hydrant draws in water from nearby services",
          "The branch holds water above the frost line",
        ],
        0,
        "The closed valve at the base isolates main pressure. Drainage removes water from the exposed barrel. Verify drainage under the approved procedure."
      ),
      check(
        0,
        "One main in a loop is isolated for repair. A nearby service still has pressure. What could explain this observation?",
        [
          "The service meter is adding pressure",
          "The isolation valve is increasing pressure",
          "The hydrant barrel is feeding the service",
          "Water is reaching it through another main",
        ],
        3,
        "A loop can supply water from another direction. Verify all possible feeds and confirm isolation by the approved procedure before work begins."
      ),
    ],
    laboratory: [
      check(
        1,
        "A turbidity vial has tiny bubbles on the inside wall. Why could this affect the reading?",
        [
          "Bubbles change the sample pH",
          "Bubbles increase chlorine demand",
          "Bubbles increase dissolved solids",
          "Bubbles can scatter light toward the sensor",
        ],
        3,
        "The detector responds to scattered light. Bubbles can produce a falsely high reading. Follow the approved method for sample handling and repeat the measurement."
      ),
      check(
        2,
        "A water sample is expected to have a pH near 8. Which fresh buffers bracket that value for a two-point calibration?",
        ["pH 7 and 10", "pH 4 and 7", "pH 4 and 6", "pH 9 and 10"],
        0,
        "Choose approved buffers on opposite sides of the expected sample value. Here 7 is below 8 and 10 is above it. Check temperature and wait for a stable response."
      ),
    ],
  };
}

export function labQuestions(plant: PathKey, us: boolean) {
  const bank = checks(us);
  // Include each unit on the first pass, even in a ten-question round.
  return ([0, 1] as const).flatMap(round =>
    paths[plant].map(unit => ({ unit, ...bank[unit][round] }))
  );
}

export default function LabQuiz({ plant, us, back, reviewHref }: Props) {
  const items = labQuestions(plant, us);
  return (
    <USGuideQuiz
      key={plant + (us ? "-us" : "-ca")}
      title={titles[plant]}
      currentPath="/process-lab"
      immediateQuick10
      returnHref={back}
      returnLabel="Back to operator lab"
      pool={items.map(i => i.question)}
      topics={items.map(i => lessonFor(i.unit)[0])}
      review={history => {
        // Module filters and retries keep the original, one-based session IDs.
        const missed = history
          .filter(answer => !answer.correct)
          .map(answer => items[answer.questionId - 1]);
        if (!missed.length) return null;
        return (
          <section className="rounded-xl border border-blue-100 bg-white p-4">
            <h2 className="font-semibold text-slate-900">
              Review in the operator lab
            </h2>
            <p className="mb-2 text-sm text-slate-600">
              Open a cutaway in a new tab to keep these results.
            </p>
            <ul>
              {missed.map(({ unit, part }) => (
                <li key={unit + part}>
                  <a
                    className="inline-flex min-h-11 items-center py-2 font-semibold text-blue-800 underline"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={reviewHref(unit, part)}
                  >
                    {lessonFor(unit)[0]} · {parts[unit][part][0]}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        );
      }}
    />
  );
}
