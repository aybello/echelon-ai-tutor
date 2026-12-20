import type { GradeGuide } from "./types";
import { nyGrade, treatment } from "../nyWastewaterGuide";

function references(level: 1 | 2 | 3 | 4): GradeGuide["sources"] {
  const grade = level + "A";
  return [
    { title: "NYWEA · Grade " + grade + " exam resources and application", url: "https://nywea.org/operator-certification/certification/" },
    { title: "WPI · Outline linked for Grade " + grade, url: nyGrade(treatment, grade)!.outline },
    { title: "DEC and NYWEA · Certification manual, pages 1–5 and 11", url: "https://nywea.org/wp-content/uploads/2025/03/CertificationManual_Update_12.17.2024-revised-forms-and-website-links-3.12.2025.pdf" },
    { title: "NYWEA · Task logs and hours for non-operator titles", url: "https://nywea.org/wp-content/uploads/2026/12/Experience-Requirements-for-Non-Operator-Titles-prev-Task-Logs-for-Non-Operators-V2.pdf" },
    { title: "NYWEA · Scheduling the approved exam", url: "https://nywea.org/wp-content/uploads/2026/08/NYS-Wastewater-Computerized-Exam-Information-3.10.2026.pdf" },
    { title: "WPI · Wastewater formulas and conversions", url: "https://nywea.org/wp-content/uploads/2024/04/WWT-FCT_081023_with-Pie-Wheels.pdf" },
    level < 3
      ? { title: "Wisconsin DNR · Suspended growth process fundamentals", url: "https://dnr.wisconsin.gov/sites/default/files/topic/OpCert/StudyGuideSuspendedGrowth.pdf" }
      : { title: "US EPA · Nutrient Control Design Manual", url: "https://www.epa.gov/sites/default/files/2019-02/documents/nutrient-control-design-manual.pdf" },
  ];
}

