export const topics = ["scada", "instruments", "pid", "tips"] as const;
export type Topic = (typeof topics)[number];
export const equipment = [
  [
    "P-101",
    "Inlet pump",
    "The variable-frequency drive changes pump speed. The actual drive follows the command with a delay. A stopped drive can explain zero inlet flow, even with a high target.",
    "Choose Manual and raise the command. Compare speed with measured inlet flow.",
  ],
  [
    "FIT-101",
    "Magnetic flowmeter",
    "Electrodes measure a voltage induced by conductive water moving through a magnetic field. A full pipe matters. The inlet flow alone cannot tell you if storage is increasing.",
    "Compare inlet and outlet. The level rises only when more water enters than leaves.",
  ],
  [
    "LT-101",
    "Ultrasonic level",
    "The sensor times an echo from the water surface. A shorter return time means a higher level. The transmitter scales level to 4–20 mA over the tank span.",
    "Compare indicated level with an independent reference. A plausible current can still be inaccurate.",
  ],
  [
    "TK-101",
    "Buffer tank",
    "The training tank holds 10,000 L across a 10 m range. Its uniform cross-section means each percentage point represents 100 L. The reference shows the physical level.",
    "A positive balance of 20 L/s for five seconds adds one percentage point.",
  ],
  [
    "HV-102",
    "Outlet valve",
    "This hand valve is on the demand side. It is independent of the inlet level controller. The model uses a fixed withdrawal rate for each demand condition, limited by available water.",
    "Select Higher demand. Compare the drop in level with the change in inlet pump speed.",
  ],
  [
    "LIC-101",
    "Level controller",
    "The local programmable logic controller (PLC) compares the measured level to the target and commands the drive. SCADA displays those values and sends operator changes to the model.",
    "Try a setpoint step. The control output changes first, then speed, flow and level.",
  ],
  [
    "LSHH-101",
    "High-high switch",
    "This independent point switch stops filling at 90% actual level in either mode. The training latch remains engaged until the reference is below 85% and you reset it.",
    "Acknowledging an alarm records that you saw it. The separate latch still inhibits the pump.",
  ],
] as const;
export const operatingCases = {
  normal: "Normal",
  demand: "Higher demand",
  bias: "Sensor drift",
  signal: "Signal loss",
  trip: "Drive trip",
} as const;
export const lessonTopics: Record<Topic, string> = {
  scada:
    "Trace a level control loop from the transmitter through a PLC to an inlet pump. Compare physical and indicated levels, alarm acknowledgment and trip reset.",
  instruments:
    "Identify the measurement principle, span and failure mode. Check two independent reference inputs before correcting a simulated transmitter.",
  pid: "Proportional response to error, integral correction with command limits and filtered derivative on measurement. The pump lags its command.",
  tips: "Review 4–20 mA scaling, measurement quality, control responses and operator alarm reasoning.",
};
