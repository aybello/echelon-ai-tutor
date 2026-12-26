import { solve, type Settings } from "./pumpHydraulics";

export const views = ["station", "impeller", "drive", "valves"] as const;
export type View = (typeof views)[number];
export const viewNames = {
  station: "Pump station",
  impeller: "Centrifugal pump",
  drive: "Motor & drive",
  valves: "Discharge line",
};
export const briefs: Record<View, [string, string]> = {
  station: [
    "Follow the water",
    "Start at the open forebay. Trace the suction header to the blue pumps and follow the discharge to the elevated tank. Choose a number to inspect that point.",
  ],
  impeller: [
    "Inside the casing",
    "Water enters along the shaft axis, then turns outward through the rotating passages. Watch the impeller eye as you restrict the inlet.",
  ],
  drive: [
    "Follow the torque",
    "The drive sets frequency, the motor develops torque, and the coupling turns the pump shaft. The speed display shows a percentage of reference speed.",
  ],
  valves: [
    "Follow the instruments",
    "The head indicator measures a difference. The flowmeter measures delivery. Compare their readings as you add discharge resistance.",
  ],
};
export const details: Record<View, [string, string, string][]> = {
  station: [
    [
      "Forebay",
      "The water surface supplies head at the intake. Submergence helps keep air out of the suction line.",
      "A falling level and a visible vortex suggest air entrainment. Vapour cavitation can sound similar but has a different cause.",
    ],
    [
      "Suction header",
      "This common pipe carries the whole station flow before it splits between pumps. Friction uses up available suction head.",
      "Compare the suction restriction trial with normal flow. A small change in delivery can hide a large change in suction margin.",
    ],
    [
      "Duty pump A",
      "The impeller converts shaft work into fluid energy. In single mode, A supplies the entire flow and B is idle.",
      "Compare actual flow and developed head with the duty point. A running motor alone cannot confirm delivery.",
    ],
    [
      "Second pump B",
      "Parallel branches deliver to the same header. In series the first discharge feeds the second inlet.",
      "Compare the two arrangements at the same lift. Parallel pumps share flow, while series pumps share the required head.",
    ],
    [
      "Drive cabinet",
      "The variable-frequency drive changes the motor supply frequency. This example applies the same speed ratio to every active pump.",
      "Reduce speed until the pump cannot overcome static lift. A rotating shaft does not guarantee forward flow.",
    ],
    [
      "Delivery header",
      "Discharge pressure reflects the downstream water column as well as friction during flow. Pump head is the energy added across the pump.",
      "After a trip the check valve can hold static pressure downstream at zero flow. A stopped motor does not prove isolation.",
    ],
  ],
  impeller: [
    [
      "Impeller eye",
      "Water enters at the centre of the impeller. Local pressure can fall below vapour pressure, forming cavities that collapse farther along the passage.",
      "Compare available and required net positive suction head (NPSH). A shortfall warns of risk. Noise alone cannot identify its cause.",
    ],
    [
      "Impeller",
      "Rotating vanes transfer shaft energy to the liquid. The water gains velocity and pressure as it passes outward.",
      "At corresponding points on a fixed-diameter pump curve, head varies approximately with the square of speed. Check the actual system intersection too.",
    ],
    [
      "Volute",
      "This stationary passage collects flow around the impeller. Its increasing area helps slow the water and convert velocity head into pressure head.",
      "A worn or obstructed passage can shift performance. Compare the measured head and flow at the same speed with a reliable baseline.",
    ],
    [
      "Mechanical seal",
      "The enlarged detail shows the two lapped faces around the shaft behind the impeller. A thin fluid film lubricates and cools them.",
      "A change in leakage or seal temperature warrants investigation. Follow the approved isolation procedure before inspection.",
    ],
    [
      "Discharge nozzle",
      "Fluid leaves the casing through this connection. Head includes the change in pressure, elevation and velocity between reference points.",
      "A discharge gauge alone cannot give total pump head. Include suction conditions and account for tap elevation and pipe area.",
    ],
  ],
  drive: [
    [
      "Variable-frequency drive",
      "The drive controls motor speed by changing electrical frequency. Frequency, pole count and motor slip all affect actual shaft speed.",
      "Compare the speed reference with feedback and measured delivery. A run command is only a request.",
    ],
    [
      "Stator",
      "Energized stationary windings create a rotating magnetic field in this induction motor.",
      "Compare phase currents and temperature trends at similar loads. Electrical work requires qualified personnel and approved procedures.",
    ],
    [
      "Rotor",
      "The rotating field induces rotor current. The resulting torque drives the shaft. A loaded induction rotor turns slightly below synchronous speed.",
      "Compare shaft speed against drive frequency and load before attributing a speed difference to a fault.",
    ],
    [
      "Bearings",
      "Bearings locate the shaft and carry radial or axial loads. Their condition affects vibration, heat and alignment.",
      "Compare vibration and temperature at the same measurement points and similar loads. A single hot reading does not identify the cause.",
    ],
    [
      "Coupling",
      "The flexible element transmits torque between motor and pump shafts and accommodates small alignment deviations.",
      "Motor rotation with no driven shaft motion suggests a break in the torque path. Keep guards fitted and follow site isolation rules.",
    ],
  ],
  valves: [
    [
      "Check valve",
      "Forward differential pressure opens the check. A reversing differential moves it toward its seat, limiting reverse flow after a trip.",
      "Downstream pressure may remain high with zero flow. A check valve can leak and cannot serve as proof of safe isolation.",
    ],
    [
      "Head indicator",
      "This training instrument represents the head rise across the station. In a real installation, check both pressure taps and correct for elevation and velocity.",
      "Compare the pump-side rise with downstream static lift. When the check closes, those values can differ.",
    ],
    [
      "Flowmeter",
      "A magnetic meter uses the voltage induced as conductive liquid moves through a magnetic field. Its display here is rounded to whole litres per second.",
      "Check for a full pipe, valid signal and steady flow. Compare with tank volume change over time where appropriate.",
    ],
    [
      "Control valve",
      "A smaller opening increases head loss at a given flow. The system curve gets steeper and the operating point moves.",
      "Compare normal and throttled operation at the same speed. Delivery falls while developed head can rise.",
    ],
    [
      "Isolation valve",
      "This valve separates sections of line for approved maintenance. Its normal role differs from the modulating control valve.",
      "Valve position alone cannot demonstrate isolation. Follow the facility procedure for lockout and verification of all stored energy.",
    ],
  ],
};
export function measures(us: boolean) {
  const f = us ? 15.85032314 : 1,
    h = us ? 3.280839895 : 1,
    p = us ? 1 / 0.745699872 : 1;
  const fu = us ? "gpm" : "L/s",
    hu = us ? "ft" : "m",
    pu = us ? "hp" : "kW";
  return {
    f,
    h,
    p,
    fu,
    hu,
    pu,
    flow: (n: number) => (n * f).toFixed(us ? 0 : 1) + " " + fu,
    head: (n: number, d = 1) => (n * h).toFixed(d) + " " + hu,
    power: (n: number) => (n * p).toFixed(1) + " " + pu,
  };
}
export function describeTrial(s: Settings, us: boolean) {
  const v = solve(s),
    u = measures(us);
  return [
    "Educational steady-state example. Pump speed is a percentage of reference speed. Do not infer field settings.",
    s.mode +
      " / " +
      s.fault +
      " / speed command " +
      s.speed +
      "% / static lift " +
      u.head(s.staticHead),
    "Status " +
      v.status +
      " / station flow " +
      u.flow(v.flow) +
      " / developed head " +
      u.head(v.head),
    ...(v.flow > 0
      ? [
          "Per pump " + u.flow(v.perPumpFlow) + " at " + u.head(v.perPumpHead),
          "NPSH available " +
            u.head(v.npsha, 2) +
            ", required " +
            u.head(v.npshr, 2) +
            ", margin " +
            u.head(v.margin, 2) +
            ". A positive difference alone does not demonstrate safety. No cavitation derating is modelled.",
          "Estimated total shaft power " +
            u.power(v.power) +
            ", efficiency " +
            v.efficiency.toFixed(1) +
            "%.",
        ]
      : [
          "There is no forward delivery. Do not infer zero downstream pressure.",
        ]),
  ].join("\n");
}
