import { describe, expect, it } from 'vitest';
import bank from './private/machinist429aBank.json';
import lessons from './private/machinist429aLessons.json';
import { MACHINIST_PRACTICE_VERSION, machinistPracticeDifficulty } from './private/machinist429aPractice';
import { answerPractice, catalog, validateMachinistGradedSources } from './machinistReview';
const AREAS=[...'ABCDEFGH'];
const mock=[13,11,8,9,28,28,11,27];
const practice=[11,9,7,8,24,24,9,23];
describe('actual private Machinist course content',()=>{
 it('has exactly 250 unique original IDs and stems and correct practice and reserved blueprints',()=>{
  expect(bank).toHaveLength(250);expect(new Set(bank.map(x=>x.id)).size).toBe(250);expect(new Set(bank.map(x=>x.stem.trim().toLowerCase())).size).toBe(250);
  for(const [i,a] of AREAS.entries()){expect(bank.filter(x=>x.area===a&&x.pool==='mock')).toHaveLength(mock[i]);expect(bank.filter(x=>x.area===a&&x.pool==='practice')).toHaveLength(practice[i]);}
  for(const q of bank){expect(q.options).toHaveLength(4);expect(new Set(q.options.map(x=>x.trim().toLowerCase())).size).toBe(4);expect(Number.isInteger(q.key)).toBe(true);expect(q.key).toBeGreaterThanOrEqual(0);expect(q.key).toBeLessThan(4);expect(q.explanation.length).toBeGreaterThan(35);}
  for(const pool of ['practice','mock']){const counts=[0,1,2,3].map(i=>bank.filter(x=>x.pool===pool&&x.key===i).length);expect(Math.max(...counts)-Math.min(...counts)).toBeLessThanOrEqual(1);}
 });
 it('has eight teaching sections, objectives and examples, with all twenty official tasks represented',()=>{
  expect(lessons.map(x=>x.area)).toEqual(AREAS);for(const l of lessons){expect(l.objectives.length).toBeGreaterThanOrEqual(3);expect(l.lesson.length).toBeGreaterThanOrEqual(3);expect(l.workedExample.length).toBeGreaterThan(80);}
  expect([...new Set(bank.map(x=>x.task))].sort((a,b)=>a-b)).toEqual(Array.from({length:20},(_,i)=>i+1));
 });
 it('exposes only question prompts through catalog and cannot retrieve reserved mock answers through practice',()=>{
  const c=catalog('fixture-reviewer');expect(c.practice).toHaveLength(115);for(const q of c.practice){expect('key' in q).toBe(false);expect('explanation' in q).toBe(false);expect('steps' in q).toBe(false);}
  const q=bank.find(x=>x.pool==='mock')!;expect(()=>answerPractice(q.id,0)).toThrow('Practice item not found');
 });
});

describe('429A practice estimates', () => {
  const rows = bank.filter(q => q.pool === 'practice');
  const reserved = bank.filter(q => q.pool === 'mock');

  it('rates each original practice ID and identifies exactly the six reviewed calculations', () => {
    const book = catalog('fixture-reviewer');
    expect(book.version).toBe('429a-2026-12-v1');
    expect(MACHINIST_PRACTICE_VERSION).toBe(book.version);
    expect(book.practice.map(q => q.id)).toEqual(rows.map(q => q.id));
    expect(Object.fromEntries(book.practice.map(q => [q.id, q.difficulty]))).toEqual(machinistPracticeDifficulty);
    const counts = ['easy', 'medium', 'hard'].map(level =>
      book.practice.filter(q => q.difficulty === level).length);
    expect(counts).toEqual([20, 70, 25]);
    const calculations = ['429A-A-P06', '429A-D-P02', '429A-E-P01', '429A-F-P01', '429A-G-P03', '429A-H-P02'];
    expect(rows.filter(q => q.steps.length).map(q => q.id).sort()).toEqual(calculations);
    expect(book.practice.every(q => q.isCalculation === calculations.includes(q.id))).toBe(true);
    expect(book.practice.filter(q => q.isCalculation).every(q => q.difficulty === 'medium')).toBe(true);
  });

  it('rejects an unrated or misassigned practice ID even at the expected pool size', () => {
    const first = rows[0]!;
    for (const patch of [{ id: '429A-A-P99' }, { area: 'B' }]) {
      expect(() => validateMachinistGradedSources({
        practice: [{ ...first, ...patch }, ...rows.slice(1)], mock: reserved, lessons,
      })).toThrow(/Private course content/);
    }
  });
});
