import type { StudyQuestion } from "@/lib/wastewaterGuides/types";

// Each review opens the numbered component that explains the answer.
// The question gives the operating conditions, independent of the active trial.
export const pumpQuestions: {
  step: "cutaway" | "curves" | "config" | "tips";
  view: "station" | "impeller" | "drive" | "valves";
  part: number;
  question: StudyQuestion;
}[] = [
  {
    step: "cutaway",
    view: "impeller",
    part: 2,
    question: {
      prompt:
        "Water leaves the spinning impeller at high velocity. Which stationary passage collects the water and helps convert velocity head into pressure head?",
      choices: [
        "The suction bell",
        "The shaft sleeve",
        "The volute casing",
        "The wear ring",
      ],
      correct: 2,
      explanation:
        "The volute wraps around the impeller. Its expanding passage collects flow from the impeller and helps recover pressure before the discharge.",
    },
  },
  {
    step: "cutaway",
    view: "drive",
    part: 4,
    question: {
      prompt:
        "A motor turns at the expected speed, but a separate instrument confirms that the pump shaft is stationary. Which component normally transmits torque between these shafts?",
      choices: [
        "Flexible coupling",
        "Thrust bearing",
        "Mechanical seal",
        "Suction strainer",
      ],
      correct: 0,
      explanation:
        "The coupling connects the two shafts. A broken coupling can leave the motor turning without driving the pump. Follow the site energy isolation procedure before any physical inspection.",
    },
  },
  {
    step: "cutaway",
    view: "impeller",
    part: 3,
    question: {
      prompt:
        "After a pump restart, water collects where the rotating shaft exits the casing. The nearby pipe joints are dry. Which component limits leakage at that location on this pump?",
      choices: [
        "The discharge flange gasket",
        "The impeller wear ring",
        "The motor bearing shield",
        "The mechanical seal",
      ],
      correct: 3,
      explanation:
        "The mechanical seal limits leakage along the shaft through the casing. A wear ring limits internal recirculation between the high- and low-pressure regions of the pump.",
    },
  },
  {
    step: "cutaway",
    view: "valves",
    part: 0,
    question: {
      prompt:
        "The station loses power while delivering water uphill. Which device is designed to close automatically as the pressure difference reverses?",
      choices: [
        "A pressure gauge",
        "A discharge check valve",
        "A magnetic flow meter",
        "A manual isolation valve",
      ],
      correct: 1,
      explanation:
        "A check valve resists reverse flow from the elevated line when pump head falls. It can leak and does not provide verified energy isolation for maintenance.",
    },
  },
  {
    step: "curves",
    view: "station",
    part: 5,
    question: {
      prompt:
        "The default station lifts water between two open reservoirs. Static lift is 20.0 m (65.6 ft) and pipe losses are 8.3 m (27.2 ft). Neglect the surface velocities. What head must the pump supply?",
      choices: [
        "8.3 m (27.2 ft)",
        "11.7 m (38.4 ft)",
        "20.0 m (65.6 ft)",
        "28.3 m (92.8 ft)",
      ],
      correct: 3,
      explanation:
        "The pump must overcome the elevation difference plus losses at the operating flow. Adding 20.0 and 8.3 gives 28.3 m. Using the rounded US figures gives 92.8 ft.",
    },
  },
  {
    step: "curves",
    view: "drive",
    part: 0,
    question: {
      prompt:
        "A variable-frequency drive reduces shaft speed to 80% on the same impeller. At corresponding points on the two pump curves, what percentage of the original head does the affinity law predict?",
      choices: ["51.2%", "64%", "80%", "125%"],
      correct: 1,
      explanation:
        "At corresponding points, head scales with the square of the speed ratio. Here 0.80 × 0.80 = 0.64. With static lift, the actual operating point also depends on the system curve.",
    },
  },
  {
    step: "curves",
    view: "valves",
    part: 3,
    question: {
      prompt:
        "A discharge control valve partly closes. The centrifugal pump stays at the same speed and the reservoir levels stay steady. How does the operating point move on this guide’s falling pump curve?",
      choices: [
        "Higher flow and lower pump head",
        "Lower flow and lower pump head",
        "Lower flow and higher pump head",
        "Higher flow and higher pump head",
      ],
      correct: 2,
      explanation:
        "The added valve resistance steepens the system curve. Its intersection with the pump curve moves left and up. The pump develops more head while moving less water.",
    },
  },
  {
    step: "curves",
    view: "station",
    part: 2,
    question: {
      prompt:
        "A single pump can develop at most 16.2 m (53.1 ft) of head at its selected speed. The receiving reservoir is 20 m (65.6 ft) above the source. What steady delivery is possible with a functioning check valve?",
      choices: [
        "No forward delivery",
        "Flow at the best efficiency point",
        "Reverse flow through the pump",
        "Forward flow at reduced pressure",
      ],
      correct: 0,
      explanation:
        "Even at zero flow, the pump cannot overcome the static lift. The check valve prevents backflow. A rotating pump with no delivery can still consume power and overheat.",
    },
  },
  {
    step: "config",
    view: "station",
    part: 3,
    question: {
      prompt:
        "In the station example, total flow increases from 64.55 to 91.29 L/s (about 1,023 to 1,447 US gpm) when the second pump starts in parallel. What is the approximate percentage increase?",
      choices: ["29%", "41%", "71%", "100%"],
      correct: 1,
      explanation:
        "Divide the gain by the original flow. (91.29 − 64.55) ÷ 64.55 × 100 ≈ 41%. The higher combined flow increases pipe losses, so each pump delivers less than it did alone.",
    },
  },
  {
    step: "config",
    view: "valves",
    part: 2,
    question: {
      prompt:
        "A common outlet meter reads 91.3 L/s (1,447 US gpm) with two identical pumps at equal speeds in parallel. If the branches have equal resistance, what does each pump deliver?",
      choices: [
        "22.8 L/s (362 US gpm)",
        "64.5 L/s (1,022 US gpm)",
        "91.3 L/s (1,447 US gpm)",
        "45.7 L/s (724 US gpm)",
      ],
      correct: 3,
      explanation:
        "The parallel branches share the total flow equally under the stated conditions. Each carries half the common meter reading. Unequal speeds or branch resistances can change the split.",
    },
  },
  {
    step: "config",
    view: "station",
    part: 2,
    question: {
      prompt:
        "Two pumps in series deliver 80 L/s (1,268 US gpm) through a single pipeline. Each develops 19 m (62.3 ft) of head at that flow. Ignoring connecting losses, what does the pair deliver?",
      choices: [
        "80 L/s at 38 m (1,268 US gpm at 124.6 ft)",
        "160 L/s at 19 m (2,536 US gpm at 62.3 ft)",
        "80 L/s at 19 m (1,268 US gpm at 62.3 ft)",
        "160 L/s at 38 m (2,536 US gpm at 124.6 ft)",
      ],
      correct: 0,
      explanation:
        "The same water passes through both pumps. Add their heads at that common flow. The resulting head is 19 + 19 = 38 m, or about 124.6 ft using the rounded figures.",
    },
  },
  {
    step: "config",
    view: "station",
    part: 1,
    question: {
      prompt:
        "Two parallel pumps draw through a common suction line. Source level and water temperature stay constant. Why can the available suction head fall when the second pump starts?",
      choices: [
        "The two impellers divide static lift equally",
        "The water’s vapour pressure increases with flow",
        "The common line carries more flow and loses more head",
        "Each pump now produces twice its original head",
      ],
      correct: 2,
      explanation:
        "The common inlet carries the sum of both branch flows. Increased friction there reduces the head available at each inlet, even if each pump handles less than it did alone.",
    },
  },
  {
    step: "tips",
    view: "impeller",
    part: 0,
    question: {
      prompt:
        "In the restricted suction trial, available NPSH is 4.3 m (14.1 ft) and required NPSH is 4.7 m (15.4 ft). What do these values indicate?",
      choices: [
        "A 0.4 m (1.3 ft) shortfall and cavitation risk",
        "A 0.4 m (1.3 ft) reserve above the requirement",
        "A 9.0 m (29.5 ft) shortfall at the pump inlet",
        "A 9.0 m (29.5 ft) reserve at the pump inlet",
      ],
      correct: 0,
      explanation:
        "Subtract required from available head. The margin is −0.4 m (−1.3 ft). Low local pressure near the impeller eye can allow vapour bubbles to form. A real installation also needs the specified reserve.",
    },
  },
  {
    step: "tips",
    view: "drive",
    part: 3,
    question: {
      prompt:
        "Vibration and bearing temperature have risen together over several shifts. Flow and speed appear unchanged. Which comparison would give the strongest evidence of a developing mechanical issue?",
      choices: [
        "Current motor speed against the drive speed limit",
        "Weekly run hours against those of the standby pump",
        "Bearing trends against a healthy baseline at similar load",
        "Today’s total production against the monthly average",
      ],
      correct: 2,
      explanation:
        "Comparable load, sensor position and operating conditions make a trend meaningful. Rising vibration and temperature warrant assessment under the site procedure. They do not identify a specific failed part by themselves.",
    },
  },
  {
    step: "tips",
    view: "valves",
    part: 1,
    question: {
      prompt:
        "After a station trip, the outlet pressure gauge downstream of the check valve still reads high. The flow meter reads zero and both drives show stopped. What could account for the pressure?",
      choices: [
        "The impeller maintains its normal shutoff head",
        "The elevated receiving tank maintains static pressure",
        "High pipe friction persists at zero flow",
        "A suction restriction raises the discharge head",
      ],
      correct: 1,
      explanation:
        "An elevated water column can maintain pressure against the closed check valve without delivery. Treat the line as pressurized until the approved isolation and verification steps are complete.",
    },
  },
  {
    step: "tips",
    view: "station",
    part: 0,
    question: {
      prompt:
        "The forebay level is falling. A camera shows a surface vortex reaching the submerged intake, and the discharge fluctuates. Which mechanism best fits the visible evidence?",
      choices: [
        "Vapour forms solely because the water is hot",
        "A worn wear ring is recirculating water",
        "The discharge valve is cycling open and closed",
        "Air is entering through the vortex at the intake",
      ],
      correct: 3,
      explanation:
        "Reduced submergence can let a vortex draw air into a pump. Entrained air can disturb flow. Cavitation involves vapour forming at low pressure and can produce similar symptoms.",
    },
  },
];
