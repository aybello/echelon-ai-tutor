import type { CoursePaths } from "./types";

const minnesota = {
  title: "Minnesota Revisor · Chapter 9400",
  url: "https://www.revisor.mn.gov/rules/9400/full",
};
const kansas = {
  title: "Kansas KDHE · Operator certification and study guides",
  url: "https://www.kdhe.ks.gov/638/Water-Wastewater-Operator-Certification",
};
const wpi = {
  title: "Water Professionals International · 2025 Need-to-Know Criteria",
  url: "https://gowpi.org/services/2025-need-to-know-criteria/",
};

export default {
  "mn-water-supply": [
    {
      id: "class-e",
      label: "Class E · Protect a small well",
      source: minnesota,
      scope: "Follow one untreated groundwater system through a proposed change, spring recharge and routine monitoring. Confirm eligibility and classification with MDH.",
      steps: [
        {
          module: "Minnesota waterworks operator certification rules",
          task: "Identify when the small groundwater exception ends.",
          example: "A groundwater system serving 480 people has a taste filter at one tap. It is not used for federal compliance. The owner proposes a central chlorine feed. Can the crew plan on keeping Class E?",
          solution: "The original arrangement can qualify for E. Central chlorination falls outside the limited device exception. Ask MDH to evaluate the new rating and staffing before startup. A population below 500 by itself cannot settle the question.",
        },
        {
          module: "Source water and water quality",
          task: "Investigate a change after thaw.",
          example: "A well is normally clear. After rapid snowmelt the first draw looks cloudy. A second sample taken after clearing the sample line is still cloudy. Where should the investigation go next?",
          solution: "Escalate a possible source change. Check the cap, drainage, flooding and nearby work from a safe location. Compare a representative raw sample with the historical record and follow the source protection plan. Appearance cannot establish safety.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Plan repeats from the time of notice.",
          example: "At 10 a.m. Thursday a routine tap sample is reported total coliform positive and E. coli negative. The system has multiple service connections and no extension. What work is due by Friday morning?",
          solution: "Collect at least three repeats on the same day as one another by 10 a.m. Friday under the approved siting plan. Promptly check triggered groundwater sampling obligations too. Do not count a single well sample toward both duties without the required approvals.",
        },
      ],
    },
    {
      id: "class-d",
      label: "Class D · Well and pressure zone",
      source: minnesota,
      scope: "Practice the daily checks for a chlorinated groundwater supply, from its classification through distribution pressure and demand.",
      steps: [
        {
          module: "Minnesota waterworks operator certification rules",
          task: "Build the system rating from the site inventory.",
          example: "One well serves 750 people. Chlorination is the only process and distribution storage totals 40,000 gallons. Which band applies?",
          solution: "Add 5 for groundwater, 5 for chlorination, 2 for one well, 2 for storage and 2 for population. The 16-point total is in D. Both the service population and central treatment put the system outside E.",
        },
        {
          module: "Distribution components, mains and storage",
          task: "Separate static pressure from demand effects.",
          example: "A vented tank surface is 139 feet above a service. During evening use the service reads 48 psi. How much pressure is lost compared with the no-flow estimate?",
          solution: "At rest 139 ÷ 2.31 gives about 60.2 psi. The difference is about 12.2 psi. Confirm the actual tank level and concurrent flow before investigating restrictions or an unexpected draw.",
        },
        {
          module: "Disinfection and CT",
          task: "Reconcile free and total readings.",
          example: "Water with no incoming residual receives 2.1 mg/L of chlorine. Matched outlet samples give 1.3 mg/L total and 1.0 mg/L free. What does a demand entry of 1.1 mg/L overlook?",
          solution: "The combined fraction is 1.3 − 1.0 = 0.3 mg/L. That chlorine remains in the water. Demand over this interval is 2.1 − 1.3 = 0.8 mg/L. Record the sample point and contact time.",
        },
      ],
    },
    {
      id: "class-c",
      label: "Class C · Iron removal and feed",
      source: minnesota,
      scope: "Use a groundwater plant upgrade to connect system points, oxidation performance and chemical delivery.",
      steps: [
        {
          module: "Minnesota waterworks operator certification rules",
          task: "Check the effect of adding treatment.",
          example: "A groundwater system stands at 23 points. The upgrade adds chemical oxidation and filtration outside a softening process. No existing point allowance covers either process. Where does the rating fall?",
          solution: "Chemical oxidation adds 2 points and the filter adds 10. A total of 35 falls in the Class C band. Confirm reclassification and responsible coverage with MDH before relying on the old schedule.",
        },
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Locate remaining iron.",
          example: "Total iron in the plant filter effluent increases from 0.08 to 0.32 mg/L while dissolved iron stays at 0.04 mg/L. The increase occurs late in each run. Should the crew focus first on the oxidation dose?",
          solution: "The particulate fraction rose from 0.04 to 0.28 mg/L. Review the filter loading, run endpoint and wash effectiveness first. Compare samples before and after the bed and follow the filter response procedure.",
        },
        {
          module: "Chemical feed and process control",
          task: "Check a metering pump against its display.",
          example: "A calibrated column drops 0.35 gallon in seven minutes at normal pressure. The display shows 4 gal/hr. What does the check suggest?",
          solution: "The measured withdrawal is 0.35 × 60 ÷ 7 = 3 gal/hr, 25% below the display. Inspect for gas, leakage and return flow under the safe procedure. Verify delivery and process response before relying on the displayed rate.",
        },
      ],
    },
    {
      id: "class-b",
      label: "Class B · Surface water upsets",
      source: minnesota,
      scope: "Work through a loss of settling capacity, a reduced clearwell level and supporting operator coverage.",
      steps: [
        {
          module: "Coagulation, flocculation, sedimentation and filtration",
          task: "Assess a clarifier outage before moving the flow.",
          example: "Two identical basins each provide 2,000 square feet. Daily plant flow is 2.8 million gallons. One basin is due for repair. What flow through the other would preserve its current surface loading?",
          solution: "Current loading is 2,800,000 ÷ 4,000 = 700 gal/day per square foot. One basin at that rate treats 1.4 MGD. Verify demand, storage and the approved operating envelope before taking the first unit out.",
        },
        {
          module: "Disinfection and CT",
          task: "Find the disinfection margin during the outage.",
          example: "A clearwell has 72,000 gallons in service at 1,500 gpm. Its approved factor is 0.50 and free outlet residual is 1.1 mg/L. The applicable CT target is 30 mg·min/L. Is it met?",
          solution: "Nominal time is 48 minutes and effective time is 24. Achieved CT is 26.4 mg·min/L, or 88% of target. Initiate the disinfection shortfall response promptly, assess affected water and document controls and notifications.",
        },
        {
          module: "Minnesota waterworks operator certification rules",
          task: "Match temporary coverage to the system.",
          example: "The Class B responsible operator is unavailable. The proposed backup has 15 years in operations and a Class C certificate. An available Class A operator is also on staff. How should coverage be arranged?",
          solution: "Assign appropriately qualified coverage at B or above, such as the Class A operator. Check daily on-site responsibility and timely availability separately. Long service with C cannot substitute for B in this assignment.",
        },
      ],
    },
    {
      id: "class-a",
      label: "Class A · Supervise changing conditions",
      source: minnesota,
      scope: "Combine management eligibility, a changing operating envelope and the decision to release equipment for service.",
      steps: [
        {
          module: "Minnesota waterworks operator certification rules",
          task: "Check the management component.",
          example: "A qualified engineering graduate has four years operating Class A systems, 18 months in management and two years holding Class B. What remains on this Class A route?",
          solution: "The degree route still requires at least two years as part of management. The stated record is six months short. Document qualifying duties and dates for review alongside evidence of operating time and prior certification.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Set expectations for parallel pumping.",
          example: "One pump previously delivered 1,050 gpm. With a second identical pump online, each now delivers 870 gpm. Does a station total below 2,100 gpm prove pump wear?",
          solution: "The pair supplies 1,740 gpm. Added shared-main friction raises the operating head. Compare verified head and flow with the combined parallel curve and system curve before attributing the difference to wear.",
        },
        {
          module: "Safety",
          task: "Resolve a maintenance handoff.",
          example: "A contractor finished electrical work on a booster. A crew still needs to open a flange on the common discharge and the header remains pressurized. What must the supervisor verify?",
          solution: "Keep the work stopped until the authorized group procedure accounts for every crew and energy source. Verify appropriate hydraulic isolation, relief of stored pressure, prevention of reaccumulation and personal protection before opening the line.",
        },
      ],
    },
  ],
  "ks-water-supply": [
    {
      id: "small",
      label: "Small System · Distribution and well rounds",
      source: kansas,
      scope: "Compare distribution-only service with a chlorinated well serving up to 500 people. Practice coverage, pressure protection and sampling.",
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Classify the actual operations.",
          example: "A rural district resells finished water through its distribution system to 2,200 people. A neighboring district chlorinates a well serving 450. Can both be Small System?",
          solution: "Yes, given these facts. The distribution-only row has no population ceiling. Groundwater chlorination alone qualifies below 501. Review either district with KDHE if it adds treatment.",
        },
        {
          module: "Cross-connection control",
          task: "Protect temporary water service.",
          example: "During a line repair a contractor wants to keep a chemical tank topped up with a submerged drinking-water hose. The main may lose pressure. What arrangement should be checked?",
          solution: "Eliminate the submerged connection. Use an approved supply arrangement with the required unobstructed air gap above the flood-level rim. Check the temporary connection and restore protection before use.",
        },
        {
          module: "Laboratory",
          task: "Handle a failed sample transfer.",
          example: "The routine bacteriological bottle leaks during transport. The carrier suggests moving the remaining liquid to an unused drinking water bottle. Is the sample usable?",
          solution: "The original sample integrity is compromised. Contact the lab, document the loss and arrange prompt recollection in the approved bottle. Check monitoring deadlines with KDHE if the round may be missed.",
        },
      ],
    },
    {
      id: "class-i",
      label: "Class I · Chlorination and equipment",
      source: kansas,
      scope: "Review a groundwater supplier’s classification and verify changing demand against actual solution feed.",
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Interpret a revised population count.",
          example: "A system chlorinating groundwater alone grew from 490 to 720 people. Its operator holds Small System. What needs review?",
          solution: "The new count is in the 501–1,500 Class I row. Plan responsible charge with Class I or higher water certification under the ordinary table. Verify the classification and effective staffing requirements with KDHE.",
        },
        {
          module: "Disinfection and CT",
          task: "Assess whether a changed well increased demand.",
          example: "At a fixed 2.0 mg/L dose and no incoming chlorine, matched total residual falls from 1.3 to 0.9 mg/L after a switch. Contact time is unchanged. What changed?",
          solution: "The original demand was 0.7 mg/L. It is now 1.1 mg/L, an increase of 0.4 mg/L. Confirm flow, dose and test performance and use the approved residual response procedure.",
        },
        {
          module: "Chemical feed and process control",
          task: "Compare product assay with pump capacity.",
          example: "A feed system must supply 18 lb/day of available chlorine. The product provides 1.2 lb/gal at its current strength. The pump’s verified maximum is 0.55 gal/hr. Can it keep up?",
          solution: "The need is 18 ÷ 1.2 = 15 gal/day or 0.625 gal/hr continuously. The pump falls short even at full output. Escalate and arrange approved feed capacity before relying on the planned production rate.",
        },
      ],
    },
    {
      id: "class-ii",
      label: "Class II · Surface treatment checks",
      source: kansas,
      scope: "Plan operations for a small surface plant and check its jar trial and individual filter performance.",
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Use the surface treatment row.",
          example: "A plant treats river water for 900 people. The owner is comparing a nearby well system of the same size that uses chlorine alone. Can both use the same minimum class?",
          solution: "The surface plant falls in Class II through 2,500 people. A 900-person groundwater chlorination-only system is Class I. The process category must be established before using population.",
        },
        {
          module: "Coagulation, flocculation, sedimentation and filtration",
          task: "Check trial dose and settling.",
          example: "A 2 L jar gets 4 mL of stock at 12 mg/mL. A second jar gets 6 mL and settles more poorly. What dose did the first receive, on the raw volume basis, and what else matters?",
          solution: "The first jar receives 48 mg in 2 L, or 24 mg/L. The second gets 36 mg/L. Compare coagulation pH, alkalinity and equivalent mixing conditions before drawing a conclusion about a plant dose.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Retain the individual filter evidence.",
          example: "One filter has a verified upward trend after backwash. Other units and the combined result look normal. Which records must be preserved for the response?",
          solution: "Keep the individual trend, times, flows, wash and restart records, verification checks and corrective action. Follow the applicable filter limits and reporting instructions. A combined result can hide a deteriorating unit.",
        },
      ],
    },
    {
      id: "class-iii",
      label: "Class III · Softening and storage",
      source: kansas,
      scope: "Follow a groundwater softening train through a bypass change and a storage complaint. Reconcile the findings with the operating log.",
      steps: [
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Find the hardness blend.",
          example: "A softener produces 640 gpm at 45 mg/L as calcium carbonate. A bypass adds 160 gpm at 245 mg/L. What hardness reaches storage?",
          solution: "The bypass is 20% of flow. Multiply 45 by 0.8 and 245 by 0.2, then add to obtain 85 mg/L. Check each flow signal before interpreting higher blended hardness as resin breakthrough.",
        },
        {
          module: "Distribution components, mains and storage",
          task: "Estimate turnover from the tank record.",
          example: "A 600,000-gallon tank fills and draws through a daily level swing equivalent to 60,000 gallons. What does this suggest about an outlet residual decline?",
          solution: "Only 10% of stored volume cycles through the observed swing each day. Internal mixing and simultaneous through-flow matter too. Review residual profiles and verify available reserves before proposing a wider operating range.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Check a booster head measurement.",
          example: "Equal-height gauges on equal-size suction and discharge lines read 12 and 64 psi at 820 gpm. The original curve shows 121 feet at that flow. Does this support significant wear?",
          solution: "The pressure gain is 52 psi or 120.12 feet of water. That is close to the reference. Confirm gauge accuracy, speed and test conditions and investigate network losses before recommending an overhaul.",
        },
      ],
    },
    {
      id: "class-iv",
      label: "Class IV · Capacity and compliance",
      source: kansas,
      scope: "Make a staffing and plant capacity decision, then investigate a high byproduct result across several quarters.",
      steps: [
        {
          module: "Kansas operator certification rules",
          task: "Plan for a treatment expansion.",
          example: "A Kansas system chlorinates well water for 11,200 people and plans to install softening. Can the same Class III minimum be assumed after commissioning?",
          solution: "Groundwater chlorination alone falls within Class III for that population. Softening moves the system into treatment above 10,000, which is Class IV. Confirm the change and arrange qualified responsible coverage with KDHE.",
        },
        {
          module: "Coagulation, flocculation, sedimentation and filtration",
          task: "Find the limiting filter capacity.",
          example: "Three operating filters provide 420 square feet each. A planned plant rate is 3,150 gpm. The approved cap in this case is 2.2 gpm per square foot. What gap must the operating plan address?",
          solution: "Available area is 1,260 square feet. The cap allows 2,772 gpm, leaving a 378 gpm shortfall. Arrange approved capacity or reduced production before the outage and check contact time and storage as well.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Assess quarterly results by site.",
          example: "One TTHM site reports quarterly values of 70, 76, 88 and 94 micrograms per liter. A second site averages 52. Can the second site offset the first against an 80 microgram per liter limit?",
          solution: "The first site averages 328 ÷ 4 = 82 micrograms per liter. Locational averaging keeps each site separate. Escalate the exceedance and follow applicable KDHE reporting, notice and operational evaluation procedures.",
        },
      ],
    },
  ],
  "abc-water-treatment": [
    {
      id: "barriers",
      label: "Treatment barriers",
      source: wpi,
      scope: "Work from an intake warning through clarification and filter recovery. These practice cases share one Water Treatment bank across credentials.",
      steps: [
        {
          module: "Source water and water quality",
          task: "Respond to an upstream warning.",
          example: "A spill starts 12 miles above the intake. The estimated mean current speed is 3 miles per hour. Is the utility assured of four hours to decide?",
          solution: "Distance divided by mean speed gives four hours for bulk travel. The leading edge may arrive sooner. Begin the response plan immediately, verify release details and update intake protection as conditions change.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Locate a change in solids carryover.",
          example: "Two parallel basins receive similar floc. The first produces 2 mg/L at 3 MGD and the second 5 mg/L at 1 MGD. Which has greater solids concentration and which has greater daily mass?",
          solution: "The second has higher concentration. The first releases 3 × 2 × 8.34 = 50.04 lb/day against 41.7 lb/day from the second. Check hydraulic loading, local weirs and sludge conditions before assigning a cause.",
        },
        {
          module: "Filtration",
          task: "Review a restart decision.",
          example: "After a wash, filter head loss returns to normal but individual turbidity is above the plant’s return criterion. Can a low combined reading justify starting the unit?",
          solution: "Keep the unit out of finished service under the approved procedure. Verify the instrument, inspect the wash and restart trend and meet all return criteria. Head loss describes resistance and cannot clear water quality.",
        },
      ],
    },
    {
      id: "feed",
      label: "Chemical feed and contact",
      source: wpi,
      scope: "Track active mass, water chemistry and disinfection credit. Use the supplied values as practice assumptions and obtain plant targets from approved procedures.",
      steps: [
        {
          module: "Chemical feed and process control",
          task: "Convert a solution change to a feed setting.",
          example: "A process used 8 gal/hr of product at 1.5 active lb/gal. Replacement product supplies 1.2 active lb/gal. What continuous rate would preserve the active mass?",
          solution: "The process needs 8 × 1.5 = 12 active lb/hr. At 1.2 lb/gal the calculated rate is 10 gal/hr. Confirm product compatibility, verified operating range and actual delivery before using an adjusted setting.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Account for the natural fluoride contribution.",
          example: "A 2 MGD supply already has 0.35 mg/L fluoride. Its approved target in this example is 0.70 mg/L. How much fluoride must be added if there is no removal?",
          solution: "The increment is 0.35 mg/L. Multiplying by 2 and 8.34 gives 5.838 lb/day as fluoride. Product mass depends on assay and compound. Verify natural concentrations, flows and controls before use.",
        },
        {
          module: "Disinfection and CT",
          task: "Calculate series segment credit.",
          example: "For a common inactivation goal, consecutive segments have approved CT requirements of 40 and 60 mg·min/L. They achieve 18 and 30 respectively. What fraction of the target is achieved?",
          solution: "Compute 18 ÷ 40 + 30 ÷ 60 = 0.95. This is 95% of the goal. Apply the approved response to inadequate credit and assess affected water. Do not average the two required values.",
        },
      ],
    },
    {
      id: "monitoring",
      label: "Monitoring and incident response",
      source: wpi,
      scope: "Connect measurement quality, a public notification deadline and an equipment alarm. Confirm local rules with the certifying and drinking water authorities.",
      steps: [
        {
          module: "Laboratory",
          task: "Determine which check failed.",
          example: "Two duplicate readings are 0.38 and 0.39 mg/L, but a 0.50 mg/L check standard reads 0.40 mg/L. The accepted range is 0.48–0.52. Are the sample results ready?",
          solution: "The duplicates agree closely, but the independent standard failed. Flag affected results, investigate the instrument and reagents, restore acceptable performance and reassess samples under the method.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Act on an urgent US result.",
          example: "An E. coli-positive distribution repeat follows a total coliform-positive routine sample. The utility learns of the repeat at 4 p.m. Friday. Can it wait for the Monday office opening?",
          solution: "This is an E. coli MCL violation. Notify the State by the end of Friday unless the narrow after-hours exception in 40 CFR 141.861(a)(1)(i) applies. Start consultation with the primacy agency and issue Tier 1 public notice as soon as practical, no later than 4 p.m. Saturday. Follow any faster direction and continue required sampling and assessment.",
        },
        {
          module: "Safety",
          task: "Resolve conflicting safety indications.",
          example: "A fixed chlorine detector alarms while a portable monitor reads zero. The portable instrument failed its response check that morning. Is a brief inspection justified?",
          solution: "Keep clear and activate the emergency procedure. The portable result is unreliable and cannot clear the atmosphere. Warn others and leave assessment to appropriately trained and equipped responders using verified instruments.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
