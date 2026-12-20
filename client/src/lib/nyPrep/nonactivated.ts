import type { GradeGuide } from "./types";
import { nyGrade, treatment } from "../nyWastewaterGuide";

// Section indices follow nyWastewaterGuide.ts for NYWEA Grades 1–4 without an A.
// The public exercises below are independent of the paid practice and mock pools.
const references = (grade: string) => [
  { title: "NYWEA · Hours and task logs for non-operator titles", url: "https://nywea.org/wp-content/uploads/2026/12/Experience-Requirements-for-Non-Operator-Titles-prev-Task-Logs-for-Non-Operators-V2.pdf" },
  { title: "NYWEA · Statement of experience by title and plant", url: "https://nywea.org/wp-content/uploads/2026/11/Operations-Experience-Form-fillable-11.26-002.pdf" },
  { title: "NYWEA · Exam resources and application", url: "https://nywea.org/operator-certification/certification/" },
  { title: "WPI · Outline linked for Grade " + grade, url: nyGrade(treatment, grade)!.outline },
];
const manual = {
  title: "DEC and NYWEA certification manual · pp. 1–8",
  url: "https://nywea.org/wp-content/uploads/2025/03/CertificationManual_Update_12.17.2024-revised-forms-and-website-links-3.12.2025.pdf",
};
const formulas = {
  title: "NYWEA exam resources · Wastewater formula and conversion table",
  url: "https://nywea.org/wp-content/uploads/2024/04/WWT-FCT_081023_with-Pie-Wheels.pdf",
};
const instructions = (grade: 2 | 3 | 4) => ({
  title: "NYWEA · Grade " + grade + " qualification instructions",
  url: `https://nywea.org/wp-content/uploads/2024/02/Grade-${grade}-${grade}A-Instructions.pdf`,
});
const monitoring = {
  title: "EPA · Monitoring and reporting requirements",
  url: "https://www.epa.gov/sites/default/files/2015-09/documents/pwm_chapt_08.pdf",
};
const pumps = {
  title: "US Department of Energy · Improving pumping system performance",
  url: "https://www.energy.gov/sites/prod/files/2014/05/f16/pump.pdf",
};
const solids = {
  title: "EPA · Centrifuge thickening and dewatering",
  url: "https://www.epa.gov/sites/default/files/2018-11/documents/centrifuge-thickening-dewatering-factsheet.pdf",
};
const nutrientControl = {
  title: "EPA · Nutrient control design manual",
  url: "https://www.epa.gov/sites/default/files/2019-02/documents/nutrient-control-design-manual.pdf",
};

