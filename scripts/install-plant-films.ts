import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import tours from "../client/src/plantTours/tours.json" with { type: "json" };
import manifest from "./plant-films.json" with { type: "json" };

const prefix = "public/plant-tours/films-v1";
const checksums: Record<string, string> = manifest;
class FilmError extends Error {}

function verifiedBytes(directory: string, file: string) {
  const path = join(directory, file);
  let bytes: Buffer;
  try {
    if (!lstatSync(path).isFile()) throw new Error();
    bytes = readFileSync(path);
  } catch {
    throw new FilmError(`Missing or unreadable regular file: ${file}`);
  }
  if (createHash("sha256").update(bytes).digest("hex") !== checksums[file]) {
    throw new FilmError(`SHA-256 mismatch for ${file}`);
  }
  return bytes;
}

async function main() {
  const args = process.argv.slice(2);
  const [directory, ...extra] = args.filter(arg => arg !== "--upload");
  if (
    !directory?.trim() ||
    directory.startsWith("-") ||
    extra.length ||
    args.length > 2
  ) {
    throw new FilmError(
      "Usage: node --import tsx scripts/install-plant-films.ts DIRECTORY [--upload]"
    );
  }

  const files = tours
    .flatMap(({ id }) => [`${id}.mp4`, `cutaway-${id}.mp4`])
    .sort();
  if (
    !files.length ||
    new Set(files).size !== files.length ||
    Object.keys(checksums).length !== files.length ||
    files.some(
      file => !/^[a-z0-9-]+\.mp4$/.test(file) || !Object.hasOwn(checksums, file)
    )
  ) {
    throw new FilmError("Film manifest does not match the tour IDs.");
  }

  // Complete the entire preflight before loading storage or writing anything.
  for (const file of files) verifiedBytes(directory, file);
  console.log(
    `Verified SHA-256 for ${files.length} films across ${tours.length} tours.`
  );
  if (!args.includes("--upload")) return;

  if (
    !process.env.MANUS_API_URL ||
    !process.env.MANUS_API_KEY
  ) {
    throw new FilmError(
      "Upload requires current Manus storage credentials in the environment."
    );
  }
  const { putPlantFilm } = await import("./lib/plantFilmStorage");
  const config = { baseUrl: process.env.MANUS_API_URL, apiKey: process.env.MANUS_API_KEY };
  for (const file of files) {
    // Verify the actual upload buffer in case a file changed after preflight.
    const bytes = verifiedBytes(directory, file);
    try {
      await putPlantFilm(config, `${prefix}/${file}`, bytes);
      console.log(`Uploaded and range-verified: ${file}`);
    } catch {
      throw new FilmError(
        `Upload failed for ${file}. Check Manus storage before retrying.`
      );
    }
  }
  console.log(
    `Uploaded ${files.length} films. Set VITE_PLANT_FILM_BASE=/manus-storage/${prefix} before building.`
  );
}

main().catch(error => {
  console.error(
    error instanceof FilmError ? error.message : "Film installation failed."
  );
  process.exitCode = 1;
});
