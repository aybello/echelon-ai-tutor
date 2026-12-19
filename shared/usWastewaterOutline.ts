// The 2025 WPI Need-to-Know PDFs give scored counts on page 4. Objectives
// below are Echelon study exercises, not exam questions or bank inventory.
type Stream = "wastewater-treatment" | "wastewater-collection";
type Grade = 1 | 2 | 3 | 4;
type Topic = {
  name: string;
  byClass: Record<Grade, [count: number, objective: string]>;
};

// These are included in the topic counts, not additional questions.
const calculations: Record<Stream, Record<Grade, number>> = {
  "wastewater-treatment": { 1: 10, 2: 12, 3: 14, 4: 16 },
  "wastewater-collection": { 1: 10, 2: 10, 3: 12, 4: 16 },
};

const outlines: Record<Stream, Topic[]> = {
  "wastewater-treatment": [
    {
      name: "Equipment",
      byClass: {
        1: [39, "Trace the flow from the screens to the clarifier and explain what each unit removes."],
        2: [37, "Use pump run time and measured output to check a chemical feed rate."],
        3: [30, "Compare a centrifuge’s feed and cake solids to check dewatering performance."],
        4: [28, "Use pressure and flow trends to identify a loss of membrane filtration capacity."],
      },
    },
    {
      name: "Treatment processes",
      byClass: {
        1: [38, "Calculate removal efficiency from influent and effluent concentrations."],
        2: [40, "Calculate the chlorine feed needed when plant flow changes at a fixed dose."],
        3: [40, "Use ammonia and dissolved oxygen trends to investigate poor nitrification."],
        4: [42, "Evaluate how a membrane bioreactor upset could affect disinfection and water reuse."],
      },
    },
    {
      name: "Laboratory analysis",
      byClass: {
        1: [10, "Choose a sample point and explain how to check a dissolved oxygen reading."],
        2: [10, "Calculate biochemical oxygen demand from a diluted sample and interpret the result."],
        3: [15, "Compare influent and effluent nutrient loads to assess treatment performance."],
        4: [15, "Interpret a toxicity result alongside metals data and identify follow-up tests."],
      },
    },
    {
      name: "Safety, security and administration",
      byClass: {
        1: [13, "Identify hazards and required safety equipment before a chemical delivery."],
        2: [13, "Review a pump maintenance log for missing lockout and return-to-service records."],
        3: [15, "Check a confined space procedure for gaps in monitoring and emergency response."],
        4: [15, "Reconcile discharge records with permit limits and plan the required reporting."],
      },
    },
  ],
  "wastewater-collection": [
    {
      name: "Equipment",
      byClass: {
        1: [27, "Match sewer cleaning and inspection tools to common pipe obstructions."],
        2: [25, "Use maintenance records and operating readings to diagnose a failing pump."],
        3: [23, "Choose between smoke testing, dye tracing and camera inspection to locate inflow."],
        4: [23, "Compare repair equipment and crew needs for two ways to rehabilitate a sewer."],
      },
    },
    {
      name: "Sewer operation and repair",
      byClass: {
        1: [27, "Read a sewer map to locate the manholes on either side of a blockage."],
        2: [25, "Estimate the flow a bypass must carry during a sewer repair."],
        3: [24, "Use a camera survey to decide between a spot repair and pipe replacement."],
        4: [23, "Compare pipe bursting and lining for a damaged main and update the asset record."],
      },
    },
    {
      name: "Lift stations",
      byClass: {
        1: [18, "Explain how wet well levels trigger pump starts, stops and high-level alarms."],
        2: [18, "Calculate pump capacity from a wet well drawdown test, accounting for inflow."],
        3: [18, "Compare pump output with peak inflow to assess the risk of an overflow."],
        4: [16, "Evaluate a proposed pump speed change against flow, pressure and alarm trends."],
      },
    },
    {
      name: "Monitoring and adjustment",
      byClass: {
        1: [14, "Recognize abnormal flow readings and identify the sensor to inspect."],
        2: [16, "Compare wet and dry weather flow trends to locate a likely source of inflow."],
        3: [18, "Estimate excess flow during a storm and prioritize field checks by sewer district."],
        4: [20, "Compare hydrogen sulfide readings with flow trends to investigate recurring odors."],
      },
    },
    {
      name: "Safety, security and administration",
      byClass: {
        1: [14, "Identify traffic hazards and the controls needed around an open manhole."],
        2: [16, "Review a sewer backup complaint against work orders and document the response."],
        3: [17, "Plan crew assignments and safety checks for an emergency bypass."],
        4: [18, "Use cleaning rates, crew costs and safety requirements to budget a maintenance program."],
      },
    },
  ],
};

/** Use the WPI class after checking the local grade mapping and exam edition. */
export function usWastewaterOutline(stream: Stream, grade: Grade) {
  const file = stream === "wastewater-treatment"
    ? `WastewaterTreatment-%E2%80%93-Class-${grade}_mh-fin.pdf`
    : `Collection-%E2%80%93-Class-${grade}_final.pdf`;
  return {
    url: `https://gowpi.org/wp-content/uploads/2026/04/${file}`,
    calculations: calculations[stream][grade],
    topics: outlines[stream].map(({ name, byClass }) => {
      const [count, objective] = byClass[grade];
      return { name, count, objective };
    }),
  };
}
