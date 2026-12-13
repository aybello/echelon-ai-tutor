import { NOVA_SCOTIA_EXAM_GUIDANCE_URL, NOVA_SCOTIA_PREPARATION_NOTE } from "@shared/novaScotiaPreparation";
import { useId } from "react";
import { useLocation, useSearch } from "wouter";
import { ArrowRight, BookOpen, MapPin } from "lucide-react";
import { FINDER_PROVINCES, FINDER_TRACKS, getFinderCourses, getFinderLevelLabel, getFinderTrackLabel, getUSFinderCourses } from "@/lib/courseFinder";
import { buildPricingHref, courseProvinceHref, funnelProvince } from "@shared/funnelNavigation";
import { US_STATE_NAMES } from "@shared/usStateNames";
import { getStateByCode, US_STREAMS, usCourseHref } from "@shared/usExamRouting";
import type { ExamFamily } from "@shared/courseRegistry";
import "./StudyWorkspace.css";

type CourseFinderProps = {
  country?: "canada" | "us";
  initialProvince?: string | null;
  onProvinceSelected?: (province: string) => void;
  onCourseSelected?: (selection: { courseKey: string; examFamily: ExamFamily }) => void;
};

export default function CourseFinder({ country = "canada", initialProvince, onProvinceSelected, onCourseSelected }: CourseFinderProps) {
  const id = useId();
  const [location, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const isUS = country === "us";
  const state = getStateByCode(params.get("state"));
  const province = funnelProvince(params.get("province"))?.toLowerCase()
    ?? (FINDER_PROVINCES.some(item => item.id === initialProvince) ? initialProvince! : "");
  const region = isUS ? state?.code ?? "" : province;
  const regionOptions = isUS
    ? US_STATE_NAMES.map(item => ({ id: item.code, label: item.name }))
    : FINDER_PROVINCES;
  const getCourses = (nextRegion: string, nextTrack: string) => isUS
    ? getUSFinderCourses(nextRegion, nextTrack)
    : getFinderCourses(nextRegion, nextTrack);
  const tracks = isUS ? US_STREAMS.map(item => ({ id: item.key, label: item.label })) : FINDER_TRACKS;
  const availableTracks = tracks.filter(item => getCourses(region, item.id).length > 0);
  const requestedCourseKey = params.get(isUS ? "usProduct" : "product") ?? "";
  const requestedTrack = params.get(isUS ? "stream" : "track");
  const track = availableTracks.find(item => item.id === requestedTrack)?.id
    ?? availableTracks.find(item => getCourses(region, item.id).some(course => course.courseKey === requestedCourseKey))?.id
    ?? "";
  const courses = getCourses(region, track);
  const course = courses.find(item => item.courseKey === requestedCourseKey);
  const courseKey = course?.courseKey ?? "";
  const choose = (nextRegion: string, nextTrack = "", nextCourse = "") => {
    const next = new URLSearchParams();
    // Each country owns its own keys. Changing one never erases the other path.
    for (const key of ["finderCountry", ...(isUS ? ["province", "track", "product"] : ["state", "stream", "usProduct"])]) {
      const value = params.get(key);
      if (value) next.set(key, value);
    }
    if (isUS) {
      const selectedState = getStateByCode(nextRegion);
      if (selectedState) next.set("state", selectedState.code);
      if (nextTrack) next.set("stream", nextTrack);
      if (nextCourse) next.set("usProduct", nextCourse);
    } else {
      const validProvince = funnelProvince(nextRegion);
      if (validProvince) next.set("province", validProvince);
      if (nextTrack) next.set("track", nextTrack);
      if (nextCourse) next.set("product", nextCourse);
      const selectedCourse = courses.find(item => item.courseKey === nextCourse);
      if (selectedCourse && selectedCourse.courseKey !== courseKey) {
        onCourseSelected?.({ courseKey: selectedCourse.courseKey, examFamily: selectedCourse.examFamily });
      }
    }
    navigate(`${location.split("?")[0]}${next.size ? `?${next}` : ""}`);
  };
  const catalogueParams = new URLSearchParams();
  if (state) catalogueParams.set("state", state.code);
  if (track) catalogueParams.set("stream", track);
  const catalogueHref = `/us/courses${catalogueParams.size ? `?${catalogueParams}` : ""}`;
  const quizHref = course ? isUS ? usCourseHref(course, "practice", state?.code) : courseProvinceHref(course.quizPath, course.courseKey, province) : null;
  const regionLabel = isUS ? "State" : "Province";
  return <section className="course-finder" aria-labelledby={`${id}-title`}>
    <div className="course-finder-heading"><span className="workspace-eyebrow"><MapPin size={14} /> Your certification path</span>
      <h2 id={`${id}-title`}>Find your course</h2><p>Choose where you write your exam, your system and your level.</p></div>
    <div className="course-finder-fields">
      <label htmlFor={`${id}-region`}><span>1. {regionLabel}</span><select id={`${id}-region`} value={region} onChange={event => { choose(event.target.value); if (!isUS) onProvinceSelected?.(event.target.value); }}>
        <option value="">Select your {regionLabel.toLowerCase()}</option>{regionOptions.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select></label>
      <label htmlFor={`${id}-track`}><span>2. System</span><select id={`${id}-track`} value={track} disabled={!region || availableTracks.length === 0} onChange={event => choose(region, event.target.value)}>
        <option value="">Select your system</option>{availableTracks.map(item => <option key={item.id} value={item.id}>{isUS ? item.label : getFinderTrackLabel(province, item.id)}</option>)}
      </select></label>
      <label htmlFor={`${id}-course`}><span>3. Level</span><select id={`${id}-course`} value={courseKey} disabled={!track} onChange={event => choose(region, track, event.target.value)}>
        <option value="">Select your level</option>{courses.map(item => <option key={item.courseKey} value={item.courseKey}>{isUS ? item.displayName : getFinderLevelLabel(item)}</option>)}
      </select></label>
    </div>
    {!isUS && province === "ns" && <p role="note">{NOVA_SCOTIA_PREPARATION_NOTE} <a href={NOVA_SCOTIA_EXAM_GUIDANCE_URL}>Official exam guidance</a></p>}
    <div className="course-finder-result" aria-live="polite">
      {course && quizHref ? <><div><strong><BookOpen size={17} /> {course.displayName}</strong><p>{isUS ? course.examFamily === "us-state" ? "State-specific practice" : "WPI exam preparation" : province === "on" ? "Ontario exam preparation" : "WPI exam preparation"} · Practice, mock exams and study tools</p></div>
        <a className="workspace-primary" href={quizHref}>Try this course <ArrowRight size={17} /></a><a className="workspace-text-link" href={isUS ? `${catalogueHref}#course-prices` : buildPricingHref(course.courseKey, province)}>View access plans</a></>
        : isUS && region && availableTracks.length === 0 ? <p>No course is listed for this state yet. <a href={`/us/states/${state!.slug}`}>View state exam details</a> or choose another state.</p>
        : <p>Select all three options to open the right course. You can try practice questions before buying.</p>}
    </div>
    {isUS && course && <p className="course-finder-scope">{course.examFamily === "us-state" ? "Independent practice, not an official exam blueprint." : "Confirm your local exam and class with your state authority."} </p>}
    <div className="course-finder-other">{isUS ? <><a href={catalogueHref}>Browse US courses</a>{state && <a href={`/us/states/${state.slug}${track ? `?stream=${track}` : ""}`}>View {state.name} exam details</a>}<a href="/us/teams">Training a team?</a></> : <><a href="/us">Looking for a US exam?</a><a href="/electrician-309a">Ontario 309A electrician</a><a href="/teams">Training a team?</a></>}</div>
  </section>;
}
