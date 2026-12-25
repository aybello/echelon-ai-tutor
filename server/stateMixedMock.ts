// Server-only originals. Source scope and the limits of the practice mix are in
// docs/us-launch/GRADE-ALIGNMENT.md. Do not reuse a retired reserve number.
import { TRPCError } from "@trpc/server";
import { item, reserve, isDelawareStatement, isTechnicianSupplement, type ReserveRow } from "./stateMockReserve";
import { selectMockQuestions } from "./mockExamSession";

type PoolItem = { id: number; module: string };
type Random = () => number;
function statement(id: number, module: string, question: string, answer: boolean, explanation: string): ReserveRow {
  return { id, module, topic: module, difficulty: "medium", question, options: ["True", "False"],
    correctIndex: answer ? 0 : 1, explanation, isCalc: false };
}
const entry = reserve([
  statement(82001, "Preliminary treatment", "With similar influent flow, a rising difference between upstream and downstream screen levels can indicate a blinded screen.", true,
    "A restriction increases head loss. Confirm both level readings and inspect the screen from a safe location."),
  statement(82002, "Laboratory and sampling", "A composite made of equal sample volumes taken every hour is automatically flow proportional, even if flow varies sharply.", false,
    "That is a time composite. A flow-proportional sample accounts for the volume passing the sampling point."),
  statement(82003, "Delaware licensing rules", "A Delaware wastewater operator may treat a passing examination notice as an issued operator license.", false,
    "DNREC separates examination and licensing. Confirm issuance and authority before accepting an assignment."),
  statement(82004, "Disinfection", "Deposits on ultraviolet lamp sleeves can reduce the dose delivered to the wastewater even when the lamps are on.", true,
    "Sleeve fouling reduces light transmission. Check intensity and the approved cleaning procedure."),
  statement(82005, "Safety", "An oxygen reading in the acceptable range is sufficient by itself to authorize entry into a permit-required wet well.", false,
    "Other atmospheric and physical hazards may remain. Follow the site entry program, including isolation, testing and rescue provisions."),
  statement(82006, "Collection and pumping", "When inflow continues during a wet-well drawdown test, the pumping rate exceeds the measured net rate of volume loss.", true,
    "The pump removes both the net volume lost from storage and the water entering during the test."),
  statement(82007, "Laboratory and sampling", "A properly calibrated meter compensates for an expired compliance sample holding time.", false,
    "Calibration checks the meter. It cannot undo changes in the sample during storage."),
  statement(82008, "Primary treatment", "A primary clarifier normally removes settleable solids before biological treatment.", true,
    "Gravity separates settleable material. Dissolved biodegradable material largely passes to the next process."),
  statement(82009, "Maintenance", "A stopped motor may still present an unexpected startup hazard if automatic controls remain enabled.", true,
    "A stop signal is not energy isolation. Use the authorized energy-control procedure before maintenance."),
  statement(82010, "Disinfection", "Equal chlorine doses guarantee equal residuals in two effluents with different chlorine demands.", false,
    "Demand consumes chlorine. Compare residuals under representative contact conditions."),
  statement(82011, "Safety", "A coworker without rescue training should enter a collapsed worker’s wet well while waiting for the rescue service.", false,
    "Stay outside, call the designated rescue service and follow the emergency plan. An impulsive entry can cause another casualty."),
  statement(82012, "Wastewater math", "At the same steady flow, a tank with twice the effective liquid volume has twice the theoretical detention time.", true,
    "Detention time is volume divided by flow. The relationship assumes the same units and unchanged flow."),
  statement(82013, "Preliminary treatment", "The main purpose of a grit chamber is to settle heavy mineral particles before they abrade equipment.", true,
    "Dense particles such as sand can damage pumps and accumulate in downstream tanks."),
  statement(82014, "Ponds and lagoons", "A single afternoon dissolved oxygen measurement establishes the daily minimum in an algae-rich pond.", false,
    "Photosynthesis can raise afternoon oxygen. Respiration continues overnight, so early morning values may be much lower."),
  statement(82015, "Activated sludge", "Return activated sludge moves settled biological solids from the final clarifier back to the biological process.", true,
    "This recycle retains microorganisms in the treatment system. Wasting removes solids from the system."),
  statement(82016, "NPDES permits and reporting", "When a reported laboratory result is corrected, the original value may be erased without recording the reason.", false,
    "Maintain a traceable record of the original result, correction and reason. Follow the approved reporting procedure."),
]);
const process = reserve([
  statement(82101, "Activated sludge", "At constant system solids inventory, increasing the daily mass of solids leaving the system increases solids retention time.", false,
    "Solids retention time equals the solids inventory divided by mass lost per day. Increasing the denominator lowers the result."),
  statement(82102, "Nutrient removal basics", "A loss of nitrification can increase effluent ammonia even if carbonaceous BOD removal remains satisfactory.", true,
    "Nitrifiers have different growth requirements. Review solids age, oxygen, alkalinity and temperature."),
  statement(82103, "Primary treatment", "Two clarifiers with the same surface area and different depths have the same surface overflow rate at equal flows.", true,
    "Surface overflow rate uses flow divided by plan area. Depth matters to volume and detention time."),
  statement(82104, "NPDES permits and reporting", "Meeting an effluent concentration limit proves compliance with a separate mass limit regardless of flow.", false,
    "Mass loading depends on both concentration and flow. Evaluate each permit limit independently."),
  statement(82105, "Laboratory and sampling", "A high result on a method blank can indicate contamination introduced during preparation or analysis.", true,
    "Investigate reagents, equipment and preparation before accepting the affected results."),
  statement(82106, "Solids handling and digestion", "A higher cake solids percentage means more wet cake must be hauled for an unchanged captured dry solids mass.", false,
    "Wet mass equals dry mass divided by the solids fraction. A higher fraction reduces wet mass."),
  statement(82107, "Activated sludge", "A poor settling test alone establishes that filamentous organisms caused the problem.", false,
    "Settling behaviour alone is not diagnostic. Review microscopy, loading, blanket conditions and process trends."),
  statement(82108, "Disinfection", "Short-circuiting can reduce effective contact time while nominal basin volume and average flow remain unchanged.", true,
    "Preferential paths allow some water to leave earlier than the theoretical detention time."),
  statement(82109, "Fixed-film processes", "A trickling filter can release attached growth that must be separated from the liquid downstream.", true,
    "Sloughing releases biomass, which can add a solids load to the following clarifier."),
  statement(82110, "Wastewater math", "For two parallel streams, the arithmetic mean of concentrations always gives the blended concentration even when their flows differ.", false,
    "Use the sum of the two mass rates divided by total flow. An unweighted average generally fails for unequal flows."),
  statement(82111, "Activated sludge", "The same settleable volume can produce a different sludge volume index if the mixed liquor suspended solids concentration changes.", true,
    "SVI divides settled volume per litre by the suspended solids concentration in grams per litre."),
  statement(82112, "Nutrient removal basics", "Nitrification alone removes all of the converted ammonia nitrogen from the liquid as nitrogen gas.", false,
    "Nitrification converts ammonia to oxidized nitrogen. Denitrification can then reduce nitrate to nitrogen gas."),
  statement(82113, "Disinfection", "Increasing turbidity can impair ultraviolet disinfection by shielding microorganisms.", true,
    "Particles may shield organisms. Verify solids removal, transmittance and the delivered dose."),
  statement(82114, "Primary treatment", "Balancing the flow across two identical primary tanks doubles their combined available surface area compared with the same two tanks receiving unequal flows.", false,
    "The physical area is unchanged. Balancing reduces the excessive overflow rate on the more heavily loaded tank."),
  statement(82115, "NPDES permits and reporting", "At unchanged influent concentration, a higher effluent concentration lowers the calculated percent removal.", true,
    "With a positive influent value, increasing the effluent reduces the concentration difference divided by the influent."),
  statement(82116, "Solids handling and digestion", "An increase in the volume of biogas alone proves the methane fraction increased.", false,
    "Gas volume measures production, not composition. A methane concentration measurement is needed."),
]);

