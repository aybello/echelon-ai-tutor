import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from '@playwright/test';
import { build } from 'esbuild';
import { MACHINIST_FLASHCARDS } from '../components/machinistFlashcardDeck';
const answerFor=(prompt:string)=>MACHINIST_FLASHCARDS.find(card=>card.front===prompt)!.back;
let browser: Browser; let script: string; let stylesheet: string;
beforeAll(async () => {
 const out = await build({bundle:true, loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl' },write:false,outfile:'fixture.js',format:'iife',jsx:'automatic',stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {TRPCClientError} from '@trpc/client'; window.__TRPCClientError=TRPCClientError; import React from 'react'; import {createRoot} from 'react-dom/client'; import Page from './client/src/pages/Machinist429ACourse'; createRoot(document.getElementById('root')).render(<Page/>);`},alias:{'@':`${process.cwd()}/client/src`,'@shared':`${process.cwd()}/shared`},plugins:[{name:'private-fixture',setup(b){
 b.onResolve({filter:/^@\/_core\/hooks\/useAuth$/},()=>({path:'auth',namespace:'f'}));
 b.onResolve({filter:/^@\/components\/SiteNav$/},()=>({path:'nav',namespace:'f'}));
 b.onResolve({filter:/^@\/hooks\/usePageMeta$/},()=>({path:'meta',namespace:'f'}));
 b.onResolve({filter:/^@\/lib\/trpc$/},()=>({path:'api',namespace:'f'}));
 b.onLoad({filter:/.*/,namespace:'f'},args=>({loader:'js',contents:args.path==='nav'?`export default ()=>null;`:args.path==='meta'?`export const usePageMeta=()=>{};`:args.path==='auth'?`export const useAuth=()=>({user:window.__user,loading:false});`:`
 const go=name=>({mutate:async input=>{window.__calls.push({name,input});return await window.__rpc(name,input);}});
 const api=Object.fromEntries(['open','start','resume','finish','review','practiceAnswer'].map(n=>[n,go(n)]));const utils={client:{machinistReview:api,machinistCourse:{...api,tutor:go('tutor')}}};
 const unexpected=name=>{window.__phantom.push(name);throw Error('Unexpected account service: '+name);};
 export const trpc={useUtils:()=>utils,dashboardAuth:{me:{useQuery:(_,opts)=>opts?.enabled===false?{}:unexpected('me')}},tutor:{chat:{useMutation:()=>({mutateAsync:()=>unexpected('chat')})},saveSession:{useMutation:()=>({mutate:()=>unexpected('saveSession')})}}};`}));
 }}]});script=out.outputFiles.find(f=>f.path.endsWith('.js'))!.text;stylesheet=out.outputFiles.find(f=>f.path.endsWith('.css'))?.text ?? '';browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||process.env.CHROMIUM_PATH||undefined});
},30000);
afterAll(async()=>{await browser?.close();});
async function fixture(fn:(p:Page,reload:()=>Promise<void>)=>Promise<void>,role='admin',width=390){
 const p=await browser.newPage({viewport:{width,height:844}});p.setDefaultTimeout(5000);const errors:string[]=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{if(r.request().url().includes('/api/trpc'))errors.push('Unexpected background tRPC request');return r.request().isNavigationRequest()&&r.request().url()==='https://private.fixture.invalid/'?r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><style>*{box-sizing:border-box}body{margin:0;font:16px Arial}button{min-height:44px}input{flex-shrink:0}select{max-width:100%}</style></head><body><div id="root"></div></body></html>'}):r.abort('blockedbyclient');});
 const mount=async()=>{await p.evaluate(role=>{
  const w=window as any;w.__user=role==='none'?null:{id:1,role};w.__calls=[];w.__phantom=[];
  const question=(id:string,area:string)=>({id,area,task:1,topic:'Synthetic layout check',stem:'Which synthetic reading is within the specified tolerance?',options:['First reading','Second reading','Third reading','Fourth reading']});
  const references=['drawing','layout','saw chart','drill chart','turning plan','milling plan','wheel marking','program'];
  const lessons=[...'ABCDEFGH'].map((area,i)=>({area,title:'Trade lesson '+area,objectives:['Read','Check','Interpret'].map(verb=>`${verb} the ${references[i]}`),lesson:['A synthetic lesson paragraph.'],workedExample:'Compare the specified limits. Step 1: Check both limits.',takeaway:'Check the datum.'}));
  const practice=Array.from({length:115},(_,i)=>question('p-'+i,'ABCDEFGH'[i%8]));const mock=Array.from({length:135},(_,i)=>question('m-'+i,'ABCDEFGH'[i%8]));let submitted:any=null;
  const suite={key:'machinist-429a',version:'429a-2026-12-v1',authority:'machinistCourse',sources:{practice:'429a.practice',mock:'429a.reserved',lessons:'429a.lessons',cards:'429a.study-cards'},exam:{questions:135,poolSize:135,durationMinutes:240,passPercent:70,pool:'reserved'}};
  const active=(ticket='synthetic-ticket')=>{
    // Use one clock reading. A tick between calls would exceed the four-hour limit.
    const now=Date.now();
    return {status:'active',ticket,issuedAt:now,serverNow:now,deadline:now+14400000,items:mock};
  };
  w.__rpc=async(name:string,input:any)=>{
   if(name==='open')return {owner:'guest:synthetic-public',version:'429a-2026-12-v1',suite,practice,lessons};
   if(name==='practiceAnswer')return {id:input.id,correct:input.choice===1,key:1,explanation:'The selected reading meets the limit.',steps:['Define the tolerance.','Compare the reading.'],tutorReceipt:'synthetic-feedback-'+input.id+'-'+input.choice};
   if(name==='start'||name==='resume')return active(input.ticket);
   if(name==='finish'){const correct=input.answers.filter((x:any)=>x===1).length;submitted={status:'submitted',ticket:'synthetic-receipt',items:mock.map((q,i)=>({...q,selected:input.answers[i],key:1,explanation:'Synthetic mock review explanation.',steps:[]})),correct,total:135,unanswered:input.answers.filter((x:any)=>x===null).length,passed:correct*100>=135*suite.exam.passPercent,breakdown:[...'ABCDEFGH'].map(area=>({area,correct:mock.filter((q,i)=>q.area===area&&input.answers[i]===1).length,total:mock.filter(q=>q.area===area).length}))};return submitted;}
   if(name==='review')return submitted;
   if(name==='tutor')return {reply:'Fixture tutor reply for '+input.reference.id};
   throw Error('Unexpected synthetic API');
  };
 },role);await p.addStyleTag({content:stylesheet});await p.addScriptTag({content:script});};
 const checkServices=async()=>expect(await p.evaluate(()=>(window as any).__phantom)).toEqual([]);
 try {
  await p.goto('https://private.fixture.invalid/');await mount();
  await fn(p,async()=>{await checkServices();await p.reload();await mount();});
  expect(errors).toEqual([]);await checkServices();
 }finally{await p.close();}
}
describe('public free machinist actual React browser',()=>{
 it('uses shared water-course cards and reveals answer styling only after server feedback',async()=>{for(const width of [320,390,1440])await fixture(async p=>{
  await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();
  expect(await p.locator('.practice-screen.learning-redesign .qs-question-card').count()).toBe(1);
  expect(await p.locator('.qs-option[data-state="correct"]').count()).toBe(0);
  expect(await p.locator('.qs-option[data-state="wrong"]').count()).toBe(0);
  await p.getByText('Task 1 · Synthetic layout check',{exact:true}).waitFor();
  await p.getByRole('radio').first().focus();await p.keyboard.press('ArrowDown');
  expect(await p.getByRole('radio').nth(1).isChecked()).toBe(true);
  await p.getByRole('radio').first().check();
  expect(await p.locator('.qs-option[data-state="selected"]').count()).toBe(1);
  await p.getByRole('button',{name:'Confirm Answer',exact:true}).click();
  await p.locator('.qs-option[data-state="correct"]').waitFor();
  expect(await p.locator('.qs-option[data-state="wrong"]').count()).toBe(1);
  expect(await p.locator('.qs-option[data-state="correct"]').evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgb(220, 252, 231)');
  expect(await p.getByRole('radio').first().isDisabled()).toBe(true);
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await p.getByRole('button',{name:'Next Question',exact:true}).click();
  expect(await p.locator('.qs-option[data-state="correct"]').count()).toBe(0);
  await p.locator('.practice-options summary').click();await p.getByLabel('Module',{exact:true}).selectOption('B');
  expect(await p.locator('.practice-options summary').innerText()).toContain('Trade lesson B');
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await p.getByRole('button',{name:'Notes',exact:true}).click();
  expect(await p.getByTestId('machinist-notes').locator('.section-notes-card').count()).toBe(8);
  await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();
  await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();
  await p.getByRole('radio').first().waitFor();
  expect(await p.locator('.qs-option[data-state="correct"]').count()).toBe(0);
  expect(await p.getByRole('radio').count()).toBe(4);
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 },'none',width);},20000);

 it('opens the complete free course signed out with no administrator or payment gate',async()=>{await fixture(async p=>{await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();await p.getByText('Ontario 429A / Red Seal Machinist · Free course',{exact:true}).waitFor();expect(await p.getByText('An authenticated administrator account is required.',{exact:true}).count()).toBe(0);expect(await p.getByRole('link',{name:'Back to all courses',exact:true}).getAttribute('href')).toBe('/#courses');const calls=await p.evaluate(()=>(window as any).__calls);expect(calls[0].input.owner).toBe('');expect(calls[1].input.owner).toBe('guest:synthetic-public');},'none');});
 it('rejects a verified catalog bound to another mock source before opening the workspace',async()=>{await fixture(async p=>{
  await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();
  await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);return n==='open'?{...v,suite:{...v.suite,sources:{...v.suite.sources,mock:'unbound'}}}:v;};window.dispatchEvent(new Event('blur'));});
  await p.getByText('Course paused while this tab is inactive.',{exact:false}).waitFor();await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await p.getByRole('alert').filter({hasText:'mock source mismatch'}).waitFor();expect(await p.getByRole('radio').count()).toBe(0);
 });});
 it('starts with all 115 questions, filters modules and locks a confirmed answer',async()=>{await fixture(async p=>{
  await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();
  expect(await p.getByLabel('Module',{exact:true}).inputValue()).toBe('');
  await p.getByText('Question 1 of 115',{exact:false}).waitFor();
  expect(await p.locator('details[open]').count()).toBe(0);
  await p.getByRole('radio').nth(1).check();await p.getByRole('button',{name:'Confirm Answer',exact:true}).click();
  await p.getByText('Define the tolerance.',{exact:true}).waitFor();
  expect(await p.getByRole('radio').first().isDisabled()).toBe(true);
  await p.getByRole('button',{name:'Next Question',exact:true}).click();
  await p.getByText('Question 2 of 115',{exact:false}).waitFor();
  expect(await p.getByRole('radio').first().isEnabled()).toBe(true);
  await p.locator('.practice-options summary').click();await p.getByLabel('Module',{exact:true}).selectOption('B');
  await p.getByText('Question 1 of 15',{exact:false}).waitFor();
  expect(await p.getByText('Section practice',{exact:true}).count()).toBe(0);
 },'none',320);},15000);
 it('works on phone: lesson, practice answer, worked steps and scoped progress',async()=>{await fixture(async p=>{await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();await p.getByRole('radio').nth(1).check();await p.getByRole('button',{name:'Confirm Answer',exact:true}).click();await p.getByText('Define the tolerance.',{exact:true}).waitFor();await p.getByRole('button',{name:'Notes',exact:true}).click();await p.getByText('1 / 115 practice questions answered.',{exact:false}).waitFor();expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const raw=await p.evaluate(()=>Object.values(sessionStorage).join(''));expect(raw).not.toContain('Synthetic layout');expect(raw).not.toContain('The selected reading');});});
 it('keeps mock separate, resumes selections, grades gaps and opens review after submit',async()=>{await fixture(async p=>{await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('radio').nth(1).check();await p.getByRole('button',{name:'Exit to overview',exact:true}).click();await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Resume existing attempt',exact:true}).click();await p.getByText('1 / 135 answered',{exact:false}).waitFor();await p.getByRole('button',{name:'Finish mock…',exact:true}).click();await p.getByRole('button',{name:'Submit final answers',exact:true}).click();await p.getByText('1 / 135 · Below pass threshold',{exact:true}).waitFor();await p.getByText('134 unanswered',{exact:true}).waitFor();await p.getByText('Synthetic mock review explanation.',{exact:true}).waitFor();const calls=await p.evaluate(()=>(window as any).__calls);expect(calls.filter((x:any)=>x.name==='finish')).toHaveLength(1);expect(calls.filter((x:any)=>x.name==='practiceAnswer')).toHaveLength(0);});});
 it('withholds data until a fresh server check and hides the private tree on blur',async()=>{await fixture(async p=>{await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Course paused while this tab is inactive. The mock timer keeps running.',{exact:true}).waitFor();expect(await p.getByRole('heading',{name:'Practice Quiz',exact:true}).count()).toBe(0);});});
 it('removes the desk for a delayed denial after the requesting practice item unmounts',async()=>{await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=(name:string,input:any)=>name==='practiceAnswer'?new Promise((_,reject)=>{w.__deny=()=>{const e=new w.__TRPCClientError('denied');e.data={code:'FORBIDDEN'};reject(e);};}):rpc(name,input);});
  await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();await p.getByRole('radio').first().check();await p.getByRole('button',{name:'Confirm Answer',exact:true}).click();await p.getByRole('button',{name:'Notes',exact:true}).click();await p.evaluate(()=>(window as any).__deny());await p.getByRole('button',{name:'Recheck access',exact:true}).waitFor();expect(await p.getByRole('heading',{name:'Practice Quiz',exact:true}).count()).toBe(0);
 });});
 it('rejects inconsistent active start and resume packets without opening editing or latching a finish',async()=>{for(const name of ['start','resume'])await fixture(async p=>{
  const btn=(label:string)=>p.getByRole('button',{name:label,exact:true});await btn('Mock Exam').click();
  if(name==='resume'){await btn('Start four-hour mock now').click();await p.getByRole('radio').first().check();await btn('Notes').click();await btn('Mock Exam').click();}
  for(const fault of ['count','options','duplicate','stem','area','blank ticket','oversize ticket',...(name==='resume'?['wrong ticket']:[])]){
   await p.evaluate(({name,fault})=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{
    const result=await rpc(n,i);if(n!==name)return result;w.__rpc=rpc;const items=[...result.items];let ticket=result.ticket;
    if(fault==='count')items.pop();else if(fault==='options')items[0]={...items[0],options:items[0].options.slice(1)};else if(fault==='duplicate')items[1]={...items[1],id:items[0].id};
    else if(fault==='stem'||fault==='area')items[0]={...items[0],[fault]:'   '};else if(fault==='blank ticket')ticket=' ';else if(fault==='oversize ticket')ticket='x'.repeat(16385);else if(fault==='wrong ticket')ticket='different-attempt';
    return {...result,items,ticket};};},{name,fault});
   await btn(name==='resume'?'Resume existing attempt':'Start four-hour mock now').click();await p.getByRole('alert').filter({hasText:'inconsistent mock packet'}).waitFor();
   expect(await p.getByRole('radio').count()).toBe(0);expect(await btn('Finish mock…').count()).toBe(0);expect(await btn('Retry final submission').count()).toBe(0);
   const mock=await p.evaluate(()=>JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(k=>k.startsWith('echelon:private:429a:'))!)!).mock);
   if(name==='start')expect(mock).toBeNull();else {expect(mock.kind).toBe('open');expect(mock.ticket).toBe('synthetic-ticket');expect(mock.answers[0]).toBe(0);}
  }
  expect(await p.evaluate(()=>(window as any).__calls.some((x:any)=>x.name==='finish'))).toBe(false);
 });},20000);
 for(const operation of ['finish','resume','review'])it(`rejects malformed submitted reports from ${operation} before saving or retaining receipts`,async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await btn('Mock Exam').click();await btn('Start four-hour mock now').click();await p.getByRole('radio').nth(1).check();
  if(operation==='review'){await btn('Finish mock…').click();await btn('Submit final answers').click();await p.getByText('1 / 135 · Below pass threshold',{exact:true}).waitFor();}
  if(operation!=='finish'){await btn('Notes').click();await btn('Mock Exam').click();}
  for(const fault of ['count','key','selection','options','totals','oversize ticket','pass flag','section score','section total','duplicate area','missing area']){
   await p.evaluate(({operation,fault})=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{
    if(n!==operation)return rpc(n,i);w.__rpc=rpc;
    const result=await rpc(n==='resume'?'finish':n,n==='resume'?{answers:[1,...Array(134).fill(null)]}:i);
    const items=result.items.map((q:any)=>({...q}));if(fault==='count')items.pop();else if(fault==='key')items[0].key=4;else if(fault==='selection')items[0].selected=-1;else if(fault==='options')items[0].options=['one'];
    const breakdown=result.breakdown.map((part:any)=>({...part}));
    if(fault==='section score'){breakdown[0].correct--;breakdown[1].correct++;}else if(fault==='section total'){breakdown[0].total--;breakdown[1].total++;}else if(fault==='duplicate area')breakdown[2].area=breakdown[1].area;else if(fault==='missing area')breakdown.pop();
    return {...result,ticket:fault==='oversize ticket'?'malformed-receipt'.padEnd(16385,'x'):'malformed-receipt',items,breakdown,...(fault==='totals'?{unanswered:136}:{}),...(fault==='pass flag'?{passed:!result.passed}:{})};
   };},{operation,fault});
   if(operation==='finish'&&fault==='count'){await btn('Finish mock…').click();await btn('Submit final answers').click();}
   else await btn(operation==='finish'?'Retry final submission':operation==='resume'?'Resume existing attempt':'Open submitted review').click();
   await p.getByRole('alert').filter({hasText:'inconsistent submitted report'}).waitFor();
   expect(await p.getByText('Submitted mock review',{exact:true}).count()).toBe(0);expect(await btn('AI Tutor').count()).toBe(0);
   const saved=await p.evaluate(()=>Object.values(sessionStorage).join(''));expect(saved).not.toContain('malformed-receipt');
   if(operation==='review')expect(saved).toContain('synthetic-receipt');
  }
 },'none');},30000);
 async function delayStarts(p:Page){
  await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__starts=[];w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);if(n!=='start')return v;const ticket='delayed-start-'+(w.__starts.length+1);return new Promise(resolve=>w.__starts.push(()=>resolve({...v,ticket})));};});
 }
 // This whole flow includes opening a page, suspending it and resuming the delayed start.
 // Keep the five-second Playwright limit for each individual interaction.
 for(const view of ['Notes','hidden','reverified','missed event'])it(`retains an accepted delayed mock start across ${view}`,async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await delayStarts(p);
  await btn('Mock Exam').click();await btn('Start four-hour mock now').click();await p.waitForFunction(()=>(window as any).__starts.length===1);
  if(view==='Notes')await btn('Notes').click();else {
   await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Course paused while this tab is inactive.',{exact:false}).waitFor();
   if(view!=='hidden'){
    await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.getByText('Waiting for the mock start.',{exact:false}).waitFor();
    if(view==='missed event')await p.evaluate(()=>window.addEventListener('echelon:429a:handoff',e=>e.stopImmediatePropagation(),{once:true,capture:true}));
   }
  }
  await p.evaluate(()=>(window as any).__starts[0]());await p.waitForFunction(()=>Object.values(sessionStorage).join('').includes('delayed-start-1'));
  expect(await p.evaluate(()=>Object.values(sessionStorage).join(''))).not.toMatch(/Which synthetic reading|First reading|"options"/);
  if(view==='hidden')await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  if(view==='missed event')await btn('Notes').click();if(view==='Notes'||view==='missed event')await btn('Mock Exam').click();
  await btn('Resume existing attempt').click();await p.getByText('0 / 135 answered',{exact:false}).waitFor();
  const calls=await p.evaluate(()=>(window as any).__calls);expect(calls.filter((c:any)=>c.name==='start')).toHaveLength(1);
  expect(calls.filter((c:any)=>c.name==='resume').map((c:any)=>[c.input.owner,c.input.ticket])).toEqual([['guest:synthetic-public','delayed-start-1']]);
 },'none');},20000);
 it('does not recreate a discarded start or adopt it into a newer pending operation',async()=>{for(const replace of [false,true])await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await delayStarts(p);await btn('Mock Exam').click();await btn('Start four-hour mock now').click();
  await p.waitForFunction(()=>(window as any).__starts.length===1);await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Course paused while this tab is inactive.',{exact:false}).waitFor();await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await btn('Discard saved mock…').click();await btn('Discard from tab').click();
  if(replace){await btn('Start four-hour mock now').click();await p.waitForFunction(()=>(window as any).__starts.length===2);}
  await p.evaluate(()=>(window as any).__starts[0]());await btn('Notes').click();await btn('Mock Exam').click();
  expect(await p.evaluate(()=>Object.values(sessionStorage).join(''))).not.toContain('delayed-start-1');expect(await btn('Resume existing attempt').count()).toBe(0);
  if(replace){await p.getByText('Waiting for the mock start.',{exact:false}).waitFor();await p.evaluate(()=>(window as any).__starts[1]());await btn('Resume existing attempt').click();expect(await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='resume').at(-1).input.ticket)).toBe('delayed-start-2');}else await btn('Start four-hour mock now').waitFor();
 });},20000);
 it.each([false, true])('retains an accepted finish receipt across blur without storing the report (early focus %s)', async earlyFocus => {
  await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=async(name:string,input:any)=>{if(name==='finish'){const result=await rpc(name,input);return new Promise(resolve=>{w.__complete=()=>resolve(result);});}if(name==='resume')return {status:'expired'};return rpc(name,input);};});
  await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('button',{name:'Finish mock…',exact:true}).click();await p.getByRole('button',{name:'Submit final answers',exact:true}).click();await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Course paused while this tab is inactive. The mock timer keeps running.',{exact:true}).waitFor();if(earlyFocus){await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.getByRole('button',{name:'Retry final submission',exact:true}).waitFor();}await p.evaluate(()=>(window as any).__complete());await p.waitForFunction(()=>Object.values(sessionStorage).join('').includes('synthetic-receipt'));expect(await p.evaluate(()=>Object.values(sessionStorage).join(''))).not.toContain('Synthetic mock review explanation');if(!earlyFocus)await p.evaluate(()=>window.dispatchEvent(new Event('focus')));if(earlyFocus){await p.getByRole('button',{name:'Notes',exact:true}).click();await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();}await p.getByRole('button',{name:'Open submitted review',exact:true}).click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();expect(await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='resume').length)).toBe(0);
  });
 }, 20000);
 it('does not grant response transit time to an expired resumed mock',async()=>{await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=async(name:string,input:any)=>{const result=await rpc(name,input);if(name==='resume'){result.deadline=result.serverNow+100;await new Promise(resolve=>setTimeout(resolve,350));w.__resumeDelivered=true;}return result;};});
  await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('button',{name:'Notes',exact:true}).click();await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Resume existing attempt',exact:true}).click();await p.waitForFunction(()=>(window as any).__resumeDelivered);await p.getByText('Time has elapsed. Editing is closed. Check server status to confirm expiry.',{exact:true}).waitFor({timeout:300});expect(await p.getByRole('radio').count()).toBe(0);
 });});
 it('reconciles a matching receipt even if its completion event was missed',async()=>{await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=async(name:string,input:any)=>{if(name==='finish'){await rpc(name,input);return new Promise(()=>{});}return rpc(name,input);};});
  await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('button',{name:'Finish mock…',exact:true}).click();await p.getByRole('button',{name:'Submit final answers',exact:true}).click();
  await p.evaluate(()=>{const key=Object.keys(sessionStorage).find(k=>k.startsWith('echelon:private:429a:'))!;const value=JSON.parse(sessionStorage.getItem(key)!);value.mock={kind:'submitted',ticket:'synthetic-receipt',attempt:value.mock.ticket,pos:0};sessionStorage.setItem(key,JSON.stringify(value));});
  await p.getByRole('button',{name:'Notes',exact:true}).click();
  // Persistent tabs do not prove the pending Mock has unmounted. Observe Notes.
  await p.getByTestId('machinist-notes').waitFor();
  await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Open submitted review',exact:true}).click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();
 });});

 async function delayFinishReplies(p:Page){
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;let count=0;w.__rpc=async(name:string,input:any)=>{if(name!=='finish')return rpc(name,input);count++;if(count===1){const result=await rpc(name,input);return new Promise(resolve=>{w.__first=()=>resolve(result);});}return new Promise(resolve=>{w.__late=()=>resolve({status:'expired'});});};});
 }
 it('preserves an accepted receipt against a late expired retry in either response order',async()=>{for(const receiptFirst of [true,false])await fixture(async p=>{
  await delayFinishReplies(p);
  await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('button',{name:'Finish mock…',exact:true}).click();await p.getByRole('button',{name:'Submit final answers',exact:true}).click();await p.getByRole('button',{name:'Notes',exact:true}).click();await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Retry final submission',exact:true}).click();
  if(receiptFirst){await p.evaluate(()=>(window as any).__first());await p.waitForFunction(()=>Object.values(sessionStorage).join('').includes('synthetic-receipt'));await p.evaluate(()=>(window as any).__late());}else{await p.evaluate(()=>(window as any).__late());await p.getByText('The server deadline passed.',{exact:false}).waitFor();await p.evaluate(()=>(window as any).__first());}
  await p.getByRole('button',{name:'Notes',exact:true}).click();await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Open submitted review',exact:true}).click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();
 });});
 for(const order of ['receipt before expiry','expiry before receipt','receipt before retry'])it(`preserves the receipt after a missed desk handoff: ${order}`,async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true}),retry=btn('Retry final submission');await delayFinishReplies(p);
  await btn('Mock Exam').click();await btn('Start four-hour mock now').click();await btn('Finish mock…').click();await btn('Submit final answers').click();
  await p.waitForFunction(()=>typeof (window as any).__first==='function');await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Course paused while this tab is inactive.',{exact:false}).waitFor();
  await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await retry.waitFor();await p.evaluate(()=>{const w=window as any,dispatch=window.dispatchEvent.bind(window);w.__missedHandoffs=0;window.dispatchEvent=(event:Event)=>{if(event.type==='echelon:429a:handoff'){w.__missedHandoffs++;return true;}return dispatch(event);};});
  if(order!=='receipt before retry'){await retry.click();await p.waitForFunction(()=>typeof (window as any).__late==='function');}
  if(order==='expiry before receipt'){await p.evaluate(()=>(window as any).__late());await p.getByText('The server deadline passed.',{exact:false}).waitFor();}
  await p.evaluate(()=>(window as any).__first());await p.waitForFunction(()=>Object.values(sessionStorage).join('').includes('synthetic-receipt'));
  expect(await p.evaluate(()=>(window as any).__missedHandoffs)).toBe(1);
  if(order==='receipt before retry')await retry.click();else if(order==='receipt before expiry')await p.evaluate(()=>(window as any).__late());else await btn('Start a new four-hour mock').click();
  const calls=await p.evaluate(()=>(window as any).__calls);expect(calls.filter((x:any)=>x.name==='finish')).toHaveLength(order==='receipt before retry'?1:2);expect(calls.filter((x:any)=>x.name==='start')).toHaveLength(1);
  await btn('Open submitted review').click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();
  expect(await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='review').at(-1).input.ticket)).toBe('synthetic-receipt');
 },'none');},15000);

 it('reconciles a missed receipt over expired state before a navigation write',async()=>{await fixture(async p=>{
  await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();
  await p.evaluate(()=>{const key=Object.keys(sessionStorage).find(k=>k.startsWith('echelon:private:429a:'))!;const value=JSON.parse(sessionStorage.getItem(key)!);value.mock={kind:'expired',attempt:'synthetic-ticket'};sessionStorage.setItem(key,JSON.stringify(value));window.dispatchEvent(new Event('blur'));});await p.getByText('Course paused while this tab is inactive. The mock timer keeps running.',{exact:true}).waitFor();await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.getByText('The server deadline passed.',{exact:false}).waitFor();
  await p.evaluate(()=>{const key=Object.keys(sessionStorage).find(k=>k.startsWith('echelon:private:429a:'))!;const value=JSON.parse(sessionStorage.getItem(key)!);value.mock={kind:'submitted',ticket:'synthetic-receipt',attempt:'synthetic-ticket',pos:0};sessionStorage.setItem(key,JSON.stringify(value));});
  await p.getByRole('button',{name:'Notes',exact:true}).click();await p.getByRole('button',{name:'Mock Exam',exact:true}).first().click();expect(await p.getByRole('button',{name:'Open submitted review',exact:true}).count()).toBe(1);
 });});

 it('retains the selected module after blur and access recheck',async()=>{await fixture(async p=>{
  await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();await p.locator('.practice-options summary').click();await p.getByLabel('Module',{exact:true}).selectOption('B');
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Course paused while this tab is inactive. The mock timer keeps running.',{exact:true}).waitFor();
  await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();expect(await p.getByLabel('Module',{exact:true}).inputValue()).toBe('B');expect(await p.locator('.practice-options summary').innerText()).toContain('Trade lesson B');await p.getByText('Question 1 of 15',{exact:false}).waitFor();
 },'none');});
});

