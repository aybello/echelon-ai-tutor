/**
 * Original municipal wastewater practice. Keep model responses and rubrics
 * server-side until review. Each criterion is worth one self-assessed point.
 *
 * Michigan EGLE, Study Guides of Typical Exam Content, pp. 1–2 (July 2021).
 * https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-A-study-guide.pdf?rev=0203ae26584a40c39c4ea5304ce5b347&hash=54F5FBDB3543705AF06AC188AA9AA1E0
 * https://www.michigan.gov/egle/-/media/Project/Websites/egle/Documents/Programs/WRD/Operator-Certification/wastewater-Class-B-study-guide.pdf?rev=829cdd16e5ca4af3b4b33de1921b3b37&hash=6E369A2111F1D5C835DFCDFE514C8E20
 * R 299.2923(1) and Parts 3–4, Michigan Sewerage Systems (April 29, 2026).
 * https://ars.apps.lara.state.mi.us/AdminCode/DownloadAdminCodeFile?FileName=R%20299.2901%20to%20R%20299.2974.pdf
 *
 * The guides give formats, times, section weights and approximate subject
 * weights. Echelon chose the question counts and individual point values.
 * The 70% official written minimum applies to the overall exam. The grade
 * awarded by the department cannot be inferred from self-assessment.
 */
export type MichiganWrittenItem = {
  id: string;
  area: "Operations" | "Management" | "Maintenance" | "Laboratory";
  kind: "fill" | "short" | "math" | "essay";
  prompt: string;
  points: number;
  model: string;
  rubric: string[];
};

function item(
  id: string,
  area: MichiganWrittenItem["area"],
  kind: MichiganWrittenItem["kind"],
  prompt: string,
  model: string,
  ...rubric: string[]
): MichiganWrittenItem {
  return { id, area, kind, prompt, points: rubric.length, model, rubric };
}

// One stable, individually authored form per classification. Each call returns
// fresh rows so a projection for an active attempt cannot mutate the reserve.
export function michiganWrittenBank(grade: "A" | "B", part: 1 | 2): MichiganWrittenItem[] {
  if (grade === "A" && part === 1) return a1();
  if (grade === "A" && part === 2) return a2();
  if (grade === "B" && part === 1) return b1();
  if (grade === "B" && part === 2) return b2();
  throw new Error("Unknown Michigan written exam section.");
}

