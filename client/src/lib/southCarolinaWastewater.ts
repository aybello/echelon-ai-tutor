import type { LocalWastewaterStudy } from "./usLocalWastewater";

const board = {
  title: "SC Environmental Certification Board · exam levels and timing",
  url: "https://llr.sc.gov/env/examinfo.aspx",
};
const licenses = {
  title: "SC Chapter 51 · biological licenses and supervision (PDF)",
  url: "https://www.scstatehouse.gov/coderegs/Chapter%2051.pdf",
};
const permits = {
  title: "SC DES · discharge permit conditions, §122.41 (PDF)",
  url: "https://des.sc.gov/sites/des/files/Library/Regulations/R.61-9.122.pdf",
};
const voluntary = {
  title: "WEASC · Voluntary Collection Certification",
  url: "https://www.scwaters.org/page/VCCHome",
};
const construction = {
  title: "SC Regulation 61-67 · sewer and pump station design (PDF)",
  url: "https://www.scstatehouse.gov/coderegs/Chapter%2061-67.pdf",
};
const spills = {
  title: "SC Code §48-1-95 · significant spills",
  url: "https://www.scstatehouse.gov/code/t48c001.php",
};

const collectionScope = (level: string, wpi: string) =>
  `WEASC’s voluntary Level ${level} collection credential uses WPI Collection Class ${wpi}. South Carolina licenses biological treatment separately. These local exercises cover field decisions and state requirements.`;
const collectionAdvice = "Confirm your level, eligibility and exam edition with WEASC. Ask your employer which credential it accepts.";

