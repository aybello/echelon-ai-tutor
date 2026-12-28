import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from '@playwright/test';
import { build } from 'esbuild';
let browser: Browser; let script: string; let stylesheet: string;
beforeAll(async () => {
 const out = await build({bundle:true, loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl' },write:false,outfile:'fixture.js',format:'iife',jsx:'automatic',stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
 import {TRPCClientError} from '@trpc/client'; window.__TRPCClientError=TRPCClientError; import React from 'react'; import {createRoot} from 'react-dom/client'; import Page from './client/src/pages/Machinist429AReview'; createRoot(document.getElementById('root')).render(<Page/>);`},alias:{'@':`${process.cwd()}/client/src`},plugins:[{name:'private-fixture',setup(b){
 b.onResolve({filter:/^@\/_core\/hooks\/useAuth$/},()=>({path:'auth',namespace:'f'}));
 b.onResolve({filter:/^@\/lib\/trpc$/},()=>({path:'api',namespace:'f'}));
 b.onLoad({filter:/.*/,namespace:'f'},args=>({loader:'js',contents:args.path==='auth'?`export const useAuth=()=>({user:window.__user,loading:false});`:`
 const go=name=>({mutate:async input=>{window.__calls.push({name,input}); return await window.__rpc(name,input);}});
 const api=Object.fromEntries(['open','start','resume','finish','review','practiceAnswer'].map(n=>[n,go(n)]));const utils={client:{machinistReview:api}};export const trpc={useUtils:()=>utils};`}));
 }}]});script=out.outputFiles.find(f=>f.path.endsWith('.js'))!.text;stylesheet=out.outputFiles.find(f=>f.path.endsWith('.css'))?.text ?? '';browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||process.env.CHROMIUM_PATH||undefined});
},30000);
afterAll(async()=>{await browser?.close();});
async function fixture(fn:(p:Page)=>Promise<void>,role='admin',width=390){
 const p=await browser.newPage({viewport:{width,height:844}});p.setDefaultTimeout(5000);const errors:string[]=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().isNavigationRequest()&&r.request().url()==='https://private.fixture.invalid/'?r.fulfill({contentType:'text/html',body:'<!doctype html><html><head><style>*{box-sizing:border-box}body{margin:0;font:16px Arial}button{min-height:44px}input{flex-shrink:0}select{max-width:100%}</style></head><body><div id="root"></div></body></html>'}):r.abort('blockedbyclient'));
 try {await p.goto('https://private.fixture.invalid/');await p.evaluate(role=>{
  const w=window as any;w.__user=role==='none'?null:{id:1,role};w.__calls=[];
  const question=(id:string,area:string)=>({id,area,task:1,topic:'Synthetic layout check',stem:'Which synthetic reading is within the specified tolerance?',options:['First reading','Second reading','Third reading','Fourth reading']});
  const lessons=[...'ABCDEFGH'].map(area=>({area,title:'Trade lesson '+area,objectives:['Read the drawing'],lesson:['A synthetic lesson paragraph.'],workedExample:'Compare the specified limits.',takeaway:'Check the datum.'}));
  const practice=Array.from({length:115},(_,i)=>({
    ...question('p-'+i,'ABCDEFGH'[i%8]), difficulty:'medium', isCalculation:false,
  }));
  const mock=Array.from({length:135},(_,i)=>question('m-'+i,'ABCDEFGH'[i%8]));let submitted:any=null;
  const active=()=>{
    // Use one clock reading. A tick between calls would exceed the four-hour limit.
    const now=Date.now();
    return {status:'active',ticket:'synthetic-ticket',issuedAt:now,serverNow:now,deadline:now+14400000,items:mock};
  };
  w.__rpc=async(name:string,input:any)=>{
   if(name==='open')return {owner:'1',version:'429a-2026-12-v1',practice,lessons};
   if(name==='practiceAnswer')return {id:input.id,correct:input.choice===1,key:1,explanation:'The selected reading meets the limit.',steps:['Define the tolerance.','Compare the reading.']};
   if(name==='start'||name==='resume')return active();
   if(name==='finish'){const correct=input.answers.filter((x:any)=>x===1).length;submitted={status:'submitted',ticket:'synthetic-receipt',items:mock.map((q,i)=>({...q,selected:input.answers[i],key:1,explanation:'Synthetic mock review explanation.',steps:[]})),correct,total:135,unanswered:input.answers.filter((x:any)=>x===null).length,passed:correct*100>=135*70,breakdown:[...'ABCDEFGH'].map(area=>({area,correct:mock.filter((q,i)=>q.area===area&&input.answers[i]===1).length,total:mock.filter(q=>q.area===area).length}))};return submitted;}
   if(name==='review')return submitted;
   throw Error('Unexpected synthetic API');
  };
 },role);await p.addStyleTag({content:stylesheet});await p.addScriptTag({content:script});await fn(p);expect(errors).toEqual([]);}finally{await p.close();}
}
describe('private machinist actual React browser',()=>{
 it('denies signed-out and non-administrator sessions before requesting any content',async()=>{for(const role of ['none','user'])await fixture(async p=>{await p.getByRole('alert').waitFor();expect(await p.evaluate(()=>(window as any).__calls.length)).toBe(0);expect(await p.getByText('Review workspace',{exact:true}).count()).toBe(0);},role);});
 it('works on phone: lesson, practice answer, worked steps and scoped progress',async()=>{await fixture(async p=>{await p.getByRole('button',{name:'Open section practice',exact:true}).click();await p.getByRole('radio').nth(1).check();await p.getByRole('button',{name:'Check practice answer',exact:true}).click();await p.getByText('Define the tolerance.',{exact:true}).waitFor();await p.getByRole('button',{name:'Overview',exact:true}).click();await p.getByText('1 / 115 practice items answered.',{exact:false}).waitFor();expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);const raw=await p.evaluate(()=>Object.values(sessionStorage).join(''));expect(raw).not.toContain('Synthetic layout');expect(raw).not.toContain('The selected reading');});});
 it('keeps mock separate, resumes selections, grades gaps and opens review after submit',async()=>{await fixture(async p=>{await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('radio').nth(1).check();await p.getByRole('button',{name:'Exit to overview',exact:true}).click();await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();await p.getByRole('button',{name:'Resume existing attempt',exact:true}).click();await p.getByText('1 / 135 answered',{exact:false}).waitFor();await p.getByRole('button',{name:'Finish mock…',exact:true}).click();await p.getByRole('button',{name:'Submit final answers',exact:true}).click();await p.getByText('1 / 135 · Below pass threshold',{exact:true}).waitFor();await p.getByText('134 unanswered',{exact:true}).waitFor();await p.getByText('Synthetic mock review explanation.',{exact:true}).waitFor();const calls=await p.evaluate(()=>(window as any).__calls);expect(calls.filter((x:any)=>x.name==='finish')).toHaveLength(1);expect(calls.filter((x:any)=>x.name==='practiceAnswer')).toHaveLength(0);});});
 it('withholds data until a fresh server check and hides the private tree on blur',async()=>{await fixture(async p=>{await p.getByRole('heading',{name:'Review workspace',exact:true}).waitFor();await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Private review hidden.',{exact:true}).waitFor();expect(await p.getByRole('heading',{name:'Review workspace',exact:true}).count()).toBe(0);});});
 it('removes the desk for a delayed denial after the requesting practice item unmounts',async()=>{await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=(name:string,input:any)=>name==='practiceAnswer'?new Promise((_,reject)=>{w.__deny=()=>{const e=new w.__TRPCClientError('denied');e.data={code:'FORBIDDEN'};reject(e);};}):rpc(name,input);});
  await p.getByRole('button',{name:'Open section practice',exact:true}).click();await p.getByRole('radio').first().check();await p.getByRole('button',{name:'Check practice answer',exact:true}).click();await p.getByRole('button',{name:'Overview',exact:true}).click();await p.evaluate(()=>(window as any).__deny());await p.getByRole('button',{name:'Recheck access',exact:true}).waitFor();expect(await p.getByRole('heading',{name:'Review workspace',exact:true}).count()).toBe(0);
 });});
 it.each([false, true])('retains an accepted finish receipt across blur without storing the report (early focus %s)', async earlyFocus => {
  await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=async(name:string,input:any)=>{if(name==='finish'){const result=await rpc(name,input);return new Promise(resolve=>{w.__complete=()=>resolve(result);});}if(name==='resume')return {status:'expired'};return rpc(name,input);};});
  await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('button',{name:'Finish mock…',exact:true}).click();await p.getByRole('button',{name:'Submit final answers',exact:true}).click();await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.getByText('Private review hidden.',{exact:true}).waitFor();if(earlyFocus){await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await p.getByRole('button',{name:'Retry final submission',exact:true}).waitFor();}await p.evaluate(()=>(window as any).__complete());await p.waitForFunction(()=>Object.values(sessionStorage).join('').includes('synthetic-receipt'));expect(await p.evaluate(()=>Object.values(sessionStorage).join(''))).not.toContain('Synthetic mock review explanation');if(!earlyFocus)await p.evaluate(()=>window.dispatchEvent(new Event('focus')));if(earlyFocus){await p.getByRole('button',{name:'Overview',exact:true}).click();await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();}await p.getByRole('button',{name:'Open submitted review',exact:true}).click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();expect(await p.evaluate(()=>(window as any).__calls.filter((x:any)=>x.name==='resume').length)).toBe(0);
  });
 }, 20000);
 it('does not grant response transit time to an expired resumed mock',async()=>{await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=async(name:string,input:any)=>{const result=await rpc(name,input);if(name==='resume'){result.deadline=result.serverNow+100;await new Promise(resolve=>setTimeout(resolve,350));w.__resumeDelivered=true;}return result;};});
  await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('button',{name:'Overview',exact:true}).click();await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();await p.getByRole('button',{name:'Resume existing attempt',exact:true}).click();await p.waitForFunction(()=>(window as any).__resumeDelivered);await p.getByText('Time has elapsed. Editing is closed. Check server status to confirm expiry.',{exact:true}).waitFor({timeout:300});expect(await p.getByRole('radio').count()).toBe(0);
 });});
 it('reconciles a matching receipt even if its completion event was missed',async()=>{await fixture(async p=>{
  await p.evaluate(()=>{const w=window as any;const rpc=w.__rpc;w.__rpc=async(name:string,input:any)=>{if(name==='finish'){await rpc(name,input);return new Promise(()=>{});}return rpc(name,input);};});
  await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();await p.getByRole('button',{name:'Start four-hour mock now',exact:true}).click();await p.getByRole('button',{name:'Finish mock…',exact:true}).click();await p.getByRole('button',{name:'Submit final answers',exact:true}).click();
  await p.evaluate(()=>{const key=Object.keys(sessionStorage).find(k=>k.startsWith('echelon:private:429a:'))!;const value=JSON.parse(sessionStorage.getItem(key)!);value.mock={kind:'submitted',ticket:'synthetic-receipt',attempt:value.mock.ticket,pos:0};sessionStorage.setItem(key,JSON.stringify(value));});
  await p.getByRole('button',{name:'Overview',exact:true}).click();await p.getByRole('button',{name:'Open mock workspace',exact:true}).click();await p.getByRole('button',{name:'Open submitted review',exact:true}).click();await p.getByText('0 / 135 · Below pass threshold',{exact:true}).waitFor();
 });});

 it('allows administrator practice choices to be revised after grading',async()=>{await fixture(async p=>{
  await p.getByRole('button',{name:'Open section practice',exact:true}).click();
  expect(await p.locator('.practice-level:visible').getAttribute('data-level')).toBe('medium');
  await p.getByRole('radio').first().check();
  await p.getByRole('button',{name:'Check practice answer',exact:true}).click();
  await p.getByText('Answer:',{exact:false}).last().waitFor();
  expect(await p.getByRole('radio').nth(1).isEnabled()).toBe(true);
 });});

});
