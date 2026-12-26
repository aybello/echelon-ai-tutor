import { chemicals } from "@shared/dosingLesson";
import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// Match the station's seven inspection points. All quantities are exercise
// inputs, independent of the learner's current station settings.
const byTopic: {
  step: "chlorine" | "alum" | "lime" | "fluoride" | "polymer";
  part: number;
  question: StudyQuestion;
}[] = [
  {
    step: "chlorine",
    part: 0,
    question: {
      prompt:
        "A training label lists 12.5% available chlorine by mass. The solution has a density of 1.20 kg/L. How much available chlorine does one litre contain?",
      choices: ["104 g", "150 g", "125 g", "1,200 g"],
      correct: 1,
      explanation:
        "One litre weighs 1,200 g. The available chlorine is 1,200 × 0.125 = 150 g as Cl₂. Using 125 g would assume that one litre weighs exactly 1 kg.",
    },
  },
  {
    step: "chlorine",
    part: 2,
    question: {
      prompt:
        "A simulator reports 1.5 million US gallons per day and an applied dose of 2.0 mg/L as Cl₂. Using the factor 8.34, what daily mass of available chlorine does this represent?",
      choices: ["11.12 lb/day", "3.00 lb/day", "12.51 lb/day", "25.02 lb/day"],
      correct: 3,
      explanation:
        "Each 1 mg/L across 1 million US gallons represents about 8.34 lb. Multiply 1.5 × 2.0 × 8.34 to get 25.02 lb/day as Cl₂. Converting to product mass would also require its strength.",
    },
  },
  {
    step: "chlorine",
    part: 5,
    question: {
      prompt:
        "Water takes 12 minutes to travel from the injection quill to a downstream analyser in this exercise. Five minutes after the applied dose changes, the analyser still reads the same. What best explains this observation?",
      choices: [
        "The sample still represents water from before the change",
        "The chlorine demand has risen by exactly the dose change",
        "The unchanged reading proves that the metering pump stopped",
        "The analyser has already measured the full effect of the change",
      ],
      correct: 0,
      explanation:
        "Only five of the twelve minutes have elapsed. Comparing the two readings requires accounting for travel time and any additional sample or instrument delay.",
    },
  },
  {
    step: "chlorine",
    part: 1,
    question: {
      prompt:
        "During a simulated 90-second drawdown, a calibration column drops from 720 mL to 540 mL. What average solution flow does the change indicate?",
      choices: ["2.0 L/h", "10.8 L/h", "7.2 L/h", "21.6 L/h"],
      correct: 2,
      explanation:
        "The change is 180 mL over 1.5 minutes, or 120 mL/min. Multiply by 60 and divide by 1,000 to obtain 7.2 L/h. This is a liquid volume rate, so chemical strength is still needed to calculate active mass.",
    },
  },
  {
    step: "alum",
    part: 6,
    question: {
      prompt:
        "Two jars receive the same alum dose at the same pH. One gets uniform initial dispersion and the other keeps a concentrated streak. Why might their settling results differ?",
      choices: [
        "Initial mixing changes the mass of alum weighed out",
        "Settling performance depends only on the total dose",
        "Uneven dispersion exposes particles to different local concentrations",
        "Better initial dispersion removes the need for flocculation",
      ],
      correct: 2,
      explanation:
        "A visible streak suggests uneven contact during the early coagulation reactions. Good initial dispersion makes the comparison fairer. The later flocculation stage still matters for growth of settleable floc.",
    },
  },
  {
    step: "alum",
    part: 0,
    question: {
      prompt:
        "A worked example calls for 63.84 kg/day of alum on a dry basis. The liquid product is 48% alum by mass with a density of 1.33 kg/L. Which daily volume is equivalent?",
      choices: ["100 L/day", "133 L/day", "48 L/day", "63.84 L/day"],
      correct: 0,
      explanation:
        "The liquid contains 1.33 × 0.48 = 0.6384 kg of alum per litre. Divide 63.84 by 0.6384 to obtain 100 L/day. The intermediate value of 133 is kilograms of liquid product per day.",
    },
  },
  {
    step: "alum",
    part: 3,
    question: {
      prompt:
        "A reciprocating alum feed pump produces a sharp pressure pulse on each discharge stroke. What is the function of the pulsation dampener?",
      choices: [
        "Maintain a constant concentration in the day tank",
        "Measure the amount of alum delivered on each stroke",
        "Fix the average dose when the water flow varies",
        "Store and release a small liquid volume between pulses",
      ],
      correct: 3,
      explanation:
        "A compressible cushion absorbs part of a discharge pulse and releases liquid as pressure falls. This smooths pressure and flow fluctuations. Average delivery still needs independent verification.",
    },
  },
  {
    step: "alum",
    part: 2,
    question: {
      prompt:
        "A flow-paced alum feed reaches its maximum output. Water flow then rises by 25% while the product rate and strength remain fixed. What fraction of the previous applied dose remains?",
      choices: ["75%", "80%", "100%", "125%"],
      correct: 1,
      explanation:
        "The same mass is spread through 1.25 times as much water. Divide 1 by 1.25 to get 0.80. A controller at its output limit can no longer keep the dose proportional to flow.",
    },
  },
  {
    step: "lime",
    part: 0,
    question: {
      prompt:
        "An exercise uses a factor of 0.56 mg of pure CaO per mg of alkalinity as CaCO₃. What mass of 80% CaO product per litre corresponds to a 20 mg/L alkalinity deficit?",
      choices: ["8.96 mg/L", "11.2 mg/L", "25.0 mg/L", "14.0 mg/L"],
      correct: 3,
      explanation:
        "First convert the deficit to pure CaO equivalent, 20 × 0.56 = 11.2 mg/L. Divide by 0.80 to get 14.0 mg/L of product. This simplified equivalence does not predict the final pH.",
    },
  },
  {
    step: "lime",
    part: 6,
    question: {
      prompt:
        "Two equally sized samples start at the same pH. After the same simulated lime addition and mixing time, sample B changes pH much less. Which interpretation fits the observations?",
      choices: [
        "Equal initial pH means both waters had equal alkalinity",
        "Sample B may have greater buffering capacity",
        "Sample B must have had less capacity to neutralise added base",
        "The smaller change proves that sample B received less lime",
      ],
      correct: 1,
      explanation:
        "Buffering resists a change in pH. Two waters can begin at the same pH and have very different buffering capacities. Their alkalinity and other chemistry help explain the difference.",
    },
  },
  {
    step: "lime",
    part: 5,
    question: {
      prompt:
        "At the same pump command, the simulated lime slurry line shows rising upstream pressure and falling delivery. The receiving main pressure is steady. Which condition at the injection point fits both trends?",
      choices: [
        "A larger opening reducing the local flow resistance",
        "A drop in backpressure from the receiving main",
        "A deposit narrowing the flow passage in the quill",
        "A loss of suction that depressurises the discharge line",
      ],
      correct: 2,
      explanation:
        "A narrower passage increases resistance to flow. A restriction is consistent with the pressure rise and delivery loss. These readings alone cannot locate the restriction with certainty.",
    },
  },
  {
    step: "lime",
    part: 1,
    question: {
      prompt:
        "A simulated lime slurry drawdown agrees with the expected liquid volume, but solids have settled in the supply tank. What is still uncertain?",
      choices: [
        "The mass of lime in each litre drawn",
        "The elapsed time on the recorded test",
        "The volume difference between the two marks",
        "The number of millilitres in one litre",
      ],
      correct: 0,
      explanation:
        "Settling changes the concentration at the suction point. Volume per time gives a mass rate only when the actual concentration of the withdrawn slurry is known.",
    },
  },
  {
    step: "fluoride",
    part: 2,
    question: {
      prompt:
        "A fluoride mass balance uses a hypothetical final concentration of 0.65 mg/L as F⁻. The source already contains 0.25 mg/L as F⁻. At 5,000 m³/day, what fluoride mass does the added stream contribute if losses are negligible?",
      choices: ["2.00 kg/day", "3.25 kg/day", "1.25 kg/day", "4.50 kg/day"],
      correct: 0,
      explanation:
        "The increase is 0.65 − 0.25 = 0.40 mg/L. Multiply by 5,000 m³/day and divide by 1,000 to get 2.00 kg/day as F⁻. The final concentration also includes the fluoride already present.",
    },
  },
  {
    step: "fluoride",
    part: 0,
    question: {
      prompt:
        "A fictional product contains 20% of a fluoride compound by mass. Fluoride accounts for 75% of that compound’s mass. What fraction of the full product mass is fluoride?",
      choices: ["20%", "26.7%", "15%", "75%"],
      correct: 2,
      explanation:
        "In 100 kg of product, 20 kg is the compound. Fluoride contributes 20 × 0.75 = 15 kg. The fluoride mass fraction of the entire product is therefore 15%.",
    },
  },
  {
    step: "fluoride",
    part: 4,
    question: {
      prompt:
        "A fluoride feed line shows steady discharge pressure. Which evidence would most directly establish the fluoride concentration in the mixed water?",
      choices: [
        "A second pressure reading beside the pump",
        "A verified fluoride analysis of a representative mixed sample",
        "The percentage shown on the pump speed display",
        "The nominal fluoride content on the product label",
      ],
      correct: 1,
      explanation:
        "Pressure describes the hydraulic conditions at the gauge. A representative analysis measures the concentration after source-water fluoride, feed and dilution have contributed to the result.",
    },
  },
  {
    step: "fluoride",
    part: 6,
    question: {
      prompt:
        "Two equal flows blend in an ideal mixer. One contains 0.20 mg/L fluoride and the other 0.60 mg/L. With no addition or removal, what concentration leaves the mixer?",
      choices: ["0.80 mg/L", "0.20 mg/L", "0.60 mg/L", "0.40 mg/L"],
      correct: 3,
      explanation:
        "Equal flows contribute equal volumes. Their combined concentration is (0.20 + 0.60) ÷ 2 = 0.40 mg/L. Unequal flows would require a flow-weighted average.",
    },
  },
  {
    step: "polymer",
    part: 0,
    question: {
      prompt:
        "A stock is labelled 0.5% active polymer by mass per volume, meaning 0.5 g per 100 mL. How much active polymer is in one litre?",
      choices: ["0.5 g", "5 g", "50 g", "0.005 g"],
      correct: 1,
      explanation:
        "One litre contains ten portions of 100 mL. Each portion holds 0.5 g, giving 5 g/L. A percentage by mass alone would require density to make this conversion.",
    },
  },
  {
    step: "polymer",
    part: 1,
    question: {
      prompt:
        "A polymer pump runs at the same setting for three one-minute checks. Drawdowns are 92, 151 and 57 mL. The expected value is 100 mL each minute. What does this series show?",
      choices: [
        "The average meets the expectation, but repeatability is poor",
        "The pump delivers a steady 100 mL during each minute",
        "The result proves the stock contains the correct active fraction",
        "Each test shows the same fixed calibration error",
      ],
      correct: 0,
      explanation:
        "The three volumes total 300 mL, giving a mean rate of 100 mL/min. The large spread between trials is important even though the mean matches the expected rate.",
    },
  },
  {
    step: "polymer",
    part: 2,
    question: {
      prompt:
        "A sludge conditioning report lists 6 lb of active polymer per US dry ton of solids. The plant processes 2.5 US dry tons per day. What active polymer mass does the report imply?",
      choices: ["2.4 lb/day", "6.0 lb/day", "8.5 lb/day", "15.0 lb/day"],
      correct: 3,
      explanation:
        "Multiply 6 lb per dry ton by 2.5 dry tons per day to get 15 lb/day. This calculation uses dry solids throughput. Wet sludge volume alone would not give the same information.",
    },
  },
  {
    step: "polymer",
    part: 6,
    question: {
      prompt:
        "A polymer trial produces large flocs upstream of a high-shear zone. The same parcel of water shows much smaller flocs immediately downstream despite steady feed and flow. Which explanation fits the location of the change?",
      choices: [
        "The polymer failed to form any floc in the first place",
        "The feed pump stopped before the first sample formed",
        "Shear broke apart flocs that had already formed",
        "The stock concentration fell only after the flocs formed",
      ],
      correct: 2,
      explanation:
        "The larger flocs were present before the high-shear zone. Mechanical forces can fragment them downstream. Comparing samples on both sides helps distinguish floc breakup from poor initial formation.",
    },
  },
];

// Quick 10 takes the first ten entries. Include two questions per product
// while preserving the sequence of the four questions in each topic.
const sets = chemicals.map(k => byTopic.filter(item => item.step === k));
export const dosingQuestions = sets[0].flatMap((_, i) =>
  sets.map(set => set[i])
);
