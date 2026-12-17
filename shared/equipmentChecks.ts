// Formative exercises are deliberately separate from the scored question bank.
export type EquipmentCheck = {
  question: string;
  choices: [string, string, string];
  answer: 0 | 1 | 2;
  explanation: string;
};

export const equipmentChecks: Record<string, EquipmentCheck> = {
  "circular-clarifier": {
    question: "What should happen to the incoming flow in the centre feedwell?",
    choices: [
      "Slow and spread out",
      "Accelerate across the surface",
      "Pull settled sludge upward",
    ],
    answer: 0,
    explanation:
      "Reducing inlet energy helps particles settle. A strong jet can resuspend solids and carry them toward the effluent weir.",
  },
  "aeration-basin": {
    question:
      "Which part transfers air into the mixed liquor as small bubbles?",
    choices: ["Return sludge line", "Diffuser grid", "Dissolved oxygen probe"],
    answer: 1,
    explanation:
      "The blower supplies air and diffusers distribute it. The probe measures dissolved oxygen after transfer.",
  },
  "centrifugal-pump": {
    question:
      "A pump sounds like gravel is passing through it. Which condition at the impeller eye would explain cavitation?",
    choices: [
      "High motor current alone",
      "A wider discharge pipe",
      "Local absolute pressure falling below vapour pressure",
    ],
    answer: 2,
    explanation:
      "Low suction pressure leaves less margin above vapour pressure. Vapour bubbles form near the eye and collapse as pressure recovers, causing noise, vibration and possible pitting.",
  },
  "rapid-gravity-filter": {
    question:
      "At the same filtration rate, what usually increases as the bed collects solids?",
    choices: [
      "Head loss through the bed",
      "Available pore space",
      "Depth of the underdrain",
    ],
    answer: 0,
    explanation:
      "Trapped particles restrict water passages. Maintaining the same flow through a more resistant bed requires more driving head.",
  },
  "chlorine-contact-tank": {
    question:
      "Why can effective contact time be shorter than volume divided by flow?",
    choices: [
      "A higher residual slows water",
      "Some water takes a shorter path",
      "A sample line adds volume",
    ],
    answer: 1,
    explanation:
      "Short-circuiting lets some water leave early. Baffles can help guide flow, but actual exposure requires an appropriate effective time and measured residual.",
  },
  "uv-reactor": {
    question: "What can reduce UV delivery while the lamp remains powered?",
    choices: [
      "A larger electrical panel",
      "A clearer quartz sleeve",
      "Deposits on the sleeve",
    ],
    answer: 2,
    explanation:
      "Sleeve deposits can absorb or scatter UV before it reaches the water. Electrical status alone cannot verify delivered dose.",
  },
  "bar-screen": {
    question:
      "At similar flow, what does a growing difference between upstream and downstream level suggest?",
    choices: [
      "More debris on the bars",
      "Fewer obstructions",
      "Improved settling downstream",
    ],
    answer: 0,
    explanation:
      "Blocked openings increase resistance. A larger level difference is needed to move the same volume through the remaining clear area.",
  },
  "grit-chamber": {
    question: "What may happen if water crosses the grit chamber too quickly?",
    choices: [
      "All organic matter settles",
      "Grit carries into downstream equipment",
      "The grit dissolves",
    ],
    answer: 1,
    explanation:
      "Grit needs time to settle. A high horizontal velocity can carry abrasive particles past the hopper and into pumps.",
  },
  "lift-station": {
    question:
      "The wet well loses 8 m³ in a minute while 2 m³ flows in. How much did the pumps move?",
    choices: ["6 m³", "8 m³", "10 m³"],
    answer: 2,
    explanation:
      "The pumps removed the observed 8 m³ decrease plus 2 m³ that arrived during the same minute.",
  },
  "pressure-reducing-valve": {
    question: "Which pressure does a conventional reducing valve regulate?",
    choices: [
      "Downstream pressure",
      "Atmospheric pressure",
      "Pump suction pressure",
    ],
    answer: 0,
    explanation:
      "Downstream pressure feeds back to the regulating mechanism. A separate approved assembly is needed where backflow protection is required.",
  },
  "belt-filter-press": {
    question:
      "Cake gets drier while more solids appear in the filtrate. Which measure will tell you whether solids recovery improved?",
    choices: [
      "Wet cake volume",
      "Cake dry solids divided by feed dry solids",
      "Belt speed alone",
    ],
    answer: 1,
    explanation:
      "Compare dry mass over the same time interval. Cake can be drier even while more fine particles slip through the fabric. In that case the return stream carries a greater solids load.",
  },
  "anaerobic-digester": {
    question:
      "External feed doubles while working volume and internal recirculation stay constant. What happens to nominal residence time?",
    choices: ["It doubles", "It stays constant", "It halves"],
    answer: 2,
    explanation:
      "Working liquid volume is divided by the external feed rate. Recirculated sludge is already in the system, so the same material should not be counted as a fresh input on every trip.",
  },
  "positive-displacement-pump": {
    question:
      "What is the main hazard of a blocked discharge while the rotor keeps turning?",
    choices: [
      "A rapid pressure rise",
      "A harmless reduction in speed",
      "An immediate loss of all displacement",
    ],
    answer: 0,
    explanation:
      "Each turn continues to advance a volume of liquid. With nowhere for that volume to go, pressure can rise dangerously. A real installation needs suitable independent overpressure protection.",
  },
  "membrane-filtration": {
    question:
      "At constant water temperature and flux, transmembrane pressure rises. What would explain this trend?",
    choices: [
      "More active membrane area",
      "Increasing resistance at the fibre wall",
      "A lower production target",
    ],
    answer: 1,
    explanation:
      "A fouling layer can add resistance, so the same amount of water must be driven through the membrane with a larger pressure difference. Integrity is a separate question that requires its own evidence.",
  },
  "chemical-dosing-system": {
    question:
      "What happens to the calculated applied dose if water flow doubles while the active mass feed per hour stays fixed?",
    choices: ["It doubles", "It stays constant", "It halves"],
    answer: 2,
    explanation:
      "The same mass is distributed through twice the water volume. A downstream residual also reflects reactions and travel time, so it may change in a different proportion from the applied dose.",
  },
  "ozone-generator": {
    question:
      "Which reading is needed to estimate gas transfer from the mass supplied to the contactor?",
    choices: [
      "Ozone mass rate in off-gas before destruction",
      "Cabinet temperature",
      "Final exhaust pressure alone",
    ],
    answer: 0,
    explanation:
      "Count unused ozone before the off-gas destruction unit changes it. Subtracting the mass after destruction would assign some ozone removed from the gas stream to transfer into the water.",
  },
  "dissolved-air-flotation": {
    question: "Why does floc rise in the contact zone?",
    choices: [
      "The skimmer lifts it from the bottom",
      "Attached bubbles lower its effective density",
      "The outlet pulls it upward",
    ],
    answer: 1,
    explanation:
      "A floc and its attached bubbles displace more water for nearly the same mass. Buoyancy carries the aggregate to the surface, where the skimmer can remove the accumulated layer.",
  },
  "sludge-thickener": {
    question:
      "Underflow concentration triples with complete capture and a steady feed. What volume leaves as underflow?",
    choices: [
      "Three times the feed",
      "The same as the feed",
      "One third of the feed",
    ],
    answer: 2,
    explanation:
      "At steady state with full capture, the dry mass entering and leaving must match. Tripling concentration means that one third of the original liquid volume can carry that same mass.",
  },
  "air-compressor": {
    question:
      "Why add atmospheric pressure to the gauge readings before finding the compression ratio?",
    choices: [
      "The ratio needs a true pressure zero",
      "It corrects for humidity",
      "It measures cooling capacity",
    ],
    answer: 0,
    explanation:
      "A gauge open to the atmosphere reads zero even though the gas has pressure. Absolute pressure measures from a vacuum and gives a meaningful ratio across the compressor.",
  },
  "backflow-preventer": {
    question:
      "What protects the reduced zone if its pressure approaches the supply pressure?",
    choices: [
      "Increasing downstream demand",
      "The differential relief mechanism",
      "A pressure gauge alone",
    ],
    answer: 1,
    explanation:
      "When the required pressure margin is lost, the relief mechanism can open a path to atmosphere. A discharge calls for the approved response and qualified evaluation. That path must stay unobstructed.",
  },
};