export function isCurrentStatement(row: Parameters<typeof entry.isCurrent>[0], grade?: string) {
  return (grade !== "II" && entry.isCurrent(row)) || (grade !== "I" && process.isCurrent(row));
}

// Delaware publishes the response types and pass mark, not the proportions.
// Keep all three forms mixed. Allocate the 90 multiple-choice slots by level.
const deTopics = ["Delaware licensing rules", "Safety", "Preliminary treatment", "Collection and pumping",
  "Primary treatment", "Activated sludge", "Laboratory and sampling", "Disinfection", "Maintenance",
  "Wastewater math", "NPDES permits and reporting", "Solids handling and digestion",
  "Nutrient removal basics", "Fixed-film processes", "Ponds and lagoons"];
const deWeights = {
  I:  [12, 9, 8, 8, 6,  6, 8, 7, 6, 7, 3, 4, 0, 3, 3],
  II: [ 6, 5, 3, 4, 8, 14, 8, 7, 2, 8, 8, 9, 4, 3, 1],
};
export function selectDelawareMock<T extends PoolItem>(pool: T[], grade?: string, random: Random = Math.random) {
  const focus = grade === "I" || grade === "II" ? deWeights[grade] : undefined;
  const targets = focus ? Object.fromEntries(deTopics.map((key, i) => [key, focus[i]])) : {};
  const source = pool.filter(q => !isDelawareStatement(q.id));
  const selected = selectMockQuestions(source, targets, 90, random);
  if (focus && Object.entries(targets).some(([area, count]) => selected.filter(q => q.module === area).length !== count))
    throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This level needs more reviewed items. Try mixed Delaware practice." });
  const statements = [
    ...selectMockQuestions(entry.questions(), {}, grade === "II" ? 0 : grade ? 10 : 5, random),
    ...selectMockQuestions(process.questions(), {}, grade === "I" ? 0 : grade ? 10 : 5, random),
  ];
  return [...selected, ...statements];
}