function a1() {
  return [
    item("A1-01", "Operations", "math",
      "Two final clarifiers each have 4,500 ft² of surface area. The aeration tanks receive 8.0 MGD of wastewater and 4.0 MGD of return sludge. All of the mixed liquor reaches the clarifiers at 3,000 mg/L MLSS. Using 8.34 lb per million gallons per mg/L, calculate the solids loading rate on the combined area and compare it with the plant alert level of 30 lb/ft²/day.",
      "The clarifiers receive 12.0 MGD of mixed liquor. The applied mass is 12 × 3,000 × 8.34 = 300,240 lb/day. Dividing by 9,000 ft² gives 33.36 lb/ft²/day, above the plant alert level. Check loading and blankets on both units.",
      "Includes return flow for a total of 12.0 MGD.",
      "Calculates 300,240 lb/day applied to 9,000 ft².",
      "Reports about 33.4 lb/ft²/day and recognizes the alert."
    ),
    item("A1-02", "Operations", "short",
      "Effluent ammonia is rising. Aeration basin pH has fallen from 7.3 to 6.4 and residual alkalinity from 85 to 12 mg/L as CaCO₃. The oxygen trend is steady. Explain a plausible mechanism, a way to verify it and a controlled response.",
      "Nitrification consumes alkalinity. With little buffering left, pH can drop enough to slow ammonia oxidation. Check the pH instrument and confirm influent and effluent alkalinity and ammonia on fresh samples. If the deficit is confirmed, follow the approved alkalinity control plan and trend pH and ammonia after each adjustment.",
      "Connects alkalinity depletion and low pH to reduced nitrification.",
      "Verifies the trend with independent measurements.",
      "Describes a controlled correction and a measure of recovery."
    ),
    item("A1-03", "Operations", "math",
      "A dewatering operation sends 0.060 MGD of centrate at 720 mg/L ammonia as N to a plant receiving 6.0 MGD of raw sewage at 24 mg/L ammonia as N. Estimate the centrate load in lb N/day and its percentage of the combined incoming ammonia load. Use 8.34 as the US mass conversion factor.",
      "Centrate contributes 0.060 × 720 × 8.34 = 360.288 lb N/day. Raw sewage contributes 6 × 24 × 8.34 = 1,200.96 lb N/day. The centrate share is 360.288 ÷ 1,561.248 × 100 = 23.1%. A small flow accounts for almost a quarter of the combined load.",
      "Obtains about 360 lb N/day for the centrate.",
      "Includes the raw sewage load and obtains about 1,561 lb N/day combined.",
      "Uses the combined denominator to obtain about 23.1%."
    ),
    item("A1-04", "Operations", "short",
      "A settling test gives a compact blanket at 20 minutes. Large clumps later rise with small bubbles. The final clarifier has a deep blanket and mixed liquor nitrate is high. Give a likely explanation, one field check and one way to reduce the problem without overloading the clarifier.",
      "Nitrate can be reduced to nitrogen gas in the oxygen-depleted blanket. Trapped bubbles lift settled floc. Check blanket depth, actual sludge withdrawal and the time the sludge spends in the clarifier. Correct a plugged withdrawal line or carefully adjust return flow within the solids loading limit and verify the blanket response.",
      "Identifies gas flotation from denitrification after initial settling.",
      "Checks blanket detention, withdrawal or conditions supporting denitrification.",
      "Proposes a way to shorten solids detention within capacity and verifies the response."
    ),
    item("A1-05", "Operations", "short",
      "A trickling filter distributor slows and one sector of the bed stays dry. What should the operator check from a safe position, and what downstream effect should the shift watch for when distribution returns?",
      "Check distributor head, recirculation flow and the spray pattern from the protected observation point. Arrange isolation before any close inspection. Rewetting can release accumulated solids, so watch the secondary clarifier blanket and effluent suspended solids.",
      "Checks hydraulic supply or nozzle coverage safely.",
      "Anticipates sloughing and names a suitable downstream indicator."
    ),
    item("A1-06", "Maintenance", "short",
      "A process pump has tripped on overload twice. A standby unit can carry the load. What are your instructions for maintaining service and investigating the trip?",
      "Transfer duty to the verified standby and monitor the process. Keep the faulty unit out of service. Have qualified staff isolate it under the energy control procedure and investigate mechanical binding and the electrical protection history before authorizing a restart.",
      "Protects service with the standby and avoids repeated resets.",
      "Assigns safe isolation and a specific mechanical or electrical check."
    ),
    item("A1-07", "Maintenance", "math",
      "During a 30-minute verification, a reference totalizer registers 60,000 gal while the installed meter indicates a steady 3.024 MGD. Find the reference rate in MGD and the meter's signed percentage error relative to the reference.",
      "There are 48 half-hour periods in one day. The reference rate is 60,000 × 48 ÷ 1,000,000 = 2.88 MGD. The signed error is (3.024 − 2.88) ÷ 2.88 × 100 = +5%. The installed reading is high.",
      "Converts the reference total to 2.88 MGD.",
      "Uses the reference as the denominator and reports 5% high."
    ),
    item("A1-08", "Maintenance", "short",
      "A replacement chemical feed pump has the specified capacity but different wetted materials. What two acceptance checks should precede routine duty?",
      "Verify written materials compatibility for the actual chemical, concentration and temperature. After installation checks, have trained staff confirm safe containment, delivery at operating pressure and the response of the feed interlock under the commissioning procedure.",
      "Checks materials against actual service conditions.",
      "Verifies actual feed and a protective function under the approved procedure."
    ),
    item("A1-09", "Laboratory", "short",
      "Final total phosphorus rises after a storm while filtered orthophosphate stays low. What would you investigate before increasing coagulant feed, and what additional measurement would help distinguish the phosphorus fractions?",
      "Inspect solids carryover and filter performance against the suspended solids trend. Compare total phosphorus on matched whole and filtered samples using the appropriate digestion method. Low orthophosphate alone does not rule out other dissolved phosphorus forms.",
      "Identifies possible particulate carryover and a check on solids removal.",
      "Uses matched filtered and whole total phosphorus measurements to assess the particulate fraction."
    ),
    item("A1-10", "Laboratory", "math",
      "Duplicate suspended solids results are 18 and 22 mg/L. The laboratory accepts a relative percent difference of at most 15% at this concentration. Use the absolute difference divided by the mean, times 100. Calculate the result and state how to handle it.",
      "The mean is 20 mg/L and the difference is 4 mg/L. The relative percent difference is 4 ÷ 20 × 100 = 20%. Flag the failed precision check, investigate and follow the laboratory corrective action procedure before accepting the batch.",
      "Calculates 20% relative percent difference.",
      "Flags the failure against 15% and initiates the quality procedure."
    ),
    item("A1-11", "Laboratory", "short",
      "A method blank exceeds its acceptance limit in the same batch as low-level effluent results. What does the blank indicate and what decision should you make before reporting?",
      "The blank indicates possible contamination in reagents, equipment or preparation. Hold the affected results for documented investigation, corrective action and reanalysis where possible. Follow any required qualification and reporting deadlines.",
      "Identifies potential contamination affecting low-level measurements.",
      "Withholds unqualified release and describes follow-up under the quality plan."
    ),
    item("A1-12", "Management", "short",
      "A contractor proposes taking treatment units offline during a major alteration. Under Michigan R 299.2943, what environmental planning and department review must precede construction?",
      "Develop a work program addressing bypass risk and any reduction in treatment effectiveness. Show how work will minimize effects on the receiving water. Submit that program to the department for review and approval before starting construction.",
      "Addresses bypass or reduced treatment and protection of the receiving water.",
      "Identifies submission for department review and approval before construction."
    ),
    item("A1-13", "Management", "math",
      "An annual chemical budget assumes 480 dry lb/day of active product for 365 days. A vendor offers a 40% solution by weight at $0.18 per wet pound delivered. Calculate the annual delivered cost and a budget with a 5% allowance for price movement.",
      "Daily solution demand is 480 ÷ 0.40 = 1,200 wet lb. The annual cost is 1,200 × 365 × $0.18 = $78,840. Adding 5% gives $82,782.",
      "Converts active demand to 1,200 wet lb/day.",
      "Calculates an annual delivered cost of $78,840.",
      "Includes the 5% allowance for a budget of $82,782."
    ),
    item("A1-14", "Management", "essay",
      "At 02:10 a power failure diverts flow around essential treatment. The owner confirms an excessive pollutant discharge to a Michigan stream. As superintendent, write an incident brief for the owner and shift leads. Separate your first actions, notifications, written follow-up under Michigan R 299.2959 and prevention plan. Address other reporting obligations and the evidence needed to close the incident.",
      "Immediate response. I would assign an incident lead, restrict access to electrical hazards and activate the emergency plan. Qualified staff would restore safe standby power and use available authorized storage or treatment to minimize the discharge. I would track flow, affected units, sampling and the times of discovery, diversion and restoration.\n\nNotifications. I would ensure the owner promptly notifies EGLE's Water Resources Division. We would follow the permit and all other applicable reporting and public protection requirements in parallel, including any earlier deadlines.\n\nFollow-up. The owner must file a written report with the division within 72 hours. I would document the cause, discovery, actions to limit receiving-water impacts, restoration checks and measures to prevent another bypass. I would assign the backup power repair and load test to a named lead, set a due date and verify the corrective work before closing the incident.",
      "Establishes incident leadership and protects staff from immediate hazards.",
      "Takes specific measures to reduce discharge and restore effective treatment.",
      "Records event times and evidence of the extent of the discharge.",
      "Identifies prompt owner notification to the division.",
      "Checks permit and other reporting duties independently of the 72-hour report.",
      "Specifies the written report to the division within 72 hours.",
      "Covers cause, discovery, impact reduction and restoration in that report.",
      "Assigns a prevention measure with a deadline and verification.",
      "Organizes the brief in a clear sequence that shift leads can follow."
    ),
  ];
}

