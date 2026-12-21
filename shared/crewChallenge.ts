// Public, ungraded practice. Never include a course-bank item or a private question ID.
type Pair = readonly [string, string];
type Card = [Pair, Pair, Pair, Pair, Pair, Pair];
type Options = [string, string, string, string];
export type CrewQuestion = {
  id: string;
  options: Options;
  prompt: string;
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
};

const cards: Card[] = [
  [
    ["A pump sounds like it is moving gravel. Its inlet pressure is unusually low. What could explain both observations?", "Une pompe fait un bruit de gravier et la pression à l’entrée est anormalement basse. Quelle en serait la cause possible ?"],
    ["Cavitation", "Cavitation"], ["Motor overload alone", "Surcharge du moteur seule"], ["Higher water hardness", "Hausse de la dureté"], ["A worn discharge gauge alone", "Usure du manomètre de refoulement seule"],
    ["Low pressure near the impeller can let vapour bubbles form. Their collapse in higher pressure makes noise and can pit the impeller.", "À basse pression près de la roue, des bulles de vapeur peuvent se former. Leur implosion à pression plus élevée provoque du bruit et peut endommager la roue."],
  ],
  [
    ["Which part of a centrifugal pump transfers energy from the rotating shaft to the liquid?", "Quelle pièce d’une pompe centrifuge transmet l’énergie de l’arbre au liquide ?"],
    ["Impeller", "La roue"], ["Volute", "La volute"], ["Shaft seal", "Le joint d’arbre"], ["Check valve", "Le clapet antiretour"],
    ["The impeller accelerates the liquid. The casing collects the flow and converts some of its velocity into pressure.", "La roue accélère le liquide. Le corps de pompe recueille le débit et convertit une partie de la vitesse en pression."],
  ],
  [
    ["After a storm, the flow entering a clarifier doubles. The surface area stays constant. What happens to the surface overflow rate?", "Après un orage, le débit d’entrée d’un décanteur double. Sa surface reste constante. Que devient la charge hydraulique superficielle ?"],
    ["It doubles", "Elle double"], ["It falls by half", "Elle diminue de moitié"], ["It stays constant", "Elle reste constante"], ["It quadruples", "Elle quadruple"],
    ["Surface overflow rate is flow divided by plan area. More flow over the same area raises the loading in direct proportion.", "La charge superficielle est le débit divisé par la surface horizontale. Elle est proportionnelle au débit à surface constante."],
  ],
  [
    ["A totalizer reads 3,260 m³ at shift start and 3,740 m³ eight hours later. What is the average flow?", "Le totalisateur indique 3 260 m³ au début du quart et 3 740 m³ huit heures plus tard. Quel est le débit moyen ?"],
    ["60 m³/h", "60 m³/h"], ["480 m³/h", "480 m³/h"], ["40 m³/h", "40 m³/h"], ["75 m³/h", "75 m³/h"],
    ["Subtract the readings to get 480 m³. Divide by eight hours for 60 m³/h.", "La différence des lectures est de 480 m³. Divisez par huit heures pour obtenir 60 m³/h."],
  ],
  [
    ["Which reading describes how cloudy a water sample appears because of light scattered by particles?", "Quelle mesure décrit l’aspect trouble d’un échantillon d’eau dû à la diffusion de la lumière par les particules ?"],
    ["Turbidity", "Turbidité"], ["Conductivity", "Conductivité"], ["Alkalinity", "Alcalinité"], ["Temperature", "Température"],
    ["A nephelometer measures light scattered by suspended particles. Conductivity measures how readily the water carries an electric current.", "Un néphélomètre mesure la lumière diffusée par les particules en suspension. La conductivité mesure la capacité de l’eau à conduire le courant."],
  ],
  [
    ["What does a check valve on a pump discharge line help prevent when the pump stops?", "Que permet d’éviter un clapet antiretour au refoulement d’une pompe quand celle-ci s’arrête ?"],
    ["Reverse flow", "L’inversion du débit"], ["All pressure surges", "Toutes les surpressions"], ["Motor overheating", "La surchauffe du moteur"], ["Air entry at the suction seal", "L’entrée d’air au joint d’aspiration"],
    ["A check valve closes against reverse flow. It does not replace a surge analysis or provide a safe isolation point for maintenance.", "Le clapet se ferme si le débit s’inverse. Il ne remplace ni une analyse des surpressions ni une isolation sécuritaire pour l’entretien."],
  ],
  [
    ["A screen has an increasing difference in upstream and downstream water levels at steady flow. What does this suggest?", "À débit constant, l’écart entre les niveaux d’eau en amont et en aval d’une grille augmente. Que peut-on soupçonner ?"],
    ["Debris is blocking openings", "Des débris obstruent les ouvertures"], ["The openings are getting larger", "Les ouvertures s’agrandissent"], ["The flow has stopped", "Le débit est nul"], ["The screen is removing dissolved salts", "La grille élimine les sels dissous"],
    ["Blocked openings restrict flow. Additional head is needed to move the same volume through the remaining open area.", "Une obstruction réduit la section libre. Il faut une charge supplémentaire pour conserver le même débit."],
  ],
  [
    ["What is the main purpose of a grit chamber at a wastewater plant?", "Quel est le rôle principal d’un dessableur dans une station d’épuration ?"],
    ["Settle heavy mineral particles", "Faire décanter les particules minérales lourdes"], ["Remove dissolved salts", "Éliminer les sels dissous"], ["Increase distribution pressure", "Augmenter la pression de distribution"], ["Measure final effluent flow", "Mesurer le débit de l’effluent final"],
    ["Grit chambers separate dense sand and gravel to limit abrasion and deposits in downstream equipment.", "Les dessableurs séparent les grains de sable et de gravier denses pour limiter l’abrasion et les dépôts dans les équipements en aval."],
  ],
  [
    ["Two parallel filters divide a flow of 120 m³/h equally. Each has an area of 15 m². What is the filtration rate through each filter?", "Deux filtres en parallèle se partagent également un débit de 120 m³/h. Chacun a une surface de 15 m². Quelle est la vitesse de filtration de chaque filtre ?"],
    ["4 m/h", "4 m/h"], ["8 m/h", "8 m/h"], ["2 m/h", "2 m/h"], ["16 m/h", "16 m/h"],
    ["Each filter receives 60 m³/h. Divide by its 15 m² surface to get 4 m/h.", "Chaque filtre reçoit 60 m³/h. Divisez par sa surface de 15 m² pour obtenir 4 m/h."],
  ],
  [
    ["Which instrument would you use to verify pressure in a distribution main?", "Quel instrument utiliseriez-vous pour vérifier la pression dans une conduite de distribution ?"],
    ["Pressure gauge", "Un manomètre"], ["Turbidimeter", "Un turbidimètre"], ["Flow totalizer", "Un totalisateur de débit"], ["Level switch", "Un interrupteur de niveau"],
    ["A gauge measures pressure at the point of connection. A totalizer records accumulated volume.", "Le manomètre mesure la pression au point de raccordement. Le totalisateur enregistre le volume cumulé."],
  ],
  [
    ["A rectangular tank is 8 m long and 5 m wide. Water depth is 2.5 m. How much water does it contain?", "Une cuve rectangulaire mesure 8 m sur 5 m. L’eau a une profondeur de 2,5 m. Quel est le volume d’eau ?"],
    ["100 m³", "100 m³"], ["40 m³", "40 m³"], ["80 m³", "80 m³"], ["200 m³", "200 m³"],
    ["Multiply the base area of 40 m² by the water depth of 2.5 m. Use the actual water depth, even if the tank walls are higher.", "Multipliez la surface de base de 40 m² par la profondeur d’eau de 2,5 m. Utilisez la hauteur d’eau réelle, même si les parois sont plus hautes."],
  ],
  [
    ["At steady flow, what happens to average velocity when a full pipe's diameter doubles?", "À débit constant, que devient la vitesse moyenne si le diamètre d’une conduite pleine double ?"],
    ["It falls to one quarter", "Elle est divisée par quatre"], ["It falls to one half", "Elle est divisée par deux"], ["It doubles", "Elle double"], ["It stays constant", "Elle reste constante"],
    ["Area varies with diameter squared. Four times the area carries the same flow at one quarter of the speed.", "La section varie selon le carré du diamètre. Quand la section quadruple à débit constant, la vitesse est divisée par quatre."],
  ],
  [
    ["Which device tells a lift station controller that water has reached a particular height?", "Quel dispositif signale à la commande d’un poste de relevage que l’eau a atteint une hauteur donnée ?"],
    ["Float switch", "Un interrupteur à flotteur"], ["Pressure relief valve", "Une soupape de décharge"], ["Pump coupling", "Un accouplement de pompe"], ["Pipe support", "Un support de tuyau"],
    ["A float moves with liquid level and operates a switch. A controller can use that signal to start or stop equipment.", "Le flotteur suit le niveau du liquide et actionne un interrupteur. La commande peut utiliser ce signal pour démarrer ou arrêter l’équipement."],
  ],
  [
    ["What is the theoretical detention time for a 90 m³ tank receiving 30 m³/h?", "Quel est le temps de séjour théorique dans une cuve de 90 m³ alimentée à raison de 30 m³/h ?"],
    ["3 h", "3 h"], ["30 min", "30 min"], ["90 min", "90 min"], ["6 h", "6 h"],
    ["Volume divided by flow is 90 ÷ 30 = 3 hours. Actual travel times can vary because of mixing and short-circuiting.", "Le volume divisé par le débit donne 90 ÷ 30 = 3 heures. Le mélange et les courts-circuits hydrauliques peuvent modifier le temps de séjour réel."],
  ],
];


