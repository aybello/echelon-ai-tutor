import type { LocalWastewaterStudy } from "./usLocalWastewater";

// MDEQ links each treatment class to a 2025 WPI guide. Its two voluntary
// collection credentials use separate labels and have no confirmed pairing.
const sources = [
  {
    title: "MDEQ · Wastewater exams and class guides",
    url: "https://www.mdeq.ms.gov/water/municipal-and-commercial-wastewater-division/wastewater-operator-resources/wastewater-exams/",
  },
  {
    title: "Mississippi · Facility classes and operator requirements (PDF)",
    url: "https://www.mdeq.ms.gov/wp-content/uploads/2017/06/11-Miss.-Admin.-Code-Pt.-6.-Ch.-3.pdf",
  },
  {
    title: "MDEQ · Operator resources and proposed rule changes",
    url: "https://www.mdeq.ms.gov/water/municipal-and-commercial-wastewater-division/wastewater-operator-resources/",
  },
];

export const mississippiWastewater: Readonly<Record<string, LocalWastewaterStudy>> = {
  "wpi-class1-wastewater": {
    scope: "Mississippi Class I treatment covers waste stabilization lagoons and septic tank–sand filter systems. Aerated lagoons fall under Class II. Class I-C is a separate, voluntary collection credential.",
    advice: "For Class I certification, check your year of supervised experience, exam result and professional reference with the Mississippi Department of Environmental Quality (MDEQ). Confirm current rules before applying.",
    sources,
    notes: [
      { title: "Track time in the lagoon", body: "Divide usable water volume by daily flow to estimate detention time. Use the volume above accumulated sludge. After a storm, higher flow can shorten the time available for settling." },
      { title: "Inspect a levee after rain", body: "From a safe location, compare the outer slope with the last inspection record. New muddy seepage can signal soil moving through the embankment. Keep clear of unstable ground and report changes promptly under the site plan." },
    ],
    questions: [
      {
        topic: "Lagoon classification",
        prompt: "A Mississippi town runs a waste stabilization lagoon with no mechanical aeration. Which exam guide matches its minimum treatment class under MDEQ’s standard table?",
        choices: ["Class I-C collection", "Class II treatment", "Class I treatment", "Class II-C collection"],
        correct: 2,
        explanation: "Rule 3.3 lists waste stabilization lagoons under Class I at all capacities. It lists aerated lagoons under Class II. The suffix C identifies voluntary collection credentials.",
      },
      {
        topic: "Lagoon detention",
        prompt: "A lagoon has 9 million gallons below the operating water level. Sludge occupies 1.5 million gallons of that volume. At a steady 0.25 MGD, what is the nominal detention time for the water?",
        choices: ["30 days", "36 days", "42 days", "6 days"],
        correct: 0,
        explanation: "The water occupies 9 − 1.5 = 7.5 million gallons. Dividing by 0.25 million gallons per day gives 30 days. Using the full original volume would overstate the time by six days.",
      },
      {
        topic: "Levee inspection",
        prompt: "After heavy rain, which new observation on a lagoon levee most strongly suggests that soil is being carried out from inside the embankment?",
        choices: ["Dew evenly covering the grass", "A shallow puddle on the access road", "Floating debris along the inside waterline", "A steady muddy seep emerging from the outer toe"],
        correct: 3,
        explanation: "Water carrying soil out of a concentrated seep can indicate internal erosion. Report the location immediately from a safe position and follow the emergency plan.",
      },
    ],
  },
  "wpi-class2-wastewater": {
    scope: "Mississippi Class II includes aerated lagoons of any capacity, trickling filters rated below 0.3 MGD and activated sludge plants rated below 0.1 MGD. The process and design capacity determine the standard classification.",
    advice: "With a high school diploma or equivalent, the usual Class II certification route includes a year of qualifying experience at a Class II or higher plant, one professional reference and the exam. Check supervision and alternative routes with MDEQ.",
    sources,
    notes: [
      { title: "Follow the distributor arms", body: "A plugged outlet on a rotating trickling filter can leave a dry band at a fixed distance from the center. From the designated observation area, compare the spray patterns at that radius on each arm. Leave physical checks to an authorized crew using the isolation procedure." },
      { title: "Include recirculation", body: "Water returning to the distributor crosses the filter again. Add that flow to the incoming wastewater when estimating total hydraulic loading. Keep the separate influent reading for the amount entering the plant." },
    ],
    questions: [
      {
        topic: "Process and capacity",
        prompt: "Two Mississippi treatment plants each have a design capacity of 0.2 MGD. One uses a trickling filter and the other uses activated sludge. Which falls in Class II under the standard MDEQ table?",
        choices: ["Both plants", "The trickling filter plant only", "The activated sludge plant only", "Neither plant"],
        correct: 1,
        explanation: "At 0.2 MGD the trickling filter is below its 0.3 MGD cutoff. The activated sludge plant exceeds its 0.1 MGD cutoff and falls in Class III.",
      },
      {
        topic: "Distributor coverage",
        prompt: "A trickling filter has a dry ring around the center. The distributor rotates normally and the total feed rate is steady. Which observation most directly tests a likely cause?",
        choices: ["Compare the weir levels at the final clarifier.", "Review the influent screen cleaning log.", "Compare outlet spray at the dry ring’s radius on each arm.", "Check the air temperature at the edge of the bed."],
        correct: 2,
        explanation: "Each outlet sweeps a circular path. A restricted spray at a particular radius can leave that band dry even when the total flow and rotational speed look normal.",
      },
      {
        topic: "Filter loading",
        prompt: "A trickling filter receives 180,000 gallons per day of primary effluent plus 90,000 gallons per day of recirculated water. The surface area is 3,000 square feet. What is the daily hydraulic loading per square foot?",
        choices: ["90 gal/day/ft²", "60 gal/day/ft²", "30 gal/day/ft²", "120 gal/day/ft²"],
        correct: 0,
        explanation: "Both streams pass over the media. Add 180,000 and 90,000 to get 270,000 gallons per day, then divide by 3,000 ft² for 90 gallons per square foot each day.",
      },
    ],
  },
  "wpi-class3-wastewater": {
    scope: "Mississippi Class III includes activated sludge plants rated from 0.1 through 2.0 MGD and trickling filters from 0.3 through 3.0 MGD. A high-flow day changes the load on the plant while its design capacity stays the same.",
    advice: "MDEQ requires proof of passing the Class II exam before you sit for Class III. For certification, review the experience options, required year under qualified supervision and two professional references.",
    sources,
    notes: [
      { title: "Check the flow split", body: "After a storm, two identical final clarifiers may carry different flows. Divide each tank’s daily overflow volume by its own surface area. A plant average can hide the more heavily loaded tank." },
      { title: "Connect a cloudy overflow to its cause", body: "Compare each tank’s effluent clarity and blanket depth with the flow split and the shared mixed liquor settling test. A change isolated to one tank warrants a check of its inlet, weirs and solids withdrawal." },
    ],
    questions: [
      {
        topic: "Unequal flow",
        prompt: "During a storm, two final clarifiers discharge a combined 2.4 MGD. Tank A carries 60% of the overflow and has 1,800 ft² of surface area. What is its surface overflow rate?",
        choices: ["533 gal/day/ft²", "667 gal/day/ft²", "1,333 gal/day/ft²", "800 gal/day/ft²"],
        correct: 3,
        explanation: "Tank A carries 2,400,000 × 0.60 = 1,440,000 gallons per day. Divide by 1,800 ft² to get 800 gal/day/ft². Splitting the flow evenly would underestimate the load on A.",
      },
      {
        topic: "Exam sequence",
        prompt: "An operator at a Mississippi Class III plant has several years of experience and two references. What earlier exam result must the operator document before sitting for Class III?",
        choices: ["Passing voluntary Class II-C", "Passing treatment Class II", "Passing treatment Class I only", "Passing voluntary Class I-C"],
        correct: 1,
        explanation: "Rule 3.4 requires proof of a passing Class II treatment result before the Class III examination. Collection credentials and years of service do not establish that result.",
      },
      {
        topic: "Clarifier investigation",
        prompt: "Two final clarifiers receive the same mixed liquor, which settles well in a bench test. Only tank A turns cloudy after work on the splitter box. What should the operator compare first?",
        choices: ["The actual flow to each tank and the splitter settings", "The age of the common aeration basin diffusers", "The pH of the combined final effluent", "The monthly average influent temperature"],
        correct: 0,
        explanation: "The timing and the difference between tanks suggest uneven distribution. Measuring each branch tests whether A now receives too much flow for its surface area.",
      },
    ],
  },
  "wpi-class4-wastewater": {
    scope: "Mississippi Class IV includes activated sludge plants rated above 2.0 MGD and trickling filters above 3.0 MGD. MDEQ evaluates special configurations individually. Confirm the assigned class before choosing a supervisory role.",
    advice: "Document a passing Class II result before sitting for Class IV. Check your education and experience route with MDEQ. Both standard routes require a year at a Class IV plant and two professional references for certification.",
    sources,
    notes: [
      { title: "Compare hauling bids on equal terms", body: "A wet ton of cake includes water. Divide the charge per wet ton by the dry solids fraction to compare costs per dry ton. Include any difference in processing costs before choosing a contract." },
      { title: "Check capture before declaring a saving", body: "A drier cake can coincide with more solids returning to the headworks. Compare the dry mass leaving in cake with the dry mass fed to the press over the same interval. Track the solids returning in filtrate." },
    ],
    questions: [
      {
        topic: "Hauling bids",
        prompt: "Two press settings handle the same dry solids mass. A produces 20% solids cake hauled at $48 per wet ton. B produces 25% cake hauled at $55 per wet ton. Considering hauling alone, which setting costs less per dry ton and by how much?",
        choices: ["A by $7", "A by $20", "B by $20", "B by $7"],
        correct: 2,
        explanation: "A costs $48 ÷ 0.20 = $240 per dry ton. B costs $55 ÷ 0.25 = $220 per dry ton. B saves $20 in hauling for each dry ton, before any differences in press operation.",
      },
      {
        topic: "Solids capture",
        prompt: "A Mississippi plant reports drier cake but higher solids in the filtrate. Which paired records best establish whether the press captures a smaller share of its incoming solids?",
        choices: ["Cake percent solids and truck departure times", "Filtrate flow and influent pH", "Wet cake weight and belt speed", "Dry solids in cake and dry solids in feed for each test period"],
        correct: 3,
        explanation: "Divide cake dry mass by feed dry mass for each period with steady operation. A lower fraction means more of the incoming solids escaped capture, even if the cake contains less water.",
      },
      {
        topic: "Classification boundary",
        prompt: "A Mississippi activated sludge plant is rated at exactly 2.0 MGD and a trickling filter plant at 3.1 MGD. Under the standard MDEQ table, which requires a Class IV operator?",
        choices: ["Both plants", "Only the trickling filter plant", "Only the activated sludge plant", "Neither plant"],
        correct: 1,
        explanation: "The activated sludge plant sits at the upper end of Class III. The trickling filter exceeds 3.0 MGD, placing it in Class IV. Use the assigned classification for staffing.",
      },
    ],
  },
};
