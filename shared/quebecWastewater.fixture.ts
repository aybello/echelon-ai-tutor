// Test data only. The published practice blueprints supply the taxonomy.
// All row numbers, prompts, choices, steps and notes below are synthetic.
import ow1 from "../content/qc-banks/ow1/practice-profiles.json" with { type: "json" };
import ow2 from "../content/qc-banks/ow2/practice-profiles.json" with { type: "json" };

const common = { stream: "wastewater-treatment", locale: "fr-CA", count: 250, calcCount: 50 };
export const fixtureConfig = {
  "qc-ow1": {
    ...common, id: "ow1", certificate: "OW-1", bankKey: "qc-ow1-station-mecanisee",
    label: "Traitement des eaux usées par station mécanisée (OW-1)",
    blueprint: ow1, sizes: [60, 50, 140], offset: 9000,
  },
  "qc-ow2": {
    ...common, id: "ow2", certificate: "OW-2", bankKey: "qc-ow2-etang-aere",
    label: "Traitement des eaux usées par étang aéré (OW-2)",
    blueprint: ow2, sizes: [31, 31, 100, 88], offset: 10000,
  },
} as const;

export function syntheticWastewaterPool(key: keyof typeof fixtureConfig) {
  const { blueprint, bankKey, sizes, offset } = fixtureConfig[key];
  let serial = 0;
  return blueprint.domains.flatMap((domain, i) => {
    // Include every direct module and every topic of the split module.
    const buckets = domain.modules.map(module => ({ module, topics: ["Sujet fictif"] }));
    if ("topics" in domain && domain.topics) {
      for (const [module, topics] of Object.entries(domain.topics)) buckets.push({ module, topics });
    }
    return Array.from({ length: sizes[i] }, (_, j) => {
      const { module, topics } = buckets[j % buckets.length];
      const topic = topics[Math.floor(j / buckets.length) % topics.length];
      const questionNum = offset + ++serial;
      const isCalc = serial % 5 === 0;
      const correctIndex = serial % 4;
      const options = ["Alpha", "Bravo", "Charlie", "Delta"];
      return {
        questionNum, bankKey, module, topic, question: `Exercice fictif ${questionNum}`, difficulty: "medium",
        options, correctIndex, correctAnswer: options[correctIndex], explanation: "Explication fictive.",
        isCalc: isCalc ? "yes" : "no", steps: isCalc ? JSON.stringify([{ l: "Étape fictive", c: "1 + 1 = 2" }]) : null,
      };
    });
  });
}