describe('public free machinist study tools in Chromium',()=>{
 async function recheckTool(p:Page,id:string){
  const tool=p.getByTestId(id);
  await p.evaluate(()=>{
   const w=window as any, rpc=w.__rpc;
   w.__rpc=(name:string,input:any)=>name==='open'&&input.owner==='guest:synthetic-public'
    ? new Promise(resolve=>{w.__verifyStudy=()=>{w.__rpc=rpc;delete w.__verifyStudy;resolve(rpc(name,input));};})
    : rpc(name,input);
   window.dispatchEvent(new Event('blur'));
  });
  await p.getByText('Course paused while this tab is inactive. The mock timer keeps running.',{exact:true}).waitFor();
  expect(await tool.count()).toBe(0);
  const raw=await p.evaluate(()=>Object.values(sessionStorage).join(''));
  expect(raw).not.toMatch(/Trade lesson|(?:Read|Check|Interpret) the |synthetic lesson|Compare the specified limits|Step 1:|Synthetic layout|"answers"|"options"|"key"|"explanation"/i);
  await p.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await p.waitForFunction(()=>typeof (window as any).__verifyStudy==='function');
  expect(await tool.count()).toBe(0);
  await p.evaluate(()=>(window as any).__verifyStudy());
  await tool.waitFor();
 }
 it('opens flashcards and the match game from the course tabs and keeps the mock hidden',async()=>{for(const width of [320,390,1440]) await fixture(async p=>{
  await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor();
  await p.getByRole('button',{name:'Flashcards',exact:true}).click();
  await p.getByRole('heading',{name:'Flashcards',exact:true}).waitFor();
  await p.getByRole('button',{name:'Reveal answer',exact:true}).click();
  expect((await p.getByTestId('flashcard-back').innerText()).length).toBeGreaterThan(0);
  expect(await p.getByText('Synthetic lesson paragraph',{exact:false}).count()).toBe(0);
  expect(await p.evaluate(()=>innerWidth)).toBe(width);
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await p.getByRole('button',{name:'Games',exact:true}).click();
  await p.getByRole('heading',{name:'Match each question to its answer',exact:true}).waitFor();
  const firstQuestion=p.getByTestId('machinist-match-game').locator('button[aria-pressed]').first();
  const firstAnswer=p.getByRole('button',{name:answerFor((await firstQuestion.innerText()).trim()),exact:true});
  await firstQuestion.click();await firstAnswer.click();
  await p.getByRole('status').filter({hasText:'Matched.'}).waitFor();
  expect(await firstAnswer.isDisabled()).toBe(true);
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await p.getByRole('button',{name:'Notes',exact:true}).click();
  await p.getByTestId('machinist-notes').getByRole('button').first().click();
  await p.getByTestId('machinist-notes').getByRole('heading',{level:2}).waitFor();
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(await p.evaluate(()=>(window as any).__calls.some((c:any)=>String(c.name)==='finish'))).toBe(false);
 },'none',width);},20000);

 it('restores the current card and replays just the marked cards after verified reopens',async()=>{await fixture(async p=>{
  await p.getByRole('button',{name:'Flashcards',exact:true}).click();
  const deck=p.getByTestId('machinist-flashcards'), front=deck.getByTestId('flashcard-front');
  const reveal=deck.getByRole('button',{name:'Reveal answer',exact:true}), next=deck.getByRole('button',{name:'Got it, next',exact:true});
  const mark=deck.getByRole('button',{name:'Review again',exact:true});
  await deck.getByText('Card 1 of 48.',{exact:false}).waitFor();
  await reveal.click();await next.click();
  const objective=await front.innerText();
  expect(objective).not.toMatch(/which section/i);
  await reveal.click();expect((await deck.getByTestId('flashcard-back').innerText()).length).toBeGreaterThan(10);await mark.click();
  await recheckTool(p,'machinist-flashcards');
  await deck.getByText('Card 3 of 48.',{exact:false}).waitFor();
  await deck.getByText('Marked to review in this tab: 1 of 48.',{exact:true}).waitFor();
  for(let pos=3;pos<48;pos++){await reveal.click();await next.click();}
  const last=await front.innerText();
  expect(last).not.toBe(objective);
  await reveal.click();await mark.click();
  await deck.getByRole('button',{name:'Review marked cards',exact:true}).click();
  await deck.getByText('Review card 1 of 2.',{exact:false}).waitFor();
  expect(await front.innerText()).toBe(objective);
  await reveal.click();await next.click();await reveal.click();
  await recheckTool(p,'machinist-flashcards');
  await deck.getByText('Review card 2 of 2.',{exact:false}).waitFor();
  expect(await front.innerText()).toBe(last);expect((await deck.getByTestId('flashcard-back').innerText()).length).toBeGreaterThan(10);
  await deck.getByRole('button',{name:'Back to full deck',exact:true}).click();
  await deck.getByText('Card 48 of 48.',{exact:false}).waitFor();
 },'none');},20000);

 it('restores a partial match round, including the selection and first-try progress',async()=>{await fixture(async p=>{
  await p.getByRole('button',{name:'Games',exact:true}).click();
  const game=p.getByTestId('machinist-match-game'), questions=game.locator('button[aria-pressed]');
  const answer=async(i:number)=>game.getByRole('button',{name:answerFor((await questions.nth(i).innerText()).trim()),exact:true});
  for(let i=0;i<8;i++){const a=await answer(i);await questions.nth(i).click();await a.click();}
  await game.getByRole('button',{name:'Next round',exact:true}).click();
  const a0=await answer(0), a1=await answer(1);
  await questions.first().click();await a1.click();await a0.click();await questions.nth(1).click();
  await recheckTool(p,'machinist-match-game');
  await game.getByText('Round 2 of 6.',{exact:false}).waitFor();
  expect(await questions.first().isDisabled()).toBe(true);expect(await a0.isDisabled()).toBe(true);
  expect(await questions.nth(1).getAttribute('aria-pressed')).toBe('true');
  await a1.click();
  for(let i=2;i<8;i++){const a=await answer(i);await questions.nth(i).click();await a.click();}
  await game.getByRole('status').filter({hasText:'Round complete. 7 of 8 matched on the first try.'}).waitFor();
 },'none');},15000);
});

