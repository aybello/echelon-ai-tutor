import type { CoursePaths } from "./types";

const pennsylvania = {
  title: "Pennsylvania DEP · Classes and subclasses",
  url: "https://www.pa.gov/agencies/dep/programs-and-services/water/bureau-of-safe-drinking-water/operator-certification/initial-certification/definitions-of-classes-and-subclasses",
};
const kentucky = {
  title: "Kentucky · 401 KAR 5:010, treatment staffing and availability",
  url: "https://apps.legislature.ky.gov/Law/KAR/401/005/010.pdf",
};
const louisiana = {
  title: "Louisiana Administrative Code · Title 48, Book 2, Part V, Chapter 73",
  url: "https://www.doa.la.gov/doa/osr/louisiana-administrative-code/",
};

export default {
  "pa-wastewater-treatment-part1-general": [
    {
      id: "d",
      label: "Part I · Class D plant",
      scope: "Practice the shared General exam topics at a small facility. Classes A–D reflect system size. Prepare separately for the applicable Part II subclass exams.",
      source: pennsylvania,
      steps: [
        {
          module: "Treatment fundamentals",
          task: "Locate a restriction at the plant inlet.",
          example: "A plant rated at 100,000 gallons per day has stable inflow. Head loss across its screen increases from 2 to 8 inches. Which size class and treatment step are involved?",
          solution: "The D range includes exactly 100,000 gallons per day. Screening is preliminary treatment. The fourfold increase in head loss at steady flow suggests a restriction. Check the cleaner status and arrange safe inspection before servicing.",
        },
        {
          module: "Pumps, hydraulics and maintenance",
          task: "Interpret cooling and vibration reports.",
          example: "The downstream wet well is low. A running pump sounds like gravel is passing through it and vibration is increasing. Which pump condition could connect those observations?",
          solution: "A low liquid level can reduce available suction head. Vapor bubbles can form and collapse at the impeller, causing cavitation. Follow the protection procedure, check the level and suction path, and arrange isolation before touching equipment.",
        },
        {
          module: "Basic math",
          task: "Calculate the volume transferred during recovery.",
          example: "After the restriction is corrected, the pump delivers 175 gallons per minute for 24 minutes. At the same time, incoming flow averages 75 gallons per minute. How much volume does the wet well lose?",
          solution: "The pump transfers 4,200 gallons and 1,800 gallons arrive. The net decrease is 2,400 gallons. Use that change to check the level trend. The pump discharge alone would overstate the drawdown.",
        },
      ],
    },
    {
      id: "c",
      label: "Part I · Class C plant",
      scope: "Use the common General topics to trace a chemical feed discrepancy from the flow meter to the contact basin.",
      source: pennsylvania,
      steps: [
        {
          module: "Flow measurement",
          task: "Compare the totalizer with the controller input.",
          example: "At a 0.80 MGD rated plant, the totalizer advances by 150,000 gallons in six hours. The feed controller shows a steady 0.80 MGD. What average rate does the totalizer imply?",
          solution: "Six hours is one quarter of a day. The total implies 0.15 × 4 = 0.60 MGD. The controller shows a third more. Verify both signals independently. The 0.80 MGD capacity puts the plant in C, irrespective of this shift’s flow.",
        },
        {
          module: "Chemical feed systems",
          task: "Estimate the active mass error.",
          example: "The controller targets 5 mg/L as available chlorine. Compare the mass rates it would request at 0.80 and 0.60 MGD using 8.34 as the load factor.",
          solution: "The requests are 0.80 × 5 × 8.34 = 33.36 and 0.60 × 5 × 8.34 = 25.02 lb/day. The gap is 8.34 lb/day of available chlorine. Verify actual pump delivery and solution strength before changing the setpoint.",
        },
        {
          module: "Disinfection and chlorination",
          task: "Distinguish demand from a shift in residual form.",
          example: "At equal applied doses and contact times, free residual falls from 0.7 to 0.3 mg/L while total residual remains 1.0 mg/L. Did total chlorine demand rise?",
          solution: "Demand equals dose minus total residual, so calculated demand is unchanged. Combined residual rose from 0.3 to 0.7 mg/L. Investigate ammonia and verify disinfection performance separately from the controller issue.",
        },
      ],
    },
    {
      id: "b",
      label: "Part I · Class B plant",
      scope: "Use General exam concepts at a 3 MGD facility to check a sludge hauling invoice and investigate a disputed laboratory result.",
      source: pennsylvania,
      steps: [
        {
          module: "Solids handling and disposal",
          task: "Separate water removal from solids destruction.",
          example: "A 3 MGD rated plant reports twice as much wet cake after its press begins producing 12% solids instead of 24%. Recovered dry solids mass is unchanged. Is the report plausible?",
          solution: "Yes. Wet mass equals dry mass divided by the solids fraction. Halving that fraction doubles wet mass. Check pressure, belt drainage and conditioning. The plant falls in the B size range, above 1 through 5 MGD.",
        },
        {
          module: "Basic math",
          task: "Translate a dry solids inventory into an invoice.",
          example: "The press captures 4,800 lb/day dry solids in 12% cake. A hauler charges $65 per US short ton. What is the daily charge at 2,000 lb per ton?",
          solution: "4,800 ÷ 0.12 = 40,000 lb/day of wet cake. That is 20 short tons at $65, or $1,300 per day. At 24% cake, the same dry solids would cost $650 per day to haul.",
        },
        {
          module: "Laboratory and administration",
          task: "Decide what duplicate results can settle.",
          example: "Two portions from one cake sample return 12.0% and 12.1% solids. The hauler questions whether the sample represents the entire shift. Do those results resolve the dispute?",
          solution: "The results differ by only 0.1 percentage point, supporting repeatability. They cannot establish that the original sample covered the shift. Review sample timing, collection procedure, press run logs and scale tickets.",
        },
      ],
    },
    {
      id: "a",
      label: "Part I · Class A plant",
      scope: "Evaluate wet-weather loading and a suspected permit exceedance with the same General skills used across all four sizes.",
      source: pennsylvania,
      steps: [
        {
          module: "Treatment fundamentals",
          task: "Separate primary clarification from downstream polishing.",
          example: "A 6 MGD rated plant sees increased settleable solids after a damaged primary inlet baffle creates a visible jet. Fine filtration still runs normally. Which stage should the lead investigate first?",
          solution: "Above 5 MGD the system is in A. Investigate primary flow distribution and settling. A jet can carry solids past the effective settling area. Downstream filtration may temporarily mask the additional load.",
        },
        {
          module: "General chemistry for wastewater",
          task: "Interpret rising aeration demand on a hot day.",
          example: "At unchanged air pressure and salinity, water warms from 16°C to 25°C. The blower setting is unchanged and dissolved oxygen falls. How does temperature affect the margin for oxygen transfer?",
          solution: "Warmer water has a lower saturation concentration. At a fixed target dissolved oxygen, that reduces the difference driving transfer. Biological uptake can also change. Check calibrated readings, temperature and actual load before assigning a single cause.",
        },
        {
          module: "Laboratory and administration",
          task: "Compare concentration and mass requirements.",
          example: "A hypothetical permit has daily maxima of 20 mg/L and 900 lb/day TSS. Representative results are 19 mg/L and 6.2 MGD. Use 8.34. Which result needs attention?",
          solution: "The concentration is below 20. Daily mass is 19 × 6.2 × 8.34 ≈ 982 lb/day, about 82 over its limit. Retain both results and follow the permit’s response and notification instructions.",
        },
      ],
    },
  ],
  "ky-wastewater-treatment": [
    {
      id: "i",
      label: "Class I",
      scope: "Assess a small municipal lagoon, estimate the impact of a rainfall event and decide whether a planned discharge can proceed.",
      source: kentucky,
      steps: [
        {
          module: "Kentucky wastewater operator certification rules",
          task: "Check the standard staffing minimum.",
          example: "A municipal plant accepting domestic sewage has a design capacity of 50,000 gallons per day. It received 68,000 gallons yesterday. Does that observation alone change the minimum certificate for primary responsibility?",
          solution: "The Class I range includes 50,000 gallons per day of design capacity. A measured daily peak does not change the design rating. Document the hydraulic event and check operational and reporting requirements separately.",
        },
        {
          module: "Lagoons and ponds",
          task: "Estimate detention if the storm flow persists.",
          example: "The active lagoon holds 1.7 million gallons. Compare nominal detention at steady rates of 50,000 and 68,000 gallons per day.",
          solution: "Divide 1,700,000 by each rate. The estimates are 34 and 25 days. The shorter figure assumes sustained high flow. Check storage, embankment condition and the inflow trend before using it for planning.",
        },
        {
          module: "Effluent monitoring and NPDES",
          task: "Apply two release conditions together.",
          example: "An example permit requires an open seasonal window and an acceptable pre-release test. The window opens today. Yesterday’s bottle missed its method holding time. Can the release proceed on that result?",
          solution: "The window alone is insufficient. Escalate the invalid sample, follow requirements for new sampling and reporting, and verify the result before authorizing discharge. Track remaining storage while the issue is resolved.",
        },
      ],
    },
    {
      id: "ii",
      label: "Class II",
      scope: "Check standby coverage at a trickling filter plant and distinguish a recycle interruption from biological failure.",
      source: kentucky,
      steps: [
        {
          module: "Kentucky wastewater operator certification rules",
          task: "Check the response requirement against the duty roster.",
          example: "A 2.0 MGD municipal plant requires Class II coverage. The designated operator can be reached by phone in 20 minutes and can be onsite in 75 minutes. Does this meet the standard availability rule?",
          solution: "Phone contact is within 30 minutes, but 75 minutes exceeds the one-hour onsite requirement by 15 minutes. Arrange qualified coverage that satisfies both conditions. Exactly 2.0 MGD is within the Class II design range.",
        },
        {
          module: "Trickling filters and fixed-film",
          task: "Estimate the hydraulic effect of a failed recycle pump.",
          example: "An 18,000-square-foot bed normally receives 1.26 MGD forward flow and 0.54 MGD recycle. Recycle stops. What happens to the applied hydraulic loading?",
          solution: "At 1.80 MGD total, loading is 100 gallons per day per square foot. Without recycle it falls to 70. Check spray distribution and dry areas. Follow the equipment procedure before restoring service.",
        },
        {
          module: "Safety",
          task: "Respond to a hazardous atmosphere at the pump pit.",
          example: "An attendant reports low oxygen and a zero combustible reading from a catalytic-bead meter. A mechanic suggests a short entry to reset the pump. What should the lead decide?",
          solution: "Keep personnel out. Low oxygen is unsafe and may suppress the combustible sensor response. Notify the entry supervisor and use the permit-space procedure for hazard controls, testing, rescue provisions and authorization.",
        },
      ],
    },
    {
      id: "iii",
      label: "Class III",
      scope: "Use a 4 MGD plant’s mass balance to investigate cold-weather ammonia loss and verify the solids wasting calculation.",
      source: kentucky,
      steps: [
        {
          module: "Activated sludge",
          task: "Include all recorded solids losses.",
          example: "A 4 MGD design plant holds 45,000 lb of suspended solids across its aeration and clarification units. Daily losses are 3,000 lb in waste and 750 lb in effluent. What age does the process actually support?",
          solution: "45,000 ÷ 3,750 = 12 days. Counting only waste gives 15 days. Check why effluent solids escaped before altering the wasting plan. A 4 MGD municipal treatment design is in the Class III range.",
        },
        {
          module: "Nutrient removal",
          task: "Compare remaining buffering with a process target.",
          example: "Starting alkalinity is 175 mg/L as CaCO₃. The plant nitrifies 20 mg/L as N and denitrifies 10 mg/L as N. Allow 7.14 consumed and 3.57 restored per mg/L as N. Is an 80 mg/L site target met?",
          solution: "175 − 20 × 7.14 + 10 × 3.57 = 67.9 mg/L as CaCO₃. The estimate is 12.1 mg/L below target. Verify actual alkalinity, pH, solids age and oxygen before changing the process.",
        },
        {
          module: "Laboratory and process control",
          task: "Check the reported daily wasting mass.",
          example: "A representative waste sludge sample measures 6,000 mg/L. The daily totalizer records 60,000 gallons wasted. Use 8.34. Does the log entry of 3,000 lb/day agree?",
          solution: "60,000 gallons is 0.060 MG. The result is 0.060 × 6,000 × 8.34 = 3,002.4 lb/day, consistent with the rounded log. Confirm the sample and totalizer describe the same period.",
        },
      ],
    },
    {
      id: "iv",
      label: "Class IV",
      scope: "Plan coverage for an expansion and check capacity for both peak disinfection and solids returns.",
      source: kentucky,
      steps: [
        {
          module: "Kentucky wastewater operator certification rules",
          task: "Verify primary responsibility before startup.",
          example: "A municipal plant’s design increases from 7.5 to 8.0 MGD. The lead holds active Class III treatment and Class IV collection certificates. Can the same certificates cover treatment after expansion?",
          solution: "The old design was at the upper endpoint for III. The new design exceeds 7.5 MGD and requires Class IV treatment. A Class IV collection credential covers a separate assignment. Arrange qualified treatment coverage.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Use effective contact time in the site’s CT check.",
          example: "At the proposed peak, a tracer test indicates 18 minutes of effective contact. Outlet residual is 0.9 mg/L. The example operating target is 20 mg·min/L. What margin remains?",
          solution: "CT is 18 × 0.9 = 16.2 mg·min/L, a shortfall of 3.8. Verify basin configuration and measurements and escalate under the approved plan. A chlorine adjustment would also affect dechlorination and final residual constraints.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Check a centrate equalization proposal.",
          example: "Dewatering returns 48,000 gallons at 500 mg/L ammonia nitrogen each day. Compare hourly nitrogen loads over a four-hour return and a uniform 24-hour return. Use 8.34.",
          solution: "The daily load is 0.048 × 500 × 8.34 = 200.16 lb. The average during return falls from 50.04 to 8.34 lb/hour. Equalization reduces the peak. The full 200.16 lb still requires treatment each day.",
        },
      ],
    },
  ],
  "la-wastewater-treatment": [
    {
      id: "1",
      label: "Class 1",
      scope: "Work through a small facility’s certification category, screen checks and safe maintenance handoff.",
      source: louisiana,
      steps: [
        {
          module: "Louisiana operator certification rules",
          task: "Match the assignment to the category and class.",
          example: "An operator handles primary clarification and sludge thickening for 780 people. A separate crew maintains the sewer mains. Which category and population class fit the first assignment?",
          solution: "Clarification and handling removed sludge fall under Wastewater Treatment. The system serves fewer than 1,000 people, placing it in Class 1 under §7307. The mains crew works in Wastewater Collection.",
        },
        {
          module: "Preliminary and primary treatment",
          task: "Recognize the hydraulic effect of screen blockage.",
          example: "A screen passes 1.8 cubic feet per second. Clear area perpendicular to flow falls from 1.2 to 0.6 square feet. How does velocity through the openings change if flow is steady?",
          solution: "Velocity rises from 1.8 ÷ 1.2 = 1.5 to 1.8 ÷ 0.6 = 3.0 ft/s. Expect greater head loss. Check upstream level and cleaner status from a safe location.",
        },
        {
          module: "Safety",
          task: "Decide whether a test run is safe.",
          example: "A mechanic removes tangled debris from the rake drive. Its guard is still off and a supervisor suggests a brief jog from the panel. What must happen before a routine return to service?",
          solution: "Keep the drive isolated under the maintenance procedure. Have authorized staff restore the guard, clear personnel and tools, and complete the controlled release from lockout. A brief jog can still catch clothing or hands.",
        },
      ],
    },
    {
      id: "2",
      label: "Class 2",
      scope: "Evaluate a lagoon discharge serving 4,200 people, from pond conditions to sample handling and the permit record.",
      source: louisiana,
      steps: [
        {
          module: "Lagoons and ponds",
          task: "Check the organic loading before interpreting color.",
          example: "A Class 2 facility has six acres of active ponds receiving 0.30 MGD at 160 mg/L BOD. Use 8.34. What areal load should the operator compare with the design basis?",
          solution: "The load is 0.30 × 160 × 8.34 = 400.32 lb/day. Divide by six to get 66.72 lb/day per acre. Review oxygen trends and the active area before linking a green discharge to organic overload.",
        },
        {
          module: "Laboratory",
          task: "Calculate the suspended material carried by the effluent.",
          example: "A filter gains 7.2 mg of dry solids from 200 mL of mixed effluent. A second aliquot taken from the clear top of the settled bottle gives a lower result. Which sampling issue should the lab address?",
          solution: "The mixed aliquot gives 7.2 ÷ 0.200 = 36 mg/L. Settled material can be missed in a surface draw. Document the discrepancy and repeat under the approved procedure using representative portions if the sample remains valid.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Evaluate an individual daily maximum.",
          example: "After review, the valid monitoring-day result is 36 mg/L TSS. A hypothetical daily maximum is 35 mg/L. The next day gives 28 mg/L. Does the second result reverse the first decision?",
          solution: "The first day exceeded its maximum by 1 mg/L. A two-day average would conceal the event. Keep both daily records, report the exceedance and check the permit for further notification requirements.",
        },
      ],
    },
    {
      id: "3",
      label: "Class 3",
      scope: "Use process and permit evidence at a facility serving 14,000 people. Track a storm from the final clarifier to the outfall.",
      source: louisiana,
      steps: [
        {
          module: "Activated sludge",
          task: "Reconcile a stable settling test with rising effluent solids.",
          example: "A 30-minute test settles to 360 mL/L at 3,600 mg/L MLSS both before and during a storm. Peak clarifier flow doubles while online area stays fixed. What changes?",
          solution: "SVI remains 360 ÷ 3.6 = 100 mL/g. The surface overflow rate doubles. Check individual clarifier flow splits, blanket depths and solids at the weirs before diagnosing a biological settling problem.",
        },
        {
          module: "Disinfection and dechlorination",
          task: "Locate a UV performance loss.",
          example: "The storm sends visible floc past the weirs. UV lamp power and sleeve condition are normal, but indicator counts rise. What evidence would distinguish a solids problem from a lamp fault?",
          solution: "Compare effluent TSS, UV transmittance and reactor flow with the intensity and alarm history. Particles can shield microorganisms while the lamps operate normally. Check the validated operating range and follow the disinfection response plan.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Evaluate the daily load after a flow correction.",
          example: "A verified flow check changes average flow from 2.20 to 2.50 MGD. Daily flow-weighted TSS is 24 mg/L. Compare the corrected load with a hypothetical daily cap of 480 lb using 8.34.",
          solution: "The original estimate was 440.35 lb/day. The corrected load is 2.50 × 24 × 8.34 = 500.4 lb/day, above the cap by 20.4. Preserve the correction trail and follow the permit’s reporting and notice procedures.",
        },
      ],
    },
    {
      id: "4",
      label: "Class 4",
      scope: "Evaluate nutrient removal, residuals handling and a proposed reclaimed-water use for a system serving 38,000 people.",
      source: louisiana,
      steps: [
        {
          module: "Nutrient removal",
          task: "Distinguish chemical capture from solids escape.",
          example: "Two paired final effluent checks show total phosphorus rising from 0.8 to 1.6 mg/L as P while dissolved phosphorus holds at 0.3 mg/L. Which fraction accounts for the rise?",
          solution: "Particulate phosphorus rose from 0.8 − 0.3 = 0.5 to 1.6 − 0.3 = 1.3 mg/L. That accounts for the entire 0.8 increase. Check clarifier and filtration solids capture before proposing additional chemical feed.",
        },
        {
          module: "Solids thickening, digestion and dewatering",
          task: "Close the centrifuge capture balance.",
          example: "A centrifuge receives 10,000 lb/day of dry solids and produces 19 wet short tons of cake per day at 25% solids. Assume stable inventory and only one liquid outlet. What mass returns in centrate?",
          solution: "Cake carries 19 × 2,000 × 0.25 = 9,500 lb/day of dry solids. Capture is 95%. The remaining 500 lb/day returns in centrate. Verify actual centrate flow and solids before sizing return treatment.",
        },
        {
          module: "Monitoring, process control and NPDES",
          task: "Review the boundary of the existing authorization.",
          example: "A contractor wants reclaimed water from a permitted outfall for public-access irrigation. The plant meets its surface-water discharge limits. What evidence is still needed before approving deliveries?",
          solution: "Confirm applicable reuse approvals and end-use criteria with the agencies responsible. Review filtration, disinfection, monitoring, storage, cross-connection protection and exposure controls. Record the decision before allowing deliveries.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