function a2() {
  return [
    item("A2-01", "Operations", "math",
      "During a storm the plant expects 18 MGD for three hours followed by 12 MGD for six hours. The downstream process can continuously accept 14 MGD. There are 0.60 million gallons of available equalization storage and initially no stored flow. Determine peak storage, remaining capacity at that peak, minimum drawdown time and one assumption to verify before using the plan.",
      "At peak inflow the excess is 4 MGD. Three hours require 4 × 3 ÷ 24 = 0.50 million gallons, leaving 0.10 million gallons. After the peak, 2 MGD is available for drawdown. At that rate 0.50 ÷ 2 × 24 = 6 hours are needed. Confirm the pumps and downstream treatment can sustain those rates, including any internal flows. There is no time margin if another peak arrives at hour nine.",
      "Converts the three-hour excess to 0.50 million gallons.",
      "Finds a 0.10 million gallon storage margin.",
      "Uses 2 MGD of spare capacity and finds six hours for drawdown.",
      "Identifies a consequential assumption to verify before operation."
    ),
    item("A2-02", "Operations", "math",
      "The aeration tanks contain 46,000 lb of suspended solids and the clarifiers hold another 8,000 lb. The target solids retention time is 12 days on this combined inventory. Final effluent carries away 330 lb/day. Waste sludge contains 10,000 mg/L TSS. Neglect other losses. Calculate the waste rate in gal/day using 8.34, and explain the error if the clarifier inventory is omitted.",
      "The system holds 54,000 lb, so the target loss is 54,000 ÷ 12 = 4,500 lb/day. Waste must remove 4,500 − 330 = 4,170 lb/day. Flow is 4,170 ÷ (10,000 × 8.34) = 0.050 MGD or 50,000 gal/day. Omitting clarifier inventory understates the required loss and produces a higher actual solids age than intended.",
      "Uses the combined 54,000 lb inventory and 4,500 lb/day target loss.",
      "Subtracts 330 lb/day effluent loss to obtain 4,170 lb/day.",
      "Converts to 50,000 gal/day at the specified solids concentration.",
      "Explains the direction of the wasting and solids age errors."
    ),
    item("A2-03", "Operations", "short",
      "Only the first stage of one rotating biological contactor train develops heavy growth. Its drive current rises and shaft rotation becomes uneven. A second parallel train remains stable. Give an immediate priority, two comparisons between trains and an operating response if the feed split is unequal.",
      "Keep staff outside the rotating equipment hazard area and escalate the abnormal mechanical load under the equipment protection plan. Compare actual flow split and influent organic loading to each train. Check drive condition through qualified maintenance. If one train is overloaded, rebalance within each unit's hydraulic and organic limits and track load, rotation and downstream performance.",
      "Protects people and equipment before troubleshooting.",
      "Compares flow and organic loading across the trains.",
      "Corrects a confirmed imbalance within capacity and monitors the effect."
    ),
    item("A2-04", "Operations", "short",
      "Effluent ammonia is low but nitrate is high. The anoxic zone now reads 1.5 mg/L dissolved oxygen just after a large increase in internal recycle. Explain why additional recycle might hurt nitrogen removal, which readings would test that idea and a way to assess an adjustment.",
      "The recycle can transfer oxygen along with nitrate. The extra oxygen consumes available electron donor before nitrate reduction can proceed. Verify the oxygen profile and compare nitrate entering and leaving the anoxic zone with actual recycle flow. Trial a controlled change within the approved range and track both effluent nitrate and ammonia so nitrification is protected.",
      "Links oxygen carryover to the reduced capacity for nitrate removal.",
      "Checks anoxic oxygen and nitrate changes against measured flow.",
      "Uses a controlled trial and verifies removal and nitrification together."
    ),
    item("A2-05", "Operations", "math",
      "A plant sends 24,000 gal/day of digested sludge at 2.5% solids to a press. Assume 8.34 lb/gal for the feed, 96% dry solids capture and cake at 24% solids. How many wet US tons of cake per day will require hauling? Give a dispatch decision if each available truck carries 9 wet tons and the plant has no unused cake storage.",
      "Feed contains 24,000 × 8.34 × 0.025 = 5,004 lb/day of dry solids. Captured solids are 5,004 × 0.96 = 4,803.84 lb/day. Cake weighs 4,803.84 ÷ 0.24 = 20,016 lb/day or 10.008 wet tons/day. Schedule at least two loads because a single 9-ton load leaves cake behind.",
      "Calculates 5,004 dry lb/day and applies 96% capture.",
      "Calculates approximately 10.01 wet US tons/day at 24% solids.",
      "Schedules at least two loads given the payload and lack of storage."
    ),
    item("A2-06", "Operations", "short",
      "Two parallel plants share an outfall. Plant East has high soluble phosphorus after a feed change. Plant West has high particulate phosphorus after a filter outage. Explain why one common feed increase could fail, and propose an investigation and separate control action for each site. Describe how you would verify the combined result.",
      "Extra chemical may convert dissolved phosphorus into more suspended material, which a failing filter can pass. At East I would check actual active dose and pH, confirm the change with a treatment trial and correct the feed under the approved plan. At West I would inspect upstream solids loss, restore filtration or redistribute load within capacity. I would verify phosphorus fractions at each plant and compare flow-weighted total phosphorus with measured outfall results under the permit.",
      "Explains why precipitation alone may fail when solids removal is impaired.",
      "Checks and corrects East's soluble phosphorus control based on evidence.",
      "Addresses West's solids capture and available hydraulic capacity.",
      "Verifies the combined outcome using flow and final effluent quality."
    ),
    item("A2-07", "Maintenance", "math",
      "A pump delivers 1,980 gal/min against 66 ft of total dynamic head. Electrical input is 33 kW. Use hydraulic hp = gpm × ft ÷ 3,960 for water and 0.746 kW per hp. Find wire-to-water efficiency. An earlier test at the same duty gave 82%. Give one verification step before ordering a rebuild.",
      "Hydraulic output is 1,980 × 66 ÷ 3,960 = 33 hp or 24.618 kW. Wire-to-water efficiency is 24.618 ÷ 33 × 100 = 74.6%. This is 7.4 percentage points below the earlier test. Verify the flow and head instruments and repeat with calibrated input power measurement at the same duty.",
      "Obtains 33 hydraulic hp or about 24.62 kW.",
      "Computes 74.6% and recognizes a decline from 82%.",
      "Checks measurement or operating comparability before assigning a hardware fault."
    ),
    item("A2-08", "Maintenance", "short",
      "The only valve isolating a process header passes flow during a planned outage. State your decision on opening the line and how the job could be made ready.",
      "Stop the line opening and maintain the exclusion zone. Have authorized staff revise the isolation plan to provide effective separation, control stored energy and verify a safe zero-energy condition before releasing the work.",
      "Stops the work when the isolation fails.",
      "Requires effective isolation and verified energy control before resuming."
    ),
    item("A2-09", "Maintenance", "short",
      "The vibration trend on a belt-driven blower rose immediately after a drive replacement. Explain the checks you want before returning it to normal duty and how you will establish that the repair is successful.",
      "Have qualified staff inspect alignment, tension, mounting and guards under the energy control procedure. After authorized restart, compare vibration and motor current with the baseline at matched speed and load and verify stable air delivery.",
      "Identifies drive-related checks and protection during inspection.",
      "Compares post-repair condition at a comparable operating point."
    ),
    item("A2-10", "Maintenance", "short",
      "A modified bypass pipe is present in the field but missing from the latest drawings. What record correction and operating verification should the owner require before the next planned isolation?",
      "Reconcile the route, valve tags and authorization with the approved work. Under Michigan R 299.2956 the owner maintains accurate, reproducible as-built plans and specifications. Verify the revised isolation boundaries in the field with operations and maintenance before releasing the job.",
      "Updates the owner's reproducible as-built records to reflect current conditions.",
      "Verifies the actual route and isolation boundaries with the responsible staff."
    ),
    item("A2-11", "Laboratory", "math",
      "An effluent test for total phosphorus gives 0.38 mg/L in the unspiked aliquot and 0.80 mg/L in the spiked aliquot. The added standard should contribute 0.50 mg/L at final volume. Calculate recovery from the increase over the unspiked result. The method's specified recovery range for this exercise is 85–115%. What should happen next?",
      "The measured increase is 0.80 − 0.38 = 0.42 mg/L. Recovery is 0.42 ÷ 0.50 × 100 = 84%. Flag the low recovery and investigate matrix effects and preparation with the other controls under the applicable quality plan.",
      "Calculates 84% recovery after subtracting the unspiked concentration.",
      "Flags the low recovery and calls for a documented investigation."
    ),
    item("A2-12", "Laboratory", "short",
      "A 24-hour sampler took equal aliquots every hour while the flow tripled for six hours. The permit requires a flow-proportional composite. Explain the likely weighting error and how you would handle the result.",
      "The equal-time sample gives the high-flow interval less weight than its share of the daily volume. The direction of the concentration error depends on the pollutant pattern. Document the deviation, follow permit notification and data qualification requirements, correct the sampler and obtain a valid sample when allowed.",
      "Recognizes underweighting of peak volume without assuming a concentration bias direction.",
      "Addresses the deviation, required reporting and collection of a valid sample."
    ),
    item("A2-13", "Laboratory", "short",
      "A technician reports a normal result from an instrument whose end-of-run calibration check failed. The previous check passed four hours earlier. Define the scope of your review and the basis for releasing any affected data.",
      "Flag results back to the last acceptable check and retain the instrument record. Apply the method's failure procedure, verify calibration and reanalyze eligible samples within holding times. Release or qualify results only as the method, quality plan and permit allow.",
      "Identifies and preserves the potentially affected results since the last acceptable check.",
      "Uses the method and quality requirements to decide reanalysis and release."
    ),
    item("A2-14", "Laboratory", "math",
      "A reporting exercise uses a monthly geometric mean of four positive counts, 20, 40, 80 and 160 per 100 mL. Multiply the four counts and take the fourth root. Compare the result to a hypothetical limit of 60 per 100 mL. Show why using an arithmetic mean would change the decision.",
      "The product is 10,240,000. Its fourth root is about 56.57 per 100 mL, below 60. The arithmetic mean is (20 + 40 + 80 + 160) ÷ 4 = 75 per 100 mL. Using that statistic would incorrectly indicate an exceedance.",
      "Uses all four values and the fourth root to obtain about 56.6 per 100 mL.",
      "Compares the geometric mean correctly to the stated limit.",
      "Obtains 75 by arithmetic averaging and explains the reversed decision."
    ),
    item("A2-15", "Management", "math",
      "A proposed blower upgrade costs $210,000 installed. It reduces metered demand by 50 kW during 7,000 operating hours each year. Energy costs $0.12/kWh and added annual service costs $7,000. Calculate the net annual saving and simple payback. Give one operating risk to address before procurement.",
      "The avoided energy is 350,000 kWh/year, worth $42,000/year. Net savings are $42,000 − $7,000 = $35,000/year. Simple payback is $210,000 ÷ $35,000 = 6 years. Confirm that the new unit can meet peak oxygen demand and operate efficiently at low demand while preserving standby capacity.",
      "Obtains $42,000 gross annual energy savings.",
      "Deducts service cost and finds $35,000/year net and a six-year simple payback.",
      "Identifies a capacity, reliability or operating-range risk for procurement."
    ),
    item("A2-16", "Management", "short",
      "A Michigan Class A facility is replacing its permanent superintendent. A Class B certificate holder knows the process well. Under R 299.2952, advise the owner on eligibility, responsibility and written notice.",
      "The owner must designate a properly certified superintendent in responsible charge of day-to-day operation and maintenance. A Class B certificate alone is below the Class A requirement. The owner must notify the department in writing within 10 days after replacement and provide the superintendent's address and telephone number with the designation.",
      "Gives the owner responsibility for designating the superintendent in day-to-day charge.",
      "Requires Class A certification for this facility.",
      "Specifies written notice within 10 days of replacement and contact details."
    ),
    item("A2-17", "Management", "essay",
      "A metal finisher wants to double its permitted flow to the municipal sewer. It promises the same pollutant concentrations. Write a recommendation to the utility director explaining the load implications, information needed from the industry, pretreatment review, discharge controls and your conditions for any approval.",
      "Recommendation. Keep the current authorization in place while the control authority evaluates the request. At unchanged concentration, twice the flow gives twice the pollutant mass. I would request production schedules, peak flows, representative pollutant data and a description of pretreatment and spill controls.\n\nReview. Compare peak and average loads with hydraulic capacity, available pollutant allocations, sludge quality constraints and the plant's discharge permit. Have the control authority review applicable categorical standards, prohibitions and local limits, including interference and pass-through risks.\n\nDecision. Require any needed control upgrades and written authorization before the increase. I would specify monitoring locations, sampling frequency, reporting and an escalation process for excursions. Reassess compliance and headroom with measured loads after any approved change.",
      "Explains the doubling of mass at unchanged concentration.",
      "Requests representative flow, process and pollutant information.",
      "Assesses the plant, biosolids and receiving-water constraints.",
      "Includes local and applicable federal pretreatment requirements.",
      "Conditions any increase on appropriate controls and written authorization.",
      "Defines follow-up monitoring and a response to excursions.",
      "Presents a clear recommendation supported by evidence and decision criteria."
    ),
    item("A2-18", "Management", "essay",
      "A new treatment facility will start up in four months. Several experienced staff will retire shortly after startup and the night crew has never operated the new process. Write a phased superintendent's plan for the owner. Include Michigan R 299.2952 and R 299.2957, staffing, practical training, emergency readiness and a measurable acceptance decision.",
      "Before startup. The owner should employ a properly certified operator during construction and before operation to take charge when the facility goes into service. That operator should learn each system with the commissioning team. I would map required skills against every shift, use overlapping assignments to transfer knowledge and arrange qualified relief.\n\nManual and training. Submit the facility operation and maintenance manual to the department for review, approval and filing 60 days before operation. Document unit functions, startup, shutdown, periodic maintenance and emergency adjustments. Train staff before and after startup. Use supervised demonstrations, including a night-shift response to a simulated equipment loss, and record competency sign-offs.\n\nAcceptance. Before release, verify essential equipment, permit monitoring, alarm response and qualified coverage on each shift. Defer unsupported operation, assign corrective training and retest gaps. After startup I would review excursions and response times with shift leads and update the manual and training log.",
      "Identifies certified leadership during construction and before operation.",
      "Plans qualified coverage and knowledge transfer on all shifts.",
      "Includes manual submission to the department 60 days before operation.",
      "Covers required unit procedures, maintenance and emergency response.",
      "Provides practical training before and after startup.",
      "Includes a realistic emergency exercise and observable competency checks.",
      "Uses measurable acceptance criteria and addresses gaps before release.",
      "Organizes responsibilities and decisions into a clear phased plan."
    ),
  ];
}