describe('authorized machinist tutor surfaces',()=>{
 it('does not confirm suite practice without the feedback proof',async()=>{await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);if(n==='practiceAnswer'){delete v.tutorReceipt;w.__rpc=rpc;}return v;};});
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await p.getByRole('radio').first().check();await btn('Confirm Answer').click();
  await p.getByRole('alert').filter({hasText:'feedback could not be verified'}).waitFor();expect(await btn('AI Tutor').count()).toBe(0);
  await btn('Confirm Answer').click();await btn('AI Tutor').waitFor();
 },'none');});
 it('loops keyboard focus inside the covering phone tutor until Escape',async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true}),tutor=btn('AI Tutor');
  await p.getByRole('radio').first().check();await btn('Confirm Answer').click();await tutor.focus();await p.keyboard.press('Enter');
  const panel=p.locator('.ai-tutor-panel'),input=panel.getByRole('textbox'),close=panel.getByRole('button',{name:/close/i}),send=panel.locator('.ai-tutor-composer button');
  const focused=(el:Element)=>el===document.activeElement;
  expect(await input.evaluate(focused)).toBe(true);await p.keyboard.press('Tab');expect(await close.evaluate(focused)).toBe(true);
  await p.keyboard.press('Shift+Tab');expect(await input.evaluate(focused)).toBe(true);
  await input.fill('Which limit?');await p.keyboard.press('Tab');expect(await send.evaluate(focused)).toBe(true);
  await p.keyboard.press('Tab');expect(await close.evaluate(focused)).toBe(true);await p.keyboard.press('Shift+Tab');expect(await send.evaluate(focused)).toBe(true);
  await p.keyboard.press('Escape');await panel.waitFor({state:'detached'});expect(await tutor.evaluate(focused)).toBe(true);
 },'none',320);});
 it('sends only the scoped practice reference and bounded conversation; retries without duplicating the learner',async()=>{
  for(const width of [320,390,1440]) await fixture(async p=>{
   const btn=(name:string)=>p.getByRole('button',{name,exact:true}), tutor=btn('AI Tutor');
   await p.getByRole('heading',{name:'Practice Quiz',exact:true}).waitFor(); expect(await tutor.count()).toBe(0);
   await p.getByRole('radio').nth(2).check(); expect(await tutor.count()).toBe(0);await btn('Confirm Answer').click();await tutor.click();
   const panel=p.locator('.ai-tutor-panel'),input=panel.getByRole('textbox');
   await input.fill('x'.repeat(2001));await input.press('Enter');await panel.getByRole('alert').waitFor();expect((await input.inputValue()).length).toBe(2001);
   const pasted='Explain eyJhbGciOiJub25lIn0.eyJ0ZXN0Ijp0cnVlfQ.inert';await input.fill(pasted);await input.press('Enter');
   await panel.getByRole('alert').filter({hasText:'Remove private tickets'}).waitFor();expect(await input.inputValue()).toBe(pasted);expect(await input.isEnabled()).toBe(true);
   expect(await panel.getByRole('log').innerText()).not.toContain(pasted);expect(await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='tutor'))).toEqual([]);
   await input.fill('Explain the tolerance.');await input.press('Enter');await panel.getByText('Fixture tutor reply for p-0',{exact:true}).waitFor();
   await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=(n:string,i:any)=>{if(n==='tutor'){w.__rpc=rpc;throw Error('Fixture unavailable');}return rpc(n,i);};});
   await input.fill('Which limit first?');await input.press('Enter');await panel.getByRole('button',{name:/retry/i}).click();
   await p.waitForFunction(()=>document.querySelector('.ai-tutor-panel input:enabled')!==null);
   const calls=await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='tutor').map((x:any)=>x.input));
   const scope={owner:'guest:synthetic-public',version:'429a-2026-12-v1',reference:{kind:'practice',id:'p-0',feedback:'synthetic-feedback-p-0-2'}};
   const first={role:'user',content:'Explain the tolerance.'},follow={role:'user',content:'Which limit first?'};
   expect(calls).toEqual([{...scope,messages:[first]},...Array.from({length:2},()=>({...scope,messages:[first,{role:'assistant',content:'Fixture tutor reply for p-0'},follow]}))]);
   expect(await panel.getByText('Which limit first?',{exact:true}).count()).toBe(1);
   expect(p.url()).not.toContain('synthetic-feedback');expect(await p.locator('body').innerHTML()).not.toContain('synthetic-feedback');
   await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=(n:string,i:any)=>n==='tutor'?new Promise(resolve=>{w.__lateReply=()=>{w.__rpc=rpc;resolve({reply:'Stale previous item'});};}):rpc(n,i);});
   await input.fill('One more step');await input.press('Enter');await p.waitForFunction(()=>typeof (window as any).__lateReply==='function');
   // Navigation may change programmatically while the viewport drawer is covering the links.
   await btn('Next Question').evaluate(el=>(el as HTMLButtonElement).click());await panel.waitFor({state:'detached'});expect(await tutor.count()).toBe(0);
   await p.getByRole('radio').first().check();await btn('Confirm Answer').click();await tutor.click();await p.evaluate(()=>(window as any).__lateReply());
   expect(await panel.getByRole('log').innerText()).not.toMatch(/Explain the tolerance|Stale previous item|One more step/);
   await panel.getByRole('button',{name:/close/i}).click();expect(await panel.count()).toBe(0);
   expect(await p.evaluate(()=>Object.values(sessionStorage).join(''))).not.toMatch(/Fixture tutor|Explain the tolerance|One more step|synthetic-feedback/);
  },'none',width);
 },30000);
 it('uses the restored submitted receipt, never the attempt or a client selection, and rechecks saturation after reopen',async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true}),tutor=btn('AI Tutor');
  await btn('Mock Exam').click();expect(await tutor.count()).toBe(0);await btn('Start four-hour mock now').click();await p.getByRole('radio').first().check();expect(await tutor.count()).toBe(0);
  await btn('Finish mock…').click();expect(await tutor.count()).toBe(0);await btn('Submit final answers').click();await tutor.waitFor();
  await btn('Notes').click();await btn('Mock Exam').click();expect(await tutor.count()).toBe(0);await btn('Open submitted review').click();await tutor.click();
  const panel=p.locator('.ai-tutor-panel'),input=panel.getByRole('textbox');await input.fill('Explain my review');await input.press('Enter');await panel.getByText('Fixture tutor reply for m-0',{exact:true}).waitFor();
  expect(await p.evaluate(()=>(window as any).__calls.find((x:any)=>x.name==='tutor').input)).toEqual({owner:'guest:synthetic-public',version:'429a-2026-12-v1',messages:[{role:'user',content:'Explain my review'}],reference:{kind:'review',id:'m-0',receipt:'synthetic-receipt'}});
  await btn('Next').evaluate(el=>(el as HTMLButtonElement).click());await panel.waitFor({state:'detached'});await tutor.click();expect(await panel.getByRole('log').innerText()).not.toMatch(/Explain my review|reply for m-0/);
  await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=(n:string,i:any)=>{if(n==='tutor'){w.__rpc=rpc;const e=new w.__TRPCClientError('Free AI Tutor message allowance reached.');e.data={code:'TOO_MANY_REQUESTS'};throw e;}return rpc(n,i);};});
  await input.fill('Explain this item');await input.press('Enter');await panel.getByText(/still practice and review/).waitFor();
  expect(await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='tutor').at(-1).input.reference)).toEqual({kind:'review',id:'m-1',receipt:'synthetic-receipt'});
  expect(await input.isDisabled()).toBe(true);expect(await panel.locator('a[href="/pricing"]').count()).toBe(0);expect(await panel.getByRole('button',{name:/retry/i}).count()).toBe(0);
  expect(p.url()).not.toContain('receipt');expect(await p.locator('body').innerHTML()).not.toContain('synthetic-receipt');await p.keyboard.press('Escape');await tutor.click();
  await input.fill('Try after refund');await input.press('Enter');await panel.getByText('Fixture tutor reply for m-1',{exact:true}).waitFor();
  expect(await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='tutor').at(-1).input.messages)).toEqual([{role:'user',content:'Try after refund'}]);
  await p.keyboard.press('Escape');await btn('Practice Quiz').click();await p.getByRole('radio').first().check();await btn('Confirm Answer').click();await tutor.waitFor();
 },'none');},15000);
 it('has no tutor in a sealed or expired attempt',async()=>{for(const status of ['sealed','expired'])await fixture(async p=>{
  await p.evaluate(status=>{const w=window as any,rpc=w.__rpc;w.__rpc=(name:string,input:any)=>name==='resume'?{status}:rpc(name,input);},status);
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await btn('Mock Exam').click();await btn('Start four-hour mock now').click();await btn('Exit to overview').click();await btn('Mock Exam').click();await btn('Resume existing attempt').click();
  await (status==='sealed'?btn('Retry final submission'):btn('Start a new four-hour mock')).waitFor();expect(await btn('AI Tutor').count()).toBe(0);expect(await p.locator('.ai-tutor-panel').count()).toBe(0);
 },'none');},15000);
});
describe('final response correlation and recovery',()=>{
 const savedMock=(p:Page)=>p.evaluate(()=>{const key=Object.keys(sessionStorage).find(k=>k.startsWith('echelon:private:429a:'))!;return JSON.parse(sessionStorage.getItem(key)!).mock;});
 it('rejects a different review receipt and preserves the accepted receipt for retry',async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await btn('Mock Exam').click();await btn('Start four-hour mock now').click();await btn('Finish mock…').click();await btn('Submit final answers').click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();await btn('Notes').click();await btn('Mock Exam').click();
  await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);if(n==='review'){w.__rpc=rpc;return {...v,ticket:'wrong-but-coherent-receipt'};}return v;};});
  await btn('Open submitted review').click();await p.getByRole('alert').filter({hasText:'inconsistent submitted report'}).waitFor();expect((await savedMock(p)).ticket).toBe('synthetic-receipt');expect(await btn('AI Tutor').count()).toBe(0);await btn('Open submitted review').click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();
 },'none');},15000);
 it('rejects coherent finish selections different from the outgoing answers',async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await btn('Mock Exam').click();await btn('Start four-hour mock now').click();await p.getByRole('radio').nth(1).check();await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=(n:string,i:any)=>{if(n==='finish'){w.__rpc=rpc;return rpc(n,{...i,answers:Array(135).fill(null)});}return rpc(n,i);};});await btn('Finish mock…').click();await btn('Submit final answers').click();await p.getByRole('alert').filter({hasText:'inconsistent submitted report'}).waitFor();const saved=await savedMock(p);expect(saved.kind).toBe('sending');expect(saved.answers[0]).toBe(1);await btn('Retry final submission').click();await p.getByText('1 / 135 · Below pass threshold',{exact:true}).waitFor();
 },'none');});
 for(const field of ['topic','task'])for(const operation of ['start','finish'])it(`rejects object ${field} in ${operation} before retention or rendering`,async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await btn('Mock Exam').click();if(operation==='finish')await btn('Start four-hour mock now').click();await p.evaluate(({field,operation})=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);if(n===operation){w.__rpc=rpc;return {...v,items:v.items.map((q:any,index:number)=>index===0?{...q,[field]:{bad:'not renderable'}}:q)};}return v;};},{field,operation});if(operation==='finish'){await btn('Finish mock…').click();await btn('Submit final answers').click();}else await btn('Start four-hour mock now').click();await p.getByRole('alert').filter({hasText:operation==='start'?'inconsistent mock packet':'inconsistent submitted report'}).waitFor();const saved=await savedMock(p);if(operation==='start')expect(saved).toBeNull();else expect(saved.kind).toBe('sending');expect(await btn('AI Tutor').count()).toBe(0);
 },'none');});
 for(const operation of ['start','resume'])it(`rejects excessive duration on ${operation} and accepts a valid shorter timer`,async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await btn('Mock Exam').click();if(operation==='resume'){await btn('Start four-hour mock now').click();await p.getByRole('radio').first().check();await btn('Notes').click();await btn('Mock Exam').click();}await p.evaluate(operation=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);if(n===operation){w.__rpc=async(n2:string,i2:any)=>{const next=await rpc(n2,i2);return n2===operation?{...next,deadline:next.serverNow+60000}:next;};return {...v,deadline:v.serverNow+28800000};}return v;};},operation);const action=btn(operation==='start'?'Start four-hour mock now':'Resume existing attempt');await action.click();await p.getByRole('alert').filter({hasText:'inconsistent mock packet'}).waitFor();expect(await p.getByRole('radio').count()).toBe(0);if(operation==='start')expect(await savedMock(p)).toBeNull();else expect((await savedMock(p)).answers[0]).toBe(0);await action.click();await p.getByText('Time remaining:',{exact:false}).waitFor();expect(await p.getByRole('radio').count()).toBe(4);
 },'none');});
 it('rejects malformed practice feedback without locking or marking progress and accepts empty steps',async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await p.getByRole('radio').nth(1).check();for(const fault of ['missing steps','object step','object explanation','invalid key','wrong correct','wrong id']){await p.evaluate(fault=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);if(n!=='practiceAnswer')return v;w.__rpc=rpc;const copy={...v};if(fault==='missing steps')delete copy.steps;else if(fault==='object step')copy.steps=[{}];else if(fault==='object explanation')copy.explanation={};else if(fault==='invalid key')copy.key=4;else if(fault==='wrong correct')copy.correct=!v.correct;else copy.id='wrong-question';return copy;};},fault);await btn('Confirm Answer').click();await p.getByRole('alert').filter({hasText:'feedback could not be verified'}).waitFor();expect(await p.getByRole('radio').nth(1).isEnabled()).toBe(true);expect(await btn('AI Tutor').count()).toBe(0);expect(await p.evaluate(()=>Object.values(sessionStorage).join(''))).not.toContain('"seen":["p-0"]');}await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);return n==='practiceAnswer'?{...v,steps:[]}:v;};});await btn('Confirm Answer').click();await btn('AI Tutor').waitFor();expect(await p.getByRole('radio').nth(1).isDisabled()).toBe(true);
 },'none');},20000);
 it('refreshes confirmation in place and uses the fresh proof without changing the answer',async()=>{await fixture(async p=>{
  const btn=(name:string)=>p.getByRole('button',{name,exact:true});await p.getByRole('radio').nth(1).check();await btn('Confirm Answer').click();await btn('AI Tutor').click();const panel=p.locator('.ai-tutor-panel');await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=(n:string,i:any)=>{if(n==='tutor'){w.__rpc=rpc;throw Error('Confirm the practice answer again.');}return rpc(n,i);};});await panel.getByRole('textbox').fill('Explain this answer');await panel.getByRole('textbox').press('Enter');await panel.getByRole('button',{name:/retry/i}).waitFor();await p.keyboard.press('Escape');await p.evaluate(()=>{const w=window as any,rpc=w.__rpc;w.__rpc=async(n:string,i:any)=>{const v=await rpc(n,i);return n==='practiceAnswer'?{...v,tutorReceipt:'fresh-confirmation-proof'}:v;};});await btn('Refresh answer confirmation').click();await p.waitForFunction(()=>(window as any).__calls.filter((c:any)=>c.name==='practiceAnswer').length===2 && Array.from(document.querySelectorAll('button')).some(b=>b.textContent==='Refresh answer confirmation' && !b.disabled));await btn('AI Tutor').click();await panel.getByRole('textbox').fill('Explain with the fresh confirmation');await panel.getByRole('textbox').press('Enter');await panel.getByText('Fixture tutor reply for p-0',{exact:true}).waitFor();const calls=await p.evaluate(()=>(window as any).__calls);expect(calls.filter((c:any)=>c.name==='practiceAnswer').map((c:any)=>c.input.choice)).toEqual([1,1]);expect(calls.filter((c:any)=>c.name==='tutor').at(-1).input.reference.feedback).toBe('fresh-confirmation-proof');expect(await p.getByRole('radio').nth(1).isChecked()).toBe(true);expect(await p.evaluate(()=>Object.values(sessionStorage).join(''))).not.toContain('fresh-confirmation-proof');
 },'none');},15000);
});

