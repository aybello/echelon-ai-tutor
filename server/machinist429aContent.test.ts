import { describe, expect, it } from 'vitest';
import bank from './private/machinist429aBank.json';
import lessons from './private/machinist429aLessons.json';
import { answerPractice, catalog } from './machinistReview';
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
