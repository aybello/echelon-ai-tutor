import { useState } from "react";
import { getCeuCourseByKey } from "@shared/ceuCourses";
import { useT } from "@/lib/siteLanguage";
import water from "./covers/water-treatment-concepts.webp";
import wastewater from "./covers/wastewater-treatment-concepts.webp";
import thickening from "./covers/sludge-thickening.webp";
import digestion from "./covers/sludge-digestion.webp";
import dewatering from "./covers/sludge-dewatering.webp";
import pumping from "./covers/lift-stations.webp";
import filtration from "./covers/effluent-filtration.webp";
import membranes from "./covers/reverse-osmosis.webp";
import softening from "./covers/lime-softening.webp";
import fluoride from "./covers/fluoride.webp";
import chloramines from "./covers/chloramines.webp";

// Keep operators and instruments in frame in the wide catalogue cards.
const managedCardFocus: Record<string, number> = {
  "ceu-basic-safety": 27,
  "ceu-basic-hydraulics": 10,
  "ceu-basic-instrumentation": 77,
  "ceu-chlorination-principles": 68,
  "ceu-coagulation-filtration": 22,
  "ceu-collection-wet-weather": 10,
  "ceu-distribution-water-quality": 21,
  "ceu-drinking-water-compliance": 31,
  "ceu-sampling-data-quality": 17,
  "ceu-supervisor-essentials": 36,
  "ceu-water-distribution-overview": 85,
  "ceu-wastewater-treatment-process-control": 32,
};

// Academy artwork ships with the UI. Keep the original managed artwork as
// a fallback without changing the versioned course and lesson media.
const photos: Record<
  string,
  { src: string; en: string; fr: string; focus: number; width?: number }
> = {
  "ceu-water-treatment-concepts": {
    src: water,
    focus: 6,
    width: 1016,
    en: "Settling basins and a water tower at a drinking water plant",
    fr: "Bassins de décantation et château d’eau dans une usine d’eau potable",
  },
  "ceu-wastewater-treatment-concepts": {
    src: wastewater,
    focus: 21,
    width: 1016,
    en: "An operator inspecting an aeration basin",
    fr: "Un opérateur inspecte un bassin d’aération",
  },
  "ceu-sludge-thickening": {
    src: thickening,
    focus: 20,
    en: "A bridge over the central feedwell of a gravity thickener",
    fr: "Passerelle au-dessus du puits central d’un épaississeur gravitaire",
  },
  "ceu-sludge-digestion": {
    src: digestion,
    focus: 11,
    en: "Domed anaerobic digesters at a wastewater plant",
    fr: "Digesteurs anaérobies à dôme dans une station d’épuration",
  },
  "ceu-sludge-dewatering": {
    src: dewatering,
    focus: 54,
    en: "Dewatered sludge cake leaving a belt filter press",
    fr: "Gâteau de boues déshydratées à la sortie d’un filtre à bandes",
  },
  "ceu-lift-stations": {
    src: pumping,
    focus: 52,
    en: "Pumps and discharge pipes in a wastewater lift station",
    fr: "Pompes et conduites de refoulement dans un poste de relevage",
  },
  "ceu-effluent-filtration": {
    src: filtration,
    focus: 55,
    width: 1016,
    en: "Cloth filter discs partly submerged in treated effluent",
    fr: "Disques filtrants en tissu partiellement immergés dans l’effluent traité",
  },
  "ceu-reverse-osmosis": {
    src: membranes,
    focus: 51,
    en: "Rows of pressure vessels holding reverse osmosis membranes",
    fr: "Rangées de tubes de pression contenant des membranes d’osmose inverse",
  },
  "ceu-lime-softening": {
    src: softening,
    focus: 44,
    en: "A circular softening clarifier beside lime storage silos",
    fr: "Clarificateur circulaire près des silos de stockage de chaux",
  },
  "ceu-fluoride": {
    src: fluoride,
    focus: 55,
    en: "A fluoride electrode in a drinking water sample",
    fr: "Électrode à fluorure dans un échantillon d’eau potable",
  },
  "ceu-chloramines": {
    src: chloramines,
    focus: 19,
    en: "An operator examining a pink residual chlorine test sample",
    fr: "Une opératrice examine la teinte rose d’un test de chlore résiduel",
  },
};

export function CourseCover({
  courseKey,
  variant,
}: {
  courseKey: string;
  variant: "card" | "overview" | "scenario";
}) {
  const t = useT();
  const [failed, setFailed] = useState<string>();
  const original = getCeuCourseByKey(courseKey)?.cover;
  const photo = failed === courseKey ? undefined : photos[courseKey];
  const src = photo?.src ?? original?.src;
  if (!src) return null;
  const alt = photo ? t(photo.en, photo.fr) : original?.alt;
  const focus =
    photo?.focus ??
    (variant === "card" ? managedCardFocus[courseKey] : undefined);
  return (
    <img
      className={
        variant === "card"
          ? "ceu-course-cover"
          : variant === "overview"
            ? "ceu-overview-cover"
            : undefined
      }
      src={src}
      alt={variant === "scenario" ? "" : alt}
      width={photo ? (photo.width ?? 762) : 1600}
      height={photo ? 508 : 1067}
      style={focus == null ? undefined : { objectPosition: `50% ${focus}%` }}
      loading={variant === "card" ? "lazy" : "eager"}
      decoding="async"
      onError={photo && original ? () => setFailed(courseKey) : undefined}
    />
  );
}
