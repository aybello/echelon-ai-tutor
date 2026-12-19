import type { StudyQuestion } from "./wastewaterGuides/types";

type AlaskaPondGuide = {
  title: string;
  scope: string;
  eligibility: string;
  nextStep: string;
  notes: { title: string; body: string }[];
  questions: StudyQuestion[];
  topics: string[];
  sources: { title: string; url: string }[];
};

// Pair each item with its review topic so the shared quiz can show what to revisit.
const practice: (StudyQuestion & { topic: string })[] = [
  {
    topic: "System classification",
    prompt: "Which facility fits Alaska’s Wastewater Stabilization Pond (WWSP) classification under 18 AAC 74.120(b)(1)? Assume each system is covered by the operator rules.",
    choices: [
      "A 20-point system with an aerated lagoon for secondary treatment",
      "A 28-point system using only unaerated ponds for secondary treatment",
      "A 31-point system using only unaerated ponds for secondary treatment",
      "A 24-point system with a trickling filter and a polishing pond",
    ],
    correct: 1,
    explanation: "The system must score 1–30 points and use unaerated stabilization ponds as the only secondary treatment. A polishing pond after a trickling filter does not meet that second condition.",
  },
  {
    topic: "Who the rules cover",
    prompt: "A seasonal facility has 82 service connections. It serves 310 people a day this month and is intended for 520 a day in summer. Why does it fall under Alaska’s wastewater operator rules?",
    choices: [
      "Every seasonal system comes under the rules.",
      "The trigger is 75 connections for seasonal facilities.",
      "The average of current and intended use exceeds 400.",
      "Intended use reaches at least 500 individuals per day.",
    ],
    correct: 3,
    explanation: "Under 18 AAC 74.006(1), the system qualifies if it has 100 connections or serves at least 500 people per day. Intended use counts, so summer capacity meets the second test even in the quieter month.",
  },
  {
    topic: "Certification requirements",
    prompt: "A WWSP applicant has a high school diploma and a passing written exam score but lacks three months of pond operating experience. Which option does 18 AAC 74.050(k) allow?",
    choices: [
      "Complete a pond training course approved by DEC for the substitution.",
      "Retake the written exam and submit both passing scores.",
      "Log three months of independent exam preparation as operating time.",
      "Count the same diploma toward both education and operating experience.",
    ],
    correct: 0,
    explanation: "Alaska allows approved training to substitute for the minimum pond experience. Confirm the course with DEC before enrolling. This free practice guide carries no training credit.",
  },
  {
    topic: "Hydraulic detention",
    prompt: "A continuously flowing cell has 1.8 million gallons of usable liquid volume. Average inflow is 90,000 gallons per day. What is the nominal detention time?",
    choices: ["0.05 days", "2 days", "20 days", "200 days"],
    correct: 2,
    explanation: "Convert 1.8 million to 1,800,000 gallons. Divide by 90,000 gallons per day to get 20 days. Reversing the division gives 0.05 per day, a rate.",
  },
  {
    topic: "Winter flow paths",
    prompt: "In January, warmer incoming water moves across the surface toward the outlet while the deeper water stays cold. Daily flow is steady. What could make the outlet respond sooner than the volume calculation suggests?",
    choices: [
      "The outlet is receiving a shortcut through a warmer layer.",
      "The lagoon has gained usable volume at the same inflow.",
      "Daily inflow has fallen while the volume stayed constant.",
      "All water in the cell travels at the same speed.",
    ],
    correct: 0,
    explanation: "Temperature differences can keep layers apart. A warm surface path can carry some incoming water to the outlet early, a form of short-circuiting. The whole-cell average can hide it.",
  },
  {
    topic: "Freeboard",
    prompt: "A dike crest is at elevation 109.0 ft. The water rises from 105.5 ft to 106.8 ft on the same survey datum. How much freeboard remains?",
    choices: ["1.3 ft", "2.2 ft", "3.5 ft", "4.8 ft"],
    correct: 1,
    explanation: "Subtract the current surface elevation from the crest. The remaining freeboard is 109.0 − 106.8 = 2.2 ft. The 1.3 ft rise is the amount lost. Check the remaining margin against the site’s requirements.",
  },
  {
    topic: "Snowmelt and flow",
    prompt: "During spring thaw, runoff enters a sanitary sewer through an uncovered access opening. Flow to the lagoon climbs sharply. How should the observed source be classified?",
    choices: [
      "Infiltration through a cracked buried pipe",
      "Seepage out through the lagoon floor",
      "Short-circuiting within the lagoon",
      "Direct inflow to the collection system",
    ],
    correct: 3,
    explanation: "Runoff entering through an opening is inflow. Groundwater seeping through damaged pipes or joints is infiltration. Either can send excess water to a lagoon and shorten detention.",
  },
  {
    topic: "Dike inspection",
    prompt: "After several windy days, an operator notices a new horizontal notch along the exposed inner bank at the waterline. No channels run down from the crest. Which cause best fits the pattern?",
    choices: [
      "Rain cutting channels down the slope",
      "Settlement along the entire dike crest",
      "Repeated waves wearing away the bank",
      "Groundwater entering the upstream sewer",
    ],
    correct: 2,
    explanation: "Waves concentrate wear where water meets the bank. Runoff more often cuts down the slope. Document the location and extent from safe ground and flag the change for review under the site’s inspection plan.",
  },
];

