import type { CoursePaths } from "./types";

const colorado = {
  title: "Colorado · Regulation 100, sections 100.4 and 100.10.5",
  url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
};
const iowa = {
  title: "Iowa · 567 IAC Chapter 81, rules 81.4 and 81.5",
  url: "https://www.legis.iowa.gov/docs/iac/chapter/09-30-2026.567.81.pdf",
};
const missouri = {
  title: "Missouri DNR · Drinking water exam descriptions and 2027 crosswalk",
  url: "https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams",
};

export default {
  "co-water-treatment": [
    {
      id: "d",
      label: "Class D",
      source: colorado,
      scope: "Work a groundwater shift from startup to handoff. Compare the design flow and the actual pump readings.",
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Choose the right flow for the state table.",
          example: "A well plant feeds sodium hypochlorite as its only treatment. It is designed for 300 gpm but usually delivers 180 gpm. Which flow belongs in the table in section 100.4.2?",
          solution: "Use the 300 gpm design flow. In the column below 350 gpm, sodium hypochlorite falls in Class D. The usual flow helps with feed calculations. Confirm the facility’s assigned class with the state.",
        },
        {
          module: "Pumping and hydraulics",
          task: "Check the daily totalizer against run time.",
          example: "The well runs at 180 gpm for 7 hours and 20 minutes. The totalizer increases by 72,000 gallons. How large is the gap?",
          solution: "The run lasts 440 minutes, so expected output is 180 × 440 = 79,200 gallons. The recorded volume is 7,200 gallons lower. Check the meter units, actual flow trend and run log before assuming the pump lost capacity.",
        },
        {
          module: "Disinfection and CT",
          task: "Separate demand from the residual reading.",
          example: "The verified applied dose is 1.7 mg/L as chlorine. After the specified contact time the total chlorine residual is 0.6 mg/L. What should the log show for demand?",
          solution: "Demand is the difference, 1.7 − 0.6 = 1.1 mg/L. Record the sample point and elapsed time with the value. A demand calculation by itself does not show that the required contact time was achieved.",
        },
      ],
    },
    {
      id: "c",
      label: "Class C",
      source: colorado,
      scope: "Track a groundwater iron removal problem through a filter and its backwash cycle.",
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Check the boundary between flow columns.",
          example: "A groundwater plant uses granular media filtration with pre-chlorine feed for iron removal. Its design flow is exactly 350 gpm. Which row and column apply?",
          solution: "Use the pre-chlorine granular media row and the 350 to 1,400 gpm column. The table gives Class C. The column below 350 gpm excludes 350 itself. Check the other plant processes for a higher classification.",
        },
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Locate the problem before blaming the filter.",
          example: "Finished water leaves red stains after a well change. The lab finds elevated dissolved iron both before and after filtration. Filter head loss is typical. Where would you investigate first?",
          solution: "Check oxidation upstream. Compare pH, available oxidant and contact time with the previous well. Dissolved iron can pass through a particle filter. Verify sampling and compare total and dissolved iron before changing wash frequency.",
        },
        {
          module: "Filtration",
          task: "Estimate the water charged to a wash.",
          example: "One 80 ft² filter washes at 15 gpm per ft² for eight minutes, then sends 250 gpm to waste for four minutes. How much water goes to waste?",
          solution: "The wash uses 80 × 15 × 8 = 9,600 gallons. The following waste period adds 250 × 4 = 1,000 gallons. Record 10,600 gallons and confirm the filter met the restart criteria before placing it in service.",
        },
      ],
    },
    {
      id: "b",
      label: "Class B",
      source: colorado,
      scope: "Protect a small conventional plant when a snowmelt pulse changes raw water chemistry.",
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Identify which process controls the facility class.",
          example: "A 280 gpm design includes conventional granular media filtration with coagulant and a UV unit. The table lists B for the former and D for the latter. Does the final process determine the class?",
          solution: "Section 100.4.4 uses the highest treatment level present. The conventional filtration process sets the table result at B even though UV comes later. The Division can adjust the assigned classification for site conditions.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Reject an unsuitable jar test result.",
          example: "The plant’s trial pH band is 6.3 to 7.0. Alum at 16, 22 and 28 mg/L gives settled turbidity of 2.8, 1.0 and 0.9 NTU and pH of 6.8, 6.5 and 6.1. Which dose should be examined further?",
          solution: "The 28 mg/L jar falls below the trial pH band. Of the two remaining jars, 22 mg/L gives the clearer water. Repeat near that dose, verify alkalinity and evaluate filter performance before authorizing a feed change.",
        },
        {
          module: "Chemical feed and process control",
          task: "Check a dry-feed target at reduced flow.",
          example: "During a controlled trial, actual plant flow is 0.30 MGD and the dry alum dose is 22 mg/L. At steady operation, what hourly delivery would you expect? Use 8.34.",
          solution: "The target is 0.30 × 22 × 8.34 = 55.044 lb/day, or about 2.29 lb/hr. Compare measured delivery with this target at the actual flow. Design capacity would overstate the feed needed during the trial.",
        },
      ],
    },
    {
      id: "a",
      label: "Class A",
      source: colorado,
      scope: "Review a capacity expansion and decide whether the operating plan protects filtration and disinfection at peak flow.",
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Identify a design change requiring review.",
          example: "An existing 300 gpm conventional plant with coagulation and granular media filters proposes a design flow of 600 gpm. What changes in the classification table?",
          solution: "The conventional filtration row moves from B below 350 gpm to A in the middle flow column. Ask the Division to confirm the classification and review staffing before assuming the existing coverage will suffice.",
        },
        {
          module: "Filtration",
          task: "Test the proposed capacity with one filter offline.",
          example: "Three 90 ft² filters share 600 gpm. The plant plan limits each to 3.0 gpm per ft². Can two units carry design flow during a wash?",
          solution: "Two units provide 180 ft², so 600 ÷ 180 = 3.33 gpm per ft². The operating limit allows 540 gpm. Reduce filtered flow by at least 60 gpm or arrange an approved alternative before taking a unit out.",
        },
        {
          module: "Disinfection and CT",
          task: "Check a separate peak-flow limit.",
          example: "At 540 gpm the basin has 54,000 usable gallons. Its approved baffling factor is 0.4. The outlet residual is 0.9 mg/L. The required CT under these conditions is 42 mg·min/L. Is the target met?",
          solution: "Effective time is 54,000 ÷ 540 × 0.4 = 40 minutes. Actual CT is 0.9 × 40 = 36 mg·min/L, short by 6. Follow the plant’s response plan immediately. Meeting a filter loading limit does not establish disinfection performance.",
        },
      ],
    },
    {
      id: "s",
      label: "Class S Water",
      source: colorado,
      scope: "Check the small-system certificate boundary and work through storage and sampling decisions. These treatment lessons cover part of the hybrid subject.",
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Resolve a population boundary.",
          example: "A system serves exactly 3,300 people. Its treatment facility is D and its distribution system is 1. Does population rule out a Class S Water operator?",
          solution: "No. Section 100.10.5(d) includes 3,300 people. The class requirement also fits this example. At 3,301 people the population test would fail. Confirm the current classifications and service population before assigning responsibility.",
        },
        {
          module: "Pumping and hydraulics",
          task: "Reconcile tank level and demand.",
          example: "A well pumps 210 gpm for two hours. Usable storage increases by 8,400 gallons. With no other sources or losses, what average flow went to customers?",
          solution: "The well produced 210 × 120 = 25,200 gallons. Storage took 8,400, leaving 16,800 gallons for users. Divide by 120 minutes to get an average of 140 gpm.",
        },
        {
          module: "Laboratory",
          task: "Protect a compliance sample during transport.",
          example: "A routine federal coliform sample is collected Tuesday at 08:00. The lab expects delivery Wednesday at 13:00 and incubation at 15:00. Will this meet the 30-hour limit?",
          solution: "Incubation must begin by Wednesday at 14:00 under the stated limit. Delivery at 13:00 leaves only one hour. Arrange earlier processing or adjust the collection plan with the lab, observing any stricter local limit.",
        },
      ],
    },
    {
      id: "t",
      label: "Class T",
      source: colorado,
      scope: "Evaluate a transient noncommunity site with a well and non-gaseous chlorine disinfection.",
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Check every condition for a seasonal stop.",
          example: "A transient noncommunity rest area serves 88 people per day. Its Class D well is outside direct surface influence, its only treatment is liquid hypochlorite and distribution is Class 1. What if traffic rises to 100 people daily?",
          solution: "The original facts fit section 100.10.5(c). The limit is fewer than 100 individuals per day. Exactly 100 fails that test. Contact the Division to confirm new coverage before relying on the Class T certificate.",
        },
        {
          module: "Chemical feed and process control",
          task: "Explain a falling residual after storage.",
          example: "The pump calibration is stable. A fresh solution had 10% available chlorine by weight. A stored lot now assays at 8%. With constant product mass feed and water flow, how much has active feed changed?",
          solution: "The ratio is 8 ÷ 10 = 0.80, so active feed is 20% lower. Check the lot, storage and analyzer, follow the low-residual procedure and verify the result. A steady pump setting cannot confirm chemical strength.",
        },
        {
          module: "Safety",
          task: "Stop an incompatible delivery.",
          example: "A delivery ticket identifies acid. The operator expected hypochlorite and the unloading hose is still disconnected. What happens next?",
          solution: "Stop the delivery. Keep the hose disconnected and verify the order, product, label and receiving tank with trained staff. Acid contacting hypochlorite can release chlorine gas. Activate the emergency plan if any release is suspected.",
        },
      ],
    },
  ],
  "ia-water-treatment": [
    {
      id: "i",
      label: "Grade I",
      source: iowa,
      scope: "Classify a municipal well, check its production rate and plan a response to an abnormal result.",
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Distinguish two different tables.",
          example: "A municipal well averages 0.10 MGD and uses chlorination alone. Someone suggests Grade A because the town has 200 people. Which treatment grade does rule 81.4 indicate?",
          solution: "Grade A under 81.5(3) is a distribution classification and its community provision excludes municipal systems. In the treatment table, chlorination at exactly 0.10 MGD falls in the first column, Grade I.",
        },
        {
          module: "Pumping and hydraulics",
          task: "Convert daily production into operating flow.",
          example: "The well produces 100,000 gallons over ten operating hours. What flow should the operator expect while the pump runs steadily?",
          solution: "Ten hours is 600 minutes. The pumping rate is 100,000 ÷ 600 = 166.7 gpm. Dividing by a full day gives only 69.4 gpm and would understate flow through the operating equipment.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Respond to a total coliform-positive call.",
          example: "The lab reports a routine sample positive for total coliforms. The E. coli result is pending. A colleague proposes waiting for the next monthly collection.",
          solution: "Start the required repeat-sampling response promptly under the approved plan and confirm E. coli testing of the positive sample. Follow the state’s deadlines and notification instructions. A pending result cannot justify postponing the response for a month.",
        },
      ],
    },
    {
      id: "ii",
      label: "Grade II",
      source: iowa,
      scope: "Follow an ion exchange plant through a hardness complaint and check whether the resin is due for regeneration.",
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Read an exact pumpage boundary.",
          example: "A plant’s only treatment is ion exchange. Average daily pumpage is 0.50 MGD, although one summer day reached 0.70 MGD. Which grade does the treatment table indicate?",
          solution: "Use the average of 0.50 MGD. The ion exchange row includes this value in the second column, Grade II. An average above 0.50 MGD moves into Grade III. A single high day is insufficient to make that change.",
        },
        {
          module: "Laboratory",
          task: "Decide whether to trust a hardness result.",
          example: "Duplicate samples measure 28 and 38 mg/L as CaCO₃. The site allows a relative percent difference of 10% using the pair’s mean. Do the readings meet that criterion?",
          solution: "The mean is 33 mg/L and the difference is 10 mg/L. Relative difference is 10 ÷ 33 × 100 = 30.3%. Check sampling, endpoint technique, reagents and controls. The pair fails the precision criterion.",
        },
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Estimate remaining capacity after verifying hardness.",
          example: "A verified test shows removal of 9 grains per gallon. A bed has 630,000 grains of usable capacity after regeneration. Its meter shows 65,000 gallons since regeneration. How much theoretical capacity remains?",
          solution: "The bed has removed 9 × 65,000 = 585,000 grains. The remaining 45,000 grains represent 5,000 gallons at this load. Apply the site’s reserve and breakthrough limits before scheduling regeneration.",
        },
      ],
    },
    {
      id: "iii",
      label: "Grade III",
      source: iowa,
      scope: "Assess a complete surface water clarification plant as high runoff reaches the intake.",
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Recognize the importance of treatment type.",
          example: "Two plants each average 0.40 MGD. One uses direct surface water filtration and the other complete surface water clarification. Do they fall in the same row?",
          solution: "No. In rule 81.4 the direct filtration row gives Grade II at this pumpage. The complete clarification row gives Grade III. Match the actual process train before reading across the table.",
        },
        {
          module: "Source water and water quality",
          task: "Anticipate a delayed runoff pulse.",
          example: "An upstream gauge 12 miles away records rising turbidity at 06:30. The pulse travels at an estimated 2 mph. A normal reading at 10:00 leads someone to cancel extra checks.",
          solution: "Estimated travel time is 12 ÷ 2 = 6 hours, placing arrival around 12:30. Mixing and changing velocity can shift that estimate. Keep enhanced checks in place under the response plan and arrange fresh jar tests as conditions change.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Compare settling capacity during maintenance.",
          example: "Actual flow is 400,000 gal/day. Each of two equal basins has 250 ft² of surface area. The plant limit is 1,000 gal/day per ft². Can one basin handle the whole flow?",
          solution: "Both basins together run at 800 gal/day per ft². One would run at 1,600. A single basin can take 250,000 gal/day at the site limit. Arrange a 150,000 gal/day reduction or another approved option before maintenance.",
        },
      ],
    },
    {
      id: "iv",
      label: "Grade IV",
      source: iowa,
      scope: "Evaluate a larger lime softening plant, its blending arrangement and the effects of changing finished water chemistry.",
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Check which flow statistic governs classification.",
          example: "A groundwater lime softening facility averages 1.60 MGD. It was designed for 3 MGD and produced 1.30 MGD yesterday. Which value sets the table column?",
          solution: "Use 1.60 MGD, the average daily pumpage. The lime softening row in rule 81.4 places this in the column above 1.5 MGD, Grade IV. Neither the design rate nor one day’s production replaces the known average.",
        },
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Check a proposed blend using a hardness balance.",
          example: "Two approved streams measure 60 and 240 mg/L hardness as CaCO₃. Assume no precipitation after mixing. How much of each makes 1.8 MGD at 120 mg/L?",
          solution: "The hard stream fraction is (120 − 60) ÷ (240 − 60) = 1/3. Use 0.6 MGD of hard water and 1.2 MGD of soft water for the estimate. Confirm all treatment and monitoring requirements before a change.",
        },
        {
          module: "Monitoring, regulations and reporting",
          task: "Identify missing evidence in the change proposal.",
          example: "The blended water meets the hardness target. A supervisor proposes declaring corrosion control unchanged solely because hardness is within range.",
          solution: "Check pH, alkalinity, inhibitor residual and other approved corrosion control parameters across the blend range. Review tap data, the monitoring plan and required state approvals. A hardness balance cannot predict lead or copper release.",
        },
      ],
    },
  ],
  "mo-water-treatment": [
    {
      id: "d",
      label: "Drinking Water D",
      source: missouri,
      scope: "Check the exam date and prepare a groundwater shift. Missouri pairs D with WPI Water Treatment I beginning January 1, 2027.",
      steps: [
        {
          module: "Missouri operator certification rules",
          task: "Choose an outline after a reschedule.",
          example: "A Drinking Water D candidate moves a December 2026 appointment to January 2027. The old packet includes the Missouri test description and a Water Distribution Class I guide.",
          solution: "Use the DNR table for the new exam date. Drinking Water D maps to WPI Water Treatment Class I from January 1, 2027. A distribution guide covers a different discipline even when its number looks familiar.",
        },
        {
          module: "Laboratory",
          task: "Check a suspect field result.",
          example: "A free chlorine check is unexpectedly low. The operator discovers that the reagent packet expired six months ago. The online analyzer still shows the usual residual.",
          solution: "Follow the site response for a possible low residual while verifying it promptly. Repeat with a fresh sample and valid reagents, run the required quality checks and compare equivalent sample points. Document the discrepancy and the verified result.",
        },
        {
          module: "Treatment plant operations",
          task: "Write a useful handoff.",
          example: "At 15:10 the verified field reading is 0.82 mg/L and the analyzer shows 0.84 mg/L. What information is missing from a log entry that says only “meter fine”?",
          solution: "Record both readings with units, time and sample point. Include the suspect reagent lot, repeat check, instrument checks, applicable notifications and any follow-up for earlier results. Preserve the original observation in the record.",
        },
      ],
    },
    {
      id: "c",
      label: "Drinking Water C",
      source: missouri,
      scope: "Investigate an iron complaint and trace chemical delivery. Missouri pairs C with WPI Water Treatment II from January 1, 2027.",
      steps: [
        {
          module: "Corrosion control, iron, manganese and softening",
          task: "Compare source and tap evidence.",
          example: "Clearwell iron is steady at 0.04 mg/L. After a hydrant operation, a nearby customer reports red water and a tap sample measures 0.72 mg/L. What does the pattern suggest?",
          solution: "The timing and location suggest disturbed iron deposits downstream. Check nearby sites, flow changes, complaints and plant records. Follow the utility’s investigation plan before concluding that treatment failed or dismissing the complaint.",
        },
        {
          module: "Chemical feed and process control",
          task: "Check inhibitor delivery against the target.",
          example: "A plant treats 0.72 MGD. The trial target is 1.5 mg/L of active ingredient. The product contains 2.0 lb of active ingredient per gallon. Use 8.34. How many gallons per day does the calculation predict?",
          solution: "Active mass is 0.72 × 1.5 × 8.34 = 9.0072 lb/day. Divide by 2.0 lb/gal to get about 4.50 gal/day. Verify that the target and assay refer to the same chemical basis.",
        },
        {
          module: "Pumping and hydraulics",
          task: "Interpret a drawdown check.",
          example: "A continuously running feed pump should deliver 4.50 gal/day. A calibrated column shows 90 mL discharged in ten minutes. Use 3,785 mL per gallon. Is delivery on target?",
          solution: "At 9 mL/min the daily volume is 9 × 1,440 ÷ 3,785 = 3.42 gal/day, about 24% low. Verify pump operation, stroke setting and test pressure under the site procedure before making adjustments.",
        },
      ],
    },
    {
      id: "b",
      label: "Drinking Water B",
      source: missouri,
      scope: "Work through a surface water treatment upset. Missouri pairs B with WPI Water Treatment III starting January 1, 2027.",
      steps: [
        {
          module: "Source water and water quality",
          task: "Investigate an abrupt intake change.",
          example: "A reservoir’s bottom intake shows rising dissolved manganese and falling dissolved oxygen. The upper intake has much better oxygen but a visible surface bloom. Is switching immediately justified?",
          solution: "Low oxygen can mobilize dissolved manganese, but the bloom creates a different risk. Compare profiles at available depths, check the bloom response plan and assess relevant toxin and treatment data before selecting an approved intake.",
        },
        {
          module: "Coagulation, flocculation and sedimentation",
          task: "Find the variable missing from a jar test.",
          example: "One trial jar receives 30 mg/L of coagulant at the current plant pH. Another receives 26 mg/L plus alkali. The second settles better. Can the operator credit the lower dose alone?",
          solution: "Two variables changed. Compare both doses under the same pH conditions and repeat at the adjusted pH. Keep temperature, mixing and settling time consistent. Check settled turbidity and filterability before selecting a candidate.",
        },
        {
          module: "Filtration",
          task: "Evaluate a shortened filter run.",
          example: "A 320 ft² filter normally produces 2.56 million gallons per run. The latest run produced 1.92 million gallons before reaching the same head loss. How much performance was lost?",
          solution: "Unit filter run volume fell from 8,000 to 6,000 gal/ft², a 25% reduction. Review solids carryover, rate changes and wash effectiveness alongside individual effluent turbidity. Never extend a run beyond its operating limits to recover volume.",
        },
      ],
    },
    {
      id: "a",
      label: "Drinking Water A",
      source: missouri,
      scope: "Review a community system’s byproduct results and treatment safeguards. Missouri pairs A with WPI Water Treatment IV from January 1, 2027.",
      steps: [
        {
          module: "Monitoring, regulations and reporting",
          task: "Identify a high location hidden by a system average.",
          example: "Four consecutive quarterly TTHM results at one site are 82, 84, 78 and 88 µg/L. Another location averages 55 µg/L. Each quarter has one sample per site. Which result needs action?",
          solution: "The first site averages 332 ÷ 4 = 83 µg/L, or 0.083 mg/L. That exceeds 0.080 mg/L at that location. Follow the required reporting and response procedures. Averaging in the lower site would conceal the exceedance.",
        },
        {
          module: "Disinfection and CT",
          task: "Evaluate a proposed disinfection change.",
          example: "An engineer suggests moving a chlorine feed point. Under trial conditions the proposed point has 38 minutes of effective contact and 1.1 mg/L residual. Required CT is 46 mg·min/L. Can the proposal proceed as written?",
          solution: "The proposed CT is 38 × 1.1 = 41.8 mg·min/L. It falls short by 4.2. Protect microbial treatment requirements and evaluate other approved ways to reduce precursors or water age before changing the process.",
        },
        {
          module: "Treatment plant operations",
          task: "Plan the next investigation.",
          example: "The high TTHM location is downstream of a storage tank. Operating logs show a narrow daily level swing and long turnover time. Plant outlet TTHM has stayed steady. Which evidence would help test a water age hypothesis?",
          solution: "Compare inlet and outlet results, draw and fill records, temperature, mixing and disinfectant trends with representative downstream samples. Evaluate operations against pressure, reserve and residual requirements. Keep compliance sampling and notification work on schedule.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
