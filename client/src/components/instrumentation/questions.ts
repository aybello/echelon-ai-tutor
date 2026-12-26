import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// Part numbers follow the tank station pins, independent of the active trial.
export const controlQuestions: {
  step: "instruments" | "scada" | "pid" | "tips";
  part: number;
  question: StudyQuestion;
}[] = [
  {
    step: "instruments",
    part: 1,
    question: {
      prompt:
        "FIT-101 is a magnetic flowmeter with a standard full-bore sensor. Which conditions support a valid reading?",
      choices: [
        "A partly filled pipe and a dry electrode",
        "A full pipe and a conductive liquid",
        "A clear liquid and a free air space",
        "A tapered pipe and a moving float",
      ],
      correct: 1,
      explanation:
        "A moving conductive liquid induces voltage in the magnetic field. The electrodes need liquid contact, and the meter assumes the measuring tube is full.",
    },
  },
  {
    step: "instruments",
    part: 2,
    question: {
      prompt:
        "LT-101 measures the distance from the sensor face to the water surface by timing an echo. The tank is filling. What happens to the return time if air temperature stays constant?",
      choices: [
        "It stays fixed until the inlet stops",
        "It rises with the water pressure",
        "It doubles as the air gap halves",
        "It falls as the air gap shrinks",
      ],
      correct: 3,
      explanation:
        "The sound travels across the air gap twice. A rising surface shortens the path, so the measured distance falls while the calculated liquid level rises.",
    },
  },
  {
    step: "instruments",
    part: 6,
    question: {
      prompt:
        "The independent high-high float on TK-101 has a single contact. Which information can that contact provide by itself?",
      choices: [
        "Whether the switch is in its tripped state",
        "How fast the tank level is changing",
        "The precise depth above the switch",
        "The remaining volume before overflow",
      ],
      correct: 0,
      explanation:
        "A single contact is a discrete input. It indicates a switch state. A continuous level measurement and suitable tank geometry are needed to calculate remaining volume.",
    },
  },
  {
    step: "instruments",
    part: 3,
    question: {
      prompt:
        "An open tank has a vented hydrostatic level sensor calibrated for water. A denser liquid replaces the water at the same depth. What happens if the calibration stays the same?",
      choices: [
        "The indicated level falls",
        "The indicated level stays the same",
        "The indicated level rises",
        "The transmitter reads zero pressure",
      ],
      correct: 2,
      explanation:
        "Gauge pressure equals density × gravity × depth. The higher pressure makes the water-calibrated instrument report more depth than is present.",
    },
  },
  {
    step: "pid",
    part: 0,
    question: {
      prompt:
        "LIC-101 controls the inlet pump in automatic mode. Tank level falls below target after outlet demand increases. The signal is valid and there are no trips. Which response opposes the disturbance?",
      choices: [
        "Decrease inlet pump speed",
        "Reduce the target by the level error",
        "Increase inlet pump speed",
        "Hold the previous pump speed",
      ],
      correct: 2,
      explanation:
        "Adding inflow helps restore level. An outlet pump would need the opposite response. Always identify which stream the controller manipulates.",
    },
  },
  {
    step: "pid",
    part: 5,
    question: {
      prompt:
        "The level target is 65% and the measured level is 57%. For a proportional gain of 2, what is the proportional contribution in output percentage points? Use target minus measurement.",
      choices: ["+16", "−16", "+4", "+8"],
      correct: 0,
      explanation:
        "The error is 65 − 57 = 8 percentage points. Multiplying by 2 gives +16 output points. Bias, integral action and output limits can change the final command.",
    },
  },
  {
    step: "pid",
    part: 5,
    question: {
      prompt:
        "During a sustained demand increase the inlet pump reaches maximum output. Which controller behaviour describes integral windup?",
      choices: [
        "Derivative action reacts to measurement noise",
        "A manual station holds a fixed speed command",
        "The proportional term falls as the error shrinks",
        "Accumulated error grows beyond the output limit",
      ],
      correct: 3,
      explanation:
        "An unconstrained integral term can build up while the actuator is saturated. It may keep output high even after demand falls. Anti-windup limits this accumulation.",
    },
  },
  {
    step: "pid",
    part: 4,
    question: {
      prompt:
        "HV-102 is opened further, increasing outflow from a steady tank. The inlet drive stays at a fixed manual command and inflow stays unchanged. What happens first?",
      choices: [
        "Level rises as the supply line empties",
        "Level falls because outflow exceeds inflow",
        "Level holds because the target is unchanged",
        "Level rises because outlet resistance falls",
      ],
      correct: 1,
      explanation:
        "The tank loses stored water while outflow exceeds inflow. Manual mode leaves the operator in control of the speed command, subject to protective logic.",
    },
  },
  {
    step: "scada",
    part: 5,
    question: {
      prompt:
        "The operator display has an old timestamp. Fresh field readings and the local controller both show level changing. Which evidence best distinguishes a stale display from a failed transmitter?",
      choices: [
        "The colour of the last value on the screen",
        "A flat trend from the same display server",
        "The operator’s previous target setting",
        "Fresh input values at the PLC that agree with the field check",
      ],
      correct: 3,
      explanation:
        "Changing local input values that agree with an independent check support a healthy field signal. Check communications, data quality and timestamps along the path to the display.",
    },
  },
  {
    step: "scada",
    part: 6,
    question: {
      prompt:
        "In the training station the independent high-high switch has tripped the inlet pump. What does acknowledging the alarm do?",
      choices: [
        "Clears the physical switch",
        "Records that the alarm was seen",
        "Resets the protective trip",
        "Returns the pump to automatic operation",
      ],
      correct: 1,
      explanation:
        "Acknowledgement records awareness. The cause still needs attention and the trip has a separate reset condition. Follow the site’s approved response procedure.",
    },
  },
  {
    step: "scada",
    part: 0,
    question: {
      prompt:
        "Last night the drive stopped twice. Which record would best show how the inlet flow and tank level changed before each stop?",
      choices: [
        "An equipment register with drive ratings",
        "The latest operator screen image",
        "Time-aligned historian trends with quality flags",
        "An instrument loop drawing and its revision date",
      ],
      correct: 2,
      explanation:
        "A historian stores selected time-stamped measurements. Compare their quality and sample intervals with the drive events before drawing conclusions about the sequence.",
    },
  },
  {
    step: "scada",
    part: 1,
    question: {
      prompt:
        "Which observation independently supports the claim that water is entering TK-101 when the inlet pump has a run command?",
      choices: [
        "A valid positive forward flow at FIT-101",
        "A nonzero speed target at the drive",
        "An unchanged automatic mode indication",
        "A closed contact requesting a pump start",
      ],
      correct: 0,
      explanation:
        "A command records intent. A reliable meter on the tank inlet provides evidence of actual forward flow. Compare it with other observations if indications disagree.",
    },
  },
  {
    step: "tips",
    part: 2,
    question: {
      prompt:
        "A linear level transmitter spans 0 to 10 m at 4 to 20 mA. What depth corresponds to 12 mA?",
      choices: ["4 m", "6 m", "5 m", "7.5 m"],
      correct: 2,
      explanation:
        "The current span is 16 mA. The fraction of span is (12 − 4) ÷ 16 = 0.5, so the indicated depth is 0 + 0.5 × 10 = 5 m.",
    },
  },
  {
    step: "tips",
    part: 2,
    question: {
      prompt:
        "A linear 4–20 mA transmitter uses a lower range value of 2 ft and an upper range value of 10 ft. Which current represents 8 ft?",
      choices: ["12 mA", "14 mA", "16.8 mA", "16 mA"],
      correct: 3,
      explanation:
        "The depth is (8 − 2) ÷ (10 − 2) = 75% of span. Add 75% of 16 mA to the 4 mA live zero to obtain 16 mA.",
    },
  },
  {
    step: "tips",
    part: 3,
    question: {
      prompt:
        "TK-101 has a steady inlet of 50 L/s and an outlet of 35 L/s. With no other flows, how much water accumulates in two minutes?",
      choices: ["1.8 m³", "0.03 m³", "4.2 m³", "6.0 m³"],
      correct: 0,
      explanation:
        "Net inflow is 15 L/s. Over 120 seconds the tank gains 1,800 litres. Dividing by 1,000 L/m³ gives 1.8 m³.",
    },
  },
  {
    step: "tips",
    part: 5,
    question: {
      prompt:
        "A 4–20 mA loop normally indicates the lowest calibrated value at 4 mA. The controller suddenly receives 0 mA. Which interpretation is justified?",
      choices: [
        "The tank is at its calibrated zero",
        "The signal is invalid and needs verification",
        "The level is exactly 25% below range",
        "The sensor has confirmed an empty tank",
      ],
      correct: 1,
      explanation:
        "Zero current is outside the calibrated span. Loss of loop power, an open path or an instrument failure could explain it. Verify the process independently before relying on that reading.",
    },
  },
];
