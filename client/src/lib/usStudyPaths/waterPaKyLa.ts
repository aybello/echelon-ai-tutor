import type { CoursePaths } from "./types";

const dep = {
  title: "Pennsylvania DEP · Handbook, Appendix A, pp. 52–54 and 59–60",
  url: "https://www.pa.gov/content/dam/copapwp-pagov/en/dep/documents/business/water/bureausafedrinkingwater/operatorcertification/operators/documents/391-2300-001.pdf",
};
const kentucky = {
  title: "Kentucky · 401 KAR 11:040, treatment certificates and scope",
  url: "https://apps.legislature.ky.gov/law/kar/titles/401/011/040/",
};
const louisiana = {
  title: "Louisiana · Administrative Code, Title 48, Part V, Chapter 73",
  url: "https://www.doa.la.gov/media/nddmoi1p/48v2.docx",
};

export default {
  "pa-water-treatment": [
    {
      id: "general",
      label: "Part I · General",
      source: dep,
      scope: "Work a river intake shift from the first storm signal through the handoff. These common skills apply across treatment plant sizes.",
      steps: [
        {
          module: "Pennsylvania certification rules",
          task: "Separate plant size from treatment technology.",
          example: "A drinking water plant serves an average of 5.0 MGD and peaks at 6.1 MGD. It uses coagulation, flocculation, clarification and granular media filtration. Which designations fit those facts?",
          solution: "The average is exactly the Class B upper boundary. The peak does not put it in A. Conventional Filtration is Subclassification 1. Check the remaining treatment processes separately for any other required exams.",
        },
        {
          module: "Source water and hydrology (Part I)",
          task: "Anticipate an intake change before it arrives.",
          example: "An upstream gauge records a storm surge at 06:40. Travel to the intake typically takes 80 to 110 minutes. Which period needs particular attention?",
          solution: "The estimated arrival window runs from 08:00 to 08:30. Begin checks before then and continue beyond it. Rainfall, flow and tributaries can change travel time. Track turbidity, color and upstream incident reports.",
        },
        {
          module: "Sampling and water analysis (Part I)",
          task: "Explain why two raw readings differ.",
          example: "The online monitor shows 8 NTU at 08:12. A bench sample drawn at 08:18 shows 19 NTU. Can this pair establish a calibration error?",
          solution: "The source may have changed in six minutes. Compare a fresh, correctly identified sample with the same point in the online trend, allowing for sample-line lag. Check instrument standards and method controls before deciding whether a reading is unreliable.",
        },
        {
          module: "Administrative duties and records (Part I)",
          task: "Leave a handoff that the next operator can act on.",
          example: "At 08:30 a repeat check confirms the rise. A supervisor wants another update in 20 minutes. What should the operator leave in the incident record?",
          solution: "Enter the source, collection and instrument times, results, verification, actions taken and who received the update. Assign the next check to a named role for 08:50. Preserve the earlier readings and any corrections.",
        },
      ],
    },
    {
      id: "conventional",
      label: "Part II · Subclassification 1",
      source: dep,
      scope: "Trace solids through conventional filtration. Check the separate examination requirements for any additional treatment technologies at your plant.",
      steps: [
        {
          module: "Coagulation and flocculation",
          task: "Select a representative jar result.",
          example: "During runoff the plant operates at pH 6.6. Jar A gives 0.8 NTU at pH 5.8. Jar B gives 1.1 NTU at pH 6.6. Which is more useful for predicting results at the current pH?",
          solution: "Jar B better represents the stated pH. Jar A changed the chemistry as well as the result. Compare doses at the controlled plant pH and current water temperature before recommending a trial.",
        },
        {
          module: "Sedimentation and clarification",
          task: "Find the limiting basin in a fixed split.",
          example: "Two basins of 2,000 and 3,000 sq ft receive equal flows. The site limit is 700 gpd per sq ft. How much can both handle together without changing the split?",
          solution: "The smaller basin can accept 1.4 MGD and the larger 2.1 MGD. With a 50% split, 1.4 ÷ 0.50 = 2.8 MGD limits the plant. Adding the two capacities would overload the smaller basin.",
        },
        {
          module: "Granular-media filtration",
          task: "Check the wash plan against the beds still operating.",
          example: "Four 220 sq ft filters share 1,980 gpm. During backwash only three filters will carry the flow. The plant limit is 2.8 gpm per sq ft. What reduction is needed?",
          solution: "The three active beds have 660 sq ft. They can carry 660 × 2.8 = 1,848 gpm at the site limit. Arrange a reduction of at least 132 gpm before washing and check loading and individual effluent as flow changes.",
        },
      ],
    },
  ],
  "ky-water-treatment-groundwater": [
    {
      id: "ib-d",
      label: "Class IB-D",
      source: kentucky,
      scope: "Follow a small Kentucky well system through a wet-weather round and a storage check.",
      steps: [
        {
          module: "Kentucky certification rules",
          task: "Identify the credential combination.",
          example: "A plant rated at 38,000 gallons per day uses groundwater outside direct surface influence and simple disinfection. A candidate holds only a distribution certificate. Who can cover both duties?",
          solution: "This is a Class IB-D example. Check for the active combination certificate or the required separate treatment and distribution certificates. The distribution certificate alone leaves treatment uncovered.",
        },
        {
          module: "Well systems and appurtenances",
          task: "Trace a potential route into the well.",
          example: "After heavy rain, the pad drains away from the well but water stands around a cracked electrical conduit seal. What should the operator flag?",
          solution: "Good grading cannot protect a breached penetration. Record the damaged seal and water level, alert the responsible operator and follow the source protection and sampling procedure before relying on the well.",
        },
        {
          module: "Storage",
          task: "Distinguish usable storage from tank capacity.",
          example: "A tank holds 58,000 gallons. Operations must retain a 22,000 gallon reserve. At 120 gpm demand with no inlet flow, when is the reserve reached?",
          solution: "Only 36,000 gallons are available. Divide by 120 gpm to get 300 minutes, or five hours. Arrange backup sooner and monitor pressure because actual demand can rise.",
        },
      ],
    },
    {
      id: "iib-d",
      label: "Class IIB-D",
      source: kentucky,
      scope: "Investigate falling well yield, prove the chemical dose and protect the distribution sample schedule.",
      steps: [
        {
          module: "Well systems and appurtenances",
          task: "Compare well performance at equal run times.",
          example: "A well used to produce 180 gpm at 12 feet of drawdown. It now delivers 168 gpm at 14 feet. What changed?",
          solution: "Specific capacity fell from 180 ÷ 12 = 15 to 168 ÷ 14 = 12 gpm per foot, a 20% loss. Verify level and flow measurements and investigate well and aquifer conditions before blaming the pump.",
        },
        {
          module: "Disinfection",
          task: "Estimate a falling residual with a fixed feed.",
          example: "At a stable sampling point the applied dose is 2.1 mg/L. Total residual falls from 1.0 to 0.6 mg/L with unchanged contact time. How has demand changed?",
          solution: "Demand rose from 1.1 to 1.5 mg/L. Verify the instruments, actual pump output and source water. Measure free chlorine separately when assessing disinfection.",
        },
        {
          module: "Bacteriological sampling",
          task: "Schedule repeat sampling after a positive result.",
          example: "At 14:15 Tuesday the lab reports a valid routine total coliform positive. No state extension applies. What deadline should appear in the handoff?",
          solution: "Collect at least three repeats for this positive by 14:15 Wednesday under the federal rule. Use the approved siting plan, check the E. coli result and assess separate Ground Water Rule duties immediately.",
        },
      ],
    },
    {
      id: "iiib",
      label: "Class IIIB",
      source: kentucky,
      scope: "Assess a pressure filtration plant during an outage and decide what production the remaining equipment can sustain.",
      steps: [
        {
          module: "Kentucky certification rules",
          task: "Classify the plant before assessing coverage.",
          example: "A 1.2 MGD design uses non-influenced groundwater and closed pressure filters. Daily production is 0.43 MGD. Does low output place the plant in IIB-D?",
          solution: "Use design capacity. At 1.2 MGD the plant falls in Class III. The source and non-gravity process place it in Subclass B. Check the direct charge assignment against Class IIIB requirements.",
        },
        {
          module: "Specialized treatment",
          task: "Locate a manganese removal failure.",
          example: "Total manganese at a pressure filter outlet is 0.31 mg/L. The dissolved result from the same sample is 0.03 mg/L. Which step deserves first attention?",
          solution: "About 0.28 mg/L is particulate. Verify sample preparation, then check bed loading, differential pressure, wash performance and particle capture. Extra oxidant alone would not address particle escape.",
        },
        {
          module: "Pumps",
          task: "Check available pump power at the proposed duty.",
          example: "A pump must deliver 660 gpm at 108 ft total dynamic head. Efficiency at this duty is 72%. A spare motor is rated 20 hp. Is that enough shaft output?",
          solution: "Water horsepower is 660 × 108 ÷ 3,960 = 18 hp. The pump requires 18 ÷ 0.72 = 25 hp at the shaft. The spare is undersized. Verify the actual curve and obtain a qualified equipment review before substitution.",
        },
      ],
    },
  ],
  "ky-water-treatment-surface": [
    {
      id: "ia-d",
      label: "Class IA-D",
      source: kentucky,
      scope: "Start a small surface plant round with the raw water and follow one change through settling.",
      steps: [
        {
          module: "Water sources",
          task: "Estimate the arrival of a tributary plume.",
          example: "A runoff plume is reported 1.8 miles upstream at 09:10. The estimated travel speed is 0.6 mile per hour. When might the intake first see the change?",
          solution: "Travel time at that speed is 1.8 ÷ 0.6 = 3 hours, pointing to 12:10. Begin checks earlier because flow can change and the leading edge may move faster.",
        },
        {
          module: "Coagulation",
          task: "Set up a fair dose comparison.",
          example: "Three jars receive fresh intake water. Jar 1 mixes twice as long as jars 2 and 3, which differ only by alum dose. Which pair isolates the effect of dose?",
          solution: "Use jars 2 and 3. Rerun jar 1 on the same schedule before including it. Compare pH, floc and settled turbidity under conditions representative of the plant.",
        },
        {
          module: "Sedimentation",
          task: "Decide where to look when floc reaches one launder.",
          example: "The inlet floc looks even. One end of a clarifier weir carries 3.4 NTU water and the other 0.9 NTU. What deserves attention before a plant-wide dose change?",
          solution: "Confirm the paired readings and check crest elevations, local flow and sludge accumulation. An uneven weir can concentrate discharge at one end. Monitor the downstream filters while investigating.",
        },
      ],
    },
    {
      id: "iia",
      label: "Class IIA",
      source: kentucky,
      scope: "Evaluate a Kentucky treatment shift through a change of source and a filter wash.",
      steps: [
        {
          module: "Kentucky certification rules",
          task: "Route groundwater to the proper subclass.",
          example: "A plant rated at 270,000 gallons per day replaces pressure filtration with gravity filtration. The raw groundwater is outside direct surface influence. Which treatment scope now applies?",
          solution: "Gravity filtration places this groundwater example in Subclass A. The design flow falls in Class II, giving IIA. Verify authorization for the process change and qualified coverage before operation.",
        },
        {
          module: "Filtration",
          task: "Predict the loading change during a wash.",
          example: "Three 45 sq ft filters handle 180 gpm. The site maximum is 1.8 gpm per sq ft. Can the plant maintain output with one filter washing?",
          solution: "The two active filters offer 90 sq ft. At 180 gpm loading becomes 2.0 gpm per sq ft, above the site limit. Keep flow at or below 162 gpm under these assumptions and watch individual effluent quality.",
        },
        {
          module: "Disinfection",
          task: "Check contact at the reduced flow.",
          example: "At 160 gpm, a basin holds 8,000 gal and its approved baffling factor is 0.6. The free residual at the outlet is 1.1 mg/L. What CT is achieved?",
          solution: "The theoretical 50 minutes becomes 30 effective minutes. Multiplying by 1.1 yields 33 mg·min/L. Compare with the applicable requirement at the measured temperature, pH and target organism.",
        },
      ],
    },
    {
      id: "iiia",
      label: "Class IIIA",
      source: kentucky,
      scope: "Lead the response to a reservoir turnover and evaluate two downstream chemical controls.",
      steps: [
        {
          module: "Iron and manganese",
          task: "Use a depth profile to explain a change.",
          example: "After strong winds the intake temperature approaches the bottom temperature. Dissolved manganese rises at the intake from 0.01 to 0.12 mg/L. Why check oxygen at several depths?",
          solution: "Low oxygen at depth can favor release of soluble manganese from sediments. Mixing can transport it to the intake. Profile oxygen, temperature and dissolved manganese together before considering an approved intake change.",
        },
        {
          module: "Fluoridation",
          task: "Check the basis of a fluoride feed calculation.",
          example: "At 1.5 MGD a new source contributes 0.32 mg/L fluoride. The site target is 0.70 mg/L. With no loss, how much fluoride ion must come from the feed?",
          solution: "The increment is 0.38 mg/L. The daily fluoride mass is 1.5 × 0.38 × 8.34 ≈ 4.75 lb. Convert separately using the actual fluoride content of the product and verify the finished result.",
        },
        {
          module: "Stabilization",
          task: "Evaluate a proposed source blend for corrosion control.",
          example: "Chloride rises from 24 to 48 mg/L and sulfate falls from 40 to 30 mg/L. The pH stays stable. Which change belongs in the review?",
          solution: "The chloride-to-sulfate mass ratio rises from 0.60 to 1.60. That can matter at lead and copper connections. Review alkalinity, inhibitor performance, tap data and required approvals before changing the source blend.",
        },
      ],
    },
  ],
  "la-water-treatment": [
    {
      id: "class-1",
      label: "Class 1",
      source: louisiana,
      scope: "Identify the work category, verify a laboratory result and secure a chemical receiving area.",
      steps: [
        {
          module: "Louisiana operator certification rules",
          task: "Determine whether a small plant needs treatment coverage.",
          example: "A Louisiana utility serving 840 people draws river water, coagulates and filters it. Would a Water Production certificate alone cover the treatment work?",
          solution: "Surface water requires treatment coverage. This population is in Class 1. Check the Class 1 Water Treatment credential separately from production, distribution and the Law and Rules application requirement.",
        },
        {
          module: "Laboratory",
          task: "Resolve a suspicious duplicate.",
          example: "Duplicate pH tests agree at 7.8. A check buffer assigned pH 7.0 at the test temperature reads 7.5. The method permits only 0.1 deviation. Can the duplicates be accepted?",
          solution: "The check misses by 0.5. The duplicates show repeatability but could share a bias. Flag affected data, investigate the standard and meter, and follow the method for recalibration and retesting.",
        },
        {
          module: "Safety",
          task: "Reject a shared spill path.",
          example: "Two marked chemical bays have separate doors but drain to one sump. One receives hypochlorite and one an acidic cleaner. What is the concern?",
          solution: "A shared sump can bring incompatible spills together and release chlorine gas. Stop the proposed staging arrangement and arrange approved separate containment. Keep exits and emergency access clear.",
        },
      ],
    },
    {
      id: "class-2",
      label: "Class 2",
      source: louisiana,
      scope: "Follow a source-water change through a chemical feed check and a filter restart.",
      steps: [
        {
          module: "Source water and water quality",
          task: "Estimate a salt pulse in a blended intake.",
          example: "A plant mixes 300 gpm of river water containing 110 mg/L chloride with 100 gpm containing 30 mg/L. What concentration is expected before treatment?",
          solution: "The flow-weighted concentration is (300 × 110 + 100 × 30) ÷ 400 = 90 mg/L. The simple average of 70 ignores the heavier contribution of the river. Confirm with a representative sample.",
        },
        {
          module: "Chemical feed and process control",
          task: "Explain a feed discrepancy at unchanged flow.",
          example: "The controller expects 2.0 lb active chemical per gallon. The delivered product has 1.6 lb per gallon. Both the old setting and current drawdown are 5 gal/hr. How much is missing?",
          solution: "The design feed was 10 lb/hr. The new product supplies 8 lb/hr, a shortfall of 2 lb/hr or 20%. Verify the lot, product basis and controller setup before an approved adjustment.",
        },
        {
          module: "Filtration",
          task: "Check the restart criterion against a trend.",
          example: "The local startup plan requires three consecutive readings below 0.15 NTU before service. The last four are 0.12, 0.17, 0.13 and 0.11. Has the filter qualified?",
          solution: "The 0.17 reading broke the sequence. Only the last two qualify. Continue the approved startup controls and verify the next reading and all other release conditions.",
        },
      ],
    },
    {
      id: "class-3",
      label: "Class 3",
      source: louisiana,
      scope: "Investigate solids carryover and check the disinfection consequence before escalating the event.",
      steps: [
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Quantify a basin imbalance.",
          example: "Two identical settling basins receive 60% and 40% of 1.8 MGD. Each has 1,500 sq ft of surface. The site limit is 650 gpd per sq ft. What does the plant average hide?",
          solution: "The average is 600, but actual rates are 720 and 480 gpd per sq ft. One basin exceeds the site limit. Check flow measurement and the splitter before evaluating a controlled rebalance.",
        },
        {
          module: "Disinfection and CT",
          task: "Interpret consecutive disinfection segments.",
          example: "For the same target, one segment achieves CT 18 against a requirement of 30. A second achieves 15 against 50. The approved method sums the ratios. Is the target met?",
          solution: "The credits are 18 ÷ 30 = 0.60 and 15 ÷ 50 = 0.30. Together they supply 0.90 of the target. Escalate the shortfall and follow the approved response and reporting procedures.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Keep evidence for the response.",
          example: "A valid combined turbidity result exceeded the applicable absolute treatment limit. A second reading is normal. What record supports the required follow-up?",
          solution: "Keep both results with times, flow, instrument checks, individual filter records, corrective actions and notifications. The later reading cannot erase a valid exceedance. Escalate immediately under the applicable reporting and public notice procedures.",
        },
      ],
    },
    {
      id: "class-4",
      label: "Class 4",
      source: louisiana,
      scope: "Review qualification evidence and challenge the operating assumptions in an expansion proposal.",
      steps: [
        {
          module: "Louisiana operator certification rules",
          task: "Audit the education and experience split.",
          example: "A Class 4 candidate with a diploma presents seven qualifying education points and one qualifying experience point. Does the mix satisfy the eight-point requirement?",
          solution: "At most 75% of eight, or six points, may come from education alone. Only seven points count in this mix. At least one further qualifying experience point is needed, subject to LDH verification.",
        },
        {
          module: "Corrosion control, fluoridation and softening",
          task: "Determine the allowable bypass fraction.",
          example: "A proposed softening train supplies 60 mg/L hardness. An approved bypass stream has 240 mg/L. Both are expressed as CaCO3. The project target is 105 mg/L at 4 MGD. What flow split gives that value?",
          solution: "The bypass share is (105 − 60) ÷ (240 − 60) = 0.25. Supply 1 MGD from the bypass and 3 MGD from the train. Check stabilization and all other water quality and treatment requirements independently.",
        },
        {
          module: "Iron, manganese and specialized treatment",
          task: "Assess a membrane pilot under changing salinity.",
          example: "Feed and permeate conductivities change from 1,000 and 30 to 1,500 and 45 µS/cm at a common reference temperature. Does the rise alone prove poorer rejection?",
          solution: "The approximate conductivity rejection is 1 − 30/1,000 = 97% initially and 1 − 45/1,500 = 97% later. Check product quality separately and review ion-specific results, recovery and operating conditions before diagnosing membrane damage.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
