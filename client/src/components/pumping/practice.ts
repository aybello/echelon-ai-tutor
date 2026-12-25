import { defaults, type Settings } from "@shared/pumpHydraulics";
import { views, details, type View } from "@shared/pumpLessons";
import { guideNavigation } from "@/lib/guideNavigation";
import { resolveCourseKey } from "@shared/courseRegistry";
export const steps = ["cutaway", "curves", "config", "tips"] as const;
export type Step = (typeof steps)[number];
export type Trial = {
  s: Settings;
  view: View;
  part: number | null;
  step: Step;
};
export function readTrial(search: string, resume: string | null): Trial {
  const p = new URLSearchParams(search);
  const value = (name: string) =>
    p.getAll(name).length === 1 ? p.get(name) : null;
  const number = (key: string, min: number, max: number, fallback: number) => {
    const raw = value(key);
    return raw !== null && /^\d{1,3}$/.test(raw) && +raw >= min && +raw <= max
      ? +raw
      : fallback;
  };
  const view = views.find(v => value("view") === v) ?? "station";
  const part = number("part", 0, details[view].length - 1, -1);
  const step = steps.find(x => x === (value("step") ?? resume)) ?? steps[0];
  const s: Settings = {
    speed: number("speed", 60, 110, defaults.speed),
    staticHead: number("lift", 0, 40, defaults.staticHead),
    fault:
      (["suction", "throttle", "trip"] as const).find(
        v => value("fault") === v
      ) ?? "none",
    mode:
      (["series", "parallel"] as const).find(v => value("mode") === v) ??
      "single",
  };
  return { step, view, part: part < 0 ? null : part, s };
}
export function trialLink(
  search: string,
  trial: Trial,
  quiz = false,
  hostname?: string,
  selectedCourse?: string
) {
  const { link, isUS } = guideNavigation(search, hostname);
  const p = new URLSearchParams(link("/pumping").split("?")[1]);
  if (isUS && selectedCourse && !p.has("course")) {
    const c = resolveCourseKey(selectedCourse);
    if (
      c?.isActive &&
      (c.provinceOrRegion === "united-states" || c.examFamily === "western")
    )
      p.set("course", c.courseKey);
  }
  p.set("step", trial.step);
  p.set("view", trial.view);
  if (trial.part != null) p.set("part", String(trial.part));
  p.set("speed", String(trial.s.speed));
  p.set("lift", String(trial.s.staticHead));
  p.set("mode", trial.s.mode);
  p.set("fault", trial.s.fault);
  if (quiz) p.set("quiz", "1");
  return "/pumping?" + p;
}