it('keeps a free 429A Quick 10 in order across app switches without replaying a grade or storing a solution', async () => {
  await fixture(async (page, reload) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const question = (n: number) => page.getByRole('heading', { name: 'Question ' + n + ' of 10', exact: true });
    const draft = () => page.evaluate(() => {
      const key = Object.keys(sessionStorage).find(k => k.endsWith(':quick10'));
      return key ? JSON.parse(sessionStorage.getItem(key)!) : null;
    });
    const graded = () => page.evaluate(() => (window as any).__calls
      .filter((c: any) => c.name === 'practiceAnswer').map((c: any) => [c.input.id, c.input.choice]));
    async function switchApps() {
      const count = () => page.evaluate(() => (window as any).__calls.filter((c: any) => c.name === 'open').length);
      const before = await count();
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await page.getByText(/Course paused while this tab is inactive/).waitFor();
      expect(await page.getByTestId('practice-question').count()).toBe(0);
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await question(2).waitFor();
      expect(await count()).toBeGreaterThan(before);
    }

    await button('Quick 10').click();
    await question(1).waitFor();
    const { ids } = await draft();
    expect(new Set(ids).size).toBe(10);
    await page.getByRole('radio').first().check();
    await button('Confirm Answer').click();
    await button('Next Question').click();
    await question(2).waitFor();
    await page.getByRole('radio').nth(1).check();
    await switchApps();
    expect(await draft()).toMatchObject({ ids, cursor: 1, checked: [false], selection: 1 });
    expect(await page.getByRole('radio').nth(1).isChecked()).toBe(true);
    await page.getByRole('button', { name: /Back to previous answer/ }).click();
    await question(1).waitFor();
    expect(await draft()).toMatchObject({ ids, cursor: 0, checked: [false], selection: 1 });
    const beforeReload = await graded();
    expect(beforeReload).toEqual([[ids[0], 0]]);
    await reload();
    await question(1).waitFor();
    await page.getByText(/Your previous answer was incorrect/).waitFor();
    expect(await page.getByRole('radio').nth(1).isChecked()).toBe(false);
    await button('Next Question').click();
    await question(2).waitFor();
    expect(await page.getByRole('radio').nth(1).isChecked()).toBe(true);
    expect(await graded()).toEqual([]);
    await button('Confirm Answer').click();
    await button('AI Tutor').waitFor();
    await switchApps();
    await page.getByText(/Your previous answer was correct/).waitFor();
    expect(await draft()).toMatchObject({ ids, cursor: 1, checked: [false, true], selection: null });
    expect(await page.getByRole('radio').first().isDisabled()).toBe(true);
    expect(await button('Confirm Answer').count()).toBe(0);
    expect(await button('AI Tutor').count()).toBe(0);
    expect(await page.evaluate(() => Object.values(sessionStorage).join(''))).not.toMatch(
      /synthetic-feedback|The selected reading|tolerance|options|explanation|tutorReceipt|correctIndex/);
    await button('Next Question').click();
    await question(3).waitFor();
    expect([...beforeReload, ...await graded()]).toEqual([[ids[0], 0], [ids[1], 1]]);
    await button('Return to course practice').click();
    expect(await draft()).toBeNull();
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('quick10');
  });
}, 20000);
