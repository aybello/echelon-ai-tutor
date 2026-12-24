import type { CoursePaths } from "./types";

const waterSource = {
  title: "Illinois EPA · Drinking water operator certification FAQ, question 1",
  url: "https://epa.illinois.gov/topics/drinking-water/operator-certification/faqs.html",
};

const guide = "https://epa.illinois.gov/content/dam/soi/en/web/epa/topics/water-quality/wastewater-operator-certification/documents/wastewater-operator-certification-guide-11012024.pdf";
const municipalSource = {
  title: "Illinois EPA · Wastewater Operator Certification Guide, pages 15–16",
  url: guide + "#page=16",
};

export default {
  "il-water-supply": [
    {
      id: "class-d",
      label: "Class D",
      scope: "Follow a morning pressure complaint from storage to the customer. Class D covers pumping, storage and distribution within Illinois community water supply certification.",
      source: waterSource,
      steps: [
        {
          module: "Distribution components, mains and storage",
          task: "Find how much usable storage remains above the operating minimum.",
          example: "A rectangular tank is 50 ft by 40 ft. The level is 2 ft above the minimum. Demand exceeds the refill rate by 320 gpm. Use 7.48 gal per cubic foot.",
          solution: "The usable volume is 50 × 40 × 2 × 7.48 = 29,920 gal. At a net loss of 320 gpm, the tank reaches the minimum in 29,920 ÷ 320 = 93.5 minutes. Recheck the trend if demand changes.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Separate the effect of elevation from losses under flow.",
          example: "A low gauge reads 64 psi. A hydrant 69.3 ft higher reads 27 psi while water is flowing. Both are in one pressure zone. Use 2.31 ft per psi.",
          solution: "Elevation accounts for 69.3 ÷ 2.31 = 30 psi. With no other losses, expect 34 psi uphill. The additional 7 psi warrants comparing simultaneous static and flowing readings before blaming a valve.",
        },
        {
          module: "Cross-connection control",
          task: "Identify the route a contaminant could take during a pressure loss.",
          example: "At a garage on the hill, a hose connected to a potable tap is submerged in a wash tank. The main loses pressure during repairs.",
          solution: "If line pressure drops below atmospheric pressure, the submerged hose can draw wash water back by backsiphonage. Prevent use, report the potential exposure and have the connection corrected under the utility’s backflow program.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Build a record the next operator can use to assess the incident.",
          example: "A logger shows a low reading at 08:12. A garage reports discolored water at 08:26. A field check at 08:40 shows normal pressure.",
          solution: "Record all three times, locations, readings and instrument sources. Flag the possible cross-connection and document notifications. The last check cannot establish when pressure recovered or whether water quality was affected.",
        },
      ],
    },
    {
      id: "class-c",
      label: "Class C",
      scope: "Check a chemical-feed-only supply after a well changes flow. Work from the required active dose to field measurements and safe handling.",
      source: waterSource,
      steps: [
        {
          module: "Chemical feed and process control",
          task: "Calculate active chemical demand before checking the feeder output.",
          example: "A well delivers 0.60 million gallons per day (MGD). The operating plan calls for 1.8 mg/L of available chlorine. Use 8.34 lb per million gallons per mg/L.",
          solution: "0.60 × 1.8 × 8.34 ≈ 9.01 lb/day of available chlorine. This is the active mass. Converting it to gallons of solution requires the product strength and density.",
        },
        {
          module: "Laboratory",
          task: "Decide which chlorine reading can support a process check.",
          example: "A sample at the outlet reads 0.45 mg/L immediately. The same bottle reads 0.20 mg/L after a drive back to the plant. Both results came from one field meter.",
          solution: "Residual can change during transport. Check meter quality controls and repeat promptly on a fresh sample at the same point. Keep the delayed reading identified separately instead of averaging it into the field result.",
        },
        {
          module: "Disinfection and CT",
          task: "Estimate demand over a specified contact interval.",
          example: "At steady flow the applied dose is verified at 1.80 mg/L. After 30 minutes the total chlorine residual is 0.45 mg/L. Source water contains no chlorine.",
          solution: "Demand over 30 minutes is 1.80 − 0.45 = 1.35 mg/L. Compare against results at the same contact time. Total residual alone cannot establish a free chlorine contact value.",
        },
        {
          module: "Safety",
          task: "Spot an unsafe chemical delivery before transfer begins.",
          example: "A driver arrives with sodium hypochlorite. The fill connection beside the acid tank has an unreadable label, and the receiving pipe disappears behind a wall.",
          solution: "Hold the transfer and verify the product, designated connection and receiving tank with the responsible operator. Acid contacting hypochlorite can release chlorine gas. Resolve the labeling issue before accepting the delivery.",
        },
      ],
    },
    {
      id: "class-b",
      label: "Class B",
      scope: "Work through aeration, nonmembrane filtration and ion exchange at a groundwater plant. Trace a performance change through each treatment stage.",
      source: waterSource,
      steps: [
        {
          module: "Source water and water quality",
          task: "Calculate the incoming iron load when a standby well starts.",
          example: "The station draws 300 gpm from a well at 0.4 mg/L iron and 600 gpm from one at 2.8 mg/L. The streams mix completely before aeration.",
          solution: "The mixed concentration is (300 × 0.4 + 600 × 2.8) ÷ 900 = 2.0 mg/L. At 900 gpm, daily volume is 900 × 1,440 = 1.296 million gallons. Iron load is 1.296 × 2.0 × 8.34 ≈ 21.6 lb/day.",
        },
        {
          module: "Coagulation, flocculation, sedimentation and filtration",
          task: "Check whether the remaining filters can handle backwash downtime.",
          example: "Three 150 sq ft gravity filters share 900 gpm after aeration. One is due for backwash. The plant operating limit is 2.8 gpm per sq ft.",
          solution: "With three online the rate is 900 ÷ 450 = 2.0. With two it rises to 900 ÷ 300 = 3.0 gpm per sq ft. Plan for at most 840 gpm through those two units under this limit.",
        },
        {
          module: "Corrosion control, fluoridation, iron and manganese, softening",
          task: "Distinguish a blending change from ion-exchange breakthrough.",
          example: "Softener effluent stays at 20 mg/L hardness as CaCO₃. Bypass water is 220 mg/L. The bypass fraction increases from 10% to 20% of total flow.",
          solution: "Initially, 0.90 × 20 + 0.10 × 220 = 40 mg/L. Afterward, 0.80 × 20 + 0.20 × 220 = 60 mg/L. The blend explains the increase even though softener performance stayed steady.",
        },
        {
          module: "Laboratory",
          task: "Check whether an apparent turbidity spike is a sampling artifact.",
          example: "A tap downstream of aeration gives a high reading in a vial full of tiny bubbles. The filter effluent instrument and adjacent taps show no change.",
          solution: "Air bubbles scatter light. Repeat using the approved sampling technique, a clean cell and a verified meter. Compare the repeat with the online record and retain the original observation in the log.",
        },
      ],
    },
    {
      id: "class-a",
      label: "Class A",
      scope: "Follow a storm through a conventional surface-water plant. This Class A example focuses on coagulation, clarification, filtration and disinfection. Review the state’s other Class A processes separately.",
      source: waterSource,
      steps: [
        {
          module: "Source water and water quality",
          task: "Choose raw-water measurements that explain a sudden clarification problem.",
          example: "Rain pushes intake turbidity from 12 to 85 NTU. Alkalinity falls, and small floc begins carrying over the settling basin weirs.",
          solution: "Compare raw pH, alkalinity, temperature and turbidity with the last stable run. Lower buffering can change coagulation pH. Use fresh storm water for jar tests before proposing a feed change.",
        },
        {
          module: "Coagulation, flocculation, sedimentation and filtration",
          task: "Read jar-test results against both treatment targets.",
          example: "At 15, 20 and 25 mg/L, settled turbidity is 4.2, 1.6 and 1.4 NTU. Final pH is 6.8, 6.5 and 6.1. This trial requires below 2 NTU and pH at least 6.4.",
          solution: "Only 20 mg/L meets both trial targets. The highest dose gives slightly clearer water but falls below the pH target. Check filter response during any authorized plant trial.",
        },
        {
          module: "Chemical feed and process control",
          task: "Turn an active dose into a daily product requirement.",
          example: "The trial dose is 20 mg/L on an active basis. Plant flow is 2.40 MGD and the supplied product is 40% active by weight. Use the 8.34 conversion factor.",
          solution: "Active mass is 2.40 × 20 × 8.34 = 400.32 lb/day. Divide by 0.40 to get 1,000.8 lb/day of product. Compare that mass with the calibrated feed capacity.",
        },
        {
          module: "Disinfection and CT",
          task: "Check available contact time at peak flow.",
          example: "A 120,000 gal clearwell passes 1,500 gpm. Validated effective contact time is 55% of nominal. Free chlorine at the outlet is 0.80 mg/L. The example requires CT of 40 mg·min/L.",
          solution: "Nominal time is 120,000 ÷ 1,500 = 80 minutes. Effective time is 44 minutes, giving CT = 0.80 × 44 = 35.2 mg·min/L. Escalate the 4.8 shortfall under the plant’s response plan.",
        },
      ],
    },
  ],
  "il-wastewater-treatment": [
    {
      id: "class-4",
      label: "Class 4",
      scope: "Start with lagoon operation and detention time. Follow a small municipal system through daily oxygen changes, discharge treatment and recordkeeping.",
      source: municipalSource,
      steps: [
        {
          module: "Lagoons and ponds",
          task: "Estimate the effect of taking a lagoon cell out of service.",
          example: "Two cells in series have usable volumes of 1.4 and 0.7 million gallons. Flow is steady at 70,000 gal/day. The smaller cell needs liner repairs.",
          solution: "With both cells, nominal detention is 2,100,000 ÷ 70,000 = 30 days. With just the larger cell, it is 20 days. Check the operating plan and discharge restrictions before changing the flow path.",
        },
        {
          module: "Laboratory",
          task: "Plan a dissolved oxygen check that can detect an overnight low.",
          example: "A lagoon reads 8 mg/L at 3 p.m., but the first shift reports odors at dawn. A second afternoon reading shows a similar value.",
          solution: "Algae produce oxygen in daylight while respiration continues overnight. Use a calibrated probe near dawn and in the afternoon at comparable locations and depths. Record temperature, weather and time with each reading.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Locate a residual loss without confusing two sampling points.",
          example: "The plant logs 0.7 mg/L total chlorine at the contact basin outlet and 0.04 mg/L after dechlorination. A trainee flags the lower value as evidence of failed disinfection.",
          solution: "The samples bracket a process designed to remove chlorine. Evaluate disinfection at the required point using contact conditions and applicable bacterial results. Compare the final residual with the discharge permit separately.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Convert a discharge concentration into a daily mass for the log.",
          example: "On a discharge day the total volume is 70,000 gal. A representative suspended solids result is 34 mg/L. Use 8.34 lb per million gallons per mg/L.",
          solution: "Convert the volume to 0.070 million gallons. The estimated mass is 0.070 × 34 × 8.34 ≈ 19.85 lb for the day. Check the permit for the required reporting units and averaging period.",
        },
      ],
    },
    {
      id: "class-3",
      label: "Class 3",
      scope: "Trace a fixed-film treatment train from the primary clarifier to the final sample. Practice intermediate calculations involving removal, recirculation and solids.",
      source: municipalSource,
      steps: [
        {
          module: "Preliminary and primary treatment",
          task: "Estimate how much organic load reaches the trickling filter.",
          example: "At a steady 0.45 MGD, representative five-day biochemical oxygen demand (BOD₅) is 180 mg/L before primary clarification and 120 mg/L after it.",
          solution: "Primary removal is (180 − 120) ÷ 180 × 100 ≈ 33.3%. The forward load reaching the filter is 0.45 × 120 × 8.34 ≈ 450 lb BOD₅/day, before counting any recycle load.",
        },
        {
          module: "Fixed-film: trickling filters and RBCs",
          task: "Include recycle water in the hydraulic loading rate.",
          example: "A 4,500 sq ft trickling filter receives 450,000 gal/day of primary effluent. A separate line returns 225,000 gal/day of clarified effluent to the distributor.",
          solution: "Total application is 675,000 gal/day. Divide by 4,500 to get 150 gal/day per sq ft. Using forward flow alone would give 100 and understate the actual hydraulic load.",
        },
        {
          module: "Laboratory",
          task: "Check a suspended solids result after visible biofilm sloughing.",
          example: "A technician filters 200 mL of secondary effluent. After drying to constant weight, the filter weighs 1.241 g compared with 1.234 g before use.",
          solution: "The retained mass is 0.007 g, or 7 mg. Divide by 0.200 L to obtain 35 mg/L suspended solids. Check sample identity and analytical quality controls before interpreting the result.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Separate temporary solids carryover from a change in incoming load.",
          example: "The primary effluent remains steady. Filter sloughing increases, the secondary blanket rises, and visible particles appear in the final channel.",
          solution: "Compare the timing of sloughing with sludge withdrawal records, blanket readings and final solids results. Detached film must settle downstream. Check secondary clarification and any permit response obligations before changing the distributor settings.",
        },
      ],
    },
    {
      id: "class-2",
      label: "Class 2",
      scope: "Build an activated-sludge operating picture from biomass, applied load and settleability. Then trace what leaves the process in the waste solids stream.",
      source: municipalSource,
      steps: [
        {
          module: "Activated sludge",
          task: "Calculate the food-to-microorganism ratio on a volatile solids basis.",
          example: "The basin holds 0.40 million gallons at 2,000 mg/L mixed liquor volatile suspended solids. Incoming BOD₅ is 150 mg/L at 0.80 MGD. Use 8.34 for both mass conversions.",
          solution: "Biomass is 0.40 × 2,000 × 8.34 = 6,672 lb. Applied BOD₅ is 0.80 × 150 × 8.34 = 1,000.8 lb/day. Divide to get 0.15 lb BOD₅ per lb of volatile solids per day.",
        },
        {
          module: "Laboratory",
          task: "Use the correct solids measurement for sludge volume index.",
          example: "A one-liter settleometer shows 280 mL after 30 minutes. Mixed liquor suspended solids are 2,800 mg/L, of which 2,000 mg/L are volatile.",
          solution: "Use total mixed liquor suspended solids, or 2.8 g/L. The sludge volume index is 280 mL/L ÷ 2.8 g/L = 100 mL/g. Using the volatile fraction would give a misleading 140 mL/g.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Predict how thickening changes the volume sent to solids handling.",
          example: "A thickener receives 12,000 gal/day at 0.8% solids and produces underflow at 3.2%. Assume equal densities and complete solids capture for this estimate.",
          solution: "The solids fraction increases fourfold. Underflow is 12,000 × 0.008 ÷ 0.032 = 3,000 gal/day. The remaining 9,000 gal/day leaves as overflow, which belongs in the plant flow balance.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Distinguish a change in mass discharged from a concentration trend.",
          example: "Final suspended solids rise from 10 to 15 mg/L as discharge falls from 0.80 to 0.50 MGD. Both results represent their respective 24-hour periods.",
          solution: "Daily mass changes from 0.80 × 10 × 8.34 = 66.72 lb to 0.50 × 15 × 8.34 = 62.55 lb. Report concentration and mass on their required bases. A falling load can still accompany a concentration problem.",
        },
      ],
    },
    {
      id: "class-1",
      label: "Class 1",
      scope: "Work through an advanced activated-sludge investigation. Reconcile solids age, internal returns and nitrogen performance across a municipal treatment plant.",
      source: municipalSource,
      steps: [
        {
          module: "Activated sludge",
          task: "Calculate solids retention time across the aeration basin and clarifier.",
          example: "The basin holds 0.80 million gallons at 3,000 mg/L suspended solids. The clarifier holds 1,668 lb. Waste flow is 0.030 MGD at 8,000 mg/L and effluent is 2.0 MGD at 10 mg/L.",
          solution: "Inventory is 0.80 × 3,000 × 8.34 + 1,668 = 21,684 lb. Daily losses are (0.030 × 8,000 + 2.0 × 10) × 8.34 = 2,168.4 lb. Retention is 10 days. Return sludge stays inside this boundary.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Quantify a dewatering return that runs during one shift.",
          example: "Dewatering returns 12,000 gallons of centrate at 400 mg/L ammonia as nitrogen over six hours each day. All of it enters the biological process.",
          solution: "The return adds 0.012 × 400 × 8.34 ≈ 40 lb of ammonia nitrogen each day. During the run it adds about 6.7 lb/hour, four times the 24-hour average. Compare the run schedule with aeration demand.",
        },
        {
          module: "Nutrient removal",
          task: "Distinguish conversion of ammonia from removal of total nitrogen.",
          example: "Across an aerobic stage at steady 2.0 MGD, ammonia nitrogen falls from 20 to 4 mg/L while nitrate nitrogen rises from 1 to 16 mg/L.",
          solution: "Ammonia nitrogen falls by 2.0 × 16 × 8.34 ≈ 267 lb/day. Nitrate nitrogen rises by about 250 lb/day. This supports nitrification. Establish net nitrogen removal with a full nitrogen balance, including other forms and return streams.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Calculate the daily mean concentration using the measured volumes.",
          example: "A plant discharges 0.8 million gallons at 6 mg/L ammonia nitrogen during the high-load period and 1.2 million gallons at 2 mg/L afterward. Each concentration represents its interval.",
          solution: "The flow-weighted mean is (0.8 × 6 + 1.2 × 2) ÷ 2.0 = 3.6 mg/L. The simple mean of 4 mg/L gives unequal volumes equal weight. Check permit sampling and averaging requirements before reporting.",
        },
      ],
    },
  ],
  "il-wastewater-collection": [
    {
      id: "collection-system-operator",
      label: "Collection System Operator",
      scope: "Illinois has one unnumbered collection credential. Certification is voluntary statewide, though a permit may require a certified operator. Trace a wet-weather alarm from safe assessment to shift handoff.",
      source: {
        title: "Illinois EPA · Wastewater Operator Certification Guide, pages 3 and 14–16",
        url: guide + "#page=14",
      },
      steps: [
        {
          module: "Safety and confined space",
          task: "Set a safe boundary for investigating a high-level alarm.",
          example: "After heavy rain, a lift station reports a failed level signal. The wet well is a permit-required confined space. A lone operator can see the float assembly below the hatch.",
          solution: "Keep clear of the opening and do not enter or reach inside. Secure the area, notify dispatch and use available remote indications. Any entry requires the authorized team, hazard controls and rescue arrangements under the entry program.",
        },
        {
          module: "Infiltration and inflow",
          task: "Estimate the wet-weather volume arriving above the normal flow.",
          example: "A verified upstream meter normally reads 180 gpm at this hour. During a storm it averages 480 gpm for 90 minutes and returns to normal shortly after rainfall stops.",
          solution: "Excess volume is (480 − 180) × 90 = 27,000 gal. The quick response suggests direct inflow. Compare upstream meters and rainfall timing to narrow the search before assigning a source.",
        },
        {
          module: "Lift stations and pumps",
          task: "Estimate pump delivery while the wet well continues to receive flow.",
          example: "Verified level data show a 2 ft drop in four minutes in a rectangular 10 ft by 8 ft wet well. One pump runs and inflow remains 480 gpm. Use 7.48 gal per cubic foot.",
          solution: "Net drawdown is 10 × 8 × 2 × 7.48 ÷ 4 = 299.2 gpm. The pump also carried incoming flow, so estimated delivery is 779.2 gpm. Compare with prior tests at similar discharge head.",
        },
        {
          module: "Administration, records and regulations",
          task: "Preserve what is known and identify the next reporting decision.",
          example: "The alarm cleared at 14:20. A resident reports wastewater at a nearby manhole, but the station trend cannot confirm an overflow or its duration.",
          solution: "Escalate the report immediately under the spill response plan. Log the caller’s observation separately from verified readings, dispatch actions and times. Check notification deadlines and document any volume estimate with its assumptions. Excess incoming flow is not a spill volume.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
