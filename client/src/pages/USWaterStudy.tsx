import WaterModel from "@/components/WaterStudyModel";
import { Link } from "wouter";
import StudyQuestions from "@/components/StudyQuestions";
import USPageLayout from "@/components/USPageLayout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { usCataloguePassHref, usCatalogueProduct } from "@/lib/usCoursePass";
import { waterLesson } from "@/lib/waterStudy";
import { formatProductPrice } from "@shared/products";
import { selectedUSCatalogueCourse, US_STATE_CONFIGS, usCatalogueCourses, usCourseHref } from "@shared/usExamRouting";
import { waterPracticeHref, type WaterPracticeRoute } from "@shared/usWaterPractice";
import "./USWaterStudy.css";

export default function USWaterStudy({ route }: { route: WaterPracticeRoute }) {
  const lesson = waterLesson(route);
  const state = US_STATE_CONFIGS[route.state];
  const course = selectedUSCatalogueCourse(usCatalogueCourses(state, route.stream), route.courseKey);
  const product = course && usCatalogueProduct(course);
  const practice = course && usCourseHref(course, "practice", state.code);
  usePageMeta({ title: lesson.title + " | Independent practice", description: lesson.summary, path: waterPracticeHref(route), noindex: true });
  return <USPageLayout><main data-water-study className="us-main water-study">
    <Link className="us-text-link" href={`/us/states/${state.slug}?stream=${route.stream}`}>← {state.name} exam guide</Link>
    <header className="water-intro">
      <div>
        <span className="us-kicker">Free study guide · 4 lessons · 16 questions</span>
        <h1>{lesson.title}</h1>
        <p>{lesson.summary}</p>
        <p className="water-note">{lesson.boundary}</p>
        <div className="us-actions">
          <a href="#water-lessons" className="us-action">Start studying</a>
          <a href="#water-criteria" className="us-text-link">Check requirements</a>
        </div>
      </div>
      <WaterModel distribution={route.stream === "water-distribution"} />
    </header>
    <div className="water-body">
      <section id="water-lessons" aria-labelledby="water-learn">
        <h2 id="water-learn">Practice on shift</h2>
        <p>Work through each example, then try four questions. You can review every answer here. Your scores stay on this page.</p>
        {lesson.units.map((unit, i) => <details data-water-unit key={unit.title} open={i === 0}>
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
            <StudyQuestions pool={unit.questions} title={unit.title} retry="Try these questions again" />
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
  </main></USPageLayout>;
}
