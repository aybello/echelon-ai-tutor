// US course selector — mirrors CourseFinder.tsx (province version) for the US
// catalogue. System and course are the required steps; state is an optional
// refinement, so the landing stays course-first without a state gate.
import { useId, useMemo, useState } from "react";
import { ArrowRight, BookOpen, MapPin } from "lucide-react";
import { US_STATE_CONFIGS, US_STREAMS, getStateByCode, sharedUSCourses, matchedUSCourses, usCourseHref } from "@/lib/stateConfig";
import "./StudyWorkspace.css";

export default function USCourseFinder() {
  const id = useId();
  const [streamKey, setStreamKey] = useState("");
  const [stateCode, setStateCode] = useState("");
  const [courseKey, setCourseKey] = useState("");

  const state = getStateByCode(stateCode || undefined);
  const stream = US_STREAMS.find(item => item.key === streamKey);

  const courses = useMemo(() => {
    if (!streamKey) return [];
    return state ? matchedUSCourses(state, stream?.key) : sharedUSCourses(stream?.key);
  }, [streamKey, stateCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const course = courses.find(item => item.courseKey === courseKey);
  const practiceHref = course ? usCourseHref(course, "practice", state?.code) ?? course.quizPath : null;

  return (
    <section className="course-finder" aria-labelledby={`${id}-title`}>
      <div className="course-finder-heading">
        <span className="workspace-eyebrow"><MapPin size={14} /> Your certification path</span>
        <h2 id={`${id}-title`}>Find your course</h2>
        <p>Choose your system and level. Add your state to confirm the exam route.</p>
      </div>
      <div className="course-finder-fields">
        <label htmlFor={`${id}-system`}><span>1. System</span>
          <select id={`${id}-system`} value={streamKey} onChange={event => { setStreamKey(event.target.value); setCourseKey(""); }}>
            <option value="">Select your system</option>
            {US_STREAMS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
        </label>
        <label htmlFor={`${id}-course`}><span>2. Level</span>
          <select id={`${id}-course`} value={courseKey} disabled={!streamKey} onChange={event => setCourseKey(event.target.value)}>
            <option value="">{streamKey ? "Select your level" : "Choose a system first"}</option>
            {courses.map(item => <option key={item.courseKey} value={item.courseKey}>{item.displayName}</option>)}
          </select>
        </label>
        <label htmlFor={`${id}-state`}><span>3. State <small>(optional)</small></span>
          <select id={`${id}-state`} value={stateCode} onChange={event => { setStateCode(event.target.value); setCourseKey(""); }}>
            <option value="">All states · shared catalogue</option>
            {Object.values(US_STATE_CONFIGS).map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
          </select>
        </label>
      </div>
      <div className="course-finder-result" aria-live="polite">
        {course ? (
          <>
            <div>
              <strong><BookOpen size={17} /> {course.displayName}</strong>
              <p>{state ? `Confirmed route for ${state.name}` : "Shared WPI preparation"} · Practice, mock exams and study tools in US units</p>
            </div>
            <a className="workspace-primary" href={practiceHref!}>Try this course <ArrowRight size={17} /></a>
            <a className="workspace-text-link" href="/pricing?country=US">View access plans</a>
          </>
        ) : streamKey && courses.length === 0 ? (
          <p>No confirmed shared course for that system and state. <a href="/us/states">Check your state's exam details</a> for state-specific preparation.</p>
        ) : (
          <p>Select your system and level to open the right course. You can try practice questions before buying.</p>
        )}
      </div>
      <div className="course-finder-other">
        <a href="/us/courses">Browse the full catalogue</a>
        <a href="/us/states">Find your state</a>
        <a href="/us/teams">Training a team?</a>
      </div>
    </section>
  );
}
