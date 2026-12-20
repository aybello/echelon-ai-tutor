import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import packageJson from "../../../package.json";

function filmBuildSetting(value?: string) {
  const prefix = packageJson.scripts.build.split("vite build")[0];
  const env = { ...process.env };
  delete env.VITE_PLANT_FILM_BASE;
  if (value !== undefined) env.VITE_PLANT_FILM_BASE = value;
  return execFileSync(
    "/bin/sh",
    ["-c", `${prefix} "${process.execPath}" -p 'JSON.stringify(process.env.VITE_PLANT_FILM_BASE)'`],
    { env, encoding: "utf8" }
  ).trim();
}

describe("plant film production build setting", () => {
  it("supplies the uploaded public film root when no value is set", () => {
    expect(filmBuildSetting()).toBe(JSON.stringify("/manus-storage/public/plant-tours/films-v1"));
  });

  it("preserves an explicitly configured film host", () => {
    expect(filmBuildSetting("/alternative-film-host")).toBe(JSON.stringify("/alternative-film-host"));
  });

  it("preserves an explicit empty value for an interactive-only rebuild", () => {
    expect(filmBuildSetting("")).toBe(JSON.stringify(""));
  });
});
