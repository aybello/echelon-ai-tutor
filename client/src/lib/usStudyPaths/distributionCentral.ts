import type { CoursePaths } from "./types";

export default {
  "co-water-distribution": [
    {
      id: "class-1",
      label: "Class 1 · Check a foothill service",
      scope: "Trace a pressure complaint from a small system’s class record to an individual property.",
      source: {
        title: "Colorado · Regulation 100.8 and 100.10.5(d)",
        url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
      },
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Start with the population used by the Division.",
          example: "A resort serves 1,900 permanent residents. Including visitors, the average daily population in its busiest month is 3,050. Which number starts the distribution review?",
          solution: "Use 3,050, including the visitors. That falls in the first population band, up to 3,300. Check the complexity table and actual assignment before choosing the certificate.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Estimate pressure before drawing water.",
          example: "The open tank surface is at 6,230 ft elevation and a gauge is at 6,110 ft. Estimate static pressure using 0.433 psi/ft.",
          solution: "The 120 ft difference gives 120 × 0.433 = 51.96 psi. Elevation above sea level cancels out when both elevations use the same datum.",
        },
        {
          module: "Meters and services",
          task: "Locate a restriction before proposing a pressure change.",
          example: "The home reads 51 psi at rest and 24 psi during use. A nearby main gauge holds at 50 psi. Where should the authorized crew focus?",
          solution: "The 26 psi difference during use points to the service or customer plumbing. Compare readings across the service valve, meter and regulator under flow. Increasing the whole zone’s pressure could harm lower properties.",
        },
      ],
    },
    {
      id: "class-2",
      label: "Class 2 · Balance pressure zones",
      scope: "Work through a small hillside system that qualifies for a higher class because of its layout.",
      source: {
        title: "Colorado · Regulation 100.8 and 100.10.5(d)",
        url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
      },
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Count pressure zones under the state rule.",
          example: "A town of 2,600 has four pressure zones with 300, 230, 18 and 9 service connections. No other complexity factor applies. What minimum does the table indicate?",
          solution: "Three zones meet the 15-connection threshold. Three to five qualifying zones raise this Class 1 starting point to a Class 2 minimum. Confirm the assignment with the Division.",
        },
        {
          module: "Valves and hydrants",
          task: "Separate planned isolation from a valve fault.",
          example: "During an exercise, the crew records 6 turns on a boundary gate normally requiring 18. The map still labels it open. Can the crew rely on that boundary?",
          solution: "No. Stop before applying more force, confirm the valve identity and report the travel discrepancy. Use the approved isolation procedure to verify the boundary independently of the map.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Check the pressure-reducing station.",
          example: "With practically no demand, the inlet holds 96 psi. The outlet normally holds 58 psi but climbs slowly to 82 psi. What would distinguish gauge error from leakage?",
          solution: "Compare the outlet with an independent calibrated gauge. If the rise is real, examine trend data, bypass position and possible leakage across the seat. Protect downstream users under the station procedure.",
        },
      ],
    },
    {
      id: "class-3",
      label: "Class 3 · Plan a trunk-main outage",
      scope: "Determine the scope of a large main isolation and maintain supply while the trunk is offline.",
      source: {
        title: "Colorado · Regulation 100.8 and 100.10.5(d)",
        url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
      },
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Apply the pipe-length test.",
          example: "A 16,000-person system has 120 miles of distribution pipe. Three miles have diameters of 24 inches or more. Which complexity threshold applies?",
          solution: "3 ÷ 120 × 100 = 2.5%. That exceeds 2%, so the large-pipe criterion sets a minimum of Class 3 even though population alone suggests Class 2.",
        },
        {
          module: "Distribution system components and storage",
          task: "Check the usable reserve.",
          example: "The isolated zone has 360,000 gal available above its protected reserve. Demand is 1,100 gpm and an alternate feed delivers 700 gpm. How long before reaching reserve?",
          solution: "Net withdrawal is 400 gpm. The drawdown takes 360,000 ÷ 400 = 900 minutes, or 15 hours, if both flows hold. Set a decision point earlier to allow time to restore supply.",
        },
        {
          module: "Main installation, repair and disinfection",
          task: "Decide what evidence is still missing.",
          example: "The repaired main holds test pressure. The required bacteriological result is pending. Can the supervisor report all acceptance checks complete?",
          solution: "No. The pressure test addresses integrity. Track the specified water quality results and approvals separately, maintain the alternate supply and document release authority before returning the main.",
        },
      ],
    },
    {
      id: "class-4",
      label: "Class 4 · Coordinate a regional response",
      scope: "Reconcile multiple feeds, protect critical users and decide when the evidence supports recovery.",
      source: {
        title: "Colorado · Regulation 100.8 and 100.10.5(d)",
        url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
      },
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Distinguish population boundaries.",
          example: "The busy-month calculation changes from 100,000 to 100,080 people. How does the population step change?",
          solution: "Exactly 100,000 falls at the upper edge of Class 3. A figure above 100,000 starts at Class 4. Validate the inputs and obtain the Division’s assignment before changing coverage.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Reconcile an unexpected drawdown.",
          example: "Two feeds supply 2.1 and 1.4 MGD. Storage drops 0.10 MG over six hours. What average demand did the zone serve, ignoring other transfers?",
          solution: "Six hours is 0.25 day. Storage supplied 0.10 ÷ 0.25 = 0.40 MGD. Add that to 3.5 MGD of inflow for 3.9 MGD. Check meter clocks and the tank level curve before treating the gap as a leak.",
        },
        {
          module: "Monitoring and regulations",
          task: "Plan a response across pressure boundaries.",
          example: "A hospital and a nursing home share a pressure zone that lost pressure. Both say their taps now run clear. What does the incident lead need next?",
          solution: "Confirm the affected area and duration from pressure records. Coordinate critical-user communication, alternate supplies and regulator notification under the response plan. Track sampling and clearance separately from restoration of pressure.",
        },
      ],
    },
    {
      id: "class-s",
      label: "Class S Water · Check the limits",
      scope: "Work through the distribution part of the small-system credential. Study treatment separately for the combined exam.",
      source: {
        title: "Colorado · Regulation 100.8 and 100.10.5(d)",
        url: "https://www.sos.state.co.us/CCR/GenerateRulePdf.do?ruleVersionId=11407&fileName=5%20CCR%201003-2",
      },
      steps: [
        {
          module: "Colorado operator certification rules",
          task: "Check the exact eligibility boundary.",
          example: "A system serves exactly 3,300 people with Class D water treatment and Class 1 distribution. Does the population alone rule out Class S Water?",
          solution: "No. Section 100.10.5(d) includes 3,300 people. The rule permits Class D water treatment, Class 1 distribution or both within that ceiling. Confirm the actual facility classifications.",
        },
        {
          module: "Distribution system components and storage",
          task: "Estimate water age in a seasonal system.",
          example: "A well-mixed tank holds 45,000 gal. Winter demand averages 9,000 gal/day. What is the nominal detention time?",
          solution: "45,000 ÷ 9,000 = 5 days. Short-circuiting or stagnant pockets can make actual ages quite different. Compare tank cycling, temperature and residual trends.",
        },
        {
          module: "Water quality in the distribution system",
          task: "Investigate a low far-end residual.",
          example: "The outlet is steady at 0.8 mg/L and a campground tap drops from 0.6 to 0.1 mg/L. What would you check before changing feed?",
          solution: "Confirm the result using the approved method. Check nearby sites, recent use, tank cycling and valve status. Assess potential contamination and act under local residual and notification procedures.",
        },
      ],
    },
  ],
  "ia-water-distribution": [
    {
      id: "grade-a",
      label: "Grade A · Identify a small supply",
      scope: "Check the special criteria in Iowa rule 81.5(3). Grade A is separate from the four numbered distribution grades.",
      source: {
        title: "Iowa DNR · 567 IAC 81.5",
        url: "https://www.legis.iowa.gov/DOCS/ACO/IAC/LINC/Chapter.567.81.pdf",
      },
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Match the system type and treatment.",
          example: "A nonmunicipal community system outside a rural district serves 248 people. It uses hypochlorination only. Does it fit the Grade A criteria?",
          solution: "Yes, under the stated conditions. The community limit is 250. The noncommunity categories use 500. Check the system category and treatment restrictions as well as population.",
        },
        {
          module: "Cross-connection control",
          task: "Identify a contamination pathway.",
          example: "A hose from a potable tap ends below the liquid in a mixing bucket. A nearby break drops supply pressure. What can happen?",
          solution: "The submerged hose creates a cross-connection. Loss of pressure can draw liquid back. Follow the response plan and require an approved separation or protection appropriate to the hazard.",
        },
        {
          module: "Monitoring and regulations",
          task: "Check who may cover the assignment.",
          example: "The Grade A system uses only hypochlorination. A relief operator holds a valid Iowa Grade II water treatment certificate. What does 81.5(3)(b) establish?",
          solution: "Any grade of water treatment or distribution certification satisfies this system’s Grade A certification requirement. Verify assignment, current status and other operator responsibilities separately.",
        },
      ],
    },
    {
      id: "grade-i",
      label: "Grade I · Follow a small-town reading",
      scope: "Use a municipal pumpage record and two routine checks to decide whether an apparent increase is real.",
      source: {
        title: "Iowa DNR · 567 IAC 81.5",
        url: "https://www.legis.iowa.gov/DOCS/ACO/IAC/LINC/Chapter.567.81.pdf",
      },
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Convert daily gallons to the classification table.",
          example: "A municipal system pumps an average of 100,000 gallons per day. Which band includes that value?",
          solution: "100,000 ÷ 1,000,000 = 0.10 MGD. The municipal Grade I band includes 0.10. Grade II starts above that value.",
        },
        {
          module: "Meters and services",
          task: "Read a meter in the correct units.",
          example: "A register advances from 2,461 to 2,469. Each unit is 100 cubic feet. Use 7.48 gal per cubic foot. What volume passed?",
          solution: "The change is 8 units, or 800 cubic feet. The volume is 800 × 7.48 = 5,984 gal. Confirm the multiplier before comparing it with billed use.",
        },
        {
          module: "Distribution operations",
          task: "Check for a leak after closing time.",
          example: "A shop meter shows steady night flow at 0.4 gpm for six hours when no use was scheduled. What volume needs investigation?",
          solution: "0.4 × 60 × 6 = 144 gal. Check automatic equipment and the customer’s use history before attributing the full flow to leakage.",
        },
      ],
    },
    {
      id: "grade-ii",
      label: "Grade II · Track a rural feed",
      scope: "Use length instead of municipal pumpage for a rural water district. Then check storage and zone pressure.",
      source: {
        title: "Iowa DNR · 567 IAC 81.5",
        url: "https://www.legis.iowa.gov/DOCS/ACO/IAC/LINC/Chapter.567.81.pdf",
      },
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Find the applicable row.",
          example: "A rural district has 94 miles of pipe and pumps 0.08 MGD. Does the low pumpage put it in Grade I?",
          solution: "No. Use the rural district mileage row. The 0–100 mile band is Grade II. The pumpage table for municipal systems would give the wrong answer here.",
        },
        {
          module: "Distribution system components and storage",
          task: "Estimate the storage swing.",
          example: "The tank supplies 440 gpm for 90 minutes while the feed contributes 320 gpm. How much usable water leaves storage?",
          solution: "The deficit is 120 gpm. The tank contributes 120 × 90 = 10,800 gal. Check that against usable storage above the pressure and reserve limits.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Translate a water-level change into pressure.",
          example: "The water surface falls 12 ft during a high-use period. A remote gauge loses 15 psi. How much of the decline is explained by elevation alone?",
          solution: "At 0.433 psi/ft, 12 ft accounts for about 5.2 psi. Investigate the remaining 9.8 psi using time-aligned flow, valve and pressure data.",
        },
      ],
    },
    {
      id: "grade-iii",
      label: "Grade III · Verify a sampling zone",
      scope: "Connect a higher-flow municipal network to monitoring and field decisions.",
      source: {
        title: "Iowa DNR · 567 IAC 81.5",
        url: "https://www.legis.iowa.gov/DOCS/ACO/IAC/LINC/Chapter.567.81.pdf",
      },
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Use average daily pumpage.",
          example: "A municipal system pumps 2.4 MG on an average day and 5.7 MG on its peak day. Which figure sets its table band?",
          solution: "Use 2.4 MGD. More than 1.5 through 5 MGD places it in Grade III. Peak day is useful for capacity analysis but is a different measure.",
        },
        {
          module: "Water quality in the distribution system",
          task: "Check for nitrification.",
          example: "In a chloraminated zone, total residual falls while nitrite climbs. Which measurements would help confirm the concern?",
          solution: "Verify the samples and compare ammonia, nitrite, nitrate, temperature and residual along the flow path. Check water age and follow the utility’s nitrification action plan.",
        },
        {
          module: "Monitoring and regulations",
          task: "Distinguish a site average from a system average.",
          example: "A single site has four quarterly TTHM values of 62, 70, 85 and 79 μg/L. What is the four-quarter average?",
          solution: "The total is 296 μg/L. Divide by four for 74 μg/L, or 0.074 mg/L. Compare at this location under the applicable sampling rule and investigate the high quarter.",
        },
      ],
    },
    {
      id: "grade-iv",
      label: "Grade IV · Reconcile system losses",
      scope: "Work through a large district’s annual balance and set a defensible repair priority.",
      source: {
        title: "Iowa DNR · 567 IAC 81.5",
        url: "https://www.legis.iowa.gov/DOCS/ACO/IAC/LINC/Chapter.567.81.pdf",
      },
      steps: [
        {
          module: "Iowa operator certification rules",
          task: "Check the district mileage boundary.",
          example: "A rural district has 2,520 miles of mains. Its annual average pumping rate falls this year. Does that alone move it to Grade III?",
          solution: "No. Rural districts use miles of pipe. Above 2,500 miles the table gives Grade IV. Confirm the classified mileage with DNR.",
        },
        {
          module: "Meters and services",
          task: "Split nonrevenue water into components.",
          example: "Annual input was 1,280 MG. Billed use was 1,100 MG. Authorized unbilled use was 30 MG and apparent losses were 42 MG. Estimate real losses.",
          solution: "Nonrevenue water is 180 MG. Remove 30 MG and 42 MG to estimate 108 MG of real losses. Check the reliability of the metering estimates before setting a repair budget.",
        },
        {
          module: "Distribution operations",
          task: "Choose a reach for field investigation.",
          example: "Reach A had six breaks on 15 miles last year. Reach B had nine on 45 miles. Which had the higher break rate?",
          solution: "A had 40 breaks per 100 miles and B had 20. A warrants attention despite its lower raw count. Consider critical customers, break severity and multi-year trends as well.",
        },
      ],
    },
  ],
  "mo-water-distribution": [
    {
      id: "system-1",
      label: "System 1 · Follow a main repair",
      scope: "Missouri’s January 2027 table pairs System 1 with WPI Distribution Class II. Rehearse field decisions in this independent bank.",
      source: {
        title: "Missouri DNR · Exam table and 2027 transition",
        url: "https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams",
      },
      steps: [
        {
          module: "Missouri operator certification rules",
          task: "Read the credential before selecting an outline.",
          example: "A January 2027 registration says Distribution System 1. A coworker sends a WPI Class I outline. Which document should you use?",
          solution: "Use the Class II distribution outline linked by Missouri DNR for System 1. The state uses different numbering. Confirm the exam date and category on the notice.",
        },
        {
          module: "Main installation, repair and disinfection",
          task: "Estimate the water inside a closed section.",
          example: "A 600 ft section of 8-inch inside-diameter main is full. Use 0.785 for the area factor and 7.48 gal/ft³. What volume is isolated?",
          solution: "Convert 8 inches to 8/12 ft. Multiply 0.785 × (8/12)² × 600 × 7.48 for approximately 1,566 gal. Flushing and safe disposal require a separate plan.",
        },
        {
          module: "Safety",
          task: "Recognize a change in excavation conditions.",
          example: "After a storm the trench shows seepage and cracking. The morning inspection occurred before the storm. What must change?",
          solution: "Keep people out and report the new conditions. The competent person must reassess the excavation, water controls and protective system and correct hazards before anyone enters.",
        },
      ],
    },
    {
      id: "system-2",
      label: "System 2 · Diagnose a booster problem",
      scope: "The January 2027 System 2 outline corresponds to WPI Distribution Class III. Work from observations to a station decision.",
      source: {
        title: "Missouri DNR · Exam table and 2027 transition",
        url: "https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams",
      },
      steps: [
        {
          module: "Missouri operator certification rules",
          task: "Check a candidate’s study plan.",
          example: "A candidate moves from System 1 to System 2 under the 2027 schedule. Does the WPI Class II outline still match?",
          solution: "No. The Class II outline applies to System 1. Missouri’s table pairs System 2 with WPI Distribution Class III.",
        },
        {
          module: "Pumping, pressure and hydraulics",
          task: "Check hydraulic power.",
          example: "A booster delivers 880 gpm against 135 ft of total head. Use water horsepower = gpm × ft ÷ 3,960. Find the shaft input at 75% pump efficiency.",
          solution: "Water horsepower is 880 × 135 ÷ 3,960 = 30 hp. Divide by 0.75 to get 40 shaft hp. Calculating electrical demand also requires motor and drive efficiencies.",
        },
        {
          module: "Valves and hydrants",
          task: "Interpret a pressure spike after shutdown.",
          example: "A downstream pressure logger shows a short spike at every pump stop. Station operators hear a heavy knock. Which evidence should be aligned?",
          solution: "Compare high-frequency pressure records with pump ramp-down and check-valve closure times. A surge is plausible. Review the controls and mechanical response before any authorized adjustment.",
        },
      ],
    },
    {
      id: "system-3",
      label: "System 3 · Protect a critical supply",
      scope: "Use the January 2027 WPI Distribution Class IV mapping and rehearse an incident involving a large service.",
      source: {
        title: "Missouri DNR · Exam table and 2027 transition",
        url: "https://dnr.mo.gov/water/business-industry-other-entities/professional-certifications-training/drinking-wastewater-operator/exams",
      },
      steps: [
        {
          module: "Missouri operator certification rules",
          task: "Separate delivered from scored questions.",
          example: "A System 3 candidate receives the new standardized form described by Missouri. How many responses should they plan to complete?",
          solution: "Plan to answer 110. The state describes 100 scored questions and 10 unscored sample questions mixed throughout the exam. The local practice bank has its own general mock.",
        },
        {
          module: "Cross-connection control",
          task: "Identify backpressure.",
          example: "A plant’s process loop reaches 95 psi while the public main holds 61 psi. If a cross-connection exists, which way could water move?",
          solution: "The 34 psi difference can push process water into the public system. Initiate the cross-connection incident procedure, protect customers and verify appropriate isolation and backflow protection.",
        },
        {
          module: "Monitoring and regulations",
          task: "Evaluate a clearance request.",
          example: "Pressure has recovered and two nearby routine sample sites have acceptable residual. Can the incident lead close a possible chemical backflow event?",
          solution: "No. The residuals do not identify the chemical or establish the affected boundary. Coordinate with the responsible authority, trace the hydraulic extent, identify the substance and obtain incident-specific sampling and clearance.",
        },
      ],
    },
  ],
} satisfies CoursePaths;
