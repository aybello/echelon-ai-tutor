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
 const practiceFocus=window.singleQuestion ? new Set([practice[0].id]) : undefined;
 const session={saved:s,save,practiceFocus,changeModule:v=>save({practiceModule:v??'all',pid:''}),publicCourse:false,denied:()=>{throw Error('Denied');},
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
    const identity = p.locator('.suite-tools .echelon-course-copy');
    await identity.getByText('Reading meters', { exact: true }).waitFor();
    expect(await identity.locator('small').textContent()).toBe('Fixture');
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

it('keeps signed grades, short rounds and the topic rail in the shared practice workspace', async () => {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors: string[] = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(4500);
  const button = (name: string) => p.getByRole('button', { name, exact: true });
  const choices = p.getByRole('radio');
  const practice = p.locator('.suite-practice');
  const progress = practice.getByRole('progressbar');
  const rail = practice.getByRole('complementary', { name: 'This session' });
  const question = p.getByTestId('practice-question');
  const grade = async (index: number) => {
    await choices.nth(index).check();
    expect(await practice.locator('.practice-explanation, [data-result]').count()).toBe(0);
    await button('Confirm Answer').click();
    await button('AI Tutor').waitFor();
  };
  try {
    await p.setContent('<div class="machinist-course practice-screen learning-redesign"><div id="app"></div></div>');
    await p.addStyleTag({ content: 'body{margin:0}*{box-sizing:border-box}' + css });
    await p.addScriptTag({ content: script });
    await question.waitFor();
    expect(errors).toEqual([]);
    expect(await rail.count()).toBe(0);
    await grade(1);
    await rail.waitFor();
    expect(await rail.innerText()).toContain('0/1');
    expect(await p.evaluate(() => {
      const rail = document.querySelector('.practice-session-rail')!.getBoundingClientRect();
      const card = document.querySelector('.qs-question-card')!.getBoundingClientRect();
      return rail.left >= card.right && rail.right <= window.innerWidth;
    })).toBe(true);
    await button('AI Tutor').click();
    await p.getByRole('textbox').waitFor();
    expect(await rail.isVisible()).toBe(false);
    await p.keyboard.press('Escape');
    await rail.waitFor();
    await button('Next Question').click();
    expect(await question.innerText()).toBe('Read practice meter 1');
    await button('Retry mistakes (1)').click();
    expect(await question.innerText()).toBe('Read practice meter 0');
    expect(await progress.getAttribute('aria-valuenow')).toBe('0');
    await grade(0);
    expect(await rail.innerText()).toContain('1/1');
    await button('See results').click();
    await p.getByRole('heading', { name: 'Session Complete!' }).waitFor();
    await button('Return to course practice').click();
    expect(await question.innerText()).toBe('Read practice meter 1');
    expect(await progress.getAttribute('aria-valuenow')).toBe('1');
    expect(await button('Retry mistakes (1)').count()).toBe(0);

    await p.setViewportSize({ width: 320, height: 650 });
    await practice.locator('.practice-options summary').click();
    await p.getByLabel('Module', { exact: true }).selectOption('units');
    await practice.locator('.practice-options summary').click();
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect(await practice.locator('.qs-mode-card').first().getAttribute('title')).toBe('Continue the selected questions in course order');
    await practice.locator('.qs-mode-card').filter({ hasText: 'Quick 10' }).click();
    const prompts = new Set<string>();
    for (let i = 0; i < 10; i++) {
      await practice.getByRole('heading', { name: 'Question ' + (i + 1) + ' of 10' }).waitFor();
      const prompt = await question.innerText();
      prompts.add(prompt);
      expect(Number(prompt.split(' ').at(-1)) % 2).toBe(1);
      await grade(i === 0 ? 2 : 0);
      expect(await progress.getAttribute('aria-valuenow')).toBe(String(i + 1));
      expect(await rail.isVisible()).toBe(false);
      expect(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await button(i === 9 ? 'See results' : 'Next Question').click();
    }
    expect(prompts.size).toBe(10);
    await p.getByRole('heading', { name: 'Session Complete!' }).waitFor();
    expect(await p.locator('.practice-result-ring').innerText()).toBe('90%');
    await p.locator('.practice-misses summary').click();
    expect(await p.locator('.practice-misses li').innerText()).toContain('The scale begins at red.');
    await button('Retry mistakes (1)').click();
    expect(await question.innerText()).toBe([...prompts][0]);
    expect(await choices.count()).toBe(4);
    await practice.locator('.practice-options summary').click();
    await p.getByLabel('Module', { exact: true }).selectOption('range');
    expect(await question.innerText()).toBe('Read practice meter 0');
    expect(await progress.getAttribute('aria-valuemax')).toBe('49');
    expect(await practice.locator('.practice-explanation').count()).toBe(0);
    expect(await errors).toEqual([]);
  } finally { await p.close(); }
}, 30000);

it('keeps a small grade focus inside its signed pool, including restart and retry', async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 750 } });
  p.setDefaultTimeout(4500);
  const button = (name: string) => p.getByRole('button', { name, exact: true });
  const prompt = p.getByTestId('practice-question');
  try {
    await p.setContent('<main id="app"></main>');
    await p.evaluate(() => { (window as any).singleQuestion = true; });
    await p.addStyleTag({ content: css });
    await p.addScriptTag({ content: script });
    await p.getByRole('heading', { name: 'Question 1 of 1' }).waitFor();
    expect(await p.getByText('Quick 10', { exact: true }).count()).toBe(0);
    expect(await p.getByLabel('Module', { exact: true }).count()).toBe(0);
    await p.getByRole('radio').last().check();
    await button('Confirm Answer').click();
    await button('Start again').click();
    expect(await prompt.innerText()).toBe('Read practice meter 0');
    expect(await p.getByRole('radio').first().isEnabled()).toBe(true);
    await p.locator('.practice-options summary').click();
    await button('Retry 1 missed question').click();
    expect(await prompt.innerText()).toBe('Read practice meter 0');
    await p.getByRole('radio').first().check();
    await button('Confirm Answer').click();
    await button('See results').click();
    expect(await p.locator('.practice-result-ring').innerText()).toBe('100%');
  } finally { await p.close(); }
}, 18000);