const guides: GradeGuide[] = [
  {
    grade: "1",
    title: "Follow a flow surge through a lagoon plant",
    scope: "Trace a rising inlet level from the screen to the outfall. Use an independent reading to distinguish a hydraulic restriction from a faulty signal, then document the effect on treatment.",
    eligibility: "Check your diploma or equivalent, six months of approved operation at a plant with a State Pollutant Discharge Elimination System (SPDES) discharge permit, and Basic Operations or accepted home study. For non-operator job titles, NYWEA requires 1,040 total hours including 520 hands-on hours documented in a signed task log. Follow the exact grade on your approval letter.",
    sections: [
      {
        title: "Check the signal before calling for a repair",
        lesson: "At a steady flow, debris caught on a bar screen raises the water level on its upstream side. A rise on both sides with little change in the difference suggests a downstream restriction. A dirty sensor can imitate either pattern. Compare the two indicated levels with fixed staff gauges from a safe position, using the same reference elevation.",
        fieldCheck: "Record the time, flow, upstream level and downstream level before and after a normal cleaning cycle. Flag any difference between local and remote readings.",
      },
      {
        title: "Confirm what a running machine delivers",
        lesson: "A green motor light tells you the drive is energized. A screen should lift screenings, and a pump should deliver flow. During a storm a pump can deliver its usual rate while the wet well rises because the inflow is even greater. Compare the flow meter, wet-well trend and operating pumps with the approved high-level response plan.",
        fieldCheck: "Identify the duty and standby equipment and the alarm that calls for additional capacity. Never reach into a moving screen to check its travel.",
      },
      {
        title: "Track water through a pond and contact tank",
        lesson: "A flow surge reduces the theoretical time available in a fixed volume. Blocked inlets or damaged baffles can create an even shorter path. In a facultative lagoon, algae release oxygen in daylight while respiration continues overnight. A sunny afternoon reading can hide low dissolved oxygen near dawn.",
        fieldCheck: "Compare pond readings at the same depth and location before sunrise and in the afternoon. Check the disinfection outlet separately against the plant procedure.",
      },
      {
        title: "Protect the meaning of a field result",
        lesson: "Use the sampling point and method in the permit or operating procedure. Note the exact time, sample location, instrument ID and calibration check. For dissolved oxygen, changes in temperature, agitation and exposure to air can change the reading. Use a verified field probe and allow the reading to stabilize at the intended depth.",
        fieldCheck: "If the probe fails its check, preserve the original reading and flag it. Use the approved backup procedure before interpreting a pond trend.",
      },
      {
        title: "Hand off a rising-level alarm",
        lesson: "A relief operator needs the order of events, the equipment still available and the next trigger for action. Record who received the call and when. Follow the plant’s response and reporting procedures immediately when required. A log entry by itself cannot satisfy a notification requirement.",
        fieldCheck: "For a jam, keep clear of the machine and request authorized isolation. Stored energy and an automatic restart can still injure someone after the motor stops.",
      },
    ],
    worked: {
      problem: "A contact tank has 18,000 US gal in service. Flow rises from 450 to 750 gal/min. The plant’s internal review trigger is a theoretical detention time below 30 minutes. Has the trigger been reached?",
      steps: [
        "At the earlier rate, 18,000 gal ÷ 450 gal/min = 40 minutes.",
        "At the new rate, 18,000 gal ÷ 750 gal/min = 24 minutes. The estimate falls 6 minutes below the review trigger.",
        "Report the trigger under the site plan. Confirm the measured flow, tank lineup and outlet results before drawing conclusions about disinfection.",
      ],
      takeaway: "Volume divided by flow is a planning estimate. It cannot show how long the fastest water stayed in the tank or establish permit compliance.",
    },
    sources: [
      ...references("1"), manual, formulas,
      { title: "EPA · Lagoon troubleshooting manual", url: "https://www.epa.gov/system/files/documents/2024-02/lagoon-troubleshooting-manual.pdf" },
      { title: "EPA · Preliminary treatment and mechanical screens", url: "https://www.epa.gov/system/files/documents/2023-10/tawebinar_preliminarywastewatertreatment_230725.pdf" },
      { title: "EPA · Primer for municipal wastewater treatment systems", url: "https://www.epa.gov/sites/default/files/2015-09/documents/primer.pdf" },
      { title: "OSHA · Control of hazardous energy", url: "https://www.osha.gov/control-hazardous-energy" },
    ],
    questions: [
      {
        section: 0, prompt: "During steady flow the upstream screen gauge rises 8 inches and the downstream gauge rises 1 inch. Both agree with the local level sensors. How did the head loss across the screen change?",
        choices: ["Head loss across the screen fell 7 inches", "Head loss across the screen rose 7 inches", "Head loss across the screen rose 9 inches", "Head loss across the screen rose 1 inch"],
        correct: 1, explanation: "Subtract the downstream rise from the upstream rise. The additional 7 inches of differential head suggests more resistance through the screen.",
      },
      {
        section: 0, prompt: "A local wet-well gauge and a portable meter both read 5 ft. The control room display has shown exactly 8 ft through two pump cycles. Where should troubleshooting start?",
        choices: ["The lead pump discharge valve", "The automatic pump start setting", "The wet-well drawdown volume", "The level signal timestamp"],
        correct: 3, explanation: "Two independent measurements agree, and the remote value never changes. Check for a stale signal or a fault in the measurement chain before diagnosing a hydraulic problem.",
      },
      {
        section: 0, prompt: "Which maintenance record would best show whether a pump bearing is getting worse?",
        choices: ["Vibration at the same point, speed and load over time", "Combined monthly run hours for all station pumps", "A list of starts at several different wet-well levels", "The last three discharge totals for the station"],
        correct: 0, explanation: "Repeatable vibration measurements can reveal a developing mechanical problem. Station totals combine different machines and operating conditions.",
      },
      {
        section: 1, prompt: "A storm brings 900 gal/min into a wet well. The running pump delivers its normal 700 gal/min, yet the level keeps rising. What best explains this?",
        choices: ["The running pump has lost its prime", "The pump is exceeding its rated capacity", "Inflow exceeds the running pump’s output", "The pump is emptying the well too quickly"],
        correct: 2, explanation: "The wet well gains 200 gallons every minute. Use the high-level response plan and check available standby capacity while the duty pump continues delivering flow.",
      },
      {
        section: 1, prompt: "The automatic screen finishes a cycle at steady flow. Which observation gives the best evidence that the cycle cleared the screen?",
        choices: ["A normal motor start appeared in the event log", "New debris reached the bin and head loss fell", "The operator acknowledged the upstream level alarm", "The motor ran for the scheduled number of seconds"],
        correct: 1, explanation: "Material removal and recovery of hydraulic capacity show the result of the cycle. A start or a timer only shows what the control system requested.",
      },
      {
        section: 1, prompt: "A feed pump should deliver 12 US gal/h. A calibrated drawdown column shows a 0.6 gal drop over 3 minutes at steady operation with no refill. What rate did the test show?",
        choices: ["12 gal/h", "1.8 gal/h", "3.6 gal/h", "20 gal/h"],
        correct: 0, explanation: "The pump draws 0.6 ÷ 3 = 0.2 gal/min. Multiply by 60 min/h to obtain 12 gal/h. The test confirms volume delivered at this setting.",
      },
      {
        section: 2, prompt: "A facultative pond has adequate dissolved oxygen at 3 p.m. but fish at the outlet show signs of stress before sunrise. Which observation would best test for a daily oxygen swing?",
        choices: ["Midday and sunset oxygen readings at the inlet", "Predawn pH and afternoon oxygen at the outlet", "Two afternoon oxygen profiles at opposite ends", "Predawn and afternoon oxygen at a fixed point"],
        correct: 3, explanation: "Photosynthesis stops in darkness while oxygen consumption continues. Paired measurements at the same location help distinguish a daily cycle from a sampling difference.",
      },
      {
        section: 2, prompt: "A section of the contact tank baffle breaks away. Flow and the water level stay constant. Which risk can the volume-over-flow calculation miss?",
        choices: ["A reduction in the rated capacity of the inlet pump", "A change in the calibration of the inlet meter", "A fast path from the inlet to the outlet", "A change in the recorded daily discharge volume"],
        correct: 2, explanation: "A damaged baffle can let some water reach the outlet early. The nominal detention time remains the same because the calculation uses only volume and flow.",
      },
      {
        section: 2, prompt: "A primary clarifier blanket rises after a sludge withdrawal pump is put back in service. The pump shows RUN. Which reading most directly checks whether solids are leaving?",
        choices: ["Sludge flow and solids content", "Clarifier hydraulic loading rate", "Sludge pump operating hours", "Incoming settleable solids"],
        correct: 0, explanation: "Sludge flow and its solids concentration indicate actual mass withdrawal. A running motor can drive a pump that delivers little or no sludge.",
      },
      {
        section: 2, prompt: "Flow doubles while the daily mass of active disinfectant fed stays constant. What happens to the applied dose in mg/L?",
        choices: ["It doubles", "It remains unchanged", "It rises by half", "It falls by half"],
        correct: 3, explanation: "The same mass is distributed through twice the volume. The applied dose halves. The measured residual will also depend on demand and contact conditions.",
      },
      {
        section: 3, prompt: "A technician measures pond oxygen in a bucket after shaking it during a long walk to the lab. What is the main concern?",
        choices: ["The original sampling depth was too shallow", "The bucket changed the sample’s dissolved solids", "Air exchange may have changed the oxygen concentration", "The reading represents the average oxygen of the pond"],
        correct: 2, explanation: "Agitation increases gas exchange. The delayed measurement may no longer represent conditions at the pond. Follow the approved field procedure at the sampling point.",
      },
      {
        section: 4, prompt: "A screen stops on overload while its selector remains in automatic mode. Which condition confirms safe energy control before staff clear the mechanism?",
        choices: ["The controller displays the local stop command", "Staff verified isolation of all hazardous energy", "The screen is outside its automatic cleaning window", "Staff have acknowledged the overload at both panels"],
        correct: 1, explanation: "A protective trip or timer pause can leave stored energy and restart potential. Authorized personnel must apply the site’s energy-control procedure and verify isolation.",
      },
    ],
  },
  {
    grade: "2",
    title: "Troubleshoot a trickling filter and its clarifier",
    scope: "Separate wetting, hydraulic loading and solids separation problems. Read the distribution pattern on the media, track the recycle stream and decide which measurements will distinguish likely causes.",
    eligibility: "Grade 2 calls for a diploma or equivalent, one year of approved operation at a SPDES-permitted plant scoring at least 31, Basic Operations, and Basic Laboratory or the DEC laboratory proficiency exam. For non-operator job titles, all 2,080 hours must meet the plant score requirement, including 1,040 hands-on hours documented in a signed task log.",
    sections: [
      {
        title: "Read the wetting pattern",
        lesson: "A blocked outlet on a rotating arm can leave a dry ring at one radius. A distributor that slows across the entire bed suggests a different problem. Check available hydraulic head and flow first on a water-driven unit. An abrupt change in rotation with steady flow calls for an inspection of the outlets, alignment and drive.",
        fieldCheck: "Observe several rotations from a designated safe point. Record where spray is missing relative to the hub. Refer close inspection to staff following the isolation procedure.",
      },
      {
        title: "Follow the recycle line",
        lesson: "Part of the clarified effluent can return to the distributor to keep the bed wet at low flow. Sketch the point where it joins primary effluent. The recycle ratio divides returned flow by primary effluent flow. Add the two flows to find what reaches the bed. If the return comes from beyond the final clarifier, both streams also pass through that clarifier.",
        fieldCheck: "Locate both meters on the process drawing. A totalizer after the junction already includes recycle. Adding it again inflates the apparent loading.",
      },
      {
        title: "Distinguish sloughing from ponding",
        lesson: "A trickling filter supports growth on media. Material detaches periodically and must settle in the next clarifier. A pulse of solids leaving the bed can be compatible with effective treatment if the clarifier captures them. Standing water on the media suggests restricted drainage or local hydraulic overload and can reduce air movement.",
        fieldCheck: "Log the position of any ponding, the condition of visible drains, the solids arriving at the clarifier, blanket depth and the final effluent trend. Match the observations to travel time.",
      },
      {
        title: "Compare samples across the same boundary",
        lesson: "A sample before the recycle junction measures the fresh feed. One after the junction includes treated water. A lower mixed concentration can result from dilution alone. Pair each sample with the flow through that point. Use comparable sample periods and check which analyses need immediate measurement.",
        fieldCheck: "Mark the fresh feed, mixed feed, filter outlet and final effluent on a sketch. Label every result with a point and time before calculating a change.",
      },
      {
        title: "Document the actual operating decision",
        lesson: "A useful shift record links an observation to the action taken, the operator responsible and the result after the process responds. For New York experience records, separate hands-on process operation from general maintenance and office work. Confirm the documentation rules for your job title with NYWEA.",
        fieldCheck: "Use the DEC-assigned plant score and the correct role when checking coverage. At a non-activated sludge plant scoring 31–55, the minimums are Grade 2 for chief and Grade 1 for assistant or shift operator.",
      },
    ],
    worked: {
      problem: "A 12,000 ft² trickling filter receives 0.72 million gallons per day (MGD) of primary effluent. A recycle pump supplies another 0.36 MGD. The internal operating plan calls for at least 80 gal/day/ft² of hydraulic loading. What changes if recycle stops?",
      steps: [
        "The initial recycle ratio is 0.36 ÷ 0.72 = 0.50. Total flow to the bed is 1.08 MGD.",
        "Initial hydraulic loading is 1,080,000 ÷ 12,000 = 90 gal/day/ft². Losing recycle reduces that to 720,000 ÷ 12,000 = 60 gal/day/ft².",
        "At the stated minimum, the bed needs 80 × 12,000 = 960,000 gal/day. The shortfall is 240,000 gal/day, or 0.24 MGD. Check distribution and approved standby capacity.",
      ],
      takeaway: "A stopped recycle pump can leave the bed short of water even when fresh influent stays steady. The minimum here belongs to this example alone.",
    },
    sources: [
      ...references("2"), instructions(2), manual, formulas, monitoring,
      { title: "EPA · Trickling filters", url: "https://www.epa.gov/system/files/documents/2022-10/trickling-filters-factsheet.pdf" },
    ],
    questions: [
      {
        section: 0, prompt: "Only one narrow ring of media stays dry as the arms rotate at normal speed. What should the crew inspect first under the maintenance procedure?",
        choices: ["The bearing at the central support", "The setting of the inlet flow control valve", "The openings feeding that radius", "The return pump’s check valve"],
        correct: 2, explanation: "An outlet follows a circular path as the arm turns. A localized loss of spray at that radius is consistent with a blocked or misdirected opening.",
      },
      {
        section: 0, prompt: "A hydraulically driven distributor slows just after a recycle pump trips. What observation most directly supports loss of driving force?",
        choices: ["Lower feed head and less flow through the arms", "Higher suspended solids in the primary influent", "Less sludge in the downstream holding tank", "Normal rotation of a separate motor-driven unit"],
        correct: 0, explanation: "The jets turn this distributor. Lower feed head and less flow can reduce the torque available to rotate the arms. Verify supply conditions before requesting bearing work.",
      },
      {
        section: 1, prompt: "A meter downstream of the recycle junction reads 1.5 MGD. The recycle meter reads 0.5 MGD. There are no other feeds. What is the recycle ratio?",
        choices: ["0.33", "0.67", "1.50", "0.50"],
        correct: 3, explanation: "Fresh flow is 1.5 − 0.5 = 1.0 MGD. Recycle divided by fresh flow is 0.5 ÷ 1.0 = 0.50. Dividing by the mixed flow would give the fraction of the mixture recycled.",
      },
      {
        section: 1, prompt: "The recycle pump returns final clarifier effluent to the filter inlet. Which units see additional hydraulic flow when recycle increases and fresh feed is steady?",
        choices: ["The primary clarifier and filter only", "The filter and final clarifier only", "The final clarifier and outfall only", "The headworks and primary clarifier only"],
        correct: 1, explanation: "The water circulates from the final clarifier back through the filter and final clarifier. The upstream headworks and primary clarifier are outside this loop.",
      },
      {
        section: 1, prompt: "A rotating biological contactor shaft is turning, but one bank of discs has stopped moving with it. What is the best operating response?",
        choices: ["Reduce total flow until the drive motor slows", "Use the shaft speed as evidence of full capacity", "Follow the outage plan for loss of media rotation", "Wait for a final effluent change to confirm failure"],
        correct: 2, explanation: "The affected discs have lost the intended cycling through air and wastewater. Protect treatment capacity and arrange authorized mechanical inspection under the outage plan.",
      },
      {
        section: 2, prompt: "Filter effluent contains a brief pulse of detached brown solids. Final effluent stays clear and sludge withdrawal increases. Which interpretation best fits?",
        choices: ["The bed is losing hydraulic capacity", "Primary settling has stopped capturing solids", "The final clarifier blanket is washing out", "The clarifier is capturing shed film"],
        correct: 3, explanation: "Detached growth travels to the final clarifier. The clear overflow and increased withdrawal support capture of that material. Continue checking blanket depth and effluent quality.",
      },
      {
        section: 2, prompt: "The bed develops standing water and odor over one section. Fresh flow and the distributor pattern are normal. Which observation should guide the next investigation?",
        choices: ["Warmer wastewater entering the entire bed", "Debris obstructing that section’s underdrain", "Reduced solids in the incoming primary effluent", "Reduced hydraulic loading over the full bed"],
        correct: 1, explanation: "A restricted underdrain can hinder drainage and ventilation in the same area. The local pattern helps separate this from a plant-wide loading change.",
      },
      {
        section: 2, prompt: "The final clarifier blanket rises for three shifts while settling tests stay normal. Withdrawal run time is unchanged, but the receiving tank gains much less volume per cycle. Which check has priority?",
        choices: ["Verify sludge transfer through the withdrawal line", "Compare inlet and outlet temperatures across the filter", "Measure the air draft through the filter underdrains", "Review grit capture during recent wet weather"],
        correct: 0, explanation: "The blanket and receiving tank point to reduced transfer. Check actual flow, pump delivery and the valve lineup. Equal run times can hide a restricted line.",
      },
      {
        section: 2, prompt: "After a recycle increase, mixed feed concentration falls. Which comparison would show whether the plant actually removed more suspended solids from discharge?",
        choices: ["Mixed feed concentrations before and after the change", "Fresh feed and recycle flow rates over the same period", "Sludge concentrations before and after the change", "Inlet and outfall mass rates over matched periods"],
        correct: 3, explanation: "Evaluate mass across the plant boundary using concentration and flow for each external stream. Recirculated water can dilute a sample without reducing the mass discharged.",
      },
      {
        section: 3, prompt: "A permit requires a flow-proportional composite. The sampler took equal volumes every hour through a large storm peak. Which problem should be reported?",
        choices: ["The peak period received too many aliquots", "High-flow periods were underweighted in the sample", "The bottle contains only the largest hourly flow", "The sampler captured a single grab during the storm"],
        correct: 1, explanation: "Equal aliquots at equal time intervals give each hour the same influence. A high-flow hour should contribute more to the specified composite. Document the deviation under the permit procedure.",
      },
      {
        section: 3, prompt: "A lab reports settleable solids in mL/L and total suspended solids in mg/L. Why can the two numbers change by different proportions?",
        choices: ["Both measure mass but use different sample sizes", "Both measure volume but use different sampling points", "One measures settled volume and the other retained dry mass", "One measures dissolved matter and the other total water volume"],
        correct: 2, explanation: "Fine particles can remain suspended during the settling test, and settled material can pack differently. A volume of settled matter has no fixed conversion to dry suspended mass.",
      },
      {
        section: 4, prompt: "A New York non-activated sludge plant has a DEC score of 42. Which pair gives the minimum non-A grades for chief and assistant or shift operator, respectively?",
        choices: ["Grade 2 and Grade 1", "Grade 2 and Grade 2", "Grade 1 and Grade 1", "Grade 3 and Grade 2"],
        correct: 0, explanation: "A score of 42 falls in the 31–55 band. The certification manual lists different minimums for the two roles. Check the actual appointment and certificate status separately.",
      },
    ],
  },
  {
    grade: "3",
    title: "Lead a shift through a solids handling upset",
    scope: "Connect centrifuge performance to the liquid train and disinfection. Use dry mass, paired samples and timed observations to decide which problem the crew should address first.",
    eligibility: "Grade 3 requires 1½ years at a SPDES-permitted plant scoring at least 56. Total experience is 1½, 3 or 4½ years depending on education. Check basic operations, laboratory, supervision and technical training with NYWEA. For non-operator titles, at least 3,120 total hours must meet the plant score requirement. Check the separate signed task log hours for your education category.",
    sections: [
      {
        title: "Decide which instrument to trust",
        lesson: "Compare a failing indication with an independent check under the same conditions. A feed pump at constant speed can move less sludge as resistance rises. A drifting flow reading can also mimic that loss. Compare tank drawdown with indicated volume over the same interval, accounting for any inflow.",
        fieldCheck: "Record suction and discharge conditions, speed, delivered volume and the time window. Send the maintenance crew a specific discrepancy to reproduce.",
      },
      {
        title: "Evaluate the centrifuge as a whole",
        lesson: "The centrifuge separates sludge into concentrated cake and a liquid stream called centrate. Compare feed rate, feed solids, polymer per dry ton, cake dryness and centrate quality together. A drier cake can come at the cost of more solids returned to treatment. Hold other conditions steady when testing one approved change.",
        fieldCheck: "Allow the machine and sample lines to clear the previous setting. Record torque, vibration and alarm limits alongside the test results.",
      },
      {
        title: "Find the hidden load returning to the headworks",
        lesson: "A small centrate stream can return substantial suspended solids or ammonia. Compare the return pump schedule with loading at the headworks, then account for travel time through the plant. If final solids increase, particles may shield organisms from ultraviolet light. A normal lamp status alone cannot confirm effective disinfection.",
        fieldCheck: "Sketch the centrate return point and the influent sampler. Verify whether the reported plant influent already includes this internal return before adding any loads.",
      },
      {
        title: "Match a test to the claim",
        lesson: "A pair of closely agreeing duplicates supports precision. The pair can still share a bias. Use a reference check to evaluate accuracy and review the method’s quality-control requirements before accepting the result. Pair a concentrated side-stream sample with its own flow and run time.",
        fieldCheck: "Write the timestamp and units for each number in a load calculation. Check the sample point, dilution factor, instrument range and quality-control status.",
      },
      {
        title: "Assign the right work to the right operator",
        lesson: "For a non-activated sludge plant scoring 56–75, New York’s minimum grades are 3 for the chief and 2 for the assistant or shift operator. Check certification status and site authorization before covering an absence. Assign one person to track the process and another to verify suspect measurements.",
        fieldCheck: "At handoff, identify unresolved alarms, the next sample time, the person reviewing it and what will trigger an escalation.",
      },
    ],
    worked: {
      problem: "Centrate returns 24,000 gal over six hours at 500 mg/L ammonia as nitrogen. The plant receives 1.2 MGD of external flow at 25 mg/L ammonia as nitrogen, uniformly through the day. How does the return affect loading during those six hours?",
      steps: [
        "Calculate the return mass for the event. Convert 24,000 gal to 0.024 million gallons, then multiply 0.024 × 500 × 8.34 = 100.08 lb of nitrogen.",
        "The external volume in six hours is 1.2 × 6/24 = 0.30 million gallons. It brings 0.30 × 25 × 8.34 = 62.55 lb.",
        "Total mass reaching the process in six hours is 162.63 lb. Dividing by 62.55 gives 2.6 times the external load during that window.",
      ],
      takeaway: "Compare streams over the same period. Spreading the return mass over 24 hours would hide the short loading peak.",
    },
    sources: [
      ...references("3"), instructions(3), manual, formulas, pumps, solids, nutrientControl,
      { title: "EPA · Ultraviolet disinfection", url: "https://www.epa.gov/sites/default/files/2015-06/documents/uv.pdf" },
    ],
    questions: [
      {
        section: 0, prompt: "A tank has no inflow. Its calibrated level change shows that 3,600 gal left while the only outlet meter recorded 4,500 gal. Relative to the tank reference, how large is the meter error?",
        choices: ["20% low", "25% low", "20% high", "25% high"],
        correct: 3, explanation: "The meter overstates the reference by 900 gal. Divide by the reference volume, 900 ÷ 3,600 = 0.25. Dividing by the indicated volume gives a different denominator.",
      },
      {
        section: 0, prompt: "One ultraviolet bank reports a sudden intensity drop. The other banks receive the same water and show no change. A verified portable test shows stable transmittance. Where should the first equipment check focus?",
        choices: ["Incoming wastewater color over the entire day", "The affected lamp, sleeve and sensor", "Shared inlet channel flow and level", "Solids loading at both final clarifiers"],
        correct: 1, explanation: "The isolated change points to a local source, optical surface or instrument. Follow the disinfection response procedure while checking the affected bank under safe isolation.",
      },
      {
        section: 1, prompt: "A centrifuge trial raises cake solids from 18% to 22%. Centrate suspended solids also rise. Which evidence is needed before accepting the change?",
        choices: ["Dry mass captured and lost at comparable feed", "Wet mass of cake produced per full shift", "Final sludge cake volume in the receiving hopper", "Centrate volume during the entire trial period"],
        correct: 0, explanation: "Cake concentration measures dryness. Capture requires a solids balance. A drier product can coincide with more material lost in the centrate.",
      },
      {
        section: 1, prompt: "A crew changes polymer dose, feed rate and scroll speed together. Cake quality improves. What should the supervisor do before attributing the improvement to polymer?",
        choices: ["Adopt the three settings as the new polymer baseline", "Compare the result with a different machine’s annual mean", "Test dose alone with feed and speed held steady", "Repeat the three changes together on a thicker feed"],
        correct: 2, explanation: "Several changed variables can explain the result. A controlled comparison with similar feed solids and sufficient stabilization time can isolate the dose effect.",
      },
      {
        section: 1, prompt: "Sludge feed volume per hour remains steady while feed solids rise from 2% to 3% by mass at constant density. Polymer mass per hour is unchanged. How does polymer per dry ton change?",
        choices: ["It rises to 150% of the previous value", "It falls to two-thirds of the previous value", "It falls to one-third of the previous value", "It remains at the previous value"],
        correct: 1, explanation: "The dry solids rate increases by a factor of 3/2. The same polymer divided by that higher rate gives 2/3 of the previous dose per dry ton.",
      },
      {
        section: 2, prompt: "Ammonia at the headworks rises every time a sidestream pump runs. The upstream sewer sample is stable. Which comparison best tests the suspected source?",
        choices: ["Monthly outfall load against daily rainfall", "Daily cake volume against polymer consumption", "Ammonia concentration against water temperature", "Return load against load gained at the junction"],
        correct: 3, explanation: "Compare flow and concentration just upstream, in the return, and downstream after mixing. Align the sample periods to see whether the measured return accounts for the increase.",
      },
      {
        section: 2, prompt: "A centrifuge receives 5,000 lb of dry solids during a shift. Cake contains 4,550 lb of dry solids. At steady inventory, what percentage of feed solids goes to the liquid return?",
        choices: ["9%", "10%", "45%", "91%"],
        correct: 0, explanation: "The liquid stream carries 5,000 − 4,550 = 450 lb. That is 450 ÷ 5,000 × 100 = 9% of the feed. The 91% figure describes cake capture.",
      },
      {
        section: 2, prompt: "The influent meter and composite sampler are downstream of a well-mixed centrate return. An engineer adds the measured return load to the reported inlet load to size the next process. What is the likely effect?",
        choices: ["The external load will be understated", "The sum will exclude soluble ammonia", "The internal load will be counted twice", "The inlet concentration will remain unchanged by recycle"],
        correct: 2, explanation: "The downstream inlet measurements already represent fresh sewage plus centrate. The next process sees that combined load once on this pass.",
      },
      {
        section: 2, prompt: "Peak flow coincides with higher final suspended solids and reduced ultraviolet transmittance. All lamps show RUN. Which action best addresses the immediate uncertainty?",
        choices: ["Check each lamp’s service hours against its replacement schedule", "Compare the daily flow total with the plant’s rated design flow", "Check current UV performance against validated limits", "Estimate dose from yesterday’s clear-water performance"],
        correct: 2, explanation: "Flow affects exposure time and particles can shield organisms. Check performance against the site’s validated conditions and follow any required response while tracing the solids.",
      },
      {
        section: 3, prompt: "Duplicate results agree closely, but a reference check is outside the method’s upper acceptance limit. What can the operator reasonably conclude?",
        choices: ["The pair is repeatable but may share a positive bias", "The pair proves both precision and accuracy", "The reference check measures sample variability only", "Averaging the pair removes the calibration error"],
        correct: 0, explanation: "Duplicate agreement shows precision for that sample. A failed independent check raises an accuracy issue. Flag affected results and follow the method’s corrective steps.",
      },
      {
        section: 3, prompt: "The lab reports ammonia as nitrogen in one stream and total ammonia expressed as NH₃ in another. What must be reconciled before summing their loads?",
        choices: ["The sample holding dates and analyst identity", "The plant flow meter range and calibration date", "The automatic sampler cycle and tubing length", "The mass basis and corresponding flow periods"],
        correct: 3, explanation: "Mass expressed as N and mass expressed as NH₃ differ by molecular weight. Convert to the same basis and pair each concentration with its corresponding volume.",
      },
      {
        section: 4, prompt: "A New York non-activated sludge plant scores 68 points. A Grade 2 operator is asked to cover an absent chief. Which decision follows the manual’s minimum grade table?",
        choices: ["Approve Grade 2 as chief because the plant scores below 76", "Arrange qualified chief coverage and keep Grade 2 on shift", "Approve Grade 2 as chief if another Grade 2 is on duty", "Require Grade 4 for both roles because the score exceeds 55"],
        correct: 1, explanation: "At 56–75 points the minimum grades are 3 for chief and 2 for assistant or shift operator. Combining two lower certificates does not satisfy the chief requirement.",
      },
    ],
  },
  {
    grade: "4",
    title: "Plan a filter outage under a phosphorus limit",
    scope: "Balance hydraulic capacity, phosphorus removal, evidence quality and cost. Evaluate a proposed outage through peak flow, backwash return and an unexpected change in the form of phosphorus reaching the plant.",
    eligibility: "Grade 4 requires two years at a SPDES-permitted plant scoring at least 76. Total experience is 2, 3½, 5 or 8 years depending on education. Verify earlier training, laboratory proficiency and Grade 4 Management. For non-operator titles, at least 4,160 total hours must meet the plant score requirement. Use NYWEA’s chart to identify the additional documentation for hands-on work.",
    sections: [
      {
        title: "Locate a recurring loss of capacity",
        lesson: "Compare clean-bed head loss at the same filtration rate after each wash. If one unit starts a run at steadily higher head loss while its peers recover normally, look for poor wash distribution, media fouling or an instrument problem. If all units deteriorate together, examine common feed conditions and wash supply.",
        fieldCheck: "Check the differential reading with an independent measurement. Compare actual backwash rate per unit area with the approved rate before ordering media replacement.",
      },
      {
        title: "Count the area actually filtering",
        lesson: "A filter under repair and one washing at the same time both reduce available area. Include washwater returned upstream if it reaches the filters during the peak. Use simultaneous flows and capacities. An average-day estimate can conceal a short period above the allowable operating rate.",
        fieldCheck: "Draw a timeline for the repair, backwash, return pumping and forecast peak. Verify how long upstream storage can accommodate the excess and whether it can drain before the next peak.",
      },
      {
        title: "Separate dissolved and particulate phosphorus",
        lesson: "Compare total phosphorus with total dissolved phosphorus from a properly filtered split reported on the same phosphorus basis. Their difference estimates the particulate fraction. A solids breakthrough can increase particulate phosphorus. If the dissolved fraction rises while turbidity stays low, examine upstream removal chemistry and incoming loads before changing filter cycles.",
        fieldCheck: "Check chemical feed delivery, pH, alkalinity and solids production against the operating record. Use the site’s approved evaluation process before changing feed settings.",
      },
      {
        title: "Defend a compliance result",
        lesson: "Total phosphorus and dissolved orthophosphate describe different fractions. Subtracting only orthophosphate can misclassify other dissolved forms as particles. Review the method, filtration record, quality checks, reporting units, averaging period and required permit location before presenting the result.",
        fieldCheck: "Separate diagnostic process samples from required outfall samples. Preserve original results and route any qualification or correction through the approved reporting process.",
      },
      {
        title: "Put operating risk into the budget",
        lesson: "Compare repair and replacement over the same horizon and duty. Include energy, chemical use, solids disposal, labor, spares and outage coverage. Reject proposals that cannot sustain required treatment or safe staffing. A New York plant scoring 76 or more requires at least Grade 4 chief and Grade 3 assistant or shift coverage on the non-A route.",
        fieldCheck: "Document which assumptions drive the decision. Assign a lead for temporary capacity, contractor coordination, permit monitoring and the return-to-service test.",
      },
    ],
    worked: {
      problem: "Four filters each have 300 ft² of area. One is under repair and a second needs a 20-minute wash. At that time flow is 1,920 gal/min including returns. The site limits filtration to 3 gal/min/ft². Can 3,000 gal of available upstream storage absorb the excess?",
      steps: [
        "Two units remain in filtration. Their area is 2 × 300 = 600 ft² and their combined capacity is 600 × 3 = 1,800 gal/min.",
        "The excess is 1,920 − 1,800 = 120 gal/min. Over 20 minutes it occupies 2,400 gal, leaving 600 gal of margin.",
        "The margin covers only 600 ÷ 120 = 5 additional minutes at this rate. Confirm effective storage, transfer capacity and recovery time before authorizing overlap.",
      ],
      takeaway: "The planned wash fits on paper. A delay of more than five minutes would exceed the stated storage unless the flow or available treatment capacity changes.",
    },
    sources: [...references("4"), instructions(4), manual, formulas, nutrientControl, monitoring, pumps],
    questions: [
      {
        section: 0, prompt: "Three filters receive the same feed at equal rates. Only one shows increasing head loss immediately after each wash. An independent gauge confirms the readings. Which investigation is most targeted?",
        choices: ["Inspect that unit’s wash pattern and media", "Review seasonal flow forecasts for the entire plant", "Increase sampling frequency at the common inlet", "Recalculate plant-wide design capacity"],
        correct: 0, explanation: "The difference persists at matched loading and after independent verification. A unit-specific wash or media problem is a stronger lead than a common feed change.",
      },
      {
        section: 0, prompt: "A replacement backwash pump meets the nominal flow on its data sheet. Actual wash flow is low. Which evidence best distinguishes a pump problem from excess resistance in the installed piping?",
        choices: ["Motor nameplate power and the purchase specification", "The previous year’s wash duration and water consumption", "Actual flow and head against the curve at test speed", "Installed filter area and average effluent turbidity"],
        correct: 2, explanation: "The observed operating point can be compared with the curve at the actual speed. Normal pump performance at unexpectedly high head directs attention toward the system resistance.",
      },
      {
        section: 1, prompt: "A filter wash uses 42,000 gal over 10 minutes on 350 ft² of bed. The approved rate for this event is 14 gal/min/ft². How far below that rate is the actual wash?",
        choices: ["1 gal/min/ft²", "2 gal/min/ft²", "4 gal/min/ft²", "12 gal/min/ft²"],
        correct: 1, explanation: "42,000 ÷ 10 ÷ 350 = 12 gal/min/ft². The shortfall is 14 − 12 = 2 gal/min/ft². Check the rate measurement and supply before attributing poor recovery to media.",
      },
      {
        section: 1, prompt: "During an outage, a plant can filter 2,500 gal/min. Fresh flow peaks at 2,360 gal/min. A 220 gal/min return pump normally runs during the peak. Which plan keeps filtration within capacity without losing return water?",
        choices: ["Run both streams because the fresh flow fits", "Base the decision on the 24-hour return average", "Send the return to the same inlet through a second pipe", "Store the return safely until capacity is available"],
        correct: 3, explanation: "Combined peak flow is 2,580 gal/min. Changing the route to the same inlet cannot remove the 80 gal/min overload. Confirm available storage and a feasible drawdown window.",
      },
      {
        section: 2, prompt: "Filtered total dissolved phosphorus stays near 0.12 mg/L as P while total phosphorus rises from 0.24 to 0.58 mg/L as P. Turbidity also rises. Which problem best fits the data?",
        choices: ["An increase in dissolved phosphorus alone", "A decline in the hydraulic loading rate", "More particulate phosphorus escaping capture", "A decrease in effluent particulate phosphorus"],
        correct: 2, explanation: "Estimated particulate phosphorus rises from 0.12 to 0.46 mg/L as P. The turbidity increase supports inspection of clarification and filtration.",
      },
      {
        section: 2, prompt: "A plant has clear final water and stable filter head loss. Dissolved phosphorus rises after a chemical shipment. Which investigation should precede a change in backwash frequency?",
        choices: ["Verify chemical strength, actual feed and pH", "Check the clean-bed head loss after the last wash", "Compare the two filters’ backwash expansion rates", "Inspect the distribution of washwater across the bed"],
        correct: 0, explanation: "A change in active mass delivered or precipitation conditions can affect dissolved phosphorus. More frequent washing primarily addresses solids retained by the filters.",
      },
      {
        section: 2, prompt: "A process limit for planning purposes is 12 lb phosphorus/day. At 3.0 MGD, what concentration as P corresponds to the limit? Use 8.34 and round to two decimals.",
        choices: ["0.16 mg/L", "1.44 mg/L", "4.00 mg/L", "0.48 mg/L"],
        correct: 3, explanation: "Rearrange mass = flow × concentration × 8.34. The concentration is 12 ÷ (3.0 × 8.34) = 0.4796 mg/L. A concentration target derived this way changes with flow.",
      },
      {
        section: 2, prompt: "An upstream phosphorus removal trial lowers dissolved phosphorus. Final total phosphorus remains unchanged while filter runs shorten. Which explanation reconciles these observations?",
        choices: ["Both dissolved and particulate fractions decreased equally", "More phosphorus became particulate and some escaped capture", "Incoming phosphorus load fell by the same percentage", "The filters captured every newly formed particle"],
        correct: 1, explanation: "If total stays constant while the dissolved portion falls, the particulate contribution has increased. Examine solids production, clarification and filter breakthrough together.",
      },
      {
        section: 3, prompt: "A report estimates particulate phosphorus as total phosphorus minus dissolved orthophosphate. Which missing result would best correct this estimate?",
        choices: ["Total dissolved phosphorus on a filtered split", "A second orthophosphate test on unfiltered water", "Total suspended solids from the same bottle", "Soluble reactive phosphorus on a duplicate"],
        correct: 0, explanation: "The dissolved fraction can include forms other than orthophosphate. Subtracting matched total dissolved phosphorus avoids assigning those dissolved forms to particles.",
      },
      {
        section: 3, prompt: "A permit specifies the arithmetic mean of daily concentration results. The two required results are 0.30 and 0.70 mg/L on days with flows of 1 and 3 MGD. What mean belongs in that field?",
        choices: ["0.40 mg/L", "0.60 mg/L", "0.50 mg/L", "1.00 mg/L"],
        correct: 2, explanation: "The specified arithmetic mean is (0.30 + 0.70) ÷ 2 = 0.50 mg/L. A flow-weighted calculation yields 0.60 mg/L and answers a different question.",
      },
      {
        section: 3, prompt: "A required outfall result fails laboratory quality control. A same-day process sample collected upstream passed. Which response preserves the integrity of the permit record?",
        choices: ["Replace the failed result with the upstream value", "Flag the failure and follow permit and lab procedures", "Average both results to reduce the effect of the failure", "Use the last valid result from that sampling location"],
        correct: 1, explanation: "A valid process sample cannot establish the outfall value. Preserve the original record and address qualification, resampling and notification as required by the applicable procedures.",
      },
      {
        section: 4, prompt: "Two repair bids meet the hydraulic requirement. The lower bid assumes a Grade 2 operator can cover the assistant or shift position at a New York non-activated sludge plant scoring 78. What must the evaluation team do?",
        choices: ["Accept the assumption because the repair is temporary", "Use the grade for a plant rated at average flow", "Count the contractor’s mechanic as a second operator", "Require Grade 3 minimum coverage for the shift role"],
        correct: 3, explanation: "The DEC score falls in the 76-and-above band. Its assistant or shift minimum is Grade 3, while the chief minimum is Grade 4. Cost comparisons must include qualifying coverage.",
      },
    ],
  },
];

export default guides;
