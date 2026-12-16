import { afterAll, beforeAll, expect, it } from 'vitest';
import { chromium, type Browser } from '@playwright/test';
import { build } from 'esbuild';

// Test-only second registration. The fixture supplies source material, a tab
// state owner and an isolated imperative authority, not feature renderers.
let browser: Browser, script: string, css: string;
beforeAll(async () => {
  const output = await build({ bundle: true, loader: { '.woff2': 'dataurl', '.woff': 'dataurl', '.ttf': 'dataurl' }, write: false, outfile: 'suite.js', jsx: 'automatic', format: 'iife', alias: { '@': `${process.cwd()}/client/src`, '@shared': `${process.cwd()}/shared` }, stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
import {useRef,useState} from 'react'; import {createRoot} from 'react-dom/client';
import {createCourseSuiteRegistry,defineCourseSuite,validateCourseSuiteSources} from '@shared/courseSuite';
import {bindCourseSuite,CourseSuiteHost} from '@/courseSuite/CourseSuiteHost'; import {signedSplitDriver} from '@/courseSuite/SignedAssessments';
const course=defineCourseSuite({key:'meter-study',version:'sample-3',route:'/meter-study',displayName:'Reading meters',subject:'electrical',locale:'en',tutorIntroduction:'Ask about the meter scale.',family:'signed-split',access:{authority:'meterService',label:'Fixture'},sources:{practice:'exercises',mock:'final',lessons:'chapters',cards:'vocabulary'},sections:['range','units'],practiceCount:98,exam:{questions:2,poolSize:2,durationMinutes:25,passPercent:80,pool:'reserved'}});
const registry=createCourseSuiteRegistry([course]);
const lessons=course.sections.map(area=>({area,title:'Reading '+area,lesson:['Study the '+area+' marking.'],objectives:['Recognize '+area],workedExample:'Read the scale left to right.',takeaway:'Check which scale is active.'}));
const deck=lessons.map(l=>({id:'vocab/'+l.area,area:l.area,front:'Find '+l.area,back:'Marking for '+l.area}));
const prompts=(prefix,n)=>Array.from({length:n},(_,i)=>({id:prefix+'/'+i,area:course.sections[i%2],stem:'Read '+prefix+' meter '+i,options:['Red','Green','Blue','White'],task:i+1,topic:'Scales'}));
const practice=prompts('practice',98),mock=prompts('final',2);
validateCourseSuiteSources(course,{practice,mock,lessons,cards:deck});
const sources={practice:{exercises:practice},cards:{vocabulary:deck},lessons:{chapters:lessons}};
let report,active,sequence=0; window.turns=[];window.restored=0;
const authority={practiceAnswer:async(id,choice)=>({id,correct:choice===0,key:0,explanation:'The scale begins at red.',steps:[],tutorReceipt:'meter-feedback-proof'}),start:async()=>active={status:'active',ticket:'attempt',deadline:Date.now()+1500000,serverNow:Date.now(),items:mock},resume:async(ticket)=>{if(ticket!==active.ticket)throw Error('Wrong attempt');return active;},finish:async(ticket,answers)=>{if(ticket!==active.ticket||answers.length!==2)throw Error('Wrong submission');return report={status:'submitted',ticket:'proof',items:mock.map((q,i)=>({...q,key:0,selected:answers[i],explanation:'Align the reference.',steps:[]})),correct:answers.filter(i=>i===0).length,total:2,unanswered:answers.filter(i=>i===null).length,passed:answers.every(i=>i===0),breakdown:mock.map((q,i)=>({area:q.area,correct:Number(answers[i]===0),total:1}))};},review:async(ticket)=>{if(ticket!==report.ticket)throw Error('Wrong receipt');window.restored++;return report;}};
const metadata={key:'meter-study',version:'sample-3',authority:'meterService',sources:{practice:'exercises',mock:'final',lessons:'chapters',cards:'vocabulary'},exam:{questions:2,poolSize:2,durationMinutes:25,passPercent:80,pool:'reserved'}};
const adapter={key:'meter-study',metadata,owner:'sample-owner',assessment:authority,tutor:async(reference,messages)=>{window.turns.push({reference,messages});return {reply:'Read from the index mark.'};}};
const binding=bindCourseSuite(registry,adapter,signedSplitDriver,sources);
window.rejections=()=>{let errors=[];const mustReject=(a,d,s,r=registry)=>{try{bindCourseSuite(r,a,d,s);errors.push('accepted');}catch(e){errors.push(e.message);}};
 for(const field of ['practice','lessons','cards'])mustReject(adapter,signedSplitDriver,{...sources,[field]:{}});
 for(const op of Object.keys(authority))mustReject({...adapter,assessment:{...authority,[op]:undefined}},signedSplitDriver,sources);
 for(const field of ['Practice','Mock','check'])mustReject(adapter,{...signedSplitDriver,[field]:undefined},sources);
 mustReject({...adapter,tutor:undefined},signedSplitDriver,sources);mustReject({...adapter,key:'not-registered'},signedSplitDriver,sources);
 for(const field of ['key','authority','version'])mustReject({...adapter,metadata:{...metadata,[field]:'other'}},signedSplitDriver,sources);
 for(const field of Object.keys(metadata.sources))mustReject({...adapter,metadata:{...metadata,sources:{...metadata.sources,[field]:'other'}}},signedSplitDriver,sources);
 for(const [field,value] of Object.entries({questions:1,poolSize:3,durationMinutes:26,passPercent:70,pool:'shared'}))mustReject({...adapter,metadata:{...metadata,exam:{...metadata.exam,[field]:value}}},signedSplitDriver,sources);
 mustReject(adapter,signedSplitDriver,sources,createCourseSuiteRegistry([{...course,exam:{...course.exam,questions:1}}]));
 mustReject(adapter,signedSplitDriver,sources,createCourseSuiteRegistry([{...course,locale:'fr'}]));
 bindCourseSuite(createCourseSuiteRegistry([{...course,family:'standard',locale:'fr'}]),adapter,{...signedSplitDriver,family:'standard'},sources);
 return errors;};
function App(){const [s,set]=useState({page:'practice',practiceModule:'all',pid:'',mock:null,seen:[],flashcards:{index:0,revealed:false,reviewing:false,reviewLater:['obsolete']}});const current=useRef(s);
 const save=p=>{const next={...current.current,...p};if('mock' in p&&!('startOperation' in p))delete next.startOperation;current.current=next;set(next);return true;};
 // Even a progress owner with the old presentation flag off must get both suite launchers.
 const session={saved:s,save,changeModule:v=>save({practiceModule:v??'all',pid:''}),publicCourse:false,denied:()=>{throw Error('Denied');},
 beginStart:()=>{if(current.current.mock||current.current.startOperation?.pending)return null;const id=String(++sequence);save({startOperation:{id,pending:true}});return id;},
 retainStart:(id,mock)=>{const op=current.current.startOperation;if(!op?.pending||op.id!==id)return false;save({mock,startOperation:{id,pending:false}});return true;},
 retainReceipt:(attempt,ticket)=>save({mock:{kind:'submitted',attempt,ticket,pos:0}})};
 return <CourseSuiteHost binding={binding} session={session} page={s.page} onPage={page=>save({page})} answered={s.seen.length} flashcards={s.flashcards} onFlashcards={flashcards=>save({flashcards})} game={s.game} onGame={game=>save({game})}/>;}
createRoot(document.getElementById('app')).render(<App/>);` } });
  script = output.outputFiles.find(f => f.path.endsWith('.js'))!.text;
  css = output.outputFiles.find(f => f.path.endsWith('.css'))?.text ?? '';
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.CHROMIUM_PATH || undefined });
}, 30000);
afterAll(async () => { await browser?.close(); });
it('runs both assessments, notes, deck, matching and item tutor through the same signed-split host', async () => {
  const p = await browser.newPage(); p.setDefaultTimeout(5000);
  const failures: string[] = [];
  p.on('pageerror', e => failures.push(e.message));
  await p.route('**/*', r => { failures.push('Unexpected network request'); return r.abort(); });
  const button = (name: string) => p.getByRole('button', { name, exact: true });
  try {
    await p.setContent('<main id="app"></main>'); await p.addStyleTag({ content: css }); await p.addScriptTag({ content: script });
    await p.getByText('Reading meters · Fixture', { exact: true }).waitFor();
    const rejected: string[] = await p.evaluate(() => (window as any).rejections());
    expect(rejected).toHaveLength(27); expect(rejected.every(e => /Course suite:/.test(e))).toBe(true);
    expect(rejected.slice(-2)).toEqual(['Course suite: exam questions mismatch', 'Course suite: unsupported locale fr; signed-split supports English only']);
    await p.getByRole('radio').first().check(); await button('Confirm Answer').click();
    await button('AI Tutor').focus(); await p.keyboard.press('Enter');
    const box = p.getByRole('textbox'); expect(await box.evaluate(el => el === document.activeElement)).toBe(true);
    await box.fill('Which scale?'); await box.press('Enter');
    await p.getByText('Read from the index mark.', { exact: true }).waitFor(); await p.keyboard.press('Escape');
    expect(await button('AI Tutor').evaluate(el => el === document.activeElement)).toBe(true);
    expect(await p.evaluate(() => (window as any).turns)).toEqual([{ reference: { kind: 'practice', id: 'practice/0', feedback: 'meter-feedback-proof' }, messages: [{ role: 'user', content: 'Which scale?' }] }]);
    await button('Mock Exam').click(); await button('Start 25-minute mock now').click(); expect(await button('AI Tutor').count()).toBe(0);
    await p.getByRole('radio').first().check(); await button('Exit to overview').click(); await button('Mock Exam').click(); await button('Resume existing attempt').click();
    expect(await p.getByRole('radio').first().isChecked()).toBe(true); await button('Finish mock…').click(); await button('Submit final answers').click();
    await p.getByText('1 / 2 · Below pass threshold', { exact: true }).waitFor(); await button('Notes').click();
    await p.getByText('1 / 98 practice questions answered.', { exact: true }).waitFor(); await p.locator('.section-notes-card').last().click(); await p.getByText('Study the units marking.', { exact: true }).waitFor();
    await button('Mock Exam').click(); await button('Open submitted review').click(); await button('AI Tutor').waitFor(); expect(await p.evaluate(() => (window as any).restored)).toBe(1);
    await button('Flashcards').click(); await p.getByText('Marked to review in this tab: 0 of 2.', { exact: true }).waitFor(); await button('Reveal answer').click(); expect(await p.getByTestId('flashcard-back').innerText()).toBe('Marking for range'); await button('Review again').click();
    await button('Games').click(); for (const area of ['range', 'units']) { await button(`Find ${area}`).click(); await button(`Marking for ${area}`).click(); }
    await p.getByText('Round complete. 2 of 2 matched on the first try.', { exact: true }).waitFor();
    await button('Flashcards').click(); await button('Review marked cards').click(); expect(await p.getByTestId('flashcard-front').innerText()).toBe('Find range');
    expect(failures).toEqual([]);
  } finally { await p.close(); }
}, 20000);
