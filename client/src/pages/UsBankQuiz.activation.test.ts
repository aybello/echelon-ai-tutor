import { beforeEach, describe, expect, it, vi } from 'vitest';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import UsBankQuiz from './UsBankQuiz';
vi.mock('@/components/QuizShell',()=>({default:({gate}:{gate:unknown})=>gate}));
vi.mock('@/hooks/usePageMeta',()=>({usePageMeta:vi.fn()}));
vi.mock('@/hooks/useQuestionBank',()=>({useQuestionBank:()=>({questions:[],modules:[],isLoading:false,dbUnavailable:false})}));
vi.mock('@/hooks/useQuizSession',()=>({useQuizSession:()=>({trialDone:true,trialUnlocked:false,quizSettings:{timedMode:false},history:[],sessionSize:15})}));
beforeEach(() => vi.stubGlobal('React', React));
describe('activated practice preview completion navigation',()=>{
  it('uses the canonical hyphenated state slug rather than a lowercased label',()=>{
    const html=renderToStaticMarkup(createElement(UsBankQuiz,{courseKey:'ny-water-treatment'}));
    expect(html).toContain('href="/us/states/new-york"');
    expect(html).toContain('Free preview complete');
    expect(html).not.toContain('/us/states/new york');
  });
  it('returns a multi-state ABC preview to the US catalogue, not an invented state',()=>{
    const html=renderToStaticMarkup(createElement(UsBankQuiz,{courseKey:'abc-water-treatment'}));
    expect(html).toContain('href="/us/courses"');
    expect(html).toContain('Back to US practice banks');
    expect(html).not.toContain('/us/states/');
  });
});