// Oklahoma DEQ technician guide pp. v–vi. Cover both utilities from either
// technician pass without opening the other paid bank. Each draw includes
// fifteen of these cross-system scenarios, rotated within five topic groups.
const sewer = "Collection equipment";
const water = "Distribution and disinfection";
const location = "Line positioning and identification";
const volume = "Line capacity";
const protection = "Field safety";
const technician = reserve([
  item(83001, sewer, "easy", "A lift station reports a high wet-well level during a storm. From a safe location, which information best establishes whether the station is keeping up now?",
    ["Last week's run times and starts per pump", "Current level trend and pump operating status", "Rated station capacity and design peak flow", "Rainfall totals and the previous storm's peak level"], 1,
    "The level trend shows whether water is accumulating. Check the duty and standby indications against actual pumping and follow the station response plan. Stay out of the wet well."),
  item(83002, sewer, "medium", "One pump stops at a duplex lift station. Discharge from the running pump flows backward through the idle unit. Which device should have stopped this automatically?",
    ["The air release valve", "The discharge gate valve", "The pressure relief valve", "The discharge check valve"], 3,
    "A check valve closes against reverse flow when the pump stops. A gate valve isolates equipment but ordinarily stays open during automatic cycling."),
  item(83003, sewer, "medium", "Flow in one sanitary sewer increases within minutes of rainfall and drops just as quickly when rain stops. Which finding is the strongest evidence of direct stormwater inflow?",
    ["A roof drain connected to a sanitary sewer lateral", "A sewer joint below the groundwater table", "A low spot that holds water between storms", "A partially submerged crack in the pipe wall"], 0,
    "A connected roof drain routes runoff directly to the sanitary sewer. Submerged cracks and joints can admit groundwater by infiltration, which often persists after a storm."),
  item(83004, sewer, "easy", "A lift station delivers sewage over a ridge to the next gravity sewer. What is the function of the force main on this route?",
    ["Store incoming sewage between pump cycles", "Collect lateral flows by gravity upstream", "Carry the pumped sewage under pressure", "Release trapped air at the pipeline crest"], 2,
    "The force main carries pressurized flow from the pump discharge. The wet well provides storage, while an air valve may be needed at a high point."),

  item(83005, water, "medium", "An approved potable fill point supplies a sewer jetter tank. Which arrangement provides physical separation between the water supply outlet and the highest possible tank water level?",
    ["A float valve set below the overflow level", "A vacuum breaker fitted to the fill hose", "An approved air gap above the flood rim", "A check valve upstream of the tank inlet"], 2,
    "A correctly sized air gap creates open space above the flood rim. Mechanical devices do not provide the physical separation specified in the question."),
  item(83006, water, "easy", "A properly tested sample from a water main shows a higher total chlorine residual than free chlorine residual. What does the difference represent?",
    ["Combined chlorine residual", "Chlorine demand in the main", "Chloride concentration", "Applied chlorine dose"], 0,
    "Total chlorine residual includes both free and combined chlorine. The difference between the two test results is the combined chlorine residual. Demand compares the applied dose with the remaining residual after a specified time."),
  item(83007, water, "medium", "The required disinfection contact time has elapsed on a repaired drinking-water main. Which evidence establishes that the main can return to service?",
    ["A successful pressure test and a dry repair joint", "Sanitary clearance under the utility's repair plan", "The original chlorine dose and the end of contact time", "Clear water at the nearest hydrant after flushing"], 1,
    "Follow the applicable flushing, residual, sampling and clearance requirements. Neither mechanical integrity nor clear water by itself establishes sanitary clearance."),
  item(83008, water, "medium", "A water main with a leaking joint loses pressure in soil saturated by a nearby sewer leak. Which contamination pathway is most directly associated with this event?",
    ["Regrowth within a low-flow section of the main", "Backpressure from a connected irrigation system", "Release of deposits from the interior pipe wall", "Intrusion of contaminated water at the joint"], 3,
    "When external water pressure exceeds the pressure inside the main, contaminated water can enter through a defect. Follow the utility's pressure-loss and public health response plan."),

  item(83009, location, "easy", "A water main locate mark conflicts with the record drawing at a proposed sewer excavation. Which action resolves the conflict before digging in the affected area?",
    ["Adopt the surveyed offset on the older record drawing", "Use the alignment that connects the nearest valve boxes", "Pause work and get the utility to verify the route", "Select the route shown on the most recent field sketch"], 2,
    "Keep excavation clear of the disputed area until the responsible utility resolves the discrepancy. A line between visible fittings may miss bends or offsets."),
  item(83010, location, "medium", "A planned water main crosses a sewer. Which reference establishes the separation and protective construction required at this crossing?",
    ["The approved crossing detail and applicable regulations", "The original sewer profile and manhole schedule", "The pipe supplier's bedding and jointing instructions", "The utility map and the survey of existing elevations"], 0,
    "The crossing detail and applicable requirements govern construction. Survey and record data establish existing conditions. Refer discrepancies for resolution before installation."),
  item(83011, location, "easy", "A crew exposes two similar pipes at a service crossing. What provides the most reliable evidence of which utility each pipe serves?",
    ["The measured diameter and material of each pipe", "Verified tracing to known connections for each service", "The relative burial depth of the two services", "The alignment of the pipes at the edge of the trench"], 1,
    "Trace the services to known connections using the utility's identification procedures. Material, depth and alignment can overlap between utilities."),
  item(83012, location, "easy", "A crew reroutes a force main around a water line during construction. Which record will best allow a future crew to locate the revised crossing?",
    ["The design profile and estimated pipe quantities", "The daily excavation depths and equipment hours", "The proposed route and original design elevations", "The surveyed final route and crossing elevations"], 3,
    "The as-built record should show where the pipes were installed, including the actual horizontal alignment and elevations at the crossing."),

  item(83013, volume, "medium", "An isolated water main holds 2.6 gallons per foot. What is the volume of a full 300-foot segment?",
    ["115 gallons", "390 gallons", "780 gallons", "1,560 gallons"], 2,
    "Multiply capacity per foot by the length.", ["Full volume", "2.6 gal/ft × 300 ft = 780 gal"]),
  item(83014, volume, "medium", "A full force main holds 1.5 gallons per foot. What length of this main contains 540 gallons?",
    ["270 feet", "360 feet", "540 feet", "810 feet"], 1,
    "Divide the stored volume by the capacity per foot. The gallon units cancel, leaving feet.", ["Pipe length", "540 gal ÷ 1.5 gal/ft = 360 ft"]),
  item(83015, volume, "medium", "Two full circular mains have equal lengths. Main A has twice the internal diameter of main B. What is the ratio of the water volume in A to that in B?",
    ["4 to 1", "2 to 1", "1 to 2", "1 to 4"], 0,
    "At equal length, full volume varies with the square of the diameter.", ["Volume ratio", "2² = 4"]),
  item(83016, volume, "medium", "A pipe has an internal cross-sectional area of 0.50 square feet and is full for 120 feet. How many cubic feet does this reach contain?",
    ["30", "120", "240", "60"], 3,
    "Full-pipe volume is internal area times length.", ["Stored volume", "0.50 ft² × 120 ft = 60 ft³"]),

  item(83017, protection, "easy", "A trench protective system has visibly shifted after a storm. Which action is required before anyone reenters the affected trench?",
    ["Keep workers out for competent-person reassessment", "Check the inspection report from the previous shift", "Verify ladder spacing along the affected section", "Compare original trench depths with the design drawing"], 0,
    "Keep workers out until a competent person has inspected the changed conditions and the hazards have been addressed. The earlier inspection cannot establish present safety."),
  item(83018, protection, "medium", "An automatically controlled sewage pump needs servicing. Which measure addresses the risk of unexpected energization during the work?",
    ["Disabling the start signal at the level controller", "Setting the station selector to local manual operation", "Isolating all hazardous energy and verifying isolation", "Confirming a stopped indication on the control screen"], 2,
    "Authorized personnel must follow the site's energy-control procedure, including isolation, control of stored energy and verification. A stop command or selector switch alone is insufficient."),
  item(83019, protection, "medium", "An entrant's gas monitor alarms during a permitted manhole entry. Which action takes priority for the entrant?",
    ["Determine which gas triggered the alarm", "Exit immediately under the entry plan", "Compare readings with the attendant's meter", "Check the ventilation duct for obstruction"], 1,
    "Exit immediately and follow the emergency plan. Investigate the alarm from safety and reassess the space before any further authorized entry."),
  item(83020, protection, "easy", "A crew moves from a sewer repair to a potable main repair. Which preparation directly prevents the crew from carrying sewage contamination onto the drinking-water fittings?",
    ["Confirm the upstream disinfectant residual before assembly", "Check that repair materials meet potable water standards", "Verify the planned flushing velocity and discharge route", "Use clean protective gear and disinfected potable water tools"], 3,
    "Follow hygiene and disinfection procedures to prevent transfer on hands, clothing and tools. Keep potable fittings clean and protected during assembly."),
]);
export const isCurrentTechnicianItem = technician.isCurrent;

export function selectOklahomaTechnician<T extends PoolItem>(key: string, pool: T[], random: Random = Math.random) {
  const distribution = key === "ok-water-distribution";
  const topics = distribution
    ? ["Oklahoma operator certification rules", "Safety", "Mains, pipe and installation", "Valves and hydrants",
       "Disinfection and water quality in distribution", "Distribution system components and hydraulics", "Pumping and pressure"]
    : ["Oklahoma operator certification rules", "Safety and confined space", "Collection system components and pipe materials",
       "Lift stations and pumps", "Manholes and appurtenances", "Gravity sewers, slope and flow", "Cleaning and maintenance"];
  const primary = selectMockQuestions(pool.filter(q => !isTechnicianSupplement(q.id)),
    Object.fromEntries(topics.map(area => [area, 5])), 35, random);
  const mixed = selectMockQuestions(technician.questions(),
    { [water]: 3, [sewer]: 3, [location]: 3, [volume]: 3, [protection]: 3 }, 15, random);
  return [...primary, ...mixed];
}
