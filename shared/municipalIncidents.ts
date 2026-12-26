import type { Incident } from "./processLab";

export const municipalIncidents: Incident[] = [
  {
    id: "break",
    unit: "mains",
    title: "Water main break",
    signal:
      "A street starts flooding as trunk flow increases. Pressure at nearby services falls.",
    readings: ["West valve initially · open", "East valve initially · open"],
    decision: {
      question:
        "Which evidence best distinguishes leakage from a scheduled high draw?",
      options: [
        "Lower pressure at two nearby hydrants",
        "Water surfacing with no planned draw",
        "A drop in tank level as trunk flow rises",
      ],
      best: 1,
      feedback: [
        "Both a leak and a planned draw can lower pressure at several hydrants.",
        "The field report and the demand log together support a leak. The source still needs confirmation.",
        "Both events can draw on storage. A falling tank level alone cannot distinguish them.",
      ],
    },
    evidence:
      "A crew confirms a split between two valves. The damaged main forms one side of a loop. In a trial, closing the west valve fully reduces the leak, but water keeps flowing.",
    response: {
      question: "Which path can keep supplying the split?",
      options: [
        "The intact loop through the east valve",
        "The section behind the sealed west valve",
        "Stored water in the broken reach alone",
      ],
      best: 0,
      feedback: [
        "The east end still connects to the intact side of the loop.",
        "The trial assumes the west valve has sealed. Trace the other end of the reach.",
        "Trapped water can drain for a time. A sustained leak needs a continuing supply.",
      ],
    },
    review:
      "Try each valve separately in the model. Both paths must be isolated here. Field work requires authorization, verified isolation, pressure checks, water quality protection and an approved return to service.",
  },
  {
    id: "low",
    unit: "reservoir",
    title: "Low storage",
    signal:
      "Water level has fallen sharply since midnight. The operator sees no change at a downstream street gauge.",
    readings: ["Level trend · falling", "Street demand · steady"],
    decision: {
      question:
        "Which comparison best tests whether the tower has lost stored water?",
      options: [
        "Inlet and outlet disinfectant readings",
        "Street gauge and valve target",
        "Tank level and net flow across the night",
      ],
      best: 2,
      feedback: [
        "Residual changes can reflect water age or water quality. They cannot establish the volume lost.",
        "A regulator can hold street pressure steady as the level falls.",
        "Compare the measured level change with the volume entering and leaving storage over the same interval.",
      ],
    },
    evidence:
      "An independent level check confirms the drop. Overnight supply was lower than demand. Pressure at the valve inlet fell but stayed above the outlet target.",
    response: {
      question: "Why can the street reading still look normal?",
      options: [
        "The valve boosts pressure at low levels",
        "The regulator still has enough inlet head",
        "The tower base fixes pressure at all levels",
      ],
      best: 1,
      feedback: [
        "A reducing valve can only use the available inlet pressure.",
        "The regulator can hold the outlet target while it has enough inlet pressure and flow capacity.",
        "The water surface elevation determines the head available from the tower.",
      ],
    },
    review:
      "Follow the low-storage response plan. Compare inlet pressure and remaining supply before treating normal street pressure as evidence of recovery.",
  },
  {
    id: "storm",
    unit: "lift",
    title: "Rain surge",
    signal:
      "The well rises during a downpour. The duty pump shows a running indication.",
    readings: ["Duty initially · running", "Assist initially · idle"],
    decision: {
      question: "Which comparison explains the rising level?",
      options: [
        "Well inflow versus measured pump discharge",
        "Pump run time versus rainfall duration",
        "Motor current versus rated motor current",
      ],
      best: 0,
      feedback: [
        "The difference between incoming and outgoing volumes accumulates in the wet well.",
        "These times can overlap without telling you how much water enters or leaves.",
        "Motor current helps assess load. It cannot establish the net flow into storage.",
      ],
    },
    evidence:
      "The flow meters agree with the level trend. In the assist trial, both pumps together discharge more than one pump but still less than the incoming flow.",
    response: {
      question: "What should the level do during that trial?",
      options: ["Fall more slowly", "Remain unchanged", "Rise more slowly"],
      best: 2,
      feedback: [
        "A falling level would require the pumps to remove more than the incoming flow.",
        "A steady level requires balanced flow.",
        "The positive difference is smaller. The well still gains water, so remaining storage matters.",
      ],
    },
    review:
      "Compare the rain and assist snapshots from the same starting level. Verify the alarm and response plan well before storage runs out.",
  },
  {
    id: "blockage",
    unit: "gravity",
    title: "Sewer restriction",
    signal:
      "Depth rises upstream of one sewer reach while less wastewater arrives at the station. The weather is dry.",
    readings: ["Upstream depth · rising", "Downstream depth · falling"],
    decision: {
      question: "Which explanation fits both observations?",
      options: [
        "A backup from the station wet well",
        "A restriction between the sensors",
        "A new discharge below both sensors",
      ],
      best: 1,
      feedback: [
        "A backup from the station would tend to raise the downstream level first.",
        "The restriction holds wastewater upstream and reduces delivery downstream.",
        "An added discharge downstream would tend to increase flow reaching the station.",
      ],
    },
    evidence:
      "Two service complaints come from the same upstream block. The downstream level trend supports the lower arrival rate measured at the station.",
    response: {
      question: "Which step would narrow the likely location safely?",
      options: [
        "Compare run times at the station alone",
        "Use the first odour report as the location",
        "Compare levels in adjacent sewer reaches",
      ],
      best: 2,
      feedback: [
        "Run times reflect conditions at the station and cannot identify the affected pipe.",
        "Odour can travel. It cannot locate a restriction or establish safe conditions.",
        "Remote level trends can bracket the affected reach. Request authorized inspection to confirm the cause.",
      ],
    },
    review:
      "A falling wet well can coexist with upstream flooding. Follow the backup response procedure and confined-space rules. Never assume an access chamber is safe to enter.",
  },
  {
    id: "trip",
    unit: "force",
    title: "Loss of discharge",
    signal:
      "The station is receiving wastewater. Its discharge meter suddenly reads zero.",
    readings: ["Motor current · zero", "Pump command · on"],
    decision: {
      question: "Which independent trend would support a real interruption?",
      options: [
        "Stored volume grows at the inflow rate",
        "The well continues its usual drawdown",
        "The well stays level despite steady inflow",
      ],
      best: 0,
      feedback: [
        "When no water leaves, all incoming volume goes into storage. A check valve can retain pressure in the force main.",
        "A continuing drawdown suggests that water is still leaving the well.",
        "With steady inflow and no other outlet, a steady level suggests that water is leaving.",
      ],
    },
    evidence:
      "The local trip status agrees with the current reading. Neither pump is delivering flow and the level is increasing.",
    response: {
      question: "Which response accounts for the immediate risk?",
      options: [
        "Repeat the start command until it holds",
        "Escalate now and monitor remaining storage",
        "Wait for the next scheduled station visit",
      ],
      best: 1,
      feedback: [
        "The trip may be protecting equipment or personnel. Repeated starts can increase risk.",
        "The station has finite storage. Authorized staff need time to respond under the station failure plan.",
        "The independent readings already support a real event. The well could fill before the next visit.",
      ],
    },
    review:
      "Check the rate of rise, standby availability and downstream conditions under the site response plan. Restoring a run signal alone does not prove discharge.",
  },
];
