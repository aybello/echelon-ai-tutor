import { expect, it } from "vitest";
import { US_STATE_CONFIGS, usCatalogueCourses } from "../shared/usExamRouting";
import { getCourseSeoPage } from "../shared/seoCatalog";
import {
  US_COURSES_META,
  US_STATE_DIRECTORY_META,
  usStateSeo,
} from "../shared/usStateSeo";
import { STATIC_PAGE_META } from "./pageSsr";

it("publishes the same directory and catalogue information in the HTML and WebPage data", () => {
  for (const meta of [
    US_COURSES_META,
    { path: "/us/states", ...US_STATE_DIRECTORY_META },
  ]) {
    const page = STATIC_PAGE_META.find(item => item.path === meta.path)!;
    expect(page).toMatchObject(meta);
    expect(JSON.parse(page.jsonLd!)).toMatchObject({
      name: meta.title,
      description: meta.description,
    });
  }
});

it("includes local credentials and a real details page for every course in all 50 states", () => {
  const summaries = new Set<string>();
  for (const state of Object.values(US_STATE_CONFIGS)) {
    const page = STATIC_PAGE_META.find(
      item => item.path === `/us/states/${state.slug}`
    )!;
    const { focus, ...meta } = usStateSeo(state);
    expect(page).toMatchObject(meta);
    expect(page.title).toContain(
      `${state.name} Water & Wastewater Operator Exam Prep`
    );
    expect(page.description.length).toBeLessThanOrEqual(160);
    expect(page.description).toContain(focus);
    expect(page.bodyHtml).toContain(focus);
    summaries.add(focus);

    const links = [
      ...page.bodyHtml!.matchAll(
        /href="https:\/\/echelonpass\.com(\/courses\/[^"]+)"/g
      ),
    ].map(match => match[1]);
    const expected = usCatalogueCourses(state).map(course => {
      const detail = getCourseSeoPage(course.courseKey);
      expect(detail, course.courseKey).toBeDefined();
      return `${detail!.path}?country=US&amp;state=${state.code}`;
    });
    // A combined course appears under both of its streams.
    expect([...new Set(links)].sort(), state.code).toEqual(expected.sort());
  }
  expect(summaries.size).toBe(50);
});
