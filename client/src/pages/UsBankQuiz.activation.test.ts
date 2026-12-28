import { beforeEach, describe, expect, it, vi } from 'vitest';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import UsBankQuiz from './UsBankQuiz';
const query = vi.hoisted(() => ({ value: "" }));
vi.mock("wouter", () => ({ useSearch: () => query.value }));
vi.mock('@/components/QuizShell',()=>({default:({gate,courseSubtitle}:{gate:React.ReactNode;courseSubtitle:string})=>createElement("div",null,courseSubtitle,gate)}));
// This parent-boundary test captures the standard gate's identity and return path.
// The gate's mounted interactions are covered by its own browser tests.
vi.mock('@/components/QuizGate',()=>({default:({backPath,productKey,examType}:{backPath:string;productKey:string;examType:string})=>createElement('a',{href:backPath,'data-product':productKey,'data-exam':examType},'Course gate')}));
vi.mock('@/hooks/usePageMeta',()=>({usePageMeta:vi.fn()}));
vi.mock('@/hooks/useQuestionBank',()=>({useQuestionBank:()=>({questions:[],modules:[],totalQuestions:483,isLoading:false,dbUnavailable:false})}));
vi.mock('@/hooks/useQuizSession',()=>({useQuizSession:()=>({trialDone:true,trialUnlocked:false,quizSettings:{timedMode:false},history:[],sessionSize:15})}));
beforeEach(() => { query.value = ''; vi.stubGlobal('React', React); });
describe('activated practice preview completion navigation',()=>{
  it('shows the verified total with the course identity, independently of the preview size', () => {
    const html = renderToStaticMarkup(createElement(UsBankQuiz, {courseKey:'ca-water-distribution-d1'}));
    expect(html).toContain('483 questions · California Water Distribution Grade D1');
  });
  it('uses the canonical hyphenated state slug rather than a lowercased label',()=>{
    const html=renderToStaticMarkup(createElement(UsBankQuiz,{courseKey:'ny-water-treatment'}));
    expect(html).toContain('href="/us/states/new-york"');
    expect(html).toContain('data-product="ny-water-treatment"');
    expect(html).toContain('data-exam="ny-water-treatment"');
    expect(html).not.toContain('/us/states/new york');
  });
  it('returns a validated state preview to the free guide without changing the pass', () => {
    query.value = "country=US&state=MD";
    const render = () => renderToStaticMarkup(createElement(UsBankQuiz, { courseKey: "abc-water-treatment" }));
    expect(render()).toContain('href="/us/courses?state=MD&amp;stream=water-treatment&amp;lesson=abc-water-treatment"');
    expect(render()).toContain('data-product="abc-water-treatment"');
    query.value += "&state=NH";
    expect(render()).toContain('href="/us/courses"');
  });
  it('returns a multi-state ABC preview to the US catalogue, not an invented state',()=>{
    const html=renderToStaticMarkup(createElement(UsBankQuiz,{courseKey:'abc-water-treatment'}));
    expect(html).toContain('href="/us/courses"');
    expect(html).toContain('data-product="abc-water-treatment"');
    expect(html).toContain('data-exam="abc-water-treatment"');
    expect(html).not.toContain('/us/states/');
  });
});
