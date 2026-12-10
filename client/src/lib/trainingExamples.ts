export type TrainingExample = {
  id: string;
  title: string;
  location: string;
  durationLabel: string;
  description: string;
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
    videoSrc: "/manus-storage/public/Echelon_RC_Harris_Water_Treatment_20261210_a479c1e8.mp4",
    posterSrc: "/manus-storage/public/rc-harris-water-treatment_2f2a40a8.jpg",
    captionsSrc: "/manus-storage/public/rc-harris-water-treatment_d322c31d.vtt",
  },
  {
    id: "peel-water-treatment",
    title: "Arthur P. Kennedy Water Treatment Plant",
    location: "Peel Region, Ontario",
    durationLabel: "3:17",
    description: "Trace three treatment routes with equipment cutaways, moving flow and narration explaining each stage.",
    videoSrc: "/manus-storage/public/Echelon_Peel_Water_Treatment_Astra_Max_56c06889.mp4",
    posterSrc: "/manus-storage/public/peel-water-treatment_a87c2fde.jpg",
    captionsSrc: "/manus-storage/public/peel-water-treatment_d530f8e3.vtt",
  },
  {
    id: "dewatering-centrifuge",
    title: "Dewatering centrifuge",
    location: "Equipment training",
    durationLabel: "3:56",
    description: "Look inside a generic dewatering centrifuge. Follow the feed, rotating bowl and scroll to understand solids separation and discharge.",
    videoSrc: "/manus-storage/public/Echelon_Dewatering_Centrifuge_Astra_Max_0a5cdb03.mp4",
    posterSrc: "/manus-storage/public/dewatering-centrifuge_50de944d.jpg",
    captionsSrc: "/manus-storage/public/dewatering-centrifuge_3775b753.vtt",
  },
];
