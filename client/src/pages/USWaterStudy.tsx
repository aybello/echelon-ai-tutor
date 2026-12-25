import { useT } from "@/lib/siteLanguage";
import { labLink } from "@/lib/processLabLinks";
import WaterModel from "@/components/WaterStudyModel";
import { Link, useSearch } from "wouter";
import USGuideQuiz from "./USGuideQuiz";
import QuizWorkspacePage from "@/components/QuizWorkspacePage";
import { readGuidePractice, guidePracticeHref } from "@shared/usGuidePractice";
import { usePageMeta } from "@/hooks/usePageMeta";
import { usCataloguePassHref, usCatalogueProduct } from "@/lib/usCoursePass";
import { waterLesson } from "@/lib/waterStudy";
import { formatProductPrice } from "@shared/products";
import { selectedUSCatalogueCourse, US_STATE_CONFIGS, usCatalogueCourses, usCourseHref } from "@shared/usExamRouting";
import { waterPracticeHref, type WaterPracticeRoute } from "@shared/usWaterPractice";
import "./USWaterStudy.css";

export default function USWaterStudy({ route }: { route: WaterPracticeRoute }) {
  const t = useT();
  const lesson = waterLesson(route);
  const state = US_STATE_CONFIGS[route.state];
  const course = selectedUSCatalogueCourse(usCatalogueCourses(state, route.stream), route.courseKey);
  const product = course && usCatalogueProduct(course);
  const practice = course && usCourseHref(course, "practice", state.code);
  usePageMeta({ title: lesson.title + " | Independent practice", description: lesson.summary, path: waterPracticeHref(route), noindex: true });
  const search = useSearch();
  const index = readGuidePractice(search);
  const selected = index && lesson.units[index - 1];
  if (selected) return <USGuideQuiz key={search} pool={selected.questions}
    title={state.name + " · " + selected.title} returnLabel="Return to lesson" />;
  return <QuizWorkspacePage title={lesson.title} subtitle="Free study guide · 4 lessons · 16 questions">
    <div data-water-study className="us-main water-study">
    <Link className="us-text-link" href={`/us/states/${state.slug}?stream=${route.stream}`}>← {state.name} exam guide</Link>
    <header className="water-intro">
      <div>
        <p>{lesson.summary}</p>
        <p className="water-note">{lesson.boundary}</p>
        <div className="us-actions">
          <a href="#water-lessons" className="us-action">Start studying</a>
          <a className="us-text-link" target="_blank" rel="noopener noreferrer"
            href={labLink(search, { us: true, course: route.courseKey, plant: "water",
              unit: route.stream === "water-distribution" ? "distribution" : undefined })}>
            {t("Explore the 3D process lab", "Explorer le laboratoire 3D (en anglais)")} ↗
          </a>
          <a href="#water-criteria" className="us-text-link">Check requirements</a>
        </div>
      </div>
      <WaterModel distribution={route.stream === "water-distribution"} />
    </header>
    <div className="water-body">
      <section id="water-lessons" aria-labelledby="water-learn">
        <h2 id="water-learn">Practice on shift</h2>
        <p>Work through each example, then try four questions. Each quiz opens in the practice workspace. It does not change your course score.</p>
        {lesson.units.map((unit, i) => <details data-water-unit id={"water-unit-" + (i + 1)} key={unit.title} open={i === 0}>
          <summary><span>0{i + 1}</span>{unit.title}</summary>
          <div className="water-unit">
            <p><strong>{unit.objective}</strong></p>
            {unit.paragraphs.map(text => <p key={text}>{text}</p>)}
            <section className="water-example">
              <h3>Worked example</h3>
              <p>{unit.example.problem}</p>
              <ol>{unit.example.steps.map(text => <li key={text}>{text}</li>)}</ol>
              <p><strong>{unit.example.takeaway}</strong></p>
            </section>
            <Link className="us-action" href={guidePracticeHref(search, i + 1)}>Practice 4 questions</Link>
          </div>
        </details>)}
      </section>
      <aside id="water-criteria" aria-label={state.name + " certification reference"}>
        <div className="water-panel">
          <h2>{lesson.table.title}</h2>
          <table aria-label={lesson.table.title}>
            <thead><tr>{lesson.table.headings.map(text => <th scope="col" key={text}>{text}</th>)}</tr></thead>
            <tbody>{lesson.table.rows.map(([label, text]) => <tr key={label}><th scope="row">{label}</th><td>{text}</td></tr>)}</tbody>
          </table>
          <p className="water-note">{lesson.table.note}</p>
          <h3>{lesson.authority}</h3>
          <p>{lesson.nextStep}</p>
          <details><summary>Official sources ({lesson.sources.length})</summary>
            <ul>{lesson.sources.map(source => <li key={source.url}><a className="us-text-link" href={source.url} rel="noreferrer" target="_blank">{source.title}</a></li>)}</ul>
          </details>
        </div>
        {course && practice && <section className="water-panel">
          <span className="us-kicker">Optional shared practice</span>
          <h2>{course.displayName}</h2>
          <p>This bank is shared across states. It covers general skills and does not predict your state exam. If you already own this pass, use your existing access.</p>
          <div className="us-actions">
            <Link className="us-action" href={practice}>Try the practice quiz</Link>
            {product && <Link className="us-text-link" href={usCataloguePassHref(course, state, route.stream)}>View 12-month pass · {formatProductPrice(product)}</Link>}
          </div>
        </section>}
      </aside>
    </div>
  </div></QuizWorkspacePage>;
}
