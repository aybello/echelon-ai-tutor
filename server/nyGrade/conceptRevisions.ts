import { digest, type GradeItem } from "./contract";

// These are NY-only concept revisions. Source references can appear more than
// once, so apply the same change in every grade that uses the reference.
type Revision = {
  source: string;
  question: string;
  options?: [string, string, string, string];
  explanation: string;
};
const revisions = new Map<string, Revision>([
  ["us:nm-water-treatment:29", {
    source: "f071362805aa2cf82600cf0828b39a10c4e521def8f4ac0df8b91e21ac997e65",
    question: "A packed tower treats well water containing hydrogen sulfide. Its inlet concentration, water flow and pH are steady. After the air blower slows, the outlet sulfide concentration rises. What best explains the change?",
    options: [
      "More sulfide entered the tower with the raw water",
      "The water spent less time passing through the tower",
      "A higher pH converted more sulfide to its ionic form",
      "Less air was available per gallon for stripping",
    ],
    explanation: "At the same water flow, less air lowers the air-to-water ratio. Less hydrogen sulfide can transfer to the air, leaving more in the treated water. Neither the incoming load nor the pH increased.",
  }],
  ["exp:wpi-class2-wastewater:2326", {
    source: "2746e3ee90c162db7e897b1dc3879a38c1530d8f2c3fc5f893f6382a22f93672",
    question: "A plant diverts some primary sludge to another facility. Volatile solids fed to the anaerobic digester fall, and daily gas production falls by the same proportion. Which comparison best shows whether gas yield has changed?",
    options: [
      "Gas volume per gallon of digester capacity",
      "Gas volume per pound of volatile solids fed",
      "Gas volume per hour of digester mixing",
      "Gas volume per gallon of plant influent",
    ],
    explanation: "Compare gas production with the organic feed over matching periods. Equal proportional decreases leave gas yield per pound of volatile solids fed unchanged. Daily gas volume alone can fall simply because less material is fed.",
  }],
  ["gap:wpi-class1-water-coll:2601", {
    source: "e2bec8d37933af1020265fcba7bf9d903c73a55e35305a7e461191179930bdb0",
    question: "A pump repair is complete. Every crew member who applied a personal lock is present. Which action follows normal lockout procedures when preparing to return the pump to service?",
    explanation: "Check that guards are in place and everyone is clear. Under normal release procedures, each employee removes their own lock. Notify affected employees before restarting the pump under the site procedure.",
  }],
  // OSHA 29 CFR 1910.146(b), (d), (f), (j) and Appendix B.
  ["us:co-wastewater-treatment:149", {
    source: "4757e38fe74abd72e714b7acc254c3b07fec7659665326ffaf03c0aaec9597a5",
    question: "Under OSHA's general industry permit-space standard, which oxygen range is neither oxygen-deficient nor oxygen-enriched by volume?",
    options: [
      "18.0% through 23.5%",
      "19.5% through 23.5%",
      "19.5% through 25.0%",
      "18.0% through 25.0%",
    ],
    explanation: "OSHA defines oxygen deficiency as below 19.5% and enrichment as above 23.5%. A reading between those limits does not establish safe entry. Flammable and toxic contaminants, physical hazards and all permit conditions still need to be evaluated.",
  }],
  ["gap:wpi-class3-wastewater:2563", {
    source: "dba80565274bd1b743f1ac119629703e94898ec3ad83a7723afbfef4fde52a49",
    question: "A wet well cleaning requires a permit and forced-air ventilation under the utility's entry plan. Which set of preparations is consistent with that plan?",
    explanation: "The plan requires ventilation for this job. The entry supervisor must verify that required tests, controls and rescue arrangements are in place before authorizing entry. Neither a previous permit nor air at the hatch establishes acceptable conditions.",
  }],
  ["exp:wpi-class1-water-coll:2361", {
    source: "fcd0b086ebed16953a9d34358331f5bb272bd392042cdd2432b7b39d1f0e6012",
    question: "Under OSHA's general industry permit-space standard, in what order should a crew test the atmosphere of a sewer manhole?",
    options: [
      "Oxygen, combustible gases and vapors, then toxic contaminants",
      "Oxygen, toxic contaminants, then combustible gases and vapors",
      "Combustible gases and vapors, oxygen, then toxic contaminants",
      "Toxic contaminants, combustible gases and vapors, then oxygen",
    ],
    explanation: "Test oxygen first, then combustible gases and vapors, then toxic contaminants. Low oxygen can cause a catalytic-bead combustible gas sensor to understate the hazard. The crew must evaluate all anticipated contaminants and meet the other entry requirements.",
  }],
  ["gap:wpi-class3-water-coll:2678", {
    source: "c0d6ec27471cf8605947f483ffe041ff2544a3a73c6fb30a50ce4207ed25e69c",
    question: "A permit for pump repair in a wet well specifies continuous ventilation to control an atmospheric hazard. What must the entry supervisor verify before authorizing the work?",
    explanation: "The supervisor verifies that the required tests have been made, the specified controls are in place and rescue services are available. Ventilation is a condition of this permit. A successful visit last month gives no assurance about conditions today.",
  }],
  ["gap:wpi-class1-water:2465", {
    source: "afe1bb7d0b4ed86c50d9c1c78940802c06bfbe33bcdd1d7b249a405a5c93bb8c",
    question: "An empty clearwell is classified as a permit-required confined space. The crew plans a full permit entry for inspection. What preparation is needed before anyone goes inside?",
    explanation: "An empty tank can still contain a hazardous atmosphere. Evaluate the atmosphere from outside, address hazards such as unexpected inflow, and verify all permit conditions before the entry supervisor authorizes entry.",
  }],
  ["us:ia-wastewater-treatment:146", {
    source: "38f02e30db5cb7e4ae1b679969c3fac32655ea662a881f565ddc43d9dc7e1a58",
    question: "A crew will enter a permit-required confined space under the plant's full permit program. Which action is necessary before entry?",
    explanation: "Before authorizing the work, the supervisor verifies atmospheric testing, the specified controls, attendant coverage and rescue arrangements. The entry plan determines whether ventilation is needed for the identified hazards.",
  }],
  ["us:co-water-treatment:171", {
    source: "df7544d37d7af02d468a9df33b5a50b718d5cac1eb5f5d56e04027c83b138d18",
    question: "A crew will enter a permit-required confined space under the plant's full permit program. Which action is necessary before entry?",
    explanation: "The entry supervisor verifies the required tests, controls, attendant coverage and rescue arrangements before authorizing entry. The hazard assessment determines which controls, such as ventilation, are needed for this job.",
  }],
]);

export function reviseNYConcept(key: string, item: GradeItem): GradeItem {
  const edit = revisions.get(key);
  if (!edit) return item;
  const { question, options, correctIndex, explanation } = item;
  if (item.isCalc || digest(JSON.stringify([question, options, correctIndex, explanation])) !== edit.source)
    throw new Error("Stale NY concept revision at " + key);
  return { ...item, question: edit.question, explanation: edit.explanation, options: [...(edit.options ?? options)] };
}