// The keys identify the shared course, including the shorter collection slug.
// Local examples are original practice, outside the paid bank and scored mock.
export const southCarolinaWastewater: Readonly<Record<string, LocalWastewaterStudy>> = {
  "wpi-class1-wastewater": {
    scope: "The South Carolina Environmental Certification Board pairs Biological Class D with WPI Treatment Class I. Physical/Chemical Wastewater has its own license and exam.",
    advice: "Get Board approval before scheduling the three-hour D exam. Check the trainee license, education, experience and employment affidavit requirements in §51-3(G).",
    notes: [
      {
        title: "Plan a supervised shift",
        body: "A trainee needs direct supervision from an operator of the proper grade. Agree on how to reach that operator immediately, which readings to report and when to review each operating decision together.",
      },
      {
        title: "Trace a sample back to the outfall",
        body: "Match the sample label to the permit location. Record the exact site, date, time and sampler. Link the lab record to the same sample so the analyst, method, analysis date and result can be checked later.",
      },
    ],
    sources: [board, licenses, permits],
    questions: [
      {
        topic: "Trainee supervision",
        prompt: "A South Carolina biological wastewater trainee is reviewing aeration readings. The properly licensed supervisor is off site. Which arrangement meets the direct supervision definition in Chapter 51?",
        choices: ["A scheduled weekly review of shift logs and laboratory results", "Immediate radio contact and ongoing involvement in the work", "A call after the trainee completes all process changes", "A posted emergency number for the maintenance contractor"],
        correct: 1,
        explanation: "Sections 51-5 and 51-7 require direct supervision. An off-site supervisor must be immediately available by phone, radio or other electronic means and stay involved in the work. A later review alone falls short.",
      },
      {
        topic: "License upgrade",
        prompt: "A trainee passed the Biological D exam and meets the education requirement. What should go to the Board to document a year of biological plant operating experience?",
        choices: ["An approved registration for the D examination", "A current copy of the plant discharge permit", "A year of certified monthly laboratory summaries", "An employment affidavit documenting experience"],
        correct: 3,
        explanation: "Section 51-3(G)(2) requires an employment affidavit for the qualifying experience. The score establishes the exam result. The Board also checks the trainee license and other qualifications.",
      },
      {
        topic: "Sample records",
        prompt: "Two permitted outfalls discharge to the same creek. An effluent sample record has the sampler, date and time but only the creek name. What information is missing from the field entry under §122.41(j)?",
        choices: ["The exact sampling location", "The receiving stream’s daily flow", "The facility’s design capacity", "The operator’s exam level"],
        correct: 0,
        explanation: "Section 122.41(j)(3) requires the exact sampling place. Identify the outfall and sample point so the result can be compared with the right permit limit.",
      },
    ],
  },
  "wpi-class4-wastewater": {
    scope: "Biological Class A corresponds to WPI Treatment Class IV. A Group IVB plant requires a Biological A operator in charge. Physical/Chemical licenses follow a separate track.",
    advice: "The Board allows four hours for Class A. Echelon’s South Carolina Biological A mock uses the same four-hour limit. Check your Class B license, experience and upgrade documentation with the Board.",
    notes: [
      {
        title: "Verify the discharge report",
        body: "Sort results by outfall, parameter and reporting period. Include qualifying extra measurements. Use the permit’s averaging method and keep the original results so another operator can reproduce the report.",
      },
      {
        title: "Review the plant’s response plan",
        body: "Trace a blower failure from the alarm through the approved standby procedure. Check that the operating manual describes the equipment, normal operation and corrective action. Record which readings confirm recovery.",
      },
    ],
    sources: [board, licenses, permits],
    questions: [
      {
        topic: "Operator in charge",
        prompt: "A municipality needs an operator in charge for a South Carolina Group IVB biological facility. Which current license meets the group requirement?",
        choices: ["Biological Class B", "Physical/Chemical Class A", "Biological Class A", "WEASC Collection Level A"],
        correct: 2,
        explanation: "Section 51-3(H)(4) requires Biological A for Group IVB. Check both the treatment category and the grade before naming the operator in charge.",
      },
      {
        topic: "Discharge monitoring",
        prompt: "The only valid total suspended solids results this month at one outfall were 16 and 14 mg/L plus an extra 24 mg/L from another day using the same approved method. What arithmetic mean goes on the South Carolina discharge monitoring report?",
        choices: ["15 mg/L", "18 mg/L", "20 mg/L", "24 mg/L"],
        correct: 1,
        explanation: "Under §122.41(l)(4), include extra monitoring that meets the method requirements. The mean is (16 + 14 + 24) ÷ 3 = 18 mg/L. Omitting the extra sample would give 15 mg/L.",
      },
      {
        topic: "Permit compliance",
        prompt: "An audit finds that the plant’s operating manual describes normal aeration and equipment maintenance but gives no instructions for an operating failure. Which addition addresses §122.41(e)(2)?",
        choices: ["Corrective actions for operating difficulties", "A list of the next license exam dates", "A copy of the equipment purchase order", "Average monthly energy costs per blower"],
        correct: 0,
        explanation: "Section 122.41(e)(2) requires the facility manual to cover corrective action when operating difficulties occur. An operator should be able to find the approved response to a blower failure.",
      },
    ],
  },
  "wpi-class1-water-coll": {
    scope: collectionScope("D", "I"),
    advice: collectionAdvice,
    notes: [
      {
        title: "Read the sewer profile",
        body: "Find the invert, the bottom of the flow channel, at each manhole. Follow the arrows downstream and compare the incoming invert with the manhole invert. Record any change in grade, pipe size or direction.",
      },
      {
        title: "Check flood exposure",
        body: "Compare the proposed top elevation with the 50-year flood elevation. South Carolina’s construction standard calls for a watertight cover where the top is lower. This helps keep surface water out of the sanitary sewer.",
      },
    ],
    sources: [voluntary, construction],
    questions: [
      {
        topic: "Manhole location",
        prompt: "A new 10-inch gravity sewer changes direction midway along a block. What should the South Carolina crew expect to see on the plan at the turn?",
        choices: ["A long curved pipe between manholes", "A pressure relief valve", "A service lateral cleanout", "A manhole at the change in alignment"],
        correct: 3,
        explanation: "Sections 67.300(B)(6) and (8) require straight alignment between manholes for this size and a manhole at the direction change. Crews can then access each straight reach.",
      },
      {
        topic: "Drop connection",
        prompt: "A new domestic sewer enters a manhole exactly 24 inches above the manhole invert. Which detail does South Carolina require at that height?",
        choices: ["A drop pipe", "A filleted invert alone", "A force main check valve", "An air release valve"],
        correct: 0,
        explanation: "The threshold in §67.300(B)(8) includes 24 inches. At or above it the design needs a drop pipe. A smaller difference calls for a filleted invert to limit solids buildup.",
      },
      {
        topic: "Surface inflow",
        prompt: "A proposed manhole top is six inches below the 50-year flood elevation. If the top stays there, which feature satisfies South Carolina’s flood elevation provision?",
        choices: ["An inside drop connection", "A larger access opening", "A watertight cover", "An extra downstream cleanout"],
        correct: 2,
        explanation: "Under §67.300(B)(7), the top must reach at least the 50-year flood elevation unless a watertight cover is provided. A low, leaky cover can admit surface water during flooding.",
      },
    ],
  },
  "wpi-class2-water-coll": {
    scope: collectionScope("C", "II"),
    advice: collectionAdvice,
    notes: [
      {
        title: "Follow the lead and lag controls",
        body: "Read the start history of a duplex station. The lead pump starts first. The lag pump assists as level rises. Check successive normal cycles for alternating lead duty and confirm how an alarm reaches the crew during a power outage.",
      },
      {
        title: "Trace the discharge path",
        body: "On a station drawing, follow flow from each pump through the check valve and then the shutoff valve. A check valve limits reverse flow. A shutoff valve allows isolation under the approved procedure.",
      },
    ],
    sources: [voluntary, construction],
    questions: [
      {
        topic: "Duplex controls",
        prompt: "At a new South Carolina duplex lift station, both pumps are available but pump 1 leads every normal cycle. What control function should be checked against the design standard?",
        choices: ["Force main air release", "Alternation of lead duty", "Manhole flood protection", "Discharge pressure calibration"],
        correct: 1,
        explanation: "Section 67.300(C)(7) calls for an alternating lead and lag sequence on duplex stations. Repeated starts on one pump suggest checking the alternator settings and event history.",
      },
      {
        topic: "Alarm reliability",
        prompt: "During an approved commissioning test, a station loses power to both pumps. Which result reveals a deficiency under South Carolina’s pump station alarm rule?",
        choices: ["A battery supplies the alarm panel", "The control center receives a fault alert", "The high-water alarm loses its ability to signal", "The alarm records the time of the outage"],
        correct: 2,
        explanation: "Section 67.300(C)(5) requires the alarm to function even when no pump has power. A silent, disabled alarm removes warning precisely when the wet well can fill.",
      },
      {
        topic: "Discharge piping",
        prompt: "A reviewer traces one pump’s discharge branch toward the common header. Which order agrees with South Carolina’s construction rule?",
        choices: ["Pump → shutoff valve → check valve", "Pump → check valve → common header only", "Pump → shutoff valve → common header only", "Pump → check valve → shutoff valve"],
        correct: 3,
        explanation: "Each branch needs both valves. Section 67.300(C)(8) puts the check valve between the pump and the shutoff valve, so reverse flow stops on the pump side of the isolation point.",
      },
    ],
  },
  "wpi-class3-water-coll": {
    scope: collectionScope("B", "III"),
    advice: collectionAdvice,
    notes: [
      {
        title: "Test firm capacity",
        body: "For three or more pumps, compare the station’s output with peak inflow when the largest unit is unavailable. Read the combined pump curve at system head. Individual nameplate ratings can overstate what parallel pumps deliver.",
      },
      {
        title: "Estimate time to overflow",
        body: "Locate the normal pump-on elevation. For the emergency storage option, count only usable volume above that level. Divide gallons by inflow in gallons per minute to get minutes of storage. Check how much time remains for the crew to respond.",
      },
    ],
    sources: [voluntary, construction],
    questions: [
      {
        topic: "Peak flow",
        prompt: "A new three-pump station has no flow equalization. With each pump taken out in turn, combined outputs are 960, 920 and 870 gpm at system head. Peak inflow is 900 gpm. What does the South Carolina capacity check show?",
        choices: ["The weakest combination falls short by 30 gpm", "The strongest combination establishes a 60 gpm reserve", "The average of the three cases establishes compliance", "The middle combination sets a 20 gpm reserve"],
        correct: 0,
        explanation: "Section 67.300(C)(3) checks peak flow with any one unit unavailable. The limiting combination supplies 870 gpm, leaving 900 − 870 = 30 gpm of inflow accumulating in the wet well.",
      },
      {
        topic: "Emergency storage",
        prompt: "A South Carolina station relies on the wet well storage option. The utility letter documents a qualifying 90-minute outage. Inflow is 140 gpm with no pumping. There are 11,000 usable gallons above pump-on level. How much more storage does this calculation require?",
        choices: ["600 gal", "1,100 gal", "1,600 gal", "12,600 gal"],
        correct: 2,
        explanation: "Section 67.300(C)(15)(c) uses the longest qualifying outage in five years, excluding a catastrophic storm. At constant flow, 140 × 90 = 12,600 gallons. Subtract 11,000 available gallons to find the 1,600-gallon deficit.",
      },
      {
        topic: "Force main profile",
        prompt: "After a force main refill, the station pumps deliver less flow and the profile shows a crest where air could collect. Which design feature at the crest should the crew check against the South Carolina plans?",
        choices: ["A drop connection", "An automatic air relief valve", "A gravity lateral cleanout", "A wet well level transmitter"],
        correct: 1,
        explanation: "Section 67.300(D)(4) calls for automatic air relief at force main high points to prevent air locking. Check the approved design and maintenance history before drawing a conclusion about the flow loss.",
      },
    ],
  },
  "wpi-class4-water-coll": {
    scope: collectionScope("A", "IV"),
    advice: collectionAdvice,
    notes: [
      {
        title: "Document a significant spill",
        body: "Start the utility response plan immediately. Record discovery time, net discharge, sewage type, cause and possible harm. Section 48-1-95 has a specific definition of significant spill. Other permit or emergency duties can apply even to smaller releases.",
      },
      {
        title: "Review repeated spills",
        body: "Use a rolling 12-month record and the utility’s aggregate collection miles, excluding private service laterals. Compare events by location, wet-weather flow and failure mode to decide which capacity or maintenance issue to investigate.",
      },
    ],
    sources: [voluntary, spills],
    questions: [
      {
        topic: "Spill classification",
        prompt: "A blocked public main releases untreated domestic sewage near a swimming area. The net discharge is exactly 5,000 gallons and could seriously harm public health. No statutory exclusion applies. How does §48-1-95 classify the event?",
        choices: ["Below threshold until the volume exceeds 5,000 gallons", "Significant only after illness is documented", "Significant only if a second release occurs", "A significant spill at the stated volume and risk"],
        correct: 3,
        explanation: "Section 48-1-95(A)(5) includes a net discharge of at least 5,000 gallons with potential for serious harm. Natural disasters, direct acts of third parties and other acts of God are excluded from that definition.",
      },
      {
        topic: "Spill notification",
        prompt: "A South Carolina municipal utility discovers a significant spill as it begins and activates its emergency plan. Which deadlines does §48-1-95 set in addition to any faster permit requirements?",
        choices: ["Verbal and public notice within 24 hours, written submission within five days", "Verbal notice within 24 hours, written and public notice within five days", "Written notice within 24 hours, public notice at the monthly meeting", "Verbal and public notice within 48 hours, written submission within seven days"],
        correct: 0,
        explanation: "Subsections (B) and (E) require verbal notice to the Department of Environmental Services within 24 hours, written submission within five days and public notice within 24 hours of discovery. Use the earliest applicable deadline.",
      },
      {
        topic: "System review",
        prompt: "A public utility has 200 collection miles excluding private service laterals. Five qualifying significant spills occurred in the 12 months through today’s event. What rate does the Department compare with the statutory review threshold?",
        choices: ["0.025 per 100 miles", "2.0 per 100 miles", "2.5 per 100 miles", "5.0 per 100 miles"],
        correct: 2,
        explanation: "Five spills ÷ 200 miles × 100 = 2.5 per 100 miles. That exceeds two. Under §48-1-95(C)–(D), the Department issues an order for a comprehensive review or an update of the utility’s existing capacity, management, operation and maintenance plan.",
      },
    ],
  },
};