function calculations(week: number): Card[] {
  const option = (n: number, unit: string): Pair => [n+" "+unit, n+" "+unit];
  const flow = 80 + week % 17 * 5;
  const minutes = 12 + week % 11;
  const width = 3 + week % 6;
  const length = 9 + week % 7;
  const volume = width * length * 2;
  const average = 300 + week % 13 * 10;
  const hours = 4 + week % 9;
  return [
    [
      [`A pump delivers ${flow} gallons per minute for ${minutes} minutes. How much water does it move?`, `Une pompe débite ${flow} gallons par minute pendant ${minutes} minutes. Quel volume d’eau a-t-elle déplacé ?`],
      option(flow*minutes, "gal"), option(flow*60, "gal"), option(flow*(minutes+1), "gal"), option(flow*minutes/2, "gal"),
      [`Multiply rate by time. ${flow} gal/min × ${minutes} min = ${flow*minutes} gal.`, `Multipliez le débit par la durée. ${flow} gal/min × ${minutes} min = ${flow*minutes} gal.`],
    ],
    [
      [`The water level in a rectangular ${length} m by ${width} m tank drops by 2 m. No water enters. How much left the tank?`, `Le niveau d’eau d’un réservoir rectangulaire de ${length} m sur ${width} m baisse de 2 m, sans apport d’eau. Quel volume est sorti ?`],
      option(volume, "m³"), option(volume/2, "m³"), option(volume*2, "m³"), option(volume*3, "m³"),
      [`The volume removed is base area times level change. ${length} × ${width} × 2 = ${volume} m³.`, `Le volume soutiré est la surface de base multipliée par la baisse du niveau. ${length} × ${width} × 2 = ${volume} m³.`],
    ],
    [
      [`A flow meter records ${hours*average} m³ over ${hours} hours. What was the average hourly flow?`, `Un débitmètre enregistre ${hours*average} m³ sur ${hours} heures. Quel était le débit horaire moyen ?`],
      option(average, "m³/h"), option(average*2, "m³/h"), option(average/2, "m³/h"), option(average+60, "m³/h"),
      [`Divide total volume by elapsed time. ${hours*average} m³ ÷ ${hours} h = ${average} m³/h.`, `Divisez le volume total par la durée. ${hours*average} m³ ÷ ${hours} h = ${average} m³/h.`],
    ],
  ];
}

export function getCrewChallenge(now = new Date(), fr = false): CrewQuestion[] {
  // Every shift uses the same Monday boundary. Alternate the two halves of
  // the deck and change the three calculation scenarios every week.
  const week = Math.floor((now.getTime() + 3 * 86400000) / 604800000);
  const lang = fr ? 1 : 0;
  const deck = [...cards, ...calculations(week)];
  const pair = Math.floor(week / 2);
  const half = (week % 2) * 7;
  const indices = Array.from({length: 7}, (_, i) => (pair*3 + (i+half)*5) % cards.length);
  indices.splice(2, 0, cards.length);
  indices.splice(5, 0, cards.length+1);
  indices.splice(8, 0, cards.length+2);
  return indices.map((index, i) => {
    const [prompt, answer, b, c, d, explanation] = deck[index];
    const options: Options = [answer[lang], b[lang], c[lang], d[lang]];
    const correctIndex = ((week + [0,3,1,2,1,0,2,3,0,2][i]) % 4) as CrewQuestion["correctIndex"];
    [options[0], options[correctIndex]] = [options[correctIndex], options[0]];
    return { id: `crew-v1-${week}-${index}`, prompt: prompt[lang], options, correctIndex, explanation: explanation[lang] };
  });
}
