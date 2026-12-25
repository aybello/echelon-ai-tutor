import type { MunicipalId } from "./municipality";

type Question = {
  prompt: string;
  choices: [string, string, string, string];
  correct: 0 | 1 | 2 | 3;
  explanation: string;
};

type Check = { part: number; question: Question };

// Each zero-based pin opens the component that explains the answer.
// Each unit uses a different pin on the second pass.
function check(
  part: number,
  prompt: string,
  choices: Question["choices"],
  correct: Question["correct"],
  explanation: string
): Check {
  return { part, question: { prompt, choices, correct, explanation } };
}

export const municipalChecks: Record<MunicipalId, [Check, Check]> = {
  highlift: [
    check(
      0,
      "Two high-lift pumps share an inlet. The source level is steady. When the second pump starts, total flow rises and inlet pressure falls. What explains the inlet pressure drop?",
      [
        "Less friction in the inlet pipe",
        "More friction in the common inlet",
        "A gain in pressure from higher storage",
        "A reduction in the inlet water velocity",
      ],
      1,
      "More flow through the shared inlet increases friction loss. With the same source level, less pressure remains at the pump inlets."
    ),
    check(
      3,
      "A high-lift pump has a run signal and shows a pressure rise across it. Which additional reading most directly confirms delivery into the main?",
      [
        "Current drawn by the pump motor",
        "Pressure at the suction header",
        "Speed of the rotating shaft",
        "Measured forward flow at the outlet",
      ],
      3,
      "A centrifugal pump can develop a pressure rise with its outlet closed. Forward flow measured at the outlet confirms water is moving into the main."
    ),
  ],
  transmission: [
    check(
      3,
      "A buried bend uses a concrete thrust block. Which surface resists the force the block exerts?",
      [
        "The pipe coating along the bend",
        "The gasket seating surface at the bend",
        "The supporting soil against the block",
        "The packing around the valve stem",
      ],
      2,
      "The bend experiences a net force from pressure in the main. The thrust block distributes that load over a suitable area of supporting soil."
    ),
    check(
      1,
      "After a trunk main is refilled, flow at the usual supply pressure is lower than before. Which feature is intended to clear trapped air at a summit?",
      [
        "An air release valve",
        "A low-point drain",
        "A sectional gate valve",
        "A downstream check valve",
      ],
      0,
      "Air can collect at a local high point and restrict the water passage. An air release valve provides an exit for that air."
    ),
  ],
  reservoir: [
    check(
      3,
      "A tower supplies peak demand through its riser. As the water level falls, what should happen at the roof vent?",
      [
        "Excess water should leave the tank",
        "Air should flow out of the tank",
        "Air should enter through the vent",
        "The opening should seal against air",
      ],
      2,
      "Falling water leaves more space above the surface. Incoming air replaces the withdrawn volume and limits the vacuum that would otherwise develop."
    ),
    check(
      1,
      "A tower exchanges very little water each day. Which pair of records would best test whether longer water age is affecting disinfectant residual?",
      [
        "Roof elevation and inlet pressure",
        "Overflow alarms and motor current",
        "Riser diameter and pump speed",
        "Daily turnover and outlet residual",
      ],
      3,
      "Turnover estimates how much stored water is replaced. Compare it with outlet residual over time, accounting for changes in incoming residual and temperature."
    ),
  ],
  zones: [
    check(
      0,
      "During peak demand the inlet pressure at a reducing valve falls below its outlet target. The valve is fully open. Why is the outlet still below target?",
      [
        "The valve cannot raise water pressure",
        "The valve needs more throttling downstream",
        "The pilot needs a lower setpoint",
        "Forward flow requires a higher pilot setting",
      ],
      0,
      "A pressure reducing valve limits excess pressure. It cannot raise the outlet above the available inlet pressure at the same elevation."
    ),
    check(
      2,
      "An independent outlet gauge responds immediately to a demand change, but the valve pilot senses the change much later. Which part could delay that signal?",
      [
        "The upstream gauge face",
        "The tower roof vent",
        "The pilot sensing line",
        "The station inlet meter",
      ],
      2,
      "A restricted sensing line slows the transmission of downstream pressure changes to the pilot. The independent gauge helps identify the delay."
    ),
  ],
  mains: [
    check(
      1,
      "Both valves around a damaged section show closed on the control panel. What evidence most directly tests whether pressure remains in that section?",
      [
        "A gauge reading outside the east valve",
        "A verified gauge reading inside the section",
        "The closed signals from both valve actuators",
        "The level trend at the upstream water tower",
      ],
      1,
      "A valve position signal cannot establish the pressure between the valves. Pressure verification is one part of the approved isolation procedure."
    ),
    check(
      2,
      "Which readings best show the pressure drop at a hydrant during a recorded flow test?",
      [
        "Static and flowing readings at one gauge",
        "Static pressures at two elevations",
        "Tower levels at the start and end of the day",
        "Pump speeds during two different demand peaks",
      ],
      0,
      "Compare static pressure before the draw with pressure at the same point during the known flow. This avoids confusing elevation differences with the effect of demand."
    ),
  ],
  backflow: [
    check(
      2,
      "A private booster raises pressure above the still-positive public supply pressure. At an unprotected connection, what could drive reverse flow?",
      [
        "A vacuum in the supply main",
        "A lower pressure on the private side",
        "Drainage through the relief outlet",
        "Backpressure from the booster",
      ],
      3,
      "Higher downstream pressure can drive water back toward the supply. The outlet check in the model helps resist this path into the middle zone."
    ),
    check(
      3,
      "A hose joins the relief outlet of a backflow assembly directly to a drain. Which protection has the hose removed?",
      [
        "The air gap between outlet and drain",
        "The closing force of the second check",
        "The inlet check’s pressure drop",
        "The pressure sensing connection",
      ],
      0,
      "The open space separates the relief outlet from a backed-up drain. A direct connection bridges that separation even if both checks still work."
    ),
  ],
  service: [
    check(
      2,
      "A continuous leak large enough for the indoor meter to register is confirmed. The meter works correctly and shows no flow. Where could the leak be?",
      [
        "Between the meter and the kitchen",
        "On a metered outdoor hose",
        "Between the curb stop and meter",
        "On the meter’s outlet piping",
      ],
      2,
      "Only water passing through the meter contributes to its total. A leak on the supply side can waste water without appearing on this meter."
    ),
    check(
      1,
      "One building has normal static pressure but very low pressure during use. The street main remains steady. Which condition fits this pattern?",
      [
        "More available pressure at the tap",
        "A partly closed service shutoff at the curb",
        "A restriction in a distant service",
        "A reduction in customer demand",
      ],
      1,
      "A restriction causes little loss at zero flow and a greater drop as demand rises. A partly closed stop is one possible restriction on the individual service."
    ),
  ],
  sources: [
    check(
      3,
      "After surface runoff ends, overnight sanitary flows remain elevated for days. Inspection shows water seeping through a buried pipe joint. What is the source?",
      [
        "A direct connection from a street drain",
        "A scheduled industrial batch discharge",
        "A morning household demand peak",
        "Groundwater infiltration through a joint",
      ],
      3,
      "Water seeping through a defective joint from the surrounding ground is infiltration. Groundwater can remain high after runoff ends."
    ),
    check(
      1,
      "A sharp rise in flow and wastewater strength repeats on dry weekdays. Which record would best test the hypothesis of an industrial batch release?",
      [
        "Discharge times adjusted for sewer travel time",
        "Hourly rain totals for the previous weekend",
        "Seasonal groundwater elevations along the sewer",
        "Monthly average flow at the treatment plant",
      ],
      0,
      "A release takes time to reach the monitoring point. Compare the shifted release schedule with the measured peaks and supporting sample results."
    ),
  ],
  lateral: [
    check(
      0,
      "A floor drain has gone unused for months. Which change could remove the barrier to sewer gas at the fixture?",
      [
        "A change in the slope of the main",
        "Evaporation of water in the trap",
        "Seepage into a manhole further downstream",
        "A closed cap on the cleanout",
      ],
      1,
      "The trap retains a water seal. Evaporation can open a path for gas through an unused drain. A suspected gas hazard requires the appropriate safety response."
    ),
    check(
      3,
      "Camera footage shows debris snagging where a house connection projects into the public sewer. Which feature should the inspection record identify?",
      [
        "The fixture trap",
        "The cleanout cap",
        "The manhole bench",
        "The lateral junction",
      ],
      3,
      "The lateral joins the main at the wye in this model. A protrusion at that junction can catch material carried along the public sewer."
    ),
  ],
  gravity: [
    check(
      0,
      "The fall between two sewer inverts stays the same, but the horizontal run doubles. How does the average slope change?",
      [
        "It falls to half its original value",
        "It stays at its original value",
        "It rises to twice its original value",
        "It falls to a quarter of its original value",
      ],
      0,
      "Average slope equals vertical fall divided by horizontal run. Doubling only the denominator halves the slope."
    ),
    check(
      2,
      "With steady incoming flow, the level rises just upstream of a sewer reach while flow leaving the reach drops. What best explains these changes together?",
      [
        "A falling water level at the inlet",
        "A restriction between the two points",
        "An increase in available pipe area",
        "Removal of a downstream obstruction",
      ],
      1,
      "A restriction reduces the flow passing through the reach while water accumulates upstream. Camera records can help establish its exact location and cause."
    ),
  ],
  manhole: [
    check(
      2,
      "Inspection images show deposits on flat surfaces beside a clear manhole channel after high flow recedes. Which feature should drain those surfaces?",
      [
        "The cover seating ring",
        "The riser joint seal",
        "The incoming pipe crown",
        "The sloped benching",
      ],
      3,
      "Benching slopes toward the channel to shed water and solids as the level drops. Flat or damaged areas can retain deposits."
    ),
    check(
      0,
      "Street flooding coincides with a sharp sanitary flow increase. A surface video shows water pouring through openings in a manhole cover. What does it document?",
      [
        "Seepage through a riser joint",
        "A leak from the force main",
        "Direct inflow at the surface",
        "Drainback through a pump check",
      ],
      2,
      "The video identifies a direct path from ponded runoff through the cover. Infiltration would involve water entering through a defect below ground."
    ),
  ],
  lift: [
    check(
      1,
      "A wet well has one discharge line and no overflow. Verified inflow exceeds measured discharge, yet the displayed level stays flat. What should be compared next?",
      [
        "Pump nameplate power and motor speed",
        "Displayed and independently measured levels",
        "Elapsed run time and the pump start counter",
        "Rainfall intensity and the daily flow total",
      ],
      1,
      "More water enters than leaves, so storage must increase. An independent measurement tests whether the displayed level reflects the wet well."
    ),
    check(
      2,
      "Two identical pumps discharge in parallel into one force main. Why might their combined discharge be less than twice the single-pump flow?",
      [
        "Parallel pumps add head at a fixed flow",
        "The static lift drops by half",
        "Each pump holds its original flow at any head",
        "Higher flow increases friction loss",
      ],
      3,
      "Both pumps must overcome the resistance of the shared pipe. At higher total flow the friction loss grows, shifting the operating point of each pump."
    ),
  ],
  force: [
    check(
      2,
      "A pressure recorder shows a brief sharp spike immediately after a pump trip. Which effect best fits that time scale?",
      [
        "Seasonal groundwater infiltration",
        "A gradual rise in pipe roughness",
        "A surge from a rapid change in velocity",
        "A steady change in the discharge elevation",
      ],
      2,
      "A rapid velocity change can generate pressure waves in a full main. A high-frequency record can reveal short peaks that ordinary averages miss."
    ),
    check(
      3,
      "At the receiving manhole, turbulence may release hydrogen sulfide. Which information provides direct evidence of the current airborne concentration?",
      [
        "The absence of a noticeable odour",
        "A verified local gas monitor reading",
        "The colour of the channel lining",
        "The length of the last pump cycle",
      ],
      1,
      "A suitable gas monitor measures the local concentration at that time. Odour can be unreliable. A single reading cannot authorize confined-space entry."
    ),
  ],
  overflow: [
    check(
      2,
      "In this combined sewer model the level rises above a weir leading to offline storage. What would confirm that water actually entered storage?",
      [
        "Flow measured toward storage at the inlet",
        "A rain gauge reading above the daily average",
        "A higher flow at the upstream sanitary meter",
        "A falling level in the interceptor",
      ],
      0,
      "The diversion channel leads to the basin. A flow meter at its outlet into storage can confirm that route. A discharge to the environment would need separate evidence."
    ),
    check(
      3,
      "A storage basin is 25% full. Net inflow adds 5% of total basin capacity each minute. At this constant rate, how long until the basin fills?",
      ["5 minutes", "10 minutes", "15 minutes", "20 minutes"],
      2,
      "The available volume is 100% − 25% = 75% of capacity. Dividing 75% by 5% of capacity per minute gives 15 minutes."
    ),
  ],
};