function b1() {
  return [
    item("B1-01", "Operations", "fill",
      "Complete the sentence. The flow of settled activated sludge pumped from a secondary clarifier back to the aeration process is called ____.",
      "Return activated sludge, commonly abbreviated RAS.",
      "Identifies return activated sludge or RAS."
    ),
    item("B1-02", "Operations", "math",
      "A rectangular primary clarifier has an effective length of 80 ft, width of 30 ft and water depth of 12 ft. Flow is 1.8 MGD. Use 7.48 gal/ft³. Calculate the theoretical detention time in hours. Would the unit meet a site planning minimum of 2.5 hours? Explain one reason actual detention may be shorter.",
      "Volume is 80 × 30 × 12 = 28,800 ft³, or 215,424 gal. Flow is 1,800,000 ÷ 24 = 75,000 gal/hour. Theoretical detention is 215,424 ÷ 75,000 = 2.87 hours, above 2.5 hours. Short-circuiting or accumulated sludge could reduce the effective contact time.",
      "Calculates 28,800 ft³ and 215,424 gal.",
      "Converts flow to 75,000 gal/hour or an equivalent consistent basis.",
      "Obtains about 2.87 hours and compares it with 2.5 hours correctly.",
      "Identifies a cause of shorter actual detention."
    ),
    item("B1-03", "Operations", "short",
      "One secondary clarifier has a rising sludge blanket and cloudy overflow. Its twin on the same mixed liquor remains clear. Give two local causes, a check for each and a way to verify a correction.",
      "One unit may be taking excess flow. Compare the split and the weir loading. Its sludge withdrawal may also be restricted, so compare actual return flow with pump settings and check the suction path under safe procedures. Correct the confirmed imbalance within equipment limits and follow blanket depth and overflow clarity on both units.",
      "Links hydraulic imbalance to a flow split or weir check.",
      "Links a second local cause to a specific check, such as measured sludge withdrawal.",
      "Corrects a confirmed cause within operating limits.",
      "Checks that the affected unit recovers without harming its twin."
    ),
    item("B1-04", "Operations", "math",
      "A plant receives 2.5 MGD with 240 mg/L suspended solids. The primary effluent contains 90 mg/L at the same flow. Calculate primary removal as a percentage and as lb/day. Use 8.34 lb per million gallons per mg/L.",
      "The drop is 240 − 90 = 150 mg/L. Removal is 150 ÷ 240 × 100 = 62.5%. Removed mass is 2.5 × 150 × 8.34 = 3,127.5 lb/day.",
      "Finds the 150 mg/L concentration difference.",
      "Divides by the influent value to obtain 62.5%.",
      "Calculates about 3,128 lb/day of suspended solids removed."
    ),
    item("B1-05", "Maintenance", "fill",
      "Fill in the missing term. Vapor bubbles that form at low pressure inside a centrifugal pump and then collapse, potentially pitting the impeller, are a sign of ____.",
      "Cavitation.",
      "Identifies cavitation."
    ),
    item("B1-06", "Maintenance", "short",
      "A chemical metering pump strokes at its normal rate, yet the day tank level barely changes and the residual is low. Describe how to verify the feed problem, two causes to inspect and the condition for returning the pump to service.",
      "Use the approved closed calibration system to verify actual delivery and cross-check the residual. Qualified staff should isolate the equipment and check for gas binding, a blocked suction path or faulty check valves. Restore duty after confirming the specified output, containment and residual response.",
      "Verifies actual output independently of the stroke indicator.",
      "Names two plausible delivery faults and addresses safe inspection.",
      "Requires a successful delivery and residual check before normal operation."
    ),
    item("B1-07", "Maintenance", "math",
      "Two identical pumps should share operating time equally. During a 30-day month pump 1 records 432 hours and pump 2 records 288 hours. Find each pump's share of total run time and the hours that would have to shift from pump 1 to pump 2 for an equal split. Give one check before changing the rotation.",
      "Combined run time is 720 hours. Pump 1 ran 432 ÷ 720 = 60% and pump 2 ran 40%. The equal target is 360 hours each, so transfer 72 duty hours. Review availability and the lead-lag sequence to see whether faults or maintenance took pump 2 out of rotation.",
      "Finds 720 total pump-hours.",
      "Reports 60% for pump 1 and 40% for pump 2.",
      "Calculates a shift of 72 hours to achieve 360 hours per pump.",
      "Checks availability, condition or control logic before adjusting duty."
    ),
    item("B1-08", "Laboratory", "fill",
      "A field technician collects one individual sample at one location and instant, without combining it with any other portion. This is a ____ sample.",
      "A grab sample.",
      "Identifies a grab sample."
    ),
    item("B1-09", "Laboratory", "math",
      "A prepared filter weighs 1.2456 g before a suspended solids test and 1.2576 g after drying and cooling to constant mass. The analyst filtered 200 mL of sample. Calculate the suspended solids concentration in mg/L and show both unit conversions.",
      "Net retained solids are 1.2576 − 1.2456 = 0.0120 g or 12.0 mg. The sample is 0.200 L. The concentration is 12.0 ÷ 0.200 = 60 mg/L.",
      "Subtracts the tare and converts 0.0120 g to 12.0 mg.",
      "Converts the sample to 0.200 L.",
      "Divides the retained mass by the volume to obtain 60 mg/L."
    ),
    item("B1-10", "Laboratory", "short",
      "The pH of a basin reads 5.7 on a portable meter and 7.2 on the installed probe. The shift wants to change chemical feed immediately. Describe your checks and the basis for making an operating change.",
      "Compare the instruments at the same place and time on a representative fresh sample, allowing readings to stabilize. Check electrodes, temperature readings and the response to valid buffers spanning the expected range. Obtain another verified reading if needed. Document the discrepancy and adjust feed under the operating procedure only on reliable evidence.",
      "Controls for sample location, timing and representativeness.",
      "Checks instrument condition and temperature response.",
      "Verifies calibration or obtains independent confirmation.",
      "Bases any adjustment on reliable data and records the discrepancy."
    ),
    item("B1-11", "Management", "fill",
      "Under Michigan R 299.2953, the normal interval for filing treatment facility operating reports, unless the department designates a different interval, is ____.",
      "Monthly, meaning each month.",
      "Supplies monthly or an equivalent expression."
    ),
    item("B1-12", "Management", "short",
      "The superintendent will be unavailable when a Michigan facility operating report is due. Under R 299.2953, who may arrange a substitute, what condition applies to that person and what information must the report cover?",
      "The owner may appoint a substitute acceptable to the department. The prescribed report must show treatment effectiveness and the quantity and quality of the liquid wastes discharged to state waters.",
      "Identifies the owner as responsible for appointing a substitute.",
      "Requires a substitute acceptable to the department.",
      "Includes treatment effectiveness and both discharge quantity and quality."
    ),
    item("B1-13", "Management", "short",
      "A resident reports odors near the headworks on still evenings. Outline four steps for receiving, investigating, communicating and closing the complaint while protecting the crew.",
      "Log the caller's location, time, wind and description. Assign trained staff to review the headworks and odor control records and check conditions under the gas safety plan. Use the designated contact to communicate verified findings and a follow-up time. Record corrective work and check for recurrence under comparable conditions before closure.",
      "Records time, location and useful odor or weather details.",
      "Investigates credible sources with appropriate gas precautions.",
      "Provides a contact and a realistic follow-up based on verified facts.",
      "Documents corrective work and checks for recurrence."
    ),
    item("B1-14", "Management", "math",
      "The operating plan requires two qualified people on duty around the clock for a seven-day week. Eight qualified operators can each work 40 regular hours, but one has 24 hours of approved leave that week. Find the required labor hours, available regular hours and shortfall. Describe a safe coverage decision.",
      "Required coverage is 2 × 24 × 7 = 336 person-hours. Regular availability is 8 × 40 − 24 = 296 person-hours. The gap is 40 person-hours. Arrange qualified relief and check qualifications, rest requirements and two-person coverage on each shift before approving the roster.",
      "Computes 336 required person-hours.",
      "Allows for leave and finds 296 regular hours available.",
      "Calculates a 40-hour shortfall.",
      "Secures qualified relief and verifies actual shift coverage and rest."
    ),
  ];
}

