import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { utahTreatmentTargets, type UtahTreatmentGrade } from "../shared/dedicatedWater";
import { canSnapshotMockSteps, selectMappedMockQuestions } from "./mockExamSession";
import { isStateMockReserve, item, reserve, type ReserveRow } from "./stateMockReserve";
import { utahConceptVersions } from "./dedicatedWaterUtahVersions";

const pumps = "Pumps";
const safety = "Safety and security";

// Original, server-only conceptual practice for the two thin categories in
// Utah DDW's study table. Retire an ID when the item changes. Only the signed
// attempt can expose the explanation and key, via supplementalReviewStatus.
const supplement = reserve([
  item(81001, pumps, "medium",
    "A booster has a high point in its suction line where air collects. Flow drops after each maintenance outage. Which correction addresses the recurring problem?",
    ["Increase the storage tank’s normal fill set point.", "Eliminate the high point in the suction layout.", "Specify a larger impeller for the existing flow.", "Adjust the discharge valve to add resistance."], 1,
    "Trapped air can interrupt suction flow. An engineering review of the piping profile addresses the cause."),
  item(81002, pumps, "medium",
    "A centrifugal pump and its motor were recently realigned. Vibration returns only after the connected piping is tightened. What should the maintenance lead investigate?",
    ["Incorrect flow transmitter scaling", "Reduced inlet water temperature", "Pipe strain at the pump flanges", "Excessive motor starting torque"], 2,
    "Misaligned piping can load the casing and shift shaft alignment. Have qualified personnel check supports and alignment under safe isolation."),
  item(81003, pumps, "medium",
    "Two similar booster pumps operate in series. At the same flow rate, which quantity is approximately the sum of their individual contributions?",
    ["Head added to the water", "Flow through the second casing", "Suction pressure at the first inlet", "Internal diameter of the discharge pipe"], 0,
    "Each pump adds head to the same stream. Series operation combines those head contributions at a common flow."),
  item(81004, pumps, "easy",
    "A centrifugal pump runs against a closed discharge valve for longer than the permitted start interval. Why does the operating procedure limit that time?",
    ["The impeller reverses at zero flow.", "The suction line immediately loses all pressure.", "The motor stops producing torque.", "Energy can heat water trapped in the casing."], 3,
    "With little or no through-flow, energy dissipates as heat in a small volume and can damage seals and other components."),
  item(81005, pumps, "medium",
    "A positive displacement chemical pump has a blocked discharge. Which protective feature is designed to limit the pressure rise?",
    ["A serviceable strainer in the pump suction line", "A relief valve with a safe return path", "A level switch on the chemical storage tank", "A discharge sample tap ahead of the blockage"], 1,
    "A positive displacement pump continues displacing fluid against resistance. An engineered relief path protects the pressurized system."),
  item(81006, pumps, "medium",
    "A booster delivers the required flow and head. After maintenance its motor draws more power for the same duty. Which performance measure has declined?",
    ["Wire-to-water efficiency", "Required system head", "Hydraulic output power", "Flow through the discharge meter"], 0,
    "Hydraulic power depends on flow and head. More electrical input for unchanged hydraulic output means lower overall efficiency."),
  item(81007, pumps, "medium",
    "A new variable-speed booster is hunting. Its speed rises and falls rapidly, and the pressure signal jumps even with stable demand. What should operators check before retuning the controller?",
    ["The most recent static pressure at the tank overflow", "The shutoff head shown in the original pump submittal", "The pressure signal against a reference gauge", "The spare pump’s efficiency curve at normal speed"], 2,
    "An unstable measurement can drive unnecessary speed changes. Establish that the feedback signal is reliable first."),
  item(81008, pumps, "easy",
    "A well pump has an automatic low-water cutoff. Which equipment problem is this interlock intended to prevent?",
    ["Excess motor torque during electrical startup", "Reverse flow in the discharge main", "A clogged air vent on the well casing", "Loss of adequate submergence and dry running"], 3,
    "Inadequate submergence can interrupt pump flow and cooling. The cutoff stops the unit before the water falls too far."),
  item(81009, pumps, "medium",
    "A plant wants to compare a centrifugal pump’s field performance with its manufacturer’s curve. Which set of measurements is most useful at a stable operating point?",
    ["Discharge pressure and motor temperature only", "Flow, shaft speed and total head across the pump", "Bearing temperature and total motor run hours", "Motor current and downstream tank volume"], 1,
    "A pump curve relates head to flow at a stated speed and impeller size. Total head includes conditions at both suction and discharge."),
  item(81010, pumps, "medium",
    "A standby centrifugal pump starts after electrical work. It produces unusually low head and flow despite normal speed magnitude and adequate suction. What should qualified personnel verify first?",
    ["Direction of flow through the pump bypass", "Clearance of the external coupling guard", "Rotation against the manufacturer’s arrow", "Controller settings for the standby unit"], 2,
    "Electrical changes can reverse motor rotation. A backward-running impeller may move some water while producing very little head."),
  item(81011, pumps, "medium",
    "A pressure booster starts and stops every few seconds during small steady withdrawals. Its hydropneumatic tank provides almost no drawdown. What should the operator investigate?",
    ["Loss of the tank’s air cushion", "A larger usable pressure tank volume", "A higher pressure cutoff setting", "Reduced friction in an isolated standby line"], 0,
    "A depleted air cushion leaves little storage between cut-in and cut-out pressures, causing frequent cycling."),
  item(81012, pumps, "medium",
    "A booster can meet current demand, but a bearing temperature has risen steadily for four shifts. What is the most useful basis for a maintenance decision?",
    ["The bearing temperature recorded after a shutdown", "The motor’s rated current and its average run time", "The latest temperature alone at a different speed", "Trends at similar loads against equipment limits"], 3,
    "Comparable readings and manufacturer limits help distinguish developing trouble from a routine change in duty."),
  item(81013, safety, "easy",
    "An unfamiliar delivery driver asks to follow an authorized employee through a secure plant gate. What should the employee do?",
    ["Admit the driver if the vehicle bears a supplier logo.", "Require individual check-in before entry.", "Rely on the scheduled delivery time to confirm entry.", "Record the license plate after the driver leaves."], 1,
    "Each entrant needs independent verification under the facility’s access procedure."),
  item(81014, safety, "medium",
    "An operator finds a broken seal on a finished-water tank hatch. What action best protects consumers while the incident is evaluated?",
    ["Replace the seal and wait for routine sampling.", "Open the hatch to inspect the water directly.", "Secure the area and activate the intrusion response plan.", "Restore the tank to normal service if the water looks clear."], 2,
    "Treat possible intrusion seriously. Preserve evidence, manage access and follow the response plan for isolation, sampling and notification."),
  item(81015, safety, "easy",
    "An access badge assigned to a contractor is missing after a job. What is the appropriate immediate response?",
    ["Report the loss and have the badge disabled promptly.", "Wait for the next access audit.", "Transfer the missing badge number to the next worker.", "Leave the credentials active until the contract expires."], 0,
    "Prompt deactivation limits unauthorized entry. Follow up by reviewing access records and documenting the loss."),
  item(81016, safety, "easy",
    "An unidentified liquid is spreading beneath a chemical delivery vehicle. The operator is outside the affected area. What is the best first response?",
    ["Collect a sample in the nearest available bottle.", "Approach the vehicle to identify the leak source.", "Wash the liquid away from the vehicle with water.", "Isolate the area and call spill responders."], 3,
    "An unknown release may pose contact and inhalation hazards. Keep clear and call the designated responders from a safe location."),
  item(81017, safety, "medium",
    "An employee proposes removing a coupling guard while the pump is running to locate a noise. How should the shift supervisor respond?",
    ["Approve if a second worker watches the stop switch.", "Keep it guarded until hazardous energy is controlled.", "Approve during a period of low pump speed.", "Permit removal after switching the pump to manual control."], 1,
    "Exposed rotating parts create an entanglement hazard. A control switch does not isolate hazardous energy."),
  item(81018, safety, "easy",
    "A plant worker notices a damaged power cord lying in water in the filter gallery. What should the worker do?",
    ["Move the wet cord aside before calling maintenance.", "Lay a rubber mat over the cord until the next outage.", "Keep clear and call qualified staff to isolate power.", "Lift the cord with a dry tool to inspect it."], 2,
    "Treat the area as potentially energized. Restrict access and have qualified staff control the electrical hazard."),
  item(81019, safety, "medium",
    "A contractor plans hot work beside a storage area containing combustible material. What should the shift lead verify before work starts?",
    ["Hazards, authorization and fire watch needs are addressed.", "The same contractor has recently welded at another plant.", "The work will finish before the next warehouse inspection.", "The nearest exit sign can be seen from the work area."], 0,
    "Hot work requires a specific hazard assessment, ignition controls and appropriate authorization and fire protection."),
  item(81020, safety, "easy",
    "A floor opening remains after a pump has been removed. Which control best protects the next shift from falling through it?",
    ["A barrier of caution tape tied to nearby equipment", "A contrasting strip of paint around the opening", "An entry in the shift handover and contractor briefing", "A secured load-rated cover or compliant guardrails"], 3,
    "Physical protection controls the fall hazard even when a worker is unaware of the opening."),
  item(81021, safety, "medium",
    "An unexpected caller claiming to be a service technician asks an operator for a plant login. How should the operator respond?",
    ["Send the login to the caller’s stated work address.", "Decline, report it and independently verify the work.", "Share access if the caller names a pump correctly.", "Offer a temporary shared account for this service call."], 1,
    "Protect individual credentials. Verify service requests independently and require the approved access process."),
  item(81022, safety, "easy",
    "An evacuation alarm sounds during a contractor visit. Where should an operator escort visitors if the designated route is safe?",
    ["To the closest indoor shelter near the alarm panel", "To their vehicles for immediate departure", "To the assigned assembly point for accountability", "To the main lobby for the next visitor sign-in window"], 2,
    "The emergency plan identifies safe routes and assembly points so personnel and visitors can be accounted for."),
]);

