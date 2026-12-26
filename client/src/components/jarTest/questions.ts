import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// Quick 10 takes the first ten in order. Keep both directions of the stock
// calculation and the limits of a bench result in that shorter session.
const screen =
  "For this exercise only, a jar must have settled turbidity ≤5.0 NTU and pH 6.5–8.5.";

export const jarQuestions: StudyQuestion[] = [
  {
    prompt:
      "After a storm, the raw water is much cloudier than usual. What can a series of alum jar tests tell the operator most directly?",
    choices: [
      "How long each filter will run before backwashing",
      "How much chlorine the finished water will consume",
      "How this sample settles at different alum doses",
      "How much water the plant can treat during the storm",
    ],
    correct: 2,
    explanation:
      "A jar test compares coagulation, floc formation and settling in small samples under controlled conditions. Plant hydraulics, filtration and disinfection each require separate evidence.",
  },
  {
    prompt:
      "One jar receives the same raw water, mixing and settling time as the other five, but no alum. Why include this zero-dose control (the blank jar)?",
    choices: [
      "To measure how much clarification occurs without alum",
      "To establish the zero reading on the turbidity meter",
      "To find the pH of the undiluted alum stock",
      "To represent the performance of a full-scale filter",
    ],
    correct: 0,
    explanation:
      "Some particles settle under gravity even without coagulant. Comparing the dosed jars with this control helps separate that effect from the response to alum. An untreated raw-water sample can still contain particles, so it cannot serve as a zero standard.",
  },
  {
    prompt:
      "Alum has just entered each test jar. What is the main purpose of the brief rapid-mix stage?",
    choices: [
      "To give the heaviest particles time to reach the bottom",
      "To measure the settling velocity of the largest flocs",
      "To fragment mature flocs before taking a reading",
      "To disperse the coagulant quickly throughout each sample",
    ],
    correct: 3,
    explanation:
      "Rapid mixing brings coagulant into contact with suspended particles while the initial reactions occur. Poor dispersion can leave one part of a jar overdosed and another part undertreated, making the trial hard to interpret.",
  },
  {
    prompt:
      "A 1.00 L sample is assigned a dose of 25 mg/L as dry alum. The stock contains 10 mg/mL as dry alum. Using the original sample volume, how much stock represents this dose?",
    choices: ["0.25 mL", "2.50 mL", "25.0 mL", "250 mL"],
    correct: 1,
    explanation:
      "The required dry alum mass is 25 mg/L × 1.00 L = 25 mg. Divide by the stock concentration to get 25 mg ÷ 10 mg/mL = 2.50 mL. Both quantities use the same dry alum basis.",
  },
  {
    prompt:
      "Small flocs are visible after rapid mixing. Why does the test now use a slower paddle speed before settling?",
    choices: [
      "To encourage particle collisions while limiting floc breakage",
      "To keep all particles separate until the paddles stop",
      "To dissolve the floc and release the alum for reuse",
      "To neutralize the acidity introduced by the coagulant",
    ],
    correct: 0,
    explanation:
      "Gentle mixing helps destabilized particles collide and grow into larger flocs. Excessive shear can tear them apart. Stopping the paddles begins the separate settling stage.",
  },
  {
    prompt:
      screen +
      " Choose the lowest dry alum dose that meets both criteria among these results.",
    choices: [
      "10 mg/L · 6.1 NTU · pH 7.3",
      "40 mg/L · 2.9 NTU · pH 6.4",
      "20 mg/L · 5.0 NTU · pH 6.8",
      "30 mg/L · 3.2 NTU · pH 6.5",
    ],
    correct: 2,
    explanation:
      "The 20 mg/L jar meets the turbidity limit exactly and its pH is in range. The 30 mg/L jar also qualifies, but uses more alum. The clearest jar fails the pH check. These exercise criteria only identify a candidate for further testing.",
  },
  {
    prompt:
      "During sampling, one pipette touches the settled floc and lifts a visible cloud. What is the best way to preserve a fair turbidity comparison?",
    choices: [
      "Report the disturbed sample as the jar’s final result",
      "Filter that sample before measuring its turbidity",
      "Let only that jar settle for an additional ten minutes",
      "Flag the disturbance and repeat with matched timing and depth",
    ],
    correct: 3,
    explanation:
      "Resuspending settled floc can raise the measured turbidity. Compare undisturbed supernatant from the same sampling depth after the same settling interval. Extra settling or filtering for one jar would change the comparison.",
  },
  {
    prompt:
      "A trainee adds 3.50 mL of stock containing 10 mg/mL as dry alum to a 1.00 L raw-water sample. What dose should be recorded on the original sample-volume basis?",
    choices: ["0.35 mg/L", "35 mg/L", "3.50 mg/L", "350 mg/L"],
    correct: 1,
    explanation:
      "Multiply stock volume by concentration to get 3.50 mL × 10 mg/mL = 35 mg of dry alum. Divide by the original 1.00 L sample to obtain 35 mg/L. The volume dispensed and the mass added have different units.",
  },
  {
    prompt:
      "A jar passes the exercise screen, but the raw-water turbidity and temperature change sharply before a follow-up trial. What should the operator do next?",
    choices: [
      "Reuse the original results because the stock strength is unchanged",
      "Scale the earlier dose in direct proportion to the new turbidity",
      "Repeat the comparison with a fresh representative sample",
      "Keep the original sample and extend only its settling time",
    ],
    correct: 2,
    explanation:
      "Water chemistry, temperature and particle characteristics all affect floc formation and settling. Record the new conditions, repeat the trial and compare pH and settled turbidity before drawing conclusions about the changed water.",
  },
  {
    prompt:
      "A trainee picks the clearest acceptable jar and wants to copy its result directly to the operating plant. Which response best describes the limits of this test?",
    choices: [
      "Treat it as a candidate for site review and verification of plant performance",
      "Treat the jar dose in mg/L as the metering pump setting in L/h",
      "Use settled turbidity alone to certify finished-water safety",
      "Assume equal mixing times guarantee the same results at full scale",
    ],
    correct: 0,
    explanation:
      "Bench and plant mixing, settling and filtration can differ. Follow the site’s approved review process and check downstream performance, including filtered-water turbidity and pH. A jar result alone cannot establish compliance or authorize a feed change.",
  },
  {
    prompt:
      screen +
      " Jar A reads 5.4 NTU at pH 7.0. Jar B reads 4.2 NTU at pH 6.4. Jar C reads 3.1 NTU at pH 6.2. Which conclusion follows?",
    choices: [
      "Select A because its pH is nearest neutral",
      "Select B because its pH is close enough after rounding",
      "Select C because it has the lowest turbidity",
      "Record that none qualifies and investigate a new trial",
    ],
    correct: 3,
    explanation:
      "Jar A exceeds the turbidity limit. Both B and C fall below the pH minimum. Keep the original readings, verify the measurements and review the test conditions before another trial. Do not relax a criterion after seeing the results.",
  },
  {
    prompt:
      "Two raw waters start at the same pH. After the same alum dose, one shows a much larger pH drop. Which additional measurement would best help explain the difference in buffering?",
    choices: [
      "Settled floc volume",
      "Raw-water alkalinity",
      "Initial turbidity",
      "Paddle rotation speed",
    ],
    correct: 1,
    explanation:
      "Alum hydrolysis consumes alkalinity. A sample with less buffering capacity can show a larger pH drop even when its starting pH matches another sample. Measuring alkalinity helps investigate that possibility.",
  },
];
