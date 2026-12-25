import type { Chemical, Fault } from "./dosing";

export const chemicals = [
  "chlorine",
  "alum",
  "lime",
  "fluoride",
  "polymer",
] as const satisfies readonly Chemical[];
export const conditions = {
  normal: [
    "Normal operation",
    "With steady water flow and nominal stock strength, the automatic command follows the calculated requirement until the pump reaches capacity.",
  ],
  air: [
    "Air in suction line",
    "The pump cycles but gas compresses in the head. The example delivers 35% of the expected volume at low pressure. Compare the command with a timed drawdown.",
  ],
  block: [
    "Blocked discharge",
    "A high gauge reading with no delivery suggests a restriction. A command alone cannot prove flow. In a plant, keep clear of pressurized equipment and follow the site response plan.",
  ],
  weak: [
    "Weak solution",
    "The pump can pass a volume test while delivering less active material. This example has 75% of the stated strength. Compare the stock assay with the dose basis.",
  ],
  empty: [
    "Empty day tank",
    "The low-level interlock stops the pump. Compare the tank indication, command and measured flow. A zero feed rate cannot establish whether the line is clear.",
  ],
} as const satisfies Record<Fault, readonly [string, string]>;
export const equipment = [
  [
    "TK-201",
    "Day tank",
    "The day tank provides a small working inventory. Here the full scale is 1,000 L. The sight scale shows volume, not product strength.",
    "Reduce the starting inventory and watch how the estimated time to empty changes.",
  ],
  [
    "CC-201",
    "Calibration column",
    "During a simulated test the pump draws from a graduated column. The change in volume over a known time gives the average flow.",
    "Compare drawdown under normal conditions and with air in the suction line.",
  ],
  [
    "P-201",
    "Metering pump",
    "Each diaphragm cycle draws liquid through the inlet check and pushes it through the discharge check. Actual delivery can differ from the drive command.",
    "Select Manual and change the water flow. Observe what happens to the applied dose.",
  ],
  [
    "PD-201",
    "Pulsation dampener",
    "A gas cushion stores part of a discharge pulse and releases it between strokes. This reduces pressure fluctuations in the feed line.",
    "Watch the cutaway during a pump stroke. The dampener smooths flow but does not measure it.",
  ],
  [
    "PI-201",
    "Pressure gauge",
    "The gauge reads discharge pressure. A high reading can occur even with no flow, while a low reading may accompany gas in the pump head.",
    "Compare Blocked discharge with Air in suction line. Check both pressure and delivery.",
  ],
  [
    "IQ-201",
    "Injection quill",
    "The quill introduces a small chemical stream into moving water. Its outlet is inside the main, away from the pipe wall.",
    "Compare the feed stream with the water main. The model stops the pump at zero water flow.",
  ],
  [
    "MX-201",
    "Static mixer",
    "Stationary elements divide and redirect the combined stream. The water supplies the mixing energy, with some loss of pressure.",
    "Look at the amber tracer in the blue main. A uniform appearance alone cannot confirm treatment performance.",
  ],
] as const;
