// Public, self-contained practice. All calculations are illustrative. No
// licence rules, regulatory thresholds or customer data are downloaded.
import { examples } from "../components/GuidedCalculation";
import { revisionConcepts } from "@shared/revisionConcepts";

type Text = [string, string];
type Item = { label: Text; prompt: Text; options: Text[]; key: number; explanation: Text; calculation: boolean };
type Pack = { id: string; title: Text; questions: Item[] };

function math(label: Text, prompt: Text, values: number[], unit: string, answer: number, explanation: Text): Item {
  return { label, prompt, options: values.map(n => [n.toLocaleString("en-CA") + " " + unit, n.toLocaleString("fr-CA") + " " + unit]), key: values.indexOf(answer), explanation, calculation: true };
}
function concept(label: Text, prompt: Text, options: [Text, Text, Text, Text], key: number, explanation: Text): Item {
  return { label, prompt, options, key, explanation, calculation: false };
}
const choices = {
  overflow: [60, 20, 8, 120], weir: [300, 60, 30, 120], detention: [6, 0.17, 250, 15],
  removal: [15, 70, 85, 95], velocity: [0.5, 0.15, 2, 3], chlorine: [2, 3, 4, 1],
  filtration: [10, 5, 20, 40], svi: [10, 0.1, 90, 100],
};
export const packs: Pack[] = [
  { id: "basics", title: ["Process math", "Calculs de procédés"], questions: revisionConcepts.map(skill => {
    const q = examples[skill.id];
    return math([skill.en, skill.fr], q.prompt, choices[skill.id], q.unit, q.result,
      [q.hint[0] + "\n" + q.equation + " " + q.unit, q.hint[1] + "\n" + q.equation.replaceAll(".", ",") + " " + q.unit]);
  }) },
  { id: "field", title: ["Field math", "Calculs sur le terrain"], questions: [
    math(["Storage", "Stockage"], ["The level in a rectangular 12 m by 5 m tank rises by 0.4 m. What volume was added?", "Le niveau monte de 0,4 m dans un réservoir rectangulaire de 12 m sur 5 m. Quel volume a été ajouté?"],
      [15, 60, 24, 150], "m³", 12 * 5 * 0.4, ["Multiply the floor area by the rise in level. 12 × 5 × 0.4 = 24 m³.", "Multipliez la surface au sol par la hausse du niveau. 12 × 5 × 0,4 = 24 m³."]),
    math(["Pump run time", "Durée de pompage"], ["A pump delivers 250 US gal/min for 18 minutes. What volume does it deliver?", "Une pompe fournit 250 gallons US par minute pendant 18 minutes. Quel volume fournit-elle?"],
      [4500, 250, 2250, 15000], "US gal", 250 * 18, ["Volume equals flow multiplied by time. 250 × 18 = 4,500 US gal.", "Le volume correspond au débit multiplié par le temps. 250 × 18 = 4 500 gallons US."]),
    math(["Detention", "Temps de séjour"], ["A tank holds 0.25 million US gallons. Flow is 1 million US gallons per day. Find the theoretical detention time in hours.", "Un réservoir contient 0,25 million de gallons US. Le débit est de 1 million de gallons US par jour. Calculez le temps de séjour théorique en heures."],
      [0.25, 4, 24, 6], "h", 0.25 * 24, ["Divide volume by daily flow, then convert days to hours. 0.25 × 24 = 6 h.", "Divisez le volume par le débit journalier, puis convertissez les jours en heures. 0,25 × 24 = 6 h."]),
    math(["Mass per day", "Masse par jour"], ["A flow of 4 ML/d carries 3 mg/L of a substance. What mass passes per day?", "Un débit de 4 ML/j transporte 3 mg/L d’une substance. Quelle masse passe par jour?"],
      [1.33, 12, 120, 12000], "kg/d", 4 * 3, ["Each ML contains a million litres and each kg a million milligrams. 4 × 3 = 12 kg/d.", "Un ML contient un million de litres et un kg un million de milligrammes. 4 × 3 = 12 kg/j."]),
    math(["Pressure", "Pression"], ["A gauge is 10 m below a still water surface open to air. Use 9.81 kPa per metre. Find the gauge pressure.", "Un manomètre se trouve à 10 m sous la surface d’une eau calme à l’air libre. Utilisez 9,81 kPa par mètre. Quelle pression relative indique-t-il?"],
      [98.1, 9.81, 19.81, 981], "kPa", Number((10 * 9.81).toFixed(1)), ["Multiply the water depth by 9.81 kPa/m. 10 × 9.81 = 98.1 kPa.", "Multipliez la profondeur par 9,81 kPa/m. 10 × 9,81 = 98,1 kPa."]),
    math(["Wet well", "Puits de pompage"], ["A wet well receives 15 L/s while a pump removes 25 L/s. How long does a 6,000 L drawdown take?", "Un puits reçoit 15 L/s et une pompe retire 25 L/s. Combien de minutes faut-il pour réduire le volume de 6 000 L?"],
      [4, 6, 10, 60], "min", 6000 / (25 - 15) / 60, ["Net removal is 10 L/s. 6,000 ÷ 10 = 600 seconds, or 10 minutes.", "Le débit net retiré est de 10 L/s. 6 000 ÷ 10 = 600 secondes, soit 10 minutes."]),
    math(["Clarification", "Clarification"], ["A clarifier with a surface area of 1,500 ft² receives 750,000 US gal/day. Find the surface overflow rate.", "Un décanteur de 1 500 pi² reçoit 750 000 gallons US par jour. Calculez la charge hydraulique superficielle."],
      [50, 500, 750, 5000], "US gal/(ft²·d)", 750000 / 1500, ["Daily flow divided by surface area gives 750,000 ÷ 1,500 = 500 US gal per square foot per day.", "Le débit journalier divisé par la surface donne 750 000 ÷ 1 500 = 500 gallons US par pied carré par jour."]),
    math(["Flow conversion", "Conversion de débit"], ["A line carries 25 L/s continuously. What volume passes in one hour?", "Une conduite transporte 25 L/s en continu. Quel volume passe en une heure?"],
      [1.5, 25, 900, 90], "m³", 25 * 3600 / 1000, ["There are 3,600 seconds per hour. 25 × 3,600 ÷ 1,000 = 90 m³.", "Une heure compte 3 600 secondes. 25 × 3 600 ÷ 1 000 = 90 m³."]),
  ] },
  { id: "drinking", title: ["Drinking water", "Eau potable"], questions: [
    concept(["Clarification", "Clarification"], ["What is the main purpose of coagulation before flocculation?", "Quel est le rôle principal de la coagulation avant la floculation?"],
      [["Remove all dissolved salts", "Éliminer tous les sels dissous"], ["Destabilize suspended particles", "Déstabiliser les particules en suspension"], ["Raise pipe pressure", "Augmenter la pression en conduite"], ["Measure flow", "Mesurer le débit"]], 1,
      ["Reducing repulsion between particles helps them form larger flocs during gentle mixing.", "Réduire la répulsion entre les particules favorise la formation de flocs plus gros pendant le brassage lent."]),
    concept(["Filtration", "Filtration"], ["At constant flow, what usually increases as a granular filter collects particles?", "À débit constant, quelle grandeur augmente généralement quand un filtre granulaire retient des particules?"],
      [["Tank volume", "Volume du réservoir"], ["Pipe diameter", "Diamètre de la conduite"], ["Filter head loss", "Perte de charge du filtre"], ["Filter surface area", "Surface du filtre"]], 2,
      ["Accumulated solids restrict the flow paths, increasing resistance across the media.", "Les solides accumulés réduisent les passages et augmentent la résistance du milieu filtrant."]),
    concept(["Sampling", "Échantillonnage"], ["Why might a sterile microbiology bottle contain sodium thiosulfate when sampling chlorinated water?", "Pourquoi un flacon stérile de microbiologie peut-il contenir du thiosulfate de sodium pour une eau chlorée?"],
      [["Neutralize residual chlorine", "Neutraliser le chlore résiduel"], ["Raise turbidity", "Augmenter la turbidité"], ["Add indicator bacteria", "Ajouter des bactéries indicatrices"], ["Measure hardness", "Mesurer la dureté"]], 0,
      ["Neutralizing the residual prevents continued disinfection during transport from distorting the sample result.", "La neutralisation empêche que la désinfection continue pendant le transport et fausse le résultat."]),
    concept(["Distribution", "Distribution"], ["Which condition can cause backsiphonage at a submerged hose outlet?", "Quelle condition peut causer un siphonnage inverse si le bout d’un tuyau est immergé?"],
      [["Higher source pressure", "Hausse de pression à la source"], ["A larger reservoir", "Réservoir plus grand"], ["Warmer supply water", "Eau d’alimentation plus chaude"], ["Negative supply pressure", "Pression négative du réseau"]], 3,
      ["A drop below atmospheric pressure can draw liquid into a connected supply line.", "Une pression inférieure à la pression atmosphérique peut aspirer le liquide dans la conduite."]),
    concept(["Disinfection", "Désinfection"], ["Which process inactivates microorganisms without providing a disinfectant residual in the network?", "Quel procédé inactive les microorganismes sans laisser de désinfectant résiduel dans le réseau?"],
      [["Chloramination", "Chloramination"], ["Ultraviolet light", "Rayonnement ultraviolet"], ["Free chlorination", "Chloration libre"], ["Screening", "Dégrillage"]], 1,
      ["UV delivers energy in the reactor. It leaves no persistent disinfectant downstream.", "Le rayonnement UV fournit de l’énergie dans le réacteur et ne laisse aucun désinfectant persistant en aval."]),
    concept(["Instrumentation", "Instrumentation"], ["What does a nephelometric turbidity meter detect?", "Que détecte un turbidimètre néphélométrique?"],
      [["Scattered light", "Lumière diffusée"], ["Chlorine mass", "Masse de chlore"], ["Water pressure", "Pression de l’eau"], ["Microbial species", "Espèces microbiennes"]], 0,
      ["Particles scatter light. The instrument measures that signal, not a direct microbial count.", "Les particules diffusent la lumière. L’appareil mesure ce signal sans dénombrer les microbes."]),
    concept(["Storage", "Stockage"], ["What can a poorly mixed dead zone increase inside a storage tank?", "Que peut augmenter une zone morte mal brassée dans un réservoir?"],
      [["Flow through every outlet", "Débit à chaque sortie"], ["Available pumping head", "Hauteur de pompage disponible"], ["Water age", "Âge de l’eau"], ["Pipe wall thickness", "Épaisseur de la conduite"]], 2,
      ["Slow exchange keeps water in the tank longer and can contribute to disinfectant decay.", "Un faible renouvellement prolonge le séjour de l’eau et peut contribuer à la baisse du désinfectant résiduel."]),
    concept(["Pumps", "Pompes"], ["What happens at the start of pump cavitation?", "Que se passe-t-il au début de la cavitation d’une pompe?"],
      [["Flow becomes perfectly steady", "Le débit se stabilise parfaitement"], ["Water freezes", "L’eau gèle"], ["The motor reverses", "Le moteur s’inverse"], ["Vapour bubbles form at low pressure", "Des bulles de vapeur se forment à basse pression"]], 3,
      ["Local pressure falls to the liquid’s vapour pressure. Bubbles can collapse in higher-pressure regions and damage the impeller.", "La pression locale atteint la pression de vapeur du liquide. Les bulles peuvent imploser à plus haute pression et endommager la roue."]),
  ] },
  { id: "wastewater", title: ["Wastewater", "Eaux usées"], questions: [
    concept(["Headworks", "Prétraitement"], ["Which unit primarily removes heavy mineral particles such as sand?", "Quelle unité élimine surtout les particules minérales lourdes comme le sable?"],
      [["Aeration basin", "Bassin d’aération"], ["UV reactor", "Réacteur UV"], ["Grit chamber", "Dessableur"], ["Sludge digester", "Digesteur de boues"]], 2,
      ["Grit removal targets dense inorganic particles that can abrade pumps and accumulate in tanks.", "Le dessablage cible les particules minérales denses qui usent les pompes et s’accumulent dans les bassins."]),
    concept(["Primary treatment", "Traitement primaire"], ["What is the main separation mechanism for settleable solids in a primary clarifier?", "Quel mécanisme sépare les matières décantables dans un décanteur primaire?"],
      [["Gravity settling", "Décantation gravitaire"], ["Osmosis", "Osmose"], ["Evaporation", "Évaporation"], ["Nitrification", "Nitrification"]], 0,
      ["Dense particles settle under gravity, while floatable material can be skimmed from the surface.", "Les particules denses se déposent par gravité et les matières flottantes peuvent être écumées."]),
    concept(["Activated sludge", "Boues activées"], ["Why return settled activated sludge to the aeration basin?", "Pourquoi renvoyer les boues activées décantées au bassin d’aération?"],
      [["Measure rainfall", "Mesurer la pluie"], ["Remove all nitrate", "Éliminer tout le nitrate"], ["Increase grit loading", "Accroître la charge de sable"], ["Maintain active biomass", "Maintenir la biomasse active"]], 3,
      ["The return stream recycles microorganisms separated in the secondary clarifier.", "La recirculation ramène les microorganismes séparés dans le décanteur secondaire."]),
    concept(["Nitrogen", "Azote"], ["Which conversion occurs during complete nitrification?", "Quelle conversion se produit lors de la nitrification complète?"],
      [["Nitrate to nitrogen gas", "Nitrate en azote gazeux"], ["Ammonium to nitrate", "Ammonium en nitrate"], ["Phosphate to ammonia", "Phosphate en ammoniac"], ["Methane to oxygen", "Méthane en oxygène"]], 1,
      ["Aerobic microorganisms oxidize ammonium first to nitrite and then to nitrate.", "Les microorganismes aérobies oxydent l’ammonium en nitrite puis en nitrate."]),
    concept(["Solids control", "Gestion des solides"], ["At a fixed solids inventory, what does increasing daily solids wasting do to solids retention time?", "À masse de solides constante, quel est l’effet d’une hausse de la purge journalière sur l’âge des boues?"],
      [["Shortens it", "Il diminue"], ["Doubles it", "Il double"], ["Leaves it unchanged", "Il ne change pas"], ["Makes it infinite", "Il devient infini"]], 0,
      ["Solids retention time is the inventory divided by daily solids losses. Greater losses reduce the ratio.", "L’âge des boues correspond à la masse présente divisée par les pertes journalières. Une hausse des pertes réduit ce rapport."]),
    concept(["Digestion", "Digestion"], ["Which component gives anaerobic digester gas most of its fuel value?", "Quel composant donne au biogaz d’un digesteur anaérobie l’essentiel de son pouvoir calorifique?"],
      [["Nitrogen", "Azote"], ["Water vapour", "Vapeur d’eau"], ["Carbon dioxide", "Dioxyde de carbone"], ["Methane", "Méthane"]], 3,
      ["Methane is combustible. Carbon dioxide dilutes the fuel value of the gas mixture.", "Le méthane est combustible. Le dioxyde de carbone réduit le pouvoir calorifique du mélange."]),
    concept(["Collection", "Collecte"], ["Rainwater entering a sanitary sewer directly through an open manhole is an example of what?", "Comment appelle-t-on l’entrée directe d’eau de pluie dans un égout sanitaire par un regard ouvert?"],
      [["Groundwater infiltration", "Infiltration d’eau souterraine"], ["Direct inflow", "Captage direct"], ["Return sludge", "Recirculation des boues"], ["Evaporation", "Évaporation"]], 1,
      ["Inflow reaches the system through direct openings or connections. Infiltration seeps in through defects.", "Le captage se fait par des ouvertures ou raccordements directs. L’infiltration traverse les défauts de l’ouvrage."]),
    concept(["Monitoring", "Suivi"], ["What does a five-day biochemical oxygen demand test estimate?", "Que mesure la demande biochimique en oxygène sur cinq jours?"],
      [["Total phosphorus", "Phosphore total"], ["Peak sewer flow", "Débit de pointe du réseau"], ["Oxygen consumed by biological activity", "Oxygène consommé par l’activité biologique"], ["All dissolved solids", "Tous les solides dissous"]], 2,
      ["BOD₅ estimates the oxygen used during biological oxidation under specified incubation conditions.", "La DBO₅ estime l’oxygène utilisé lors de l’oxydation biologique dans des conditions d’incubation définies."]),
  ] },
];
