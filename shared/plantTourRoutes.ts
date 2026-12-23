// Keep the transcripts and 3D player out of the app-wide route table.
// plantTourPages.test.ts checks these public slugs against the narrated catalogue.
export const plantTourIds = [
  "kennedy", "calgary-reuse", "seymour", "quebec-gas", "saskatoon-water",
  "booth", "vercheres", "aerotech", "winnipeg-water", "saskatoon-recovery",
  "edmonton-water", "gold-bar", "kline", "transaqua", "charlottetown-water",
  "mcloughlin", "petty-harbour", "hartland", "turtle-creek",
  "charlottetown-wastewater", "north-end", "riverhead",
] as const;

export const galleryPath = "/plant-tours";
export const tourPath = (id: string) => `${galleryPath}/${id}`;