export const alaskaPondGuide: AlaskaPondGuide = {
  title: "Alaska Wastewater Stabilization Pond (WWSP)",
  scope: "Free practice for Alaska DEC’s separate pond exam. The WPI Class I course covers a different exam. These original questions carry no DEC training credit and cannot replace operating experience.",
  eligibility: "For WWSP certification, Alaska normally requires a passing written exam, a high school diploma, GED or 12 years of education, and three months operating a classified WWSP system. DEC allows education alternatives and may accept approved training in place of experience.",
  nextStep: "Confirm your facility’s classification and any existing treatment credential with Alaska DEC. Check DEC’s current WWSP exam description, formula sheet and application requirements before registering.",
  notes: [
    {
      title: "Check the facility first",
      body: "Alaska’s operator rules cover wastewater systems with 100 or more service connections. They also cover systems used or intended for use by at least 500 people per day. For WWSP classification, the system must score 1–30 points and use only unaerated stabilization ponds for secondary treatment.",
    },
    {
      title: "Estimate time in a flowing cell",
      body: "Divide usable gallons by average gallons per day to estimate days of detention. For example, 600,000 gallons at 50,000 gallons per day gives 12 days. Sludge takes up space and extra flow reduces that time.",
    },
    {
      title: "Recognize winter shortcuts",
      body: "In cold weather, warmer incoming water can travel over colder layers toward the outlet. This short-circuiting lets some water leave early even when total flow is steady. Compare outlet temperature and timing with the rest of the cell.",
    },
    {
      title: "Interpret the spring rise",
      body: "Snowmelt entering through a cover or drain is inflow. Groundwater entering through faulty joints is infiltration. Compare flow, weather and water levels with earlier records before drawing conclusions about the source.",
    },
    {
      title: "Read the dike and waterline",
      body: "Freeboard is the vertical distance from the water surface to the dike crest. Rising water reduces that margin. Look for wave wear at the waterline and runoff channels down slopes. Record changes from safe ground and follow the facility’s response plan.",
    },
  ],
  questions: practice,
  topics: practice.map(item => item.topic),
  sources: [
    { title: "Alaska DEC · WWSP exam and study materials", url: "https://dec.alaska.gov/water/operator-certification/wastewater-stabilization-ponds/" },
    { title: "18 AAC 74.006 · Who the rules cover", url: "https://www.akleg.gov/basis/aac.asp?media=print&secStart=18.74.006&secEnd=18.74.006" },
    { title: "18 AAC 74.120 · Facility classification", url: "https://www.akleg.gov/basis/aac.asp?media=print&secStart=18.74.120&secEnd=18.74.120" },
    { title: "18 AAC 74.040–74.050 · Exam, education and experience", url: "https://www.akleg.gov/basis/aac.asp?media=print&secStart=18.74.040&secEnd=18.74.050" },
    { title: "US EPA · Lagoon troubleshooting manual (PDF)", url: "https://www.epa.gov/system/files/documents/2024-02/lagoon-troubleshooting-manual.pdf" },
  ],
};
