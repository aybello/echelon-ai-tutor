// Apply only to new practice placements. Existing records and the original
// drafts remain immutable. Match by exact text because several state drafts
// contain the same question under different IDs.
const standards = {
  response: ["1910.120", "(q)(6)", "Emergency response roles"],
  air: [
    "1910.134",
    "(d)(1)(iii) and (d)(2)",
    "Respirator selection for IDLH atmospheres",
  ],
  entry: ["1910.146", "(d)", "Permit-required confined spaces"],
};

function citation([number, section, title]) {
  return [
    "OSHA 29 CFR " + number + section + " — " + title,
    "https://www.osha.gov/laws-regs/regulations/standardnumber/1910/" + number,
  ];
}

export const safetyReferences = Object.fromEntries(
  Object.entries(standards).map(([key, value]) => [
    "safety." + key,
    citation(value),
  ])
);

const cases = new Map([
  [
    "During a chlorine cylinder change, an operator notices a faint chlorine odor at the connection. What is the appropriate first step?",
    {
      reference: "response",
      question:
        "An operator with no emergency response assignment notices a chlorine odor during a cylinder change. What should the operator do first?",
      answer: "Withdraw, warn others and activate the emergency plan",
      distractors: [
        "Check the fitting before notifying the shift supervisor",
        "Wait beside the cylinder for a detector reading",
        "Finish the change before reporting the odor",
      ],
      explanation:
        "Odor does not establish how much chlorine is present. Stop work, move to safety and raise the alarm according to the site plan. Stay clear and leave leak investigation and control to authorized, trained responders.",
    },
  ],
  [
    "What should be done before entering a chlorine room after an alarm?",
    {
      reference: "response",
      question:
        "The chlorine room alarm sounds. An operator outside the room has an awareness-level response role. What action fits that role?",
      answer: "Stay clear and activate the emergency notification plan",
      distractors: [
        "Check the sensor indoors before escalating the alarm",
        "Silence the alarm while waiting for a second reading",
        "Open the door to look for a leak before reporting it",
      ],
      explanation:
        "An awareness-level responder warns others and notifies the designated responders from a safe location. Access to a respirator does not authorize entry. Keep people out until the area is cleared under the emergency plan.",
    },
  ],
  [
    "Which respiratory protection suits entry into an atmosphere with unknown chlorine levels?",
    {
      reference: "air",
      question:
        "During an emergency planning exercise the team cannot estimate airborne chlorine exposure. Under OSHA respiratory protection rules, how must it classify the atmosphere for respirator selection?",
      answer: "Immediately dangerous to life or health (IDLH)",
      distractors: [
        "Below the exposure limit until an alarm sounds",
        "Safe to enter if the room has a ventilation fan",
        "Suitable for a cartridge respirator if odor is faint",
      ],
      explanation:
        "If the hazard cannot be reasonably estimated, treat it as IDLH. Stay clear and activate the site plan. Entry is restricted to authorized, trained responders with the required protection, backup and rescue arrangements. An air-purifying cartridge is insufficient.",
    },
  ],
  [
    "Which device suits an unknown confined-space atmosphere with possible oxygen deficiency?",
    {
      reference: "air",
      question:
        "A safety officer reviews respirators for an authorized rescue team. Which NIOSH-certified supplied-air configuration meets OSHA's IDLH respirator requirement when the airborne hazard is unknown?",
      answer:
        "Full-face pressure-demand unit with auxiliary self-contained air",
      distractors: [
        "Full-face pressure-demand unit with a single air line and no reserve",
        "Full-face constant-flow hood connected to a single plant air line",
        "Half-mask airline unit with a belt-mounted emergency air bottle",
      ],
      explanation:
        "OSHA accepts a full-face pressure-demand supplied-air respirator with an auxiliary self-contained supply, or a full-face pressure-demand SCBA rated for at least 30 minutes. Equipment selection does not authorize entry. The emergency plan, trained personnel, backup and rescue requirements still apply.",
    },
  ],
  [
    "Before entering a dry well that may hold hydrogen sulfide, what is the first required action?",
    {
      reference: "entry",
      question:
        "A permit team tests a dry well that may contain hydrogen sulfide. In which order should the team assess atmospheric hazards under OSHA's permit-space standard?",
      answer: "Oxygen, then combustible gases, then toxic gases",
      distractors: [
        "Toxic gases, then oxygen, then combustible gases",
        "Combustible gases, then toxic gases, then oxygen",
        "Oxygen, then toxic gases, then combustible gases",
      ],
      explanation:
        "Check oxygen first, then combustible gases and vapors, then toxic gases and vapors such as hydrogen sulfide. A satisfactory oxygen reading alone does not clear the space. Follow the full permit process and verify acceptable conditions before entry.",
    },
  ],
  [
    "What should be done before entering a wet well to work on a pump?",
    {
      reference: "entry",
      question:
        "A crew is preparing a permit-required wet well for pump maintenance. Which finding should stop the entry even though the first atmospheric readings are acceptable?",
      answer: "The pump can still start from a remote control",
      distractors: [
        "The crew has verified the isolation points",
        "The attendant has tested the communication link",
        "The rescue service has confirmed its availability",
      ],
      explanation:
        "An unexpected pump start can injure an entrant. Keep the crew out until hazardous energy and inflows have been isolated and verified. Air testing is one part of the permit process, which also addresses entry controls, communication, monitoring and rescue.",
    },
  ],
]);

export function clarifySafety(row) {
  const change = cases.get(row.question);
  if (!change) return row;
  const options = [...change.distractors];
  options.splice(row.correctIndex, 0, change.answer);
  const [sourceTitle, sourceUrl] =
    safetyReferences["safety." + change.reference];
  return {
    ...row,
    question: change.question,
    correctAnswer: change.answer,
    explanation: change.explanation,
    options,
    sourceTitle,
    sourceUrl,
    sourceReference: sourceTitle,
  };
}