const activated: GradeGuide[] = [
  {
    grade: "1A",
    title: "Follow a shift through the aeration basin",
    scope: "Grade 1A covers activated sludge. Start with the screens, follow the air and water paths, then trace where the settled solids go. The NYWEA outline emphasizes equipment and process decisions.",
    eligibility: "NYWEA lists a high school diploma or equivalent, six months of approved operating experience at a SPDES-permitted activated sludge plant, Basic Operations or approved home study, and Activated Sludge training. Document hands-on duties across unit processes and confirm Grade 1A on your approval letter.",
    sections: [
      {
        title: "Read the equipment before trusting the screen",
        lesson: "An upstream level rising against a steady downstream level points to head loss across a screen. A blower run light tells you the drive is on. Branch airflow and the surface pattern tell you where the air arrives. Dissolved oxygen (DO) tells you how oxygen supply compares with demand at the probe.",
        fieldCheck: "If only one air grid goes quiet, compare its branch reading with the other grids and the header. Observe from the designated walkway and report the location.",
      },
      {
        title: "Trace return and waste sludge",
        lesson: "Aeration mixes wastewater with suspended solids. The final clarifier separates them. Return activated sludge (RAS) carries settled solids back to aeration. Waste activated sludge (WAS) carries a portion out of the treatment loop. A change in RAS moves solids between units. A change in WAS alters how many solids the system retains over time.",
        fieldCheck: "Trace both lines on the plant drawing until you reach their destinations. Include the solids escaping over the effluent weir when accounting for losses.",
      },
      {
        title: "Compare oxygen readings at the same point",
        lesson: "DO can vary from the basin inlet to the outlet and with depth. A grab sample can gain oxygen if splashed, or lose it as organisms consume oxygen. Compare a checked portable meter with the fixed sensor at the same location, depth and time using the plant procedure.",
        fieldCheck: "Log both readings in mg/L with the meter IDs, time, location and check status. Flag persistent disagreement for investigation.",
      },
      {
        title: "Hand off an unresolved alarm",
        lesson: "Acknowledging an alarm records that someone saw it. The underlying fault may still be present. Preserve the alarm time, affected unit, observed condition, response and remaining hazard. A stopped screen can restart on a level signal and its drive may hold stored energy.",
        fieldCheck: "Keep clear of moving equipment and report the hazard. Only authorized staff may isolate equipment and verify control of hazardous energy under the site procedure.",
      },
    ],
    worked: {
      problem: "A small plant records 0.60 million gallons per day (MGD) and 150 mg/L of suspended solids entering the primary clarifier. The outlet measures 60 mg/L at the same flow. Estimate the solids removed per day before aeration.",
      steps: [
        "Subtract the outlet concentration from the inlet. The drop is 150 − 60 = 90 mg/L.",
        "Multiply the drop by the flow and the US conversion factor. 90 × 0.60 × 8.34 = 450.36 lb/day.",
        "Check the result against the incoming load of 750.6 lb/day. The clarifier removed 60% of that load.",
      ],
      takeaway: "Use concentration differences only when the flows agree. With different flows, calculate the two mass rates separately.",
    },
    sources: references(1),
    questions: [
      {
        section: 0, prompt: "The level ahead of a bar screen rises 12 inches. The downstream level and influent flow are steady. What should the operator check first?",
        choices: ["The final clarifier skimmer cycle", "Screen buildup and rake motion", "The aeration outlet weir setting", "Sludge return pump speed"],
        correct: 1, explanation: "The added head loss lies between the two level readings. Debris or a failed rake at the screen can obstruct that path.",
      },
      {
        section: 0, prompt: "Airflow at three of four grids is normal. Only the fourth meter reads near zero and the water above that grid is still. Which observation would most directly narrow the fault?",
        choices: ["The incoming wastewater temperature", "The common blower run hours", "The final clarifier blanket depth", "The fourth branch valve position"],
        correct: 3, explanation: "The other grids still receive air. Check the affected branch indication and local condition before suspecting a plant-wide loss of supply.",
      },
      {
        section: 0, prompt: "A return pump shows RUN on the control screen. Which pair of observations gives the strongest evidence that it is actually returning sludge?",
        choices: ["A green icon and an automatic selector", "Motor hours and the scheduled start time", "Flow and visible sludge at the return", "A normal sump level and a clear alarm list"],
        correct: 2, explanation: "A measured transfer and an observation at the destination confirm movement through the line. Motor status alone cannot show delivery.",
      },
      {
        section: 0, prompt: "A station loses communications. The screen still shows exactly 1.42 MGD with a timestamp from 37 minutes ago. How should the operator use this value?",
        choices: ["Log the gap and verify the flow locally", "Carry it forward as the present flow until a new alarm", "Enter zero flow for the period with failed telemetry", "Average it with the previous hour to verify current flow"],
        correct: 0, explanation: "The display shows the last update. The instrument may still be operating locally, so confirm a current reading and record the gap.",
      },
      {
        section: 1, prompt: "Which stream removes settled biological solids from the activated sludge loop for further solids treatment?",
        choices: ["Waste activated sludge", "Return activated sludge", "Mixed liquor recycle", "Primary effluent"],
        correct: 0, explanation: "WAS leaves the loop. RAS and mixed liquor recycle relocate solids within it, and primary effluent feeds the secondary process.",
      },
      {
        section: 1, prompt: "A clarifier receives 420,000 gallons of forward flow in 24 hours. Ignoring recycle, what is the average forward rate in gallons per minute?",
        choices: ["17,500 gpm", "420 gpm", "292 gpm", "175 gpm"],
        correct: 2, explanation: "A day has 24 × 60 = 1,440 minutes. Dividing 420,000 gallons by 1,440 gives 291.7 gpm, about 292 gpm.",
      },
      {
        section: 1, prompt: "A return line moves 180 lb of solids from the final clarifier to aeration during an hour. No solids enter or leave those two units. What happened to their combined solids inventory from this transfer?",
        choices: ["It fell by 180 lb", "It rose by 180 lb", "It rose by 360 lb", "It stayed the same"],
        correct: 3, explanation: "One unit loses the same mass that the other receives. Counting return as an external input double counts the same solids.",
      },
      {
        section: 1, prompt: "The outlet DO reading holds steady while a brown plume and visible floc pass over one final clarifier weir. Where should the next observations focus?",
        choices: ["Grit removal and raw sewage color", "Blanket depth and weir flow", "Blower run hours and intake temperature", "Chemical deliveries and residual records"],
        correct: 1, explanation: "Visible floc escaping the clarifier indicates a separation problem. Blanket depth and uneven weir flow help locate the loss.",
      },
      {
        section: 1, prompt: "At 0.40 MGD, the aeration inlet has a biochemical oxygen demand of 120 mg/L. With an 8.34 conversion factor, what daily load reaches the basin?",
        choices: ["48 lb/day", "1,001 lb/day", "400 lb/day", "2,502 lb/day"],
        correct: 2, explanation: "Multiply 0.40 MGD × 120 mg/L × 8.34 = 400.32 lb/day. Omitting the conversion gives 48 in incompatible units.",
      },
      {
        section: 2, prompt: "A portable DO meter reads 3.1 mg/L at the outlet. The fixed inlet sensor reads 1.4 mg/L. Which check best tests for an instrument disagreement?",
        choices: ["Average both values for the basin log", "Compare checked meters beside one another", "Repeat the outlet reading at shift change", "Use the higher value as the probe reference"],
        correct: 1, explanation: "A basin can have a real oxygen gradient. Match the location, depth and time before judging the difference between instruments.",
      },
      {
        section: 3, prompt: "A rake has stopped with debris caught in the drive. A coworker suggests reaching through a guard because the motor is quiet. What is the safe response?",
        choices: ["Keep clear and call for authorized energy isolation", "Ask for a second operator to watch the selector", "Use the emergency stop as the only isolation", "Wait until the upstream level drops below the start point"],
        correct: 0, explanation: "The rake may restart or move under stored energy. Keep personnel clear until authorized staff follow the energy-control procedure and verify isolation.",
      },
      {
        section: 3, prompt: "A high blanket alarm occurred at 04:10 and remains active at handover. Which log entry gives the incoming shift useful evidence?",
        choices: ["04:10 · Possible instrument issue, continue monitoring after shift", "04:10 · Unit 2 blanket alarm acknowledged, regular checks planned", "04:10 · High blanket after rain, likely a wet-weather flow issue", "04:10 · Unit 2 high confirmed, lead notified, recheck 04:30"],
        correct: 3, explanation: "Name the unit, verified condition, action and pending check. A guess about the cause cannot replace observations or follow-up.",
      },
    ],
  },
  {
    grade: "2A",
    title: "Diagnose a rising clarifier blanket",
    scope: "Grade 2A connects equipment output to settling. Work from flow, solids concentration and a timed settling test to distinguish a return problem from a change in the mixed liquor.",
    eligibility: "NYWEA lists one year of approved operating experience at a SPDES-permitted activated sludge plant scoring at least 31 points. Confirm your high school diploma or equivalent, Basic Operations, laboratory proficiency and Activated Sludge training. Document your hands-on duties. Grade 1A home study alone does not meet the Grade 2A Basic Operations requirement.",
    sections: [
      {
        title: "Verify what the return pumps deliver",
        lesson: "Return activated sludge (RAS) pumps move thickened solids from the final clarifier back to aeration. The controller may still request the correct rate while the actual discharge falls. Check measured flow, active pump, speed and line pressure against the last stable shift. Parallel pumps share a discharge system, so the second pump may add less flow than the first.",
        fieldCheck: "Compare the totalizer change over a known interval with the indicated rate. If they share a sensor, seek an independent check before declaring the flowmeter accurate.",
      },
      {
        title: "Separate settling from withdrawal",
        lesson: "A rising blanket can follow reduced sludge withdrawal, poor settling or a hydraulic surge. Compare clarifier flow split, actual RAS rate and blanket trends with a settling test. A compact sample beside a climbing blanket shifts attention toward hydraulics or mechanical removal. A slowly compacting sample across both trains makes a mixed liquor problem more likely.",
        fieldCheck: "Record the blanket as depth below the surface or height above the floor. A smaller depth below the surface means the blanket rose.",
      },
      {
        title: "Normalize the settling test",
        lesson: "Mixed liquor suspended solids (MLSS) measure the mass of suspended solids per liter. The sludge volume index (SVI) expresses the volume one gram of these solids occupies after 30 minutes of settling. Pair the 30-minute settled volume in mL/L with MLSS in mg/L from the same representative sample. Multiply the volume by 1,000 and divide by MLSS.",
        fieldCheck: "Record initial settling, final volume, supernatant clarity and any later rise. Two samples can have the same SVI and very different solids carryover.",
      },
      {
        title: "Record the response and verify recovery",
        lesson: "A fault reset, a changed setpoint and restored output are three separate events. Document the measured condition before and after a response, the authorizing operator and what remains uncertain. Use the permit and site notification procedure if effluent quality may be affected.",
        fieldCheck: "Set a specific time to recheck the blanket and effluent. Record the result even when the alarm has already cleared.",
      },
    ],
    worked: {
      problem: "Yesterday, a liter of mixed liquor settled to 300 mL in 30 minutes at 2,500 mg/L MLSS. Today it settles to 360 mL at 3,000 mg/L. The blanket is rising. Has the SVI increased?",
      steps: [
        "Yesterday, 300 × 1,000 ÷ 2,500 = 120 mL/g.",
        "Today, 360 × 1,000 ÷ 3,000 = 120 mL/g. The sample contains more solids per liter.",
        "Compare the 20% increase in MLSS with the clarifier flow and return solids rate. Inspect effluent clarity and the settling curve.",
      ],
      takeaway: "The volume increased in proportion to the solids mass. The SVI is unchanged, so this result alone cannot diagnose bulking.",
    },
    sources: references(2),
    questions: [
      {
        section: 0, prompt: "A return pump totalizer advances from 61,200 to 66,000 US gallons in 15 minutes at steady speed. What average return rate does that imply?",
        choices: ["80 gpm", "240 gpm", "320 gpm", "4,800 gpm"],
        correct: 2, explanation: "The pump delivered 66,000 − 61,200 = 4,800 gallons. Dividing by 15 minutes gives 320 gpm.",
      },
      {
        section: 0, prompt: "An unchanged return flow command is followed by a drop in measured discharge, a rise in discharge pressure and a stable suction level. Which possibility best fits all three observations?",
        choices: ["A loss of liquid at the suction intake", "A new restriction downstream of the pressure tap", "A lower discharge head in the return channel", "A controller requesting a higher pump speed"],
        correct: 1, explanation: "A downstream restriction can raise pressure at the tap while reducing flow. Confirm valve indications and piping conditions before changing the command.",
      },
      {
        section: 0, prompt: "One pump delivers 410 gpm. With a second identical pump running in parallel, total flow reaches 690 gpm. Why can this happen even when both units are healthy?",
        choices: ["Each pump must discharge through the other's impeller", "The second motor always rotates at half speed", "Parallel operation halves the available suction pressure", "Higher combined flow raises common pipe friction"],
        correct: 3, explanation: "System head increases as friction rises. Both pumps operate at a new point on their curves, so doubling the pump count need not double flow.",
      },
      {
        section: 0, prompt: "The control room display and the flow totalizer agree. Both use one magnetic flowmeter. Which test adds independent evidence of actual pump output?",
        choices: ["Compare the hourly total with its daily sum", "Review the same transmitter on another screen", "Use an approved drawdown test corrected for inflow", "Recalculate the rate from the same recorded pulses"],
        correct: 2, explanation: "A measured change in known wet-well volume plus inflow provides a separate estimate. Two displays can share the same sensor bias.",
      },
      {
        section: 1, prompt: "Two parallel clarifiers receive the same mixed liquor. Only the east blanket rises. Its return flow has fallen by half while its settling test and feed split remain stable. What should be investigated first?",
        choices: ["East sludge withdrawal performance", "Plant-wide growth of filamentous organisms", "Both basins’ oxygen demand overnight", "A common upstream industrial discharge"],
        correct: 0, explanation: "The reduced return is specific to the affected unit and allows solids to accumulate there. The common feed and comparable settling weaken a plant-wide explanation.",
      },
      {
        section: 1, prompt: "Which observation indicates that the top of the sludge blanket moved closer to the water surface at the same sampling point?",
        choices: ["Depth below water increased from 4 to 6 ft", "Height above the floor fell from 5 to 3 ft", "Settled volume dropped from 400 to 300 mL/L", "Depth below water fell from 7 to 4 ft"],
        correct: 3, explanation: "A blanket now 4 ft below the surface has 3 ft less clear water above it than when it was 7 ft down. Settled volume is a different measure.",
      },
      {
        section: 1, prompt: "A clarifier receives the same total flow today as yesterday. Mixed liquor concentration is up 25%. What happens to the incoming solids loading per square foot if the area stays fixed?",
        choices: ["It falls by 20%", "It rises by 25%", "It stays constant", "It rises by 56%"],
        correct: 1, explanation: "Solids loading is flow times concentration divided by area, with a unit conversion. Only concentration changed, so the loading rises proportionally.",
      },
      {
        section: 1, prompt: "A settling sample compacts well, then clumps float with tiny bubbles. The blanket has a long residence time and the feed contains nitrate. Which mechanism best fits?",
        choices: ["Nitrogen gas forming during denitrification", "A hydraulic surge within the settling cylinder", "Loss of solids through the return line", "A sudden rise in dissolved oxygen from settling"],
        correct: 0, explanation: "Under low oxygen conditions nitrate can be reduced to nitrogen gas. Bubbles can lift initially well-settled floc. Review nitrate, oxygen and blanket residence time.",
      },
      {
        section: 1, prompt: "At the same influent flow and return rate, an operator changes wasting from 10 to 15 minutes per hour. Waste flow during pumping and solids concentration stay constant. How does daily waste solids mass change?",
        choices: ["It increases by 5%", "It decreases by one third", "It increases by 25%", "It increases by 50%"],
        correct: 3, explanation: "Pumping time becomes 15 ÷ 10 = 1.5 times the original time. The same rate and concentration yield 1.5 times the daily mass.",
      },
      {
        section: 2, prompt: "A sample has an MLSS of 2,400 mg/L and a 30-minute settled volume of 336 mL/L. What is its SVI?",
        choices: ["140 mL/g", "71.4 mL/g", "0.14 mL/g", "336 mL/g"],
        correct: 0, explanation: "Convert 2,400 mg/L to 2.4 g/L. Then 336 mL/L ÷ 2.4 g/L = 140 mL/g.",
      },
      {
        section: 2, prompt: "An operator pairs the morning settled volume from Basin A with the afternoon MLSS from Basin B. Both instruments passed their checks. Why should this SVI be repeated?",
        choices: ["SVI requires a final effluent grab sample", "Only return sludge is concentrated enough", "The results represent different samples", "The volume must be recorded after 24 hours"],
        correct: 2, explanation: "SVI describes volume per gram of the solids that settled. Changing location and time breaks that link even with accurate equipment.",
      },
      {
        section: 3, prompt: "The standby return pump starts after a failure. Its alarm clears but the next blanket measurement is due after handover. What belongs in the shift record?",
        choices: ["Close the event because the spare pump started", "Log actual flow and assign the recheck", "Replace the failed interval with normal return values", "Wait for the next reading before logging the failure"],
        correct: 1, explanation: "Record the failure, action and actual output when observed. Passing on the pending measurement lets the next operator verify process recovery.",
      },
    ],
  },
  {
    grade: "3A",
    title: "Investigate ammonia breakthrough on a cold shift",
    scope: "Grade 3A brings the whole solids balance into a shift decision. Combine blower performance, solids retention, temperature and laboratory checks before recommending a change to the lead operator.",
    eligibility: "Document hands-on duties across all unit processes. Grade 3A includes 1.5 years of approved operating experience at a SPDES-permitted activated sludge plant scoring 56 points or higher. Total experience depends on education. NYWEA also requires Basic Operations, Activated Sludge, laboratory proficiency, and supervision and technical operations training.",
    sections: [
      {
        title: "Locate a loss of air delivery",
        lesson: "Compare air header pressure, actual branch flows and blower power at similar tank depths. More pressure with less air across one grid can indicate added resistance. Falling pressure with rising blower output and falling flow to the basins suggests a leak or another air user. Compare against a known operating point before assigning a cause.",
        fieldCheck: "Mark when the airflow changed. Check the air meters, branch valve feedback and independent dissolved oxygen (DO) measurements before interpreting the control trend.",
      },
      {
        title: "Rebuild the solids retention time",
        lesson: "Solids retention time (SRT) is the mass inside a defined process boundary divided by the daily mass leaving it. Count aeration and final clarifier solids together. Count both wasting and effluent losses. The return stream stays inside. Cold temperatures slow nitrifier growth, so an SRT that worked in warm weather may provide too little margin now.",
        fieldCheck: "Compare the estimated SRT with the plant’s seasonal operating range. Check recent wasting, solids carryover, oxygen, pH and residual alkalinity before proposing a change.",
      },
      {
        title: "Check the nitrogen story",
        lesson: "Nitrification converts ammonia nitrogen to nitrite and nitrate while consuming oxygen and alkalinity. Use the same reporting basis, such as mg/L as N, throughout a comparison. A change in the ammonia test alone could reflect sample timing, instrument drift or a load change. Review the quality controls and compare related nitrogen forms across the same treatment interval.",
        fieldCheck: "Pair influent and effluent data with travel time in mind. Check units, collection times, preservation and instrument checks before accepting a sudden trend reversal.",
      },
      {
        title: "Distinguish the chief and shift roles",
        lesson: "DEC’s plant score sets different minimum grades for chief and assistant or shift operators. At 56–75 points an activated sludge plant requires at least 3A for the chief and 2A for the assistant or shift role. At 76 points and above those minimums rise to 4A and 3A. A training record alone does not confer responsible charge.",
        fieldCheck: "Use the recorded facility score, process and assigned role. Escalate a potential permit issue under the site response plan while you verify the measurements.",
      },
    ],
    worked: {
      problem: "A winter review finds 14,400 lb of suspended solids in aeration and 3,600 lb in the final clarifiers. Waste sludge carries off 1,000 lb/day and the effluent carries off 200 lb/day. Return sludge circulates 9,000 lb/day. What SRT should the shift report?",
      steps: [
        "Draw the boundary around aeration and final clarification. Inventory is 14,400 + 3,600 = 18,000 lb.",
        "Daily external loss is 1,000 + 200 = 1,200 lb/day. The 9,000 lb/day return flow transfers solids within the boundary.",
        "Divide 18,000 lb by 1,200 lb/day to obtain 15 days. Ignoring effluent loss would give 18 days.",
      ],
      takeaway: "A three-day overestimate could hide a loss of winter operating margin. Compare the result with plant-specific performance data before changing wasting.",
    },
    sources: references(3),
    questions: [
      {
        section: 0, prompt: "At unchanged water depth and valve position, verified airflow through one diffuser grid falls as the pressure required to supply it rises. Which fault best fits?",
        choices: ["Increased resistance across that grid", "A drop in aeration basin liquid level", "A lower oxygen demand in the mixed liquor", "A leak at the common header pressure gauge"],
        correct: 0, explanation: "Less flow despite a greater driving pressure suggests resistance such as fouling or obstruction. Oxygen demand alone cannot explain that pressure-flow relationship.",
      },
      {
        section: 0, prompt: "A branch airflow totalizer adds 108,000 standard cubic feet from 09:00 to 09:45. The controller requested 3,000 standard cubic feet per minute. How far below the request was average delivery?",
        choices: ["10%", "15%", "20%", "25%"],
        correct: 2, explanation: "Average flow was 108,000 ÷ 45 = 2,400 scfm. The shortfall was 600 ÷ 3,000 = 20%. Dividing by actual flow would use the wrong baseline.",
      },
      {
        section: 0, prompt: "A control loop reports exactly 2.0 mg/L DO through a sharp change in blower speed. Two verified portable readings beside the probe fall from 2.0 to 0.8 mg/L. What is the most informative next check?",
        choices: ["Compare today's average influent with last month's", "Trace the local analyzer signal to the display", "Calculate oxygen demand from the displayed value alone", "Compare yesterday's total blower runtime with today's"],
        correct: 1, explanation: "The independent probes agree on the change. Comparing local analyzer output with the transmitted reading helps distinguish a sensor fault from a frozen signal.",
      },
      {
        section: 1, prompt: "After several cold days, ammonia rises and nitrate production falls. The incoming nitrogen load, DO and alkalinity are steady. Actual SRT has fallen below the plant’s cold-weather target. What is the best-supported explanation?",
        choices: ["A rise in nitrification from lower temperature", "Greater nitrate removal as the only change", "A larger incoming ammonia mass despite stable load", "Insufficient retention for slower-growing nitrifiers"],
        correct: 3, explanation: "Cold conditions reduce nitrifier growth rates. Shorter retention compounds the risk of losing active nitrifiers, consistent with less conversion of ammonia to nitrate.",
      },
      {
        section: 1, prompt: "A treatment train holds 24,000 lb of solids. Effluent losses are 300 lb/day. For a planning SRT of 16 days and stable inventory, what waste solids rate completes the balance?",
        choices: ["1,200 lb/day", "1,500 lb/day", "1,800 lb/day", "800 lb/day"],
        correct: 0, explanation: "Target total loss is 24,000 ÷ 16 = 1,500 lb/day. Effluent already removes 300 lb/day, leaving 1,200 lb/day for wasting.",
      },
      {
        section: 1, prompt: "A train receives 1,440 lb/day of five-day biochemical oxygen demand. It holds 9,600 lb of mixed liquor suspended solids, 75% volatile. What is the food-to-microorganism ratio on a volatile solids basis?",
        choices: ["0.15 per day", "0.20 per day", "0.27 per day", "5.00 per day"],
        correct: 1, explanation: "Volatile inventory is 9,600 × 0.75 = 7,200 lb. Dividing 1,440 lb/day by 7,200 lb gives 0.20 per day. Using all suspended solids gives 0.15.",
      },
      {
        section: 1, prompt: "During nitrification, residual alkalinity drops toward the plant’s lower operating boundary and pH begins to fall. Aeration is adequate. Why is the alkalinity trend significant?",
        choices: ["Nitrification releases alkalinity as ammonia disappears", "More airflow always restores lost buffering capacity", "Depleted buffering can allow pH to inhibit nitrification", "Alkalinity is a direct reading of oxygen transfer efficiency"],
        correct: 2, explanation: "Nitrification consumes alkalinity. As buffering declines, pH can fall enough to slow the same process. Confirm the measurements against the site operating range.",
      },
      {
        section: 1, prompt: "A storm doubles the effluent flow and triples effluent suspended solids concentration. The waste solids mass rate is unchanged. What happens to the effluent solids mass rate?",
        choices: ["It doubles", "It triples", "It increases fivefold", "It increases sixfold"],
        correct: 3, explanation: "Effluent mass rate follows flow times concentration. The factors multiply to 2 × 3 = 6. This additional loss can lower SRT even with steady wasting.",
      },
      {
        section: 2, prompt: "A laboratory report changes from nitrate as N to nitrate as NO₃. A reading of 44.3 mg/L as NO₃ corresponds to how many mg/L as N? Use molecular weights of 62 for nitrate and 14 for nitrogen.",
        choices: ["196.2 mg/L", "30.3 mg/L", "10.0 mg/L", "44.3 mg/L"],
        correct: 2, explanation: "Only 14 of the 62 mass units are nitrogen. Multiply 44.3 × 14 ÷ 62 = 10.0 mg/L as N. Convert the historical series to one basis.",
      },
      {
        section: 2, prompt: "The ammonia calibration check fails high after a run containing a sudden effluent spike. What should the supervisor do with the result?",
        choices: ["Subtract the check error from every reported sample", "Replace the spike with the previous acceptable result", "Accept the spike because the instrument gave a number", "Flag the run and follow the lab’s corrective procedure"],
        correct: 3, explanation: "The failed check calls the affected data into question. Preserve the record, determine the affected interval and follow quality-control and reporting procedures promptly.",
      },
      {
        section: 3, prompt: "A New York activated sludge plant has a DEC score of 79. A certified Grade 3A operator is available. Which statement follows from the minimum grade table alone?",
        choices: ["The operator meets the minimum for chief and shift duties", "The shift minimum is met but the chief needs 4A", "Both positions require a Grade 4A certificate", "A Grade 3 certificate would meet the same shift minimum"],
        correct: 1, explanation: "At 76 points or above the chief minimum is 4A and the assistant or shift minimum is 3A. The A designation matters at an activated sludge plant.",
      },
      {
        section: 3, prompt: "A preliminary result suggests a permit excursion. The lab is repeating a quality check. Which action best protects both reporting obligations and data integrity?",
        choices: ["Preserve the result and check the permit notification steps now", "Wait for the monthly report before reviewing notification duties", "Delete the preliminary result once a repeat is underway", "Treat the historical median as the confirmed result for this shift"],
        correct: 0, explanation: "Keep the original data and promptly escalate under the permit and incident procedure. A repeat analysis does not automatically suspend a notification deadline.",
      },
    ],
  },
  {
    grade: "4A",
    title: "Plan a train outage under a nutrient limit",
    scope: "Grade 4A asks you to connect plant capacity, recycle loads, analytical evidence and management decisions. Test a proposed outage against an upset and explain what would stop the work.",
    eligibility: "NYWEA lists at least two years of approved operating experience at a SPDES-permitted activated sludge plant scoring 76 points or higher. Document hands-on duties. Education affects total experience. Check Basic Operations, Activated Sludge, laboratory proficiency, supervision and technical operations, and Grade 4 Management requirements.",
    sections: [
      {
        title: "Check firm capacity at the required head",
        lesson: "Read capacity at the operating head with the intended combination of units running. Shared pipe friction and pump curves determine what a group can actually deliver. Exclude equipment under maintenance. Apply the plant’s contingency rule to the remaining units. Verify that emergency power can support the required combination and starting sequence.",
        fieldCheck: "Put peak demand, verified duty capacity and the loss of the largest available unit on the same flow basis. Document the limiting case and the recovery time.",
      },
      {
        title: "Account for load returning from solids handling",
        lesson: "Dewatering liquid can return a large ammonia load in a small volume. Calculate the daily mass and the rate during the hours the return actually runs. Check oxygen transfer, alkalinity and the available nitrification inventory. Downstream, an anoxic zone needs nitrate and usable carbon. Oxygen carried back in the recycle can divert carbon from denitrification.",
        fieldCheck: "Overlay return hours, peak influent load and aeration availability. Compare ammonia, nitrate and DO at the relevant process boundaries before choosing a cause.",
      },
      {
        title: "Build evidence for the outage decision",
        lesson: "A final total nitrogen result alone cannot locate a bottleneck. Compare like-for-like ammonia, nitrite, nitrate and organic nitrogen results on a nitrogen basis. Check whether the sampling window covers intermittent sidestream returns and hydraulic travel time. For phosphorus, compare total and filtered results with suspended solids to separate particulate loss from a dissolved residual.",
        fieldCheck: "Use the required permit sampling point and method for compliance. Label additional diagnostic samples separately and document any quality-control exceptions.",
      },
      {
        title: "Set decision points before taking a unit offline",
        lesson: "State the required duty, available redundancy and who can postpone the outage. Set plant-specific triggers for stopping work or restoring capacity. Include the return-to-service checks, reporting contacts and the time needed to restore each asset. A lower energy bill cannot compensate for failing a required reliability or permit condition.",
        fieldCheck: "Run a tabletop exercise in which another unit trips. Ask who receives the alarm, what capacity remains, when the lead must act and which restoration steps need verification.",
      },
    ],
    worked: {
      problem: "A dewatering return sends 60,000 gal/day at 500 mg/L ammonia as N to the headworks over six hours. Background ammonia loading is steady at 720 lb/day. The proposed outage leaves a verified capacity of 65 lb N/hour. Ignore storage and travel time for this screening calculation. Can the two loads overlap?",
      steps: [
        "Convert to 0.060 million gallons per day. The return adds 0.060 × 500 × 8.34 = 250.2 lb N/day.",
        "During the return, 250.2 ÷ 6 = 41.7 lb N/hour. Background load is 720 ÷ 24 = 30 lb N/hour.",
        "Combined demand reaches 71.7 lb N/hour, exceeding capacity by 6.7 lb N/hour. A daily average of 970.2 ÷ 24 ≈ 40.4 lb N/hour would hide the peak.",
      ],
      takeaway: "The proposed overlap fails this screening check. Review the schedule, storage limits, actual arrival profile and required contingency margin before authorizing work.",
    },
    sources: references(4),
    questions: [
      {
        section: 0, prompt: "Three available return pumps can deliver 900, 750 and 650 gpm at the required head. Assume the rates add. The outage plan must still supply 1,500 gpm after the largest available pump fails. What is the result?",
        choices: ["An 800 gpm surplus", "A 150 gpm surplus", "A 50 gpm surplus", "A 100 gpm deficit"],
        correct: 3, explanation: "Losing the 900 gpm unit leaves 750 + 650 = 1,400 gpm. This is 100 gpm below the required flow. Counting all three would miss the contingency.",
      },
      {
        section: 0, prompt: "A pump delivers 1,980 gpm against 40 ft total dynamic head while drawing 20 kW. Using 3,960 gpm·ft per water horsepower and 0.746 kW per horsepower, what is the wire-to-water efficiency?",
        choices: ["74.6%", "50.0%", "93.3%", "100.0%"],
        correct: 0, explanation: "Hydraulic power is 1,980 × 40 ÷ 3,960 = 20 water hp, or 14.92 kW. Divide by 20 kW input and multiply by 100. Equal numeric values in hp and kW do not mean equal power.",
      },
      {
        section: 0, prompt: "A standby generator can carry the calculated steady load of two blowers. What additional evidence is most important before crediting both as available after a power interruption?",
        choices: ["A comparison of annual blower run hours", "A start test under the expected load", "The sum of both blower discharge pressures", "The average power draw during warm weather"],
        correct: 1, explanation: "Starting loads and voltage or frequency dips may prevent successful recovery even when steady demand fits. Verify the actual sequence and required support equipment.",
      },
      {
        section: 1, prompt: "An aeration outage removes one of three equal-volume basins. All were at the same mixed liquor volatile suspended solids concentration. With unchanged daily food load and unchanged concentration in the two active basins, how does the food-to-microorganism ratio change?",
        choices: ["It drops by one third", "It rises by one third", "It rises by one half", "It doubles"],
        correct: 2, explanation: "Active volatile mass becomes two thirds of its former value. The same food divided by two thirds of the mass gives 3 ÷ 2 = 1.5 times the old ratio.",
      },
      {
        section: 1, prompt: "Final ammonia remains low, nitrate rises, and the anoxic zone shows higher DO after internal recycle increases. Influent carbon is unchanged. Which explanation best connects these findings?",
        choices: ["Nitrification has stopped in the aerobic zone", "Oxygen recycle diverts carbon from nitrate reduction", "A higher recycle has removed the available nitrate", "The clarifier has converted nitrate back to ammonia"],
        correct: 1, explanation: "Low ammonia is consistent with continuing nitrification. Oxygen entering the anoxic zone consumes available carbon and can reduce denitrification, leaving more nitrate.",
      },
      {
        section: 1, prompt: "After a new dewatering schedule begins, one of two parallel trains shows an ammonia peak every afternoon. Both trains receive similar raw influent loads. Which investigation best tests the return-load hypothesis?",
        choices: ["Compare the return split, nitrogen loads and travel times", "Compare only the monthly plant-wide average effluent concentration", "Compare total wet cake tonnage with the nominal digester volume", "Check only the rated capacity of the final effluent pumps"],
        correct: 0, explanation: "An unequal sidestream split can impose different mass loads on similar trains. Flow, concentration and travel time connect the return event to the observed peak.",
      },
      {
        section: 1, prompt: "A biological phosphorus removal train shows nitrate entering the intended anaerobic selector and weaker phosphorus release there. Which mechanism deserves investigation?",
        choices: ["Nitrate physically settling out with the primary sludge", "Nitrate replenishing the readily available carbon pool", "A loss of oxygen transfer at the final effluent weir", "Nitrate reduction consuming available carbon"],
        correct: 3, explanation: "Nitrate introduces an electron acceptor into the intended anaerobic stage. Competing carbon use can reduce the substrate available for biological phosphorus removal.",
      },
      {
        section: 1, prompt: "A plant must process 48,000 gallons of return liquid a day. An approved transfer plan limits the rate to 80 gpm during the outage. What minimum daily runtime can handle the full volume at that rate?",
        choices: ["6 hours", "8 hours", "10 hours", "12 hours"],
        correct: 2, explanation: "48,000 gal ÷ 80 gpm = 600 minutes, or 10 hours. The result assumes full availability at that rate. Storage and reserve margins require separate checks.",
      },
      {
        section: 2, prompt: "Total phosphorus rises sharply during a brief final solids washout. Filtered total phosphorus stays near baseline. Which review should take priority?",
        choices: ["Solids capture and the timing of particulate losses", "Soluble phosphorus release as the sole cause of the spike", "A higher dissolved fraction in the final sample", "The annual average chemical price per pound"],
        correct: 0, explanation: "The widening difference between unfiltered and filtered totals coincides with solids loss. Investigate phosphorus carried on escaping particles before attributing the increase to dissolved phosphorus.",
      },
      {
        section: 2, prompt: "A report adds total Kjeldahl nitrogen, ammonia nitrogen, nitrate nitrogen and nitrite nitrogen to estimate total nitrogen. All are reported as N. What is the error?",
        choices: ["Nitrite is already included in nitrate by definition", "Ammonia contributes to total Kjeldahl nitrogen", "Total Kjeldahl nitrogen contains only oxidized forms", "Organic nitrogen must be added a second time"],
        correct: 1, explanation: "Total Kjeldahl nitrogen includes ammonia and organic nitrogen. Adding ammonia again double counts it. Check whether the oxidized nitrogen results are separate or combined as well.",
      },
      {
        section: 3, prompt: "A preferred blower would save 18 kW for 6,000 operating hours per year. Energy costs $0.12/kWh and its service contract costs $3,000 more annually. Ignoring other costs, what annual net saving belongs in the comparison?",
        choices: ["$15,960", "$12,960", "$9,960", "$5,760"],
        correct: 2, explanation: "18 × 6,000 = 108,000 kWh saved. At $0.12/kWh that saves $12,960. Subtract $3,000 in added service cost to obtain $9,960.",
      },
      {
        section: 3, prompt: "A maintenance plan requires two hours to restore an aeration train. A contingency study predicts that the site limit could be reached 90 minutes after a second failure. What is the strongest review finding?",
        choices: ["Proceed if both trains passed inspection last month", "Rely on a review at the next scheduled shift change", "Treat 90 minutes as the available time to start repairs", "Revise the plan to close the restoration gap"],
        correct: 3, explanation: "Even an immediate response would leave a 30-minute shortfall. Resolve the contingency before approval and account for detection, decision and restoration time.",
      },
    ],
  },
];

export default activated;