function b2() {
  return [
    item("B2-01", "Operations", "math",
      "A final clarifier is 80 ft in diameter. Net wastewater flow rises to 4.2 MGD. Using net flow and π = 3.1416, calculate the surface overflow rate in gal/ft²/day and compare it with the plant wet-weather alert of 800 gal/ft²/day. What first check would you make?",
      "Surface area is 3.1416 × 40² = 5,026.56 ft². The rate is 4,200,000 ÷ 5,026.56 = about 836 gal/ft²/day. This exceeds the alert. Verify the flow reading and inspect the blanket and overflow before redistributing flow within available capacity.",
      "Uses the 40 ft radius to obtain about 5,027 ft².",
      "Calculates about 836 gal/ft²/day from net flow.",
      "Recognizes the alert and identifies an immediate operating check."
    ),
    item("B2-02", "Operations", "short",
      "After a sudden increase in feed to a heated anaerobic digester, volatile acids rise, alkalinity falls and gas production begins to drop. Interpret the pattern, identify a protective response and give the evidence needed before resuming the previous loading.",
      "The change suggests an organic overload with acid accumulation and declining buffer capacity. Confirm feed records and measurements, check heat and mixing, and stabilize loading under the digester operating plan with approved alternate solids handling. Resume gradually only as the acid and alkalinity trends, pH and gas production recover.",
      "Interprets the combined trends as possible digester imbalance.",
      "Verifies the change and protects the process under the operating plan.",
      "Names evidence of recovery before gradually restoring load."
    ),
    item("B2-03", "Operations", "short",
      "An ultraviolet system alarms for low delivered dose during high flow. Lamp status shows all banks on. Give two other factors that could lower dose, how to distinguish them and an immediate operational response.",
      "High flow can reduce exposure time and poor UV transmittance can reduce the intensity reaching the water. Compare verified channel flow and transmittance with the validated operating envelope and check sensor condition. Use an available validated parallel bank or approved flow management, verify restored dose and follow reporting procedures if required.",
      "Explains one hydraulic and one water quality effect on dose.",
      "Checks the corresponding measurements against operating limits.",
      "Uses an authorized response and verifies dose recovery."
    ),
    item("B2-04", "Operations", "math",
      "A mixed liquor sample settles to 420 mL/L in 30 minutes. MLSS is 3,000 mg/L. Calculate the sludge volume index in mL/g. The plant's usual range is 85–110 mL/g. Interpret the result and name one follow-up measurement.",
      "MLSS is 3.0 g/L. The sludge volume index is 420 ÷ 3.0 = 140 mL/g. This is above the usual range and indicates a larger settled volume per gram. Check clarifier blanket depth, settleability trends or effluent suspended solids for evidence of worsening performance.",
      "Converts MLSS to 3.0 g/L.",
      "Calculates 140 mL/g.",
      "Explains the high value and gives a useful follow-up measurement."
    ),
    item("B2-05", "Operations", "math",
      "A 0.80 million gallon aeration basin contains 2,400 mg/L MLVSS. Primary effluent enters at 2.4 MGD with 160 mg/L BOD. Use 8.34 as the US mass conversion factor. Calculate the applied BOD load, volatile solids inventory and food-to-microorganism ratio based on this basin alone.",
      "Applied load is 2.4 × 160 × 8.34 = 3,202.56 lb BOD/day. Inventory is 0.80 × 2,400 × 8.34 = 16,012.8 lb MLVSS. The ratio is 3,202.56 ÷ 16,012.8 = 0.20 lb BOD per lb MLVSS per day.",
      "Calculates about 3,203 lb BOD/day entering the basin.",
      "Uses basin volume to obtain about 16,013 lb MLVSS.",
      "Reports 0.20 lb BOD per lb MLVSS per day."
    ),
    item("B2-06", "Operations", "short",
      "A hauler arrives for a biosolids load during frozen ground conditions. The approved destination has become unavailable and the driver proposes a nearby field. What should the operator verify before release and how should the plant manage the delay?",
      "Hold the load until the approved management plan, site eligibility, weather restrictions and required material records are verified. Consult the responsible lead about an authorized alternative and check available storage. Document disposition and use the contingency plan if delay threatens storage capacity.",
      "Holds the load pending verification of site and seasonal restrictions.",
      "Confirms the material records and authorization for the actual destination.",
      "Plans for storage or a compliant alternative and documents the decision."
    ),
    item("B2-07", "Maintenance", "math",
      "A 600 ft² wet well drops 1.5 ft over 12 minutes with one pump running. Steady inflow is 110 gal/min. Use 7.48 gal/ft³ and assume a constant cross-section. Estimate the pump delivery rate. The last comparable test measured 780 gal/min. How large is the drop in delivery?",
      "The net change is 600 × 1.5 × 7.48 = 6,732 gal or 561 gal/min. The pump also handles the incoming 110 gal/min for a total of 671 gal/min. This is 780 − 671 = 109 gal/min below the earlier test.",
      "Converts the level change to a 561 gal/min net drawdown.",
      "Adds inflow to obtain 671 gal/min delivered.",
      "Finds a decline of 109 gal/min under comparable conditions."
    ),
    item("B2-08", "Maintenance", "short",
      "A pump stops normally but the discharge line bangs and the shaft briefly reverses. What fault is worth investigating, how would you arrange the inspection and what would you verify afterward?",
      "A slow or fouled check valve could permit reverse flow before sudden closure. Transfer service safely and have authorized staff isolate energy, secure the line against flow and relieve trapped pressure before inspection. Under the approved restart plan, verify stable pressure and the absence of reverse rotation during a monitored stop.",
      "Connects reverse flow or delayed valve closure to the observed transient.",
      "Requires isolation of mechanical, electrical and hydraulic hazards as applicable.",
      "Checks pressure and shaft behavior on a controlled return to service."
    ),
    item("B2-09", "Maintenance", "short",
      "A flow reading from an open-channel flume drifts high after storms. Give two physical or instrument checks, explain how either fault could raise the reading and state how you would validate the correction.",
      "Check for debris or downstream backwater that changes the head relationship. Check the sensor reference against the correct staff gauge location and datum. Excess head or a high sensor offset can inflate indicated flow. After correction compare independent head readings and the applicable rating against the displayed flow at several rates.",
      "Checks the channel or submergence conditions.",
      "Checks the instrument reference and explains how an error could bias flow high.",
      "Verifies the correction independently under more than one flow condition."
    ),
    item("B2-10", "Maintenance", "short",
      "An automatic standby generator starts during a scheduled exercise, but the critical load indicator remains at zero. Describe the information to gather, the escalation decision and the demonstration needed to close the work order.",
      "Determine whether the scheduled test was an unloaded exercise and review transfer status and event logs from the normal operator interface. If transfer was required, report an unresolved standby failure and arrange contingency coverage and qualified electrical service. Close only after an authorized load test demonstrates transfer, stable service to critical loads and proper return.",
      "Distinguishes an unloaded exercise from an intended transfer test.",
      "Escalates a failed required transfer and arranges safe coverage.",
      "Requires documented proof of critical load supply and return."
    ),
    item("B2-11", "Laboratory", "math",
      "A diluted effluent sample reads 1.8 mg/L as nitrate-N. The analyst brought 20.0 mL of original sample to a final volume of 100.0 mL. The instrument did not correct for dilution. Find the original concentration as nitrate-N and compare it with an internal action level of 8 mg/L as N.",
      "The dilution factor is 100 ÷ 20 = 5. The original concentration is 1.8 × 5 = 9.0 mg/L as nitrate-N. This exceeds the 8 mg/L action level by 1.0 mg/L as N.",
      "Uses a dilution factor of five.",
      "Reports 9.0 mg/L on the nitrogen basis.",
      "Identifies the 1.0 mg/L excess over the internal action level."
    ),
    item("B2-12", "Laboratory", "short",
      "A cooler contains two sample bottles with the same label but the chain of custody lists different sampling points. Both samples are due for analysis soon. How should you handle identity, timing and records?",
      "Secure the bottles and flag the discrepancy. Consult the sampler and original field records immediately for traceable evidence of identity. If identity cannot be established, arrange recollection while observing holding time and reporting requirements. Retain the original records and document the resolution under the quality procedure.",
      "Keeps uncertain samples from being assigned to an unverified point.",
      "Uses traceable evidence or recollects with attention to deadlines.",
      "Preserves records and documents the resolution."
    ),
    item("B2-13", "Laboratory", "short",
      "An unlabeled flask has leaked onto the laboratory bench and a worker reports eye irritation. Give your first priorities, how you will decide who may clean the spill and what to record before normal work resumes.",
      "Alert others, keep people away, help the worker reach the emergency eyewash safely and activate the exposure and medical response plan. Treat the unknown release under the chemical hygiene and emergency procedures. Trained responders must assess the hazard and authorize cleanup and reoccupation. Record exposure, material identification if established, response actions and any affected samples.",
      "Protects personnel and initiates immediate exposure care.",
      "Restricts cleanup and clearance to appropriately trained responders.",
      "Documents the incident and potential impact on samples."
    ),
    item("B2-14", "Laboratory", "math",
      "A 24-hour flow-proportional composite uses 120 mL per 50,000 gal. The total flow is 2.0 million gallons and the pulse counter began at zero. The sampler bottle can hold 4.0 L. Calculate the expected number of aliquots, required volume and capacity shortfall. Give a preventive action for the next run.",
      "The sampler should collect 2,000,000 ÷ 50,000 = 40 aliquots. They require 40 × 120 = 4,800 mL or 4.8 L, which exceeds capacity by 0.8 L. Use a larger approved container with ample margin and check cooling and programming before restarting.",
      "Calculates 40 aliquots.",
      "Finds 4.8 L required and a 0.8 L shortfall.",
      "Chooses a suitable preventive change that preserves the sampling requirements."
    ),
    item("B2-15", "Management", "short",
      "Planned work on the only operating filter is expected to degrade effluent quality. Under Michigan R 299.2955(3), what should the owner explore first, and what conditions apply if degradation is unavoidable?",
      "First evaluate alternatives such as temporary treatment or staging to avoid loss of quality. If degradation cannot be avoided, schedule the maintenance during a noncritical water quality period and carry it out in a manner approved by the department. Check the discharge permit separately.",
      "Explores a practical way to prevent degradation.",
      "Identifies scheduling during a noncritical water quality period.",
      "Requires a department-approved manner of work."
    ),
    item("B2-16", "Management", "short",
      "A delivery driver reports that a tote containing a concentrated treatment chemical is leaking in the unloading area. Address worker protection, containment duties under Michigan R 299.2955(4) and how you will determine reporting needs.",
      "Suspend unloading, isolate the area and activate the site response plan. Use trained responders and compatible containment to prevent material reaching drains or surface water. Verify where the loss went and how much escaped, escalate immediately to the responsible lead and make all required notifications under the applicable response and reporting rules.",
      "Stops the operation and protects staff under the response plan.",
      "Provides reasonable containment measures suited to the release.",
      "Assesses the extent promptly and escalates for required reporting."
    ),
    item("B2-17", "Management", "essay",
      "A qualified day operator discovers that night crews have been acknowledging repeated high-level alarms without recording field checks. Write a coaching and verification plan that protects current operations, establishes what happened and improves shift performance.",
      "Immediate coverage. I would have the shift lead verify the current level and pump status safely and arrange backup coverage if the level is rising. I would preserve alarm and historian records and promptly escalate any actual spill or reporting concern.\n\nCoaching. I would review logs and interview each crew privately to distinguish missing records from missing checks. Using a supervised alarm exercise, I would require each operator to demonstrate verification, escalation, response and a time-stamped log entry.\n\nFollow-up. The supervisor would compare alarm history with shift records for the next two weeks. Each alarm should have a documented response. I would investigate gaps and repeat coaching or change staffing and procedures as warranted.",
      "Protects current operations and escalates an actual incident.",
      "Uses records and staff accounts to establish the facts.",
      "Provides a practical demonstration and records the expected response.",
      "Assigns a measurable follow-up check with a deadline.",
      "Organizes the plan clearly and treats the staff fairly."
    ),
    item("B2-18", "Management", "essay",
      "A dairy proposes releasing a large cleaning batch into the sewer every Friday evening. The plant has experienced low pH and increased oxygen demand on similar evenings. Write a response for management and the industrial contact. Include the information needed, control options, monitoring and what the night shift should do if a release causes an upset.",
      "Request. I would ask the dairy to hold the proposed change pending review by the control authority. We need batch volume, rate, timing, pH, organic strength, cleaning agents and existing authorization. Compare the possible peak mass and pH change with plant capacity, sewer use requirements and applicable pretreatment limits.\n\nControls. Evaluate approved equalization or source treatment at the dairy and a documented release schedule. Agree on advance notice, a 24-hour contact and monitoring of industrial flow, pH and organic strength alongside plant influent pH and aeration demand.\n\nResponse. If an upset occurs, the shift lead should protect staff, verify readings and contact the superintendent and designated industrial responder immediately. Use the approved process response, preserve event data and samples where safe, and follow all required reporting. Review the results with the dairy and control authority before further releases.",
      "Requests a useful profile of volume, timing and pollutant characteristics.",
      "Assesses peak effects and applicable industrial discharge controls.",
      "Conditions changes on authorization and proposes source controls.",
      "Defines contact arrangements and monitoring at the source and plant.",
      "Gives the shift a safe operating and escalation plan.",
      "Preserves evidence and follows reporting duties.",
      "Communicates the requested decision and subsequent responsibilities clearly."
    ),
  ];
}