export const isCurrentUtahSupplement = supplement.isCurrent;

type Candidate = {
  id: number; module: string; question: string; options: readonly string[];
  correctIndex: number; isCalc?: boolean; steps?: unknown;
};
type Area = keyof typeof utahTreatmentTargets["UT-T1"];

// The shared treatment bank has eleven chapters. Several pump cases are
// filed under groundwater, and coagulant feed cases under coagulation.
// Pin the classified concepts to the post-review prompts and answer sets.
const pumpCases = new Set([102, 103, 104, 108, 117]);
const feedCases = new Set([49, 51, 53, 54, 56, 59]);
const ruleCases = new Set([151, 152, 153, 159, 160, 161, 162]);
export function utahTreatmentArea(row: Candidate): Area | null {
  if (row.id >= 81001 && row.id <= 81012) return pumps;
  if (row.id >= 81013 && row.id <= 81022) return safety;
  if (row.isCalc) return "Math";
  const expected = utahConceptVersions[row.id];
  if (!expected || createHash("sha256").update(JSON.stringify([
    row.id, row.module, row.question, row.options, row.correctIndex,
  ])).digest("hex") !== expected) return null;
  if (pumpCases.has(row.id)) return pumps;
  if (feedCases.has(row.id) || row.module === "Chemical feed and process control") return "Chemical feed";
  if (ruleCases.has(row.id) || row.module === "Utah certification rules") return "Rules";
  if (row.module === "Safety") return safety;
  return "Operation and maintenance";
}

export function selectUtahTreatmentQuestions<T extends Candidate>(
  grade: string, pool: readonly T[], random = Math.random,
): (T | ReserveRow)[] {
  if (!Object.hasOwn(utahTreatmentTargets, grade))
    throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a Utah treatment grade." });
  try {
    const seen = new Set<number>();
    const rows: (T | ReserveRow)[] = [];
    for (const row of pool) {
      if (!Number.isSafeInteger(row.id) || row.id < 1 || seen.has(row.id) || isStateMockReserve("ut-water-treatment", row.id))
        throw new Error("Duplicate, invalid or reserved Utah question number");
      seen.add(row.id);
      if (canSnapshotMockSteps(row.steps)) rows.push(row);
    }
    rows.push(...supplement.questions());
    return selectMappedMockQuestions(rows, utahTreatmentTargets[grade as UtahTreatmentGrade], 100, utahTreatmentArea, random);
  } catch (cause) {
    throw new TRPCError({ code: "PRECONDITION_FAILED",
      message: "A complete Utah treatment mock for this grade is temporarily unavailable. General practice is still available.", cause });
  }
}
