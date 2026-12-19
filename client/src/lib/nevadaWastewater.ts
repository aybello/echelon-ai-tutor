import type { LocalWastewaterStudy } from "./usLocalWastewater";

// NWEA's grade-specific PDFs are the 2017 ABC criteria, reprinted in 2023.
// A grade match identifies a preparation course, not the edition on a test date.
const program = {
  title: "Nevada Division of Environmental Protection · Operator certification",
  url: "https://ndep.nv.gov/water/operator-certification/wastewater",
};
const policies = {
  title: "NWEA · Education, experience and restricted status",
  url: "https://www.nvwea.org/policy-and-procedures",
};
const treatment = {
  title: "NWEA · Treatment applications",
  url: "https://www.nvwea.org/exam-applications",
};
const collection = {
  title: "NWEA · Collection application portal",
  url: "https://www.nvwea.org/certificationportal",
};

// The lesson renderer adds the exact grade PDF from usWastewaterRegionalOutline.
const exam = {
  title: "NWEA · Exam timing and pretest items",
  url: "https://www.nvwea.org/faq-applications",
};
const treatmentSources = [treatment, policies, program, exam];
const collectionSources = [collection, policies, program, exam];

export const nevadaWastewater: Readonly<Record<string, LocalWastewaterStudy>> = {
  "wpi-class2-wastewater": {
    scope: "Nevada requires wastewater treatment operator certification. Full Grade II is the minimum for supervising a Class II plant or serving as assistant supervisor at a Class III plant.",
    advice: "For full Grade II, document Grade I, 100 total contact hours and two years of operating experience. At least one year must be at a Class II or higher plant. Confirm your exam edition with the Nevada Water Environment Association (NWEA).",
    sources: treatmentSources,
    notes: [
      { title: "Check a falling oxygen reading", body: "If one dissolved oxygen probe reads low, compare it with a calibrated portable meter at the same location and depth. Check the probe for fouling before changing the air supply." },
      { title: "Follow the load through a thaw", body: "Snowmelt can dilute wastewater while increasing plant flow. Multiply flow in MGD by concentration in mg/L and 8.34 to compare incoming pounds per day." },
    ],
    questions: [
      {
        topic: "Plant classification",
        prompt: "A Nevada Grade I operator has 30 months of experience, including eight months at a Class II plant and the rest at Class I. How much more Class II or higher experience meets the full Grade II site minimum?",
        choices: ["No additional time", "Four months", "Eight months", "Sixteen months"],
        correct: 1,
        explanation: "The operator already exceeds two years in total. NWEA also requires a year at Class II or higher. The remaining time at that level is 12 − 8 = 4 months.",
      },
      {
        topic: "Instrument checks",
        prompt: "A basin probe reads 0.4 mg/L of dissolved oxygen. Two checks with a calibrated portable meter beside the probe read 2.0 mg/L. Airflow is unchanged. Which action best resolves the disagreement?",
        choices: ["Increase airflow until the fixed probe reads 2.0.", "Use the average of the two instruments for control.", "Replace the blower serving that basin.", "Inspect and verify the fixed probe under the plant procedure."],
        correct: 3,
        explanation: "The paired measurements point to an instrument issue. Check the sensor surface and calibration, then repeat the comparison before relying on the fixed reading for control.",
      },
      {
        topic: "Influent loading",
        prompt: "During a Sierra snowmelt event, flow doubles from 1 to 2 MGD while suspended solids fall from 240 to 150 mg/L. How does the daily incoming solids load change?",
        choices: ["It rises 25%.", "It falls 37.5%.", "It stays the same.", "It rises 100%."],
        correct: 0,
        explanation: "The factor 8.34 cancels in the ratio. The new load divided by the old load is (2 × 150) ÷ (1 × 240) = 1.25. The plant receives 25% more solids each day despite the dilution.",
      },
    ],
  },
  "wpi-class3-wastewater": {
    scope: "In Nevada, full Grade III is the minimum for supervising a Class III wastewater plant or serving as assistant supervisor at a Class IV plant. Trace biological changes through the final clarifier.",
    advice: "For full Grade III, check Grade II status, 100 contact hours, two postsecondary courses and three years of operating experience, including a year at Class III or higher. Ask NWEA to confirm course acceptance and the exam edition.",
    sources: treatmentSources,
    notes: [
      { title: "Track the winter solids inventory", body: "Nitrifiers grow more slowly in colder water. Compare temperature and ammonia trends with the solids retention time. Include solids lost in the effluent as well as solids intentionally wasted." },
      { title: "Recognize rising sludge", body: "A sample that settles cleanly and then floats up with fine gas bubbles behaves differently from a blanket that never settles. Check nitrate, the blanket depth and how long settled sludge stays in the clarifier." },
    ],
    questions: [
      {
        topic: "Cold-weather operation",
        prompt: "At a northern Nevada plant, ammonia increases as the wastewater cools. Oxygen and pH stay in range. Aeration solids inventory is 24,000 lb. Wasting removes 1,200 lb/day and final effluent carries 300 lb/day. What solids retention time should the operator compare with the winter target?",
        choices: ["12 days", "20 days", "16 days", "80 days"],
        correct: 2,
        explanation: "Using the stated inventory, divide 24,000 lb by the total losses of 1,500 lb/day to get 16 days. Counting only the waste stream would overstate the time available for slow-growing organisms.",
      },
      {
        topic: "Clarifier diagnosis",
        prompt: "During a long low-flow period, a clarifier sample settles well, then clumps rise with tiny bubbles. Nitrate is present and the blanket is deep. Which process best fits the observations?",
        choices: ["Nitrogen gas forms as settled sludge denitrifies.", "A hydraulic surge sweeps solids over the weir.", "Filaments prevent the floc from settling initially.", "Grit increases the density of the settled floc."],
        correct: 0,
        explanation: "With little oxygen in a deep blanket, organisms can use nitrate and release nitrogen gas. Bubbles attach to floc and lift it after it has settled. Confirm conditions before changing sludge withdrawal.",
      },
      {
        topic: "Restricted certification",
        prompt: "A Nevada operator holds full Grade II and restricted Grade III. The utility needs a supervisor in direct responsible charge at a Class III plant. How does the restricted certificate affect that decision?",
        choices: ["It permits direct charge for one renewal cycle.", "It permits direct charge during daytime shifts.", "It permits direct charge if full Grade II stays active.", "The supervisor still needs full Grade III or higher."],
        correct: 3,
        explanation: "NWEA offers restricted status at higher treatment grades as an intermediate step. It does not authorize direct responsible charge at that grade. The operator’s full Grade II remains a separate credential.",
      },
    ],
  },
  "wpi-class4-wastewater": {
    scope: "Nevada requires full Grade IV for the supervisor of a Class IV wastewater plant. Practice decisions that affect several process units, from filtration through disinfection and water reuse.",
    advice: "For full Grade IV, document Grade III, 100 contact hours, four postsecondary courses in total and four years of operating experience with at least a year at Class IV. Confirm the exam edition and your records with NWEA.",
    sources: treatmentSources,
    notes: [
      { title: "Keep a reuse water balance", body: "When irrigation demand falls, subtract authorized outflows from production to find the daily storage gain. Use only the space below the operating limit. Allow time to arrange an approved alternative before reaching that limit." },
      { title: "Investigate a falling UV dose", body: "A solids breakthrough can reduce ultraviolet transmittance and shield organisms. Compare filter effluent turbidity, UV transmittance and lamp output against the validated operating range. Follow the permit response plan for off-specification water." },
    ],
    questions: [
      {
        topic: "Reclaimed water storage",
        prompt: "Irrigation demand drops after rain in southern Nevada. A plant sends 2.4 MGD to a reservoir and users take 1.6 MGD. The reservoir has 1.2 million gallons of usable space left. With no other flows, when will it reach its operating limit?",
        choices: ["12 hours", "18 hours", "24 hours", "36 hours"],
        correct: 3,
        explanation: "The net gain is 2.4 − 1.6 = 0.8 MGD. Divide 1.2 million gallons by 0.8 MGD to get 1.5 days, or 36 hours. Start the approved contingency plan early enough to avoid reaching the limit.",
      },
      {
        topic: "Disinfection barriers",
        prompt: "After a filter returns to service, turbidity rises and UV transmittance falls. Lamp output and flow remain steady. With the required protective actions underway, which check best tests whether this filter caused the change?",
        choices: ["Compare monthly energy use with the annual forecast.", "Compare each filter’s effluent trend with the restart time.", "Compare the number of UV lamps with the installed spare count.", "Compare irrigation demand with the previous week’s average."],
        correct: 1,
        explanation: "Individual filter trends can isolate a brief solids breakthrough that is harder to see in combined effluent. A coincident spike supports further checks of the filter’s return-to-service sequence.",
      },
      {
        topic: "Education records",
        prompt: "A Grade III operator has 100 accepted contact hours and the two accepted postsecondary courses used for Grade III. Under NWEA’s standard education table, how many more accepted postsecondary courses complete the Grade IV course requirement?",
        choices: ["Two courses", "One course", "Four courses", "Six courses"],
        correct: 0,
        explanation: "The Grade IV total is four postsecondary courses. The two already accepted leave two more. Logging additional operating time alone cannot establish this education component.",
      },
    ],
  },
  "wpi-class1-water-coll": {
    scope: "Nevada’s Grade 1 Collection System Operator credential is voluntary. Check your employer’s requirements. This plan covers gravity sewers and field records, separate from treatment plant certification.",
    advice: "For full Grade 1, check your diploma or equivalent, 50 wastewater contact hours and one year of full-time equivalent collection experience. NWEA lists a separate restricted pathway. Confirm the current exam edition before applying.",
    sources: collectionSources,
    notes: [
      { title: "Read a sewer inspection record", body: "Locate both manhole IDs on the map. Record where the camera started and which way it traveled. A distance alone can send a repair crew to the wrong end of the line." },
      { title: "Spot a runoff connection", body: "During a desert storm, runoff can enter a sanitary sewer through a low cover. From a safe observation point, record the asset ID, direction of flow and time. Follow the crew’s reporting procedure." },
    ],
    questions: [
      {
        topic: "Choosing the credential",
        prompt: "A Nevada utility asks a new sewer crew member to earn NWEA Collection Grade 1. Which application matches the request?",
        choices: ["Nevada treatment plant Grade I", "Water distribution Grade 1", "NWEA voluntary collection Grade 1", "NWEA industrial waste inspection Grade 1"],
        correct: 2,
        explanation: "NDEP identifies collection certification as a voluntary NWEA program. An employer can still require it for a position. Confirm the discipline and grade before selecting an application.",
      },
      {
        topic: "Camera distance",
        prompt: "A 420 ft sewer runs from upstream manhole A to downstream manhole B. A camera travels 115 ft upstream from B to a cracked joint. How far along the pipe is the crack from A?",
        choices: ["115 ft", "305 ft", "420 ft", "535 ft"],
        correct: 1,
        explanation: "The camera started at B. Subtract its travel from the reach length to reference the crack to A. The distance is 420 − 115 = 305 ft. Keep the direction in the inspection record.",
      },
      {
        topic: "Wet-weather observations",
        prompt: "A crew sees storm runoff pouring through open pick holes in a sanitary manhole cover. How should it classify this additional water?",
        choices: ["Groundwater infiltration", "Normal household flow", "Force main leakage", "Direct stormwater inflow"],
        correct: 3,
        explanation: "Runoff is entering directly through a surface opening. Infiltration typically comes through defects below ground. Recording the entry point lets the utility investigate a specific repair.",
      },
    ],
  },
  "wpi-class2-water-coll": {
    scope: "Nevada’s voluntary Collection Grade 2 credential builds on Grade 1. Practice reading lift station trends and narrowing down the cause of short pump cycles.",
    advice: "For full Grade 2, NWEA lists Grade 1, 100 cumulative contact hours and two years of full-time equivalent collection experience. Confirm your exam edition and document the range of duties you perform.",
    sources: collectionSources,
    notes: [
      { title: "Read a wet well between starts", body: "Compare the level trace with pump run status and discharge flow. A sudden rise each time the pump stops can mean water is draining back through the check valve." },
      { title: "Verify the short-cycle alert", body: "Count the starts in a representative period and express the result in starts per hour. Use the limit for that motor and control arrangement. Check whether the alarm counts one pump or the whole station." },
    ],
    questions: [
      {
        topic: "Duty records",
        prompt: "A crew member has operated a combination sewer truck for two years. Which record gives NWEA the best basis for assessing full Grade 2 experience?",
        choices: ["A verified record of time spent on each collection duty", "A vehicle history showing engine hours and service dates", "A map showing all treatment plants served by the district", "A maintenance schedule for the combination truck"],
        correct: 0,
        explanation: "NWEA evaluates hands-on work across relevant duties. A single activity such as operating a combination truck does not by itself establish full-time equivalent experience. Document only the work actually performed.",
      },
      {
        topic: "Start frequency",
        prompt: "At a Nevada lift station, pump A starts six times in 24 minutes. The rate stays constant for an hour. The site limit for A is 12 starts an hour. How does A compare with that limit?",
        choices: ["Six starts per hour below", "Exactly at the limit", "Three starts per hour above", "Twelve starts per hour above"],
        correct: 2,
        explanation: "The hourly rate is 6 × 60 ÷ 24 = 15 starts. Subtract the site limit of 12 to get three extra starts per hour. The limit applies to this pump in this scenario.",
      },
      {
        topic: "Flow reversal",
        prompt: "Immediately after pump A stops, a directional meter records reverse flow in its branch and the wet well level jumps. Pump B has no such pattern. Which component should the crew investigate first under its maintenance procedure?",
        choices: ["Pump B’s level switch", "Pump A’s discharge check valve", "The inlet flow meter", "The station’s rain gauge"],
        correct: 1,
        explanation: "A check valve should prevent return flow after shutdown. The branch meter localizes the reversal to A. The returning volume also helps explain why the next start comes early.",
      },
    ],
  },
  "wpi-class3-water-coll": {
    scope: "Nevada’s voluntary Collection Grade 3 program covers more advanced collection work. Use field observations and flow records to prioritize an investigation after snowmelt.",
    advice: "For full Grade 3, check Grade 2 status, 100 contact hours, two postsecondary courses and three years of full-time equivalent collection experience. Confirm accepted coursework and the exam edition with NWEA.",
    sources: collectionSources,
    notes: [
      { title: "Separate a quick peak from a long tail", body: "A rapid spike during rainfall can point to a direct connection. Elevated overnight flow for days after snowmelt can indicate groundwater infiltration. Compare upstream and downstream meters before selecting a reach for inspection." },
      { title: "Check the monitoring setup", body: "Synchronize the clocks and account for travel time between meters. Subtract known side flows before assigning a difference to leakage. Confirm the suspected source by field inspection." },
    ],
    questions: [
      {
        topic: "Meter balance",
        prompt: "Two synchronized meters bracket a sewer reach during steady overnight flow. The upstream meter reads 220 gpm and the downstream meter reads 365 gpm. A metered lateral contributes 90 gpm. With negligible storage change, what flow remains unexplained?",
        choices: ["235 gpm", "145 gpm", "90 gpm", "55 gpm"],
        correct: 3,
        explanation: "Subtract both known inputs from the output. The remaining flow is 365 − 220 − 90 = 55 gpm. Confirm meter accuracy and look for other connections before labeling it infiltration.",
      },
      {
        topic: "Snowmelt response",
        prompt: "After a thaw near the Sierra, a basin’s night flow stays high for a week. Groundwater is above the sewer crown. There was no sharp storm peak. Which investigation best tests for infiltration?",
        choices: ["Count roof drains at a site outside the basin.", "Review the annual power bill for the treatment plant.", "Inspect low-lying joints for seepage while groundwater is high.", "Inspect surface grates only after the ground dries."],
        correct: 2,
        explanation: "Water above the pipe can enter through cracks or leaking joints. A camera inspection under high groundwater conditions can reveal the active entry points. The flow trend alone cannot prove the source.",
      },
      {
        topic: "Qualifying experience",
        prompt: "A Nevada collection operator has never worked inside a Class III treatment plant. Which experience record matters for full NWEA Collection Grade 3 under the standard pathway?",
        choices: ["Grade 2 and three total full-time equivalent years in collection", "A year at a Class III treatment plant and two in drinking water", "Three years of plant laboratory work in place of collection duties", "A Class III treatment assignment in place of Grade 2 collection"],
        correct: 0,
        explanation: "The plant classification rule applies to the treatment program. NWEA’s voluntary Grade 3 pathway calls for Grade 2 and three total years of qualifying collection experience, alongside the education requirements.",
      },
    ],
  },
  "wpi-class4-water-coll": {
    scope: "Grade 4 is the highest voluntary NWEA collection grade in Nevada. Practice weighing service risk and planning work when a sewer must stay in operation.",
    advice: "For full Grade 4, document Grade 3, 100 contact hours, four postsecondary courses in total and four years of full-time equivalent collection experience. Ask NWEA to confirm your records and current exam edition.",
    sources: collectionSources,
    notes: [
      { title: "Rank the consequence of a failure", body: "Compare the likelihood of failure with what would happen at each site. A trunk sewer near a wash may justify attention before a more frequently blocked lateral if a release would reach sensitive waters." },
      { title: "Prove the bypass can carry the flow", body: "Check the pump curve at the actual discharge head and account for shared piping losses. Include standby capacity, alarm response and a tested contingency plan before taking a line out of service." },
    ],
    questions: [
      {
        topic: "Risk-based rehabilitation",
        prompt: "A Nevada district ranks projects by expected annual damage. A trunk near a wash has a 2% annual failure probability and $600,000 damage per failure. A lateral has 10% probability and $70,000 damage. Assuming one possible failure per site per year, which has the larger expected loss and by how much?",
        choices: ["The lateral by $5,000", "The trunk by $5,000", "The trunk by $12,000", "The lateral by $7,000"],
        correct: 1,
        explanation: "The trunk’s expected loss is 0.02 × $600,000 = $12,000. The lateral’s is 0.10 × $70,000 = $7,000. The difference is $5,000. Account separately for safety and environmental consequences that the estimates omit.",
      },
      {
        topic: "Bypass performance",
        prompt: "A temporary bypass needs 1,400 gpm. Two identical pumps each deliver 850 gpm alone. Together they discharge into one long hose. What gives the strongest evidence that the bypass can handle the expected flow?",
        choices: ["A parallel test at the design head using the bypass piping", "The combined nameplate flow under zero discharge head", "The average of two run times with one pump in service", "A comparison of engine ratings with the permanent station"],
        correct: 0,
        explanation: "The shared hose creates more friction at higher flow. A supervised test of the planned setup checks the actual operating point. Two separate 850 gpm tests cannot establish 1,700 gpm in parallel.",
      },
      {
        topic: "Credential boundaries",
        prompt: "A utility appoints an NWEA Collection Grade 4 operator to lead a sewer rehabilitation. It also has an opening for a treatment supervisor. What must it check before assigning that treatment role?",
        choices: ["Whether the sewer project uses the same service area", "Whether the collection credential has a full year left", "The plant class and the operator’s treatment grade", "The number of lift stations the operator has managed"],
        correct: 2,
        explanation: "NDEP ties treatment supervision to the treatment plant’s classification and the operator’s treatment grade. The voluntary collection credential establishes no treatment authority, even at Grade 4.",
      },
    ],
  },
};
