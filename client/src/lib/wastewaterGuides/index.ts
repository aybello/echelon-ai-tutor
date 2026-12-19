import { collectionGuides } from "./collection";
import { eastGuides } from "./east";
import { plainsGuides } from "./plains";
import { treatmentGuides } from "./treatment";
import { westGuides } from "./west";

// Only the course catalogue loads the question text. Guides have no course
// keys, pricing, entitlements, or WPI class mapping.
export const wastewaterGuides = [
  ...collectionGuides, ...eastGuides, ...plainsGuides, ...treatmentGuides, ...westGuides,
];

export function wastewaterGuide(state: string, stream: string) {
  return wastewaterGuides.find(guide => guide.state === state && guide.stream === stream);
}
