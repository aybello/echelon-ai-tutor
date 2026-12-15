export type TrainingExample = {
  id: string;
  title: string;
  location: string;
  durationLabel: string;
  description: string;
  /** French description; the video narration itself is in English. */
  descriptionFr: string;
  videoSrc: string;
  posterSrc: string;
  captionsSrc: string;
};

/** Finished Echelon educational productions. These are not commissioned municipal projects. */
export const TRAINING_EXAMPLES: readonly TrainingExample[] = [
  {
    id: "rc-harris",
    title: "R.C. Harris Water Treatment Plant",
    location: "Toronto, Ontario",
    durationLabel: "3:15",
    description: "From the Art Deco exterior to filtration and high-lift pumping. Follow the drinking-water treatment journey through ten narrated 3D scenes.",
    descriptionFr: "De l'extérieur Art déco jusqu'à la filtration et au pompage haute pression. Suivez le parcours du traitement de l'eau potable en dix scènes 3D commentées.",
    videoSrc: "/manus-storage/public/Echelon_RC_Harris_Water_Treatment_20261210_a479c1e8.mp4",
    posterSrc: "/manus-storage/public/rc-harris-water-treatment_2f2a40a8.jpg",
    captionsSrc: "/manus-storage/public/rc-harris-water-treatment_d322c31d.vtt",
  },
  {
    id: "peel-water-treatment",
    title: "Arthur P. Kennedy Water Treatment Plant",
    location: "Peel Region, Ontario",
    durationLabel: "3:17",
    description: "Trace three parallel routes through drinking-water treatment with narrated equipment cutaways.",
    descriptionFr: "Suivez trois filières parallèles de traitement de l'eau potable, avec des vues en coupe commentées de l'équipement.",
    videoSrc: "/manus-storage/public/Echelon_Peel_Drinking_Water_cea3ba09.mp4",
    posterSrc: "/manus-storage/public/peel-drinking-water_d33b4eb2.jpg",
    captionsSrc: "/manus-storage/public/peel-drinking-water_c40ccb80.vtt",
  },
  {
    id: "peel-wastewater-treatment",
    title: "Peel Region Wastewater Treatment",
    location: "Peel Region, Ontario",
    durationLabel: "2:58",
    description: "Follow the water, solids and energy flows through wastewater treatment. The illustrative layout does not depict a single installed plant.",
    descriptionFr: "Suivez les flux d'eau, de solides et d'énergie dans le traitement des eaux usées. L'aménagement illustratif ne représente pas une installation réelle précise.",
    videoSrc: "/manus-storage/public/Echelon_Peel_Wastewater_dbedb2fe.mp4",
    posterSrc: "/manus-storage/public/peel-wastewater_0b07976f.jpg",
    captionsSrc: "/manus-storage/public/peel-wastewater_dd1a29e3.vtt",
  },
  {
    id: "dewatering-centrifuge",
    title: "Dewatering centrifuge",
    location: "Equipment training",
    durationLabel: "3:56",
    description: "Look inside a generic dewatering centrifuge. Follow the feed, rotating bowl and scroll to understand solids separation and discharge.",
    descriptionFr: "Regardez l'intérieur d'une centrifugeuse de déshydratation générique. Suivez l'alimentation, le bol rotatif et la vis pour comprendre la séparation et l'évacuation des solides.",
    videoSrc: "/manus-storage/public/Echelon_Dewatering_Centrifuge_274aef34.mp4",
    posterSrc: "/manus-storage/public/dewatering-centrifuge_50de944d.jpg",
    captionsSrc: "/manus-storage/public/dewatering-centrifuge_3775b753.vtt",
  },
];
