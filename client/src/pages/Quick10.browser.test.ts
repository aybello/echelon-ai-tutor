import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
let browser: Browser;
let script: string;
let workspaceCss: string;
const pageErrors: string[] = [];
afterEach(() => { expect(pageErrors.splice(0), "Unhandled browser page errors").toEqual([]); });
beforeAll(async () => {
  workspaceCss = (await Promise.all([
    "components/StudyWorkspace.css", "components/PracticeWorkspace.css", "components/QuizPage.css",
    "components/FocusedPractice.css", "components/AITutor.css", "components/TopicNotesDialog.css", "pages/Quick10.css",
  ].map(path => readFile(`${process.cwd()}/client/src/${path}`, "utf8")))).join("\n");
  const result = await build({ bundle: true, write: false, format: "iife", jsx: "automatic",
    loader: { ".css": "empty" },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
      import Quick10 from './client/src/pages/Quick10';
      import Quick10Button from './client/src/components/Quick10Button';
      import NextStepCard from './client/src/components/NextStepCard';
      createRoot(document.getElementById('root')).render(window.fixture==='cta'
        ? <><Quick10Button enabled={true} preferredCourseKey="machinist-429a"/><NextStepCard courseKey="machinist-429a"/></>
        : <QueryClientProvider client={new QueryClient()}><Quick10/></QueryClientProvider>);
    ` },
    plugins: [{ name: "synthetic-quick10", setup(builder) {
      builder.onResolve({filter:/^wouter$|^@\/lib\/trpc$|^@\/hooks\/usePageMeta$|^@\/components\/(AITutor|QuizGate|SiteNav)$|^@\/hooks\/useAssessmentActivity$/}, args=>({path:args.path,namespace:"fixture"}));
      builder.onLoad({filter:/.*/,namespace:"fixture"}, args=>({loader:"tsx",resolveDir:process.cwd(),contents: args.path==='wouter' ? `
        import React,{useState,useEffect} from 'react';
        const go=href=>{history.pushState({},'',href);dispatchEvent(new Event('popstate'))};
        export const Link=({href,children,...props})=><a href={href} {...props} onClick={e=>{e.preventDefault();go(href)}}>{children}</a>;
        export function useSearch(){const [s,set]=useState(location.search);useEffect(()=>{const fn=()=>set(location.search);addEventListener('popstate',fn);return()=>removeEventListener('popstate',fn)},[]);return s}
        export const useLocation=()=>[location.pathname,go];
      ` : args.path==='@/lib/trpc' ? `
        import { useState, useEffect } from 'react';
        function useEmail() {
          const [email,setEmail]=useState(window.actor||'synthetic-learner');
          useEffect(()=>{const update=()=>setEmail(window.actor);addEventListener('synthetic-actor',update);return()=>removeEventListener('synthetic-actor',update)},[]);
          return {data:{email}};
        }
        window.saves=[];window.starts=[];window.nextQueries=[];window.tutorRenders=[];window.tutorMounts=0;
        window.feedbackSaves=[];window.suggestionSaves=[];window.pulseSaves=[];
        const courses=[{courseKey:'class1-water',shortName:'Water',displayName:'Water'},{courseKey:'class2-water',shortName:'Water II',displayName:'Water II'}];
        const catalogue=()=>({courses:window.noCourses?[]:courses,currentCourseKey:window.noCourses||window.fixture==='unsupported'?'machinist-429a':'class1-water'});
        window.notesRequests=[];
        const client={quick10:{courses:{query:async()=>catalogue()}},quiz:{getModuleOverviews:{query:async input=>{
          window.notesRequests.push(input);
          if(window.holdNotes)await new Promise(resolve=>{window.releaseNotes=resolve});
          if(window.failNotes)throw Error('Synthetic notes failure');
          return {Safety:{title:'Safety',intro:'Révision de la sécurité',keyPoints:[],examTips:[]}};
        }}}};
        export const trpc={useUtils:()=>({client}),auth:{me:{useQuery:()=>({data:null})}},dashboardAuth:{me:{useQuery:useEmail}},featureRequests:{submit:{useMutation:options=>({isPending:false,mutate:input=>{window.suggestionSaves.push(input);if(window.failSuggestion)options.onError();else options.onSuccess({success:true})}})}},quick10:{courses:{useQuery:()=>({data:catalogue()})},
          start:{useMutation:()=>({mutateAsync:async input=>{
            window.starts.push(input);
            const progress = input.resume && input.resume.sessionId===window.confirmed?.sessionId
              ? {answered:window.confirmed.count,correct:window.confirmed.score} : null;
            const ids=progress ? input.resume.questionIds.slice(progress.answered)
              : Array.from({length:input.firstAttemptsOnly?1:input.questionCount},(_,i)=>i+1);
            return {courseKey:input.courseKey||'class1-water',courseName:'Synthetic water',locked:!!window.locked||window.fixture==='preview',
              attemptToken:'synthetic-receipt',progress,questions:ids.map(id=>({id,module:'Safety',
              difficulty:'medium',isCalc:false,question:'Synthetic question '+id,options:['Synthetic correct','Synthetic wrong']}))}
          }})},
          answer:{useMutation:()=>({mutateAsync:async input=>{window.saves.push(input);if(window.holdAnswer)await new Promise(resolve=>{window.releaseAnswer=resolve});if(window.failFirstAnswer&&window.saves.length===1)throw Error('Synthetic offline');return {saved:!window.unsavedAnswer,correct:input.selectedIndex===0,correctIndex:0,explanation:'Synthetic saved explanation',steps:[{l:'Given',c:'Synthetic worked step'}],tip:'Synthetic saved tip'}}})}},
          feedback:{submit:{useMutation:options=>({isPending:false,mutate:input=>{window.feedbackSaves.push(input);if(window.failFeedback)options.onError();else options.onSuccess({success:true})}})}},
          productPulse:{submit:{useMutation:()=>({isPending:false,error:null,mutateAsync:async input=>{window.pulseSaves.push(input);return {success:true}}})}},
          dashboard:{nextStep:{useQuery:(input,options)=>{window.nextQueries.push({input,options});return {data:{step:{message:'Continue with missed questions',buttonLabel:'Retry mistakes',action:{type:'missed-questions'}}}}}}}};
      ` : args.path==='@/components/AITutor' ? `
        import React,{useContext,useState} from 'react';
        import {TutorPanelPlacement} from '@/components/TutorPanelPlacement';
        export default function Tutor({onClose,...props}){
          const placement=useContext(TutorPanelPlacement);
          const [mount]=useState(()=>++window.tutorMounts);
          const [greeting]=useState(()=>props.examType+':'+props.question.id);
          const [draft,setDraft]=useState('');
          const context={...props,placement};window.tutorRenders.push(context);
          return <aside aria-label="AI Tutor" className={'ai-tutor-panel ai-tutor-panel--'+placement}>
            <div><button type="button" onClick={onClose}>Close AI Tutor</button></div>
            <output data-testid="tutor-context">{JSON.stringify(context)}</output>
            <p data-testid="tutor-mount">{mount+':'+greeting}</p>
            <input aria-label="Synthetic tutor draft" value={draft} onChange={e=>setDraft(e.target.value)}/>
          </aside>
        }
      ` : args.path==='@/components/QuizGate' ? 'export default function Gate(){return null}'
        : args.path==='@/components/SiteNav' ? 'import React from "react"; export default function SiteNav(){return <header className="echelon-site-header"><nav aria-label="Echelon navigation">Course navigation</nav></header>}'
        : args.path==='@/hooks/useAssessmentActivity' ? 'export const useAssessmentActivity=()=>({observe:()=>{},retry:async()=>{},saveError:null});'
        : 'export const usePageMeta=()=>{};' }));
    }}],
  });
  script=result.outputFiles[0].text;
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || process.env.UI_TEST_CHROMIUM_PATH;
  browser=await chromium.launch({headless:true,...(executablePath ? { executablePath } : {})});
},30000);
afterAll(async()=>{await browser?.close()});
async function setup(width:number, fixture="quiz", noCourses=false, failFirstAnswer=false, search="?course=class1-water"){
  const page=await browser.newPage({viewport:{width,height:900}});
  page.on('pageerror', error => { pageErrors.push(error.stack ?? error.message); });
  await page.route('**/*',route=>route.request().url().startsWith('https://synthetic.echelon.test/')?route.fulfill({contentType:'text/html',body:'<div id="root"></div>'}):route.abort());
  await page.goto('https://synthetic.echelon.test/quick-10'+search);
  await page.evaluate(({fixture,noCourses,failFirstAnswer})=>Object.assign(window,{fixture,noCourses,failFirstAnswer}),{fixture,noCourses,failFirstAnswer});
  await page.addScriptTag({content:script});return page;
}
describe('Quick 10 synthetic browser interactions',()=>{
  it("loads the Quebec bank’s notes on request and retries without repeating an answer", async () => {
    const page = await setup(390, "quiz", false, false, "?course=qc-opa");
    try {
      const requests = () => page.evaluate(() => (window as any).notesRequests);
      const trigger = page.getByRole("button", { name: "Lire les notes du sujet" });
      await page.getByTestId("practice-question").waitFor();
      expect(await page.locator(".practice-page").getAttribute("lang")).toBe("fr-CA");
      expect(await page.locator(".practice-position").innerText()).toBe("Question 1 sur 10");
      expect(await page.getByRole("region", { name: "Question de pratique et explication" }).count()).toBe(1);
      expect(await page.getByRole("combobox", { name: "Cours" }).inputValue()).toBe("qc-opa");
      expect(await page.getByRole("link", { name: /Tableau de bord/ }).getAttribute("href")).toBe("/dashboard?course=qc-opa");
      expect(await trigger.count()).toBe(0);
      await page.getByRole("button", { name: /Synthetic wrong/ }).click();
      await trigger.waitFor();
      expect(await page.locator(".practice-result-label").innerText()).toContain("Mauvaise réponse");
      expect(await page.getByRole("region", { name: "Solution détaillée" }).count()).toBe(1);
      expect(await page.getByRole("button", { name: "Question suivante" }).count()).toBe(1);
      expect(await page.getByRole("button", { name: "Demander au tuteur IA" }).count()).toBe(1);
      expect(await requests()).toEqual([]);
      await page.evaluate(() => { Object.assign(window, { holdNotes: true, failNotes: true }); });
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "Notes d’étude" });
      expect(await dialog.getByRole("status").textContent()).toBe("Chargement des notes d’étude…");
      await expect.poll(requests).toEqual([{ bankKey: "qc-opa-aqueduc" }]);
      await page.evaluate(() => { (window as any).holdNotes = false; (window as any).releaseNotes(); });
      await dialog.getByRole("alert").waitFor();
      await page.evaluate(() => { (window as any).failNotes = false; });
      await dialog.getByRole("button", { name: "Réessayer de charger les notes" }).click();
      await dialog.getByText("Révision de la sécurité").waitFor();
      expect(await requests()).toEqual([{ bankKey: "qc-opa-aqueduc" }, { bankKey: "qc-opa-aqueduc" }]);
      await dialog.getByRole("button", { name: "Retour à la question 1" }).click();
      await dialog.waitFor({ state: "detached" });
      expect(await trigger.evaluate(el => el === document.activeElement)).toBe(true);
      expect(await page.getByTestId("practice-question").innerText()).toBe("Synthetic question 1");
      expect(await page.evaluate(() => [(window as any).starts.length, (window as any).saves.length])).toEqual([1, 1]);
    } finally { await page.close(); }
  });

  it("keeps Quebec retry, feedback and results in French and preserves the course on return", async () => {
    const page = await setup(390, "quiz", false, true, "?course=qc-opa&questions=1");
    try {
      await page.getByRole("button", { name: /Synthetic correct/ }).click();
      const retry = page.getByRole("button", { name: "Renvoyer la réponse initiale A" });
      await retry.waitFor();
      expect(await page.getByRole("alert").innerText()).toContain("Impossible de joindre le serveur.");
      await retry.click();
      await page.getByRole("button", { name: "Voir mon résultat" }).click();
      const result = page.getByRole("region", { name: "Votre résultat" });
      expect(await result.innerText()).toContain("1 sur 1");
      expect(await result.getByRole("link", { name: "Retour au tableau de bord" }).getAttribute("href")).toBe("/dashboard?course=qc-opa");
    } finally { await page.close(); }
  });

  it("refreshes the shared WPI round on a market switch without changing the course", async () => {
    const page = await setup(390, "quiz", false, false, "?course=wpi-class3-water&country=US&state=WA");
    try {
      const starts = () => page.evaluate(() => (window as any).starts);
      await page.getByText("Synthetic question 1", { exact: true }).waitFor();
      expect((await starts()).at(-1)).toMatchObject({ courseKey: "wpi-class3-water", usPractice: true });
      expect(await page.getByRole("link", { name: /Dashboard/ }).getAttribute("href")).toBe("/dashboard?course=wpi-class3-water&country=US&state=WA");
      await page.evaluate(() => {
        history.pushState({}, "", "?course=wpi-class3-water&province=BC");
        dispatchEvent(new Event("popstate"));
      });
      await expect.poll(async () => (await starts()).length).toBe(2);
      expect((await starts()).at(-1)).not.toHaveProperty("usPractice");
      expect(await page.getByRole("link", { name: /Dashboard/ }).getAttribute("href")).toBe("/dashboard?course=wpi-class3-water&province=BC");
    } finally { await page.close(); }
  });

  for(const width of [390,1440]) it(`chooses a course, saves ten answers and follows the next step at ${width}px`,async()=>{
    const page=await setup(width);
    try{
      await page.getByText('Synthetic question 1',{exact:true}).waitFor();
      expect(await page.locator('.practice-page.practice-screen.learning-redesign > .echelon-site-header').count()).toBe(1);
      expect(await page.locator('.practice-screen-main .practice-header .practice-header-inner').count()).toBe(1);
      expect(await page.locator('.practice-content .qs-question-card .qs-option').count()).toBe(2);
      expect(await page.getByRole('button',{name:'Leave a review'}).count()).toBe(0);
      expect(await page.getByRole('navigation',{name:'Echelon navigation'}).count()).toBe(1);
      await page.getByRole('combobox').selectOption('class2-water');
      await expect.poll(()=>page.evaluate(()=>(window as any).starts.at(-1).courseKey)).toBe('class2-water');
      for(let i=0;i<10;i++){
        await page.getByText(`Synthetic question ${i+1}`,{exact:true}).waitFor();
        await page.getByRole('button',{name:/Synthetic correct/}).focus();
        await page.keyboard.press('Enter');
        await page.getByText('Synthetic saved explanation',{exact:true}).waitFor();
        const next=page.getByRole('button',{name:i===9?'See my result':'Next question'});
        await expect.poll(()=>next.evaluate(el=>el===document.activeElement)).toBe(true);
        await page.keyboard.press('Enter');
      }
      await page.getByText('10 of 10',{exact:true}).waitFor();
      expect(await page.evaluate(()=>(window as any).saves.length)).toBe(10);
      await page.getByRole('button',{name:'Leave a review'}).click();
      await page.getByRole('dialog',{name:'Share your experience'}).waitFor();
      const google=page.getByRole('link',{name:/Write a Google review/});
      expect(await google.getAttribute('href')).toBe('https://g.page/r/CWsjBbkUlS8rEBM/review');
      await page.getByRole('button',{name:'1 star: Poor',exact:true}).click();
      expect(await google.count()).toBe(1);
      await page.getByRole('textbox',{name:/Tell us more/}).fill('Synthetic review, never sent to production');
      await page.evaluate(()=>{(window as any).failFeedback=true});
      await page.getByRole('dialog',{name:'Share your experience'}).getByRole('button',{name:'Send private feedback',exact:true}).click();
      await page.getByRole('alert').waitFor();
      expect(await page.getByRole('textbox',{name:/Tell us more/}).inputValue()).toBe('Synthetic review, never sent to production');
      await page.evaluate(()=>{(window as any).failFeedback=false});
      await page.getByRole('button',{name:'Retry saving feedback'}).click();
      await page.getByText(/Your feedback has been saved privately/).waitFor();
      expect(await page.evaluate(()=>(window as any).feedbackSaves.at(-1))).toMatchObject({examType:'class2-water',feedbackType:'quick10',rating:1});
      await page.getByRole('button',{name:'Done',exact:true}).click();
      expect(await page.getByRole('dialog').count()).toBe(0);
      await page.getByRole('button',{name:'Suggest an improvement',exact:true}).click();
      await page.getByRole('dialog',{name:'Suggest an improvement',exact:true}).waitFor();
      await page.getByRole('textbox',{name:'What should we add or improve?'}).fill('Synthetic suggestion, not a real submission');
      await page.evaluate(()=>{(window as any).failSuggestion=true});
      await page.getByRole('button',{name:'Send suggestion',exact:true}).click();
      await page.getByRole('alert').waitFor();
      expect(await page.getByRole('textbox',{name:'What should we add or improve?'}).inputValue()).toContain('Synthetic suggestion');
      await page.evaluate(()=>{(window as any).failSuggestion=false});
      await page.getByRole('button',{name:'Retry saving suggestion',exact:true}).click();
      await page.getByText(/Your suggestion has been saved privately/).waitFor();
      expect(await page.evaluate(()=>(window as any).suggestionSaves.at(-1))).toMatchObject({courseKey:'class2-water',source:'quick10',pagePath:'/quick-10',followUpAllowed:false});
      await page.getByRole('button',{name:'Done',exact:true}).click();
      expect(await page.getByRole('complementary',{name:'Help improve Echelon'}).count()).toBe(0);
      await page.getByRole('link',{name:/Retry mistakes/}).click();
      expect(new URL(page.url()).pathname).toBe('/class2-water');
      expect(new URL(page.url()).searchParams.get('mode')).toBe('missed');
    }finally{await page.close()}
  },30000);
  it('uses the shared layout on narrow screens and never reveals grades until the one-tap save returns',async()=>{
    const page=await setup(320);
    try{
      await page.addStyleTag({content:'*,*::before,*::after{box-sizing:border-box}body{margin:0}'+workspaceCss});
      await page.getByText('Synthetic question 1',{exact:true}).waitFor();
      const heading=page.locator('.focused-practice .practice-position');
      const progress=page.getByRole('progressbar');
      expect(await heading.innerText()).toBe('Question 1 of 10');
      expect(await page.locator('.practice-question-meta .practice-module').innerText()).toBe('Safety');
      expect(await page.locator('.practice-level').getAttribute('data-level')).toBe('medium');
      expect(await page.locator('.practice-choices .qs-option-letter').allTextContents()).toEqual(['A','B']);
      expect(await progress.getAttribute('aria-valuenow')).toBe('0');
      const bounds=await page.locator('.practice-session-stats, .quick10-header-actions, .practice-progress, .practice-exam-context').evaluateAll(els=>els.map(el=>el.getBoundingClientRect()));
      expect(bounds).toHaveLength(4);
      for(let i=1;i<bounds.length;i++) expect(bounds[i]!.top).toBeGreaterThanOrEqual(bounds[i-1]!.bottom);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.evaluate(()=>{(window as any).holdAnswer=true});
      await page.getByRole('button',{name:/Synthetic wrong/}).click();
      await page.getByText('Checking your answer…',{exact:true}).waitFor();
      expect(await page.locator('.qs-option[data-result], .practice-explanation').count()).toBe(0);
      expect(await progress.getAttribute('aria-valuenow')).toBe('0');
      await page.evaluate(()=>(window as any).releaseAnswer());
      await page.getByText('Synthetic saved explanation',{exact:true}).waitFor();
      expect(await page.locator('.qs-option[data-result="correct"] .qs-option-letter').innerText()).toBe('A');
      expect(await page.locator('.qs-option[data-result="wrong"] .qs-option-letter').innerText()).toBe('B');
      expect(await page.evaluate(()=>(window as any).saves.map((s:any)=>s.selectedIndex))).toEqual([1]);
      expect(await progress.getAttribute('aria-valuenow')).toBe('1');
      await page.getByRole('button',{name:'Next question'}).click();
      await page.getByText('Synthetic question 2',{exact:true}).waitFor();
      await expect.poll(()=>page.getByTestId('practice-question').evaluate(el=>el===document.activeElement)).toBe(true);
    }finally{await page.close()}
  },30000);
  it('retains the original answer and operation through a failed save in the shared workspace',async()=>{
    const page=await setup(390,'quiz',false,true);
    try{
      await page.getByRole('button',{name:/Synthetic wrong/}).click();
      const retry=page.getByRole('button',{name:'Retry original answer B'});
      await retry.waitFor();
      expect(await page.getByRole('button',{name:/Synthetic correct/}).isDisabled()).toBe(true);
      await retry.click();
      await page.getByText('Synthetic saved explanation',{exact:true}).waitFor();
      expect(await page.evaluate(()=>JSON.stringify((window as any).saves[0])===JSON.stringify((window as any).saves[1]))).toBe(true);
      expect(await page.getByRole('region',{name:'Step-by-step solution'}).count()).toBe(1);
      expect(await page.getByText('Synthetic worked step',{exact:true}).count()).toBe(1);
      expect(await page.getByRole('button',{name:'Next question'}).count()).toBe(1);
    }finally{await page.close()}
  },30000);
  for(const width of [390,1440]) it(`opens the tutor in place with only the current unanswered question at ${width}px`,async()=>{
    const page=await setup(width);
    try{
      await page.addStyleTag({content:'*,*::before,*::after{box-sizing:border-box}body{margin:0}'+workspaceCss});
      await page.getByText('Synthetic question 1',{exact:true}).waitFor();
      const url=page.url();
      const trigger=page.getByRole('button',{name:'Ask AI Tutor'});
      expect(await trigger.getAttribute('aria-expanded')).toBe('false');
      await trigger.click();
      await page.getByRole('complementary',{name:'AI Tutor'}).waitFor();
      expect(await trigger.getAttribute('aria-expanded')).toBe('true');
      const context=JSON.parse(await page.getByTestId('tutor-context').innerText());
      expect(context).toEqual({question:{id:1,module:'Safety',q:'Synthetic question 1',options:['Synthetic correct','Synthetic wrong'],isCalc:false},
        examType:'class1-water',userAnswer:null,history:[],patternMode:false,placement:'workspace'});
      expect(await page.locator('.practice-screen.has-tutor > .practice-tutor-slot .ai-tutor-panel--workspace').count()).toBe(1);
      const question=await page.locator('.practice-screen-main').boundingBox();
      const tutor=await page.locator('.practice-tutor-slot').boundingBox();
      expect(question).not.toBeNull();expect(tutor).not.toBeNull();
      if(width>720){expect(tutor!.x).toBeGreaterThanOrEqual(question!.x+question!.width-1)}
      else{expect(tutor!.y).toBeGreaterThanOrEqual(question!.y+question!.height-1)}
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      expect(page.url()).toBe(url);
      expect(await page.evaluate(()=>(window as any).saves)).toEqual([]);
      expect(await page.evaluate(()=>(window as any).starts.length)).toBe(1);
      await page.getByRole('textbox',{name:'Synthetic tutor draft'}).fill('Old conversation');
      const mount=await page.getByTestId('tutor-mount').innerText();
      await page.getByRole('button',{name:'Close AI Tutor'}).click();
      expect(await page.getByRole('complementary',{name:'AI Tutor'}).count()).toBe(0);
      expect(await trigger.getAttribute('aria-expanded')).toBe('false');
      await trigger.click();
      expect(await page.getByRole('textbox',{name:'Synthetic tutor draft'}).inputValue()).toBe('');
      expect(await page.getByTestId('tutor-mount').innerText()).not.toBe(mount);
      expect(page.url()).toBe(url);
    }finally{await page.close()}
  },30000);
  it('passes the actual selection while checking, then adds only successfully revealed answer data',async()=>{
    const page=await setup(1440);
    try{
      await page.getByRole('button',{name:'Ask AI Tutor'}).click();
      await page.evaluate(()=>{(window as any).holdAnswer=true});
      await page.getByRole('button',{name:/Synthetic wrong/}).click();
      await page.getByText('Checking your answer…',{exact:true}).waitFor();
      const checking=JSON.parse(await page.getByTestId('tutor-context').innerText());
      expect(checking.userAnswer).toBe(1);
      for(const field of ['correct','correctIndex','correctAnswer','explanation','steps','tip','wrongExp']) expect(checking.question).not.toHaveProperty(field);
      await page.evaluate(()=>(window as any).releaseAnswer());
      await page.getByText('Synthetic saved explanation',{exact:true}).waitFor();
      const revealed=JSON.parse(await page.getByTestId('tutor-context').innerText());
      expect(revealed).toMatchObject({userAnswer:1,examType:'class1-water',question:{id:1,correct:0,explanation:'Synthetic saved explanation',steps:[{l:'Given',c:'Synthetic worked step'}],tip:'Synthetic saved tip'}});
      await page.getByRole('button',{name:'Close AI Tutor'}).click();
      await page.getByRole('button',{name:'Ask AI Tutor'}).click();
      expect(JSON.parse(await page.getByTestId('tutor-context').innerText())).toEqual(revealed);
      expect(await page.evaluate(()=>(window as any).saves.length)).toBe(1);
      expect(new URL(page.url()).pathname).toBe('/quick-10');
    }finally{await page.close()}
  },30000);
  for(const failure of ['offline','unconfirmed']) it(`does not expose answer fields after an ${failure} save and preserves the original retry`,async()=>{
    const page=await setup(390,'quiz',false,failure==='offline');
    try{
      if(failure==='unconfirmed')await page.evaluate(()=>{(window as any).unsavedAnswer=true});
      await page.getByRole('button',{name:'Ask AI Tutor'}).click();
      await page.getByRole('button',{name:/Synthetic wrong/}).click();
      const retry=page.getByRole('button',{name:'Retry original answer B'});
      await retry.waitFor();
      const context=JSON.parse(await page.getByTestId('tutor-context').innerText());
      expect(context.userAnswer).toBe(1);
      for(const field of ['correct','correctIndex','correctAnswer','explanation','steps','tip','wrongExp']) expect(context.question).not.toHaveProperty(field);
      expect(await page.getByText('Synthetic saved explanation',{exact:true}).count()).toBe(0);
      await page.evaluate(()=>{(window as any).unsavedAnswer=false});
      await retry.click();
      await page.getByText('Synthetic saved explanation',{exact:true}).waitFor();
      expect(await page.evaluate(()=>JSON.stringify((window as any).saves[0])===JSON.stringify((window as any).saves[1]))).toBe(true);
      expect(JSON.parse(await page.getByTestId('tutor-context').innerText())).toMatchObject({userAnswer:1,question:{correct:0}});
    }finally{await page.close()}
  },30000);
  it('closes and remounts without stale answers or conversation on next question, course, and actor transitions',async()=>{
    const page=await setup(1440);
    try{
      await page.getByRole('button',{name:/Synthetic wrong/}).click();
      await page.getByText('Synthetic saved explanation',{exact:true}).waitFor();
      const trigger=page.getByRole('button',{name:'Ask AI Tutor'});
      await trigger.click();
      await page.getByRole('textbox',{name:'Synthetic tutor draft'}).fill('Previous question');
      const firstMount=await page.getByTestId('tutor-mount').innerText();
      await page.getByRole('button',{name:'Next question'}).click();
      await page.getByText('Synthetic question 2',{exact:true}).waitFor();
      expect(await page.getByRole('complementary',{name:'AI Tutor'}).count()).toBe(0);
      await trigger.click();
      let context=JSON.parse(await page.getByTestId('tutor-context').innerText());
      expect(context).toMatchObject({userAnswer:null,examType:'class1-water',question:{id:2,q:'Synthetic question 2'}});
      expect(context.question).not.toHaveProperty('correct');
      expect(await page.getByTestId('tutor-mount').innerText()).not.toBe(firstMount);
      expect(await page.getByRole('textbox',{name:'Synthetic tutor draft'}).inputValue()).toBe('');
      await page.getByRole('textbox',{name:'Synthetic tutor draft'}).fill('Previous course');
      await page.getByRole('combobox').selectOption('class2-water');
      await page.getByText('Synthetic question 1',{exact:true}).waitFor();
      expect(await page.getByRole('complementary',{name:'AI Tutor'}).count()).toBe(0);
      await trigger.click();
      context=JSON.parse(await page.getByTestId('tutor-context').innerText());
      expect(context).toMatchObject({userAnswer:null,examType:'class2-water',question:{id:1}});
      expect(context.question).not.toHaveProperty('correct');
      expect(await page.getByTestId('tutor-mount').innerText()).toContain('class2-water:1');
      expect(await page.getByRole('textbox',{name:'Synthetic tutor draft'}).inputValue()).toBe('');
      await page.getByRole('textbox',{name:'Synthetic tutor draft'}).fill('Previous learner');
      await page.evaluate(()=>{(window as any).actor='another-synthetic-learner';dispatchEvent(new Event('synthetic-actor'))});
      await expect.poll(()=>page.evaluate(()=>(window as any).starts.length)).toBe(3);
      await page.getByText('Synthetic question 1',{exact:true}).waitFor();
      expect(await page.getByRole('complementary',{name:'AI Tutor'}).count()).toBe(0);
      await trigger.click();
      expect(await page.getByRole('textbox',{name:'Synthetic tutor draft'}).inputValue()).toBe('');
      expect(JSON.parse(await page.getByTestId('tutor-context').innerText())).toMatchObject({userAnswer:null,examType:'class2-water',question:{id:1}});
      expect(new URL(page.url()).pathname).toBe('/quick-10');
    }finally{await page.close()}
  },30000);
  it('supports the tutor entry deep link once, removes it on close, and resets for a new session',async()=>{
    const page=await setup(390,'quiz',false,false,'?course=class1-water&questions=1&panel=tutor');
    try{
      await page.getByRole('complementary',{name:'AI Tutor'}).waitFor();
      expect(JSON.parse(await page.getByTestId('tutor-context').innerText()).userAnswer).toBe(null);
      await page.getByRole('button',{name:'Close AI Tutor'}).click();
      expect(new URL(page.url()).searchParams.has('panel')).toBe(false);
      expect(new URL(page.url()).searchParams.get('course')).toBe('class1-water');
      expect(new URL(page.url()).searchParams.get('questions')).toBe('1');
      await page.getByRole('button',{name:/Synthetic correct/}).click();
      await page.getByText('Synthetic saved explanation',{exact:true}).waitFor();
      expect(await page.getByRole('complementary',{name:'AI Tutor'}).count()).toBe(0);
      await page.getByRole('button',{name:'Ask AI Tutor'}).click();
      await page.getByRole('textbox',{name:'Synthetic tutor draft'}).fill('Previous session');
      const mount=await page.getByTestId('tutor-mount').innerText();
      await page.getByRole('button',{name:'See my result'}).click();
      await page.getByText('1 of 1',{exact:true}).waitFor();
      expect(await page.getByRole('complementary',{name:'AI Tutor'}).count()).toBe(0);
      await page.getByRole('button',{name:'Another Quick 10'}).click();
      await expect.poll(()=>page.evaluate(()=>(window as any).starts.length)).toBe(2);
      await page.getByText('Synthetic question 1',{exact:true}).waitFor();
      expect(await page.getByRole('complementary',{name:'AI Tutor'}).count()).toBe(0);
      await page.getByRole('button',{name:'Ask AI Tutor'}).click();
      expect(await page.getByTestId('tutor-mount').innerText()).not.toBe(mount);
      expect(await page.getByRole('textbox',{name:'Synthetic tutor draft'}).inputValue()).toBe('');
      const context=JSON.parse(await page.getByTestId('tutor-context').innerText());
      expect(context.userAnswer).toBe(null);expect(context.question).not.toHaveProperty('correct');
      expect(new URL(page.url()).pathname).toBe('/quick-10');
    }finally{await page.close()}
  },30000);
  it('falls back from an unsupported selection and suppresses its unsupported next-step flow',async()=>{
    const page=await setup(390,'cta');
    try{
      await page.getByRole('link',{name:/Quick 10/}).waitFor();
      expect(await page.getByRole('link',{name:/Quick 10/}).getAttribute('href')).toContain('course=class1-water');
      expect(await page.getByRole('region',{name:'What next'}).count()).toBe(0);
      expect(await page.evaluate(()=>(window as any).nextQueries.every((q:any)=>q.options.enabled===false))).toBe(true);
    }finally{await page.close()}
    const empty=await setup(390,'cta',true);
    try{await empty.waitForTimeout(50);expect(await empty.getByRole('link',{name:/Quick 10/}).count()).toBe(0)}finally{await empty.close()}
  });
});

it("issues the eligible catalogue course explicitly on a bare entry with an unsupported focus", async () => {
  const page = await setup(390, "unsupported", false, false, "");
  try {
    await page.getByText("Synthetic question 1", { exact: true }).waitFor();
    expect(await page.getByRole("combobox").inputValue()).toBe("class1-water");
    expect(await page.evaluate(() => (window as any).starts.map((s: any) => s.courseKey))).toEqual(["class1-water"]);
  } finally { await page.close(); }
});

it("displays the actual OIT preview alongside the learner's two other courses", async () => {
  const page = await setup(390, "preview", false, false, "?course=oit");
  try {
    await page.getByText(/trying the free preview/).waitFor();
    expect(await page.getByRole("combobox").inputValue()).toBe("oit");
    expect(await page.locator("option").evaluateAll(options => options.map(o => o.getAttribute("value"))))
      .toEqual(["oit", "class1-water", "class2-water"]);
    expect(await page.evaluate(() => (window as any).starts.map((s: any) => s.courseKey))).toEqual(["oit"]);
  } finally { await page.close(); }
});

it("keeps first-attempt practice scoped when switching courses", async () => {
  const page = await setup(390, "quiz", false, false, "?course=class1-water&questions=new");
  try {
    await page.getByText("Synthetic question 1", { exact: true }).waitFor();
    expect(await page.getByText(/First attempts · Synthetic water/).count()).toBe(1);
    await page.locator(".quick10-course-input").selectOption("class2-water");
    await expect.poll(() => page.evaluate(() => (window as any).starts.at(-1))).toMatchObject({
      courseKey: "class2-water", firstAttemptsOnly: true, questionCount: 10,
    });
    await page.getByRole("button", { name: /Synthetic correct/ }).click();
    await page.getByRole("button", { name: "See my result" }).click();
    await page.getByText("1 of 1", { exact: true }).waitFor();
    expect(await page.getByRole("link", { name: "Back to dashboard" }).getAttribute("href")).toBe("/dashboard?course=class2-water&view=progress");
  } finally {
    await page.close();
  }
});

for (const width of [390, 1280]) it(`resumes question three and the confirmed score across a reload at ${width}px`, async () => {
  const page = await setup(width);
  try {
    for (const name of [/Synthetic correct/, /Synthetic wrong/]) {
      await page.getByRole("button", { name }).click();
      await page.getByRole("button", { name: "Next question" }).click();
    }
    await page.getByText("Synthetic question 3", { exact: true }).waitFor();
    const answers = await page.evaluate(() => (window as any).saves);
    expect(answers).toHaveLength(2);
    const storage = await page.evaluate(() => JSON.stringify(sessionStorage));
    expect(storage).toContain(answers[0].sessionId);
    expect(storage).not.toMatch(/synthetic-learner|synthetic-receipt|Synthetic question|operationId|accessToken|selectedIndex|correct/i);
    await page.reload();
    await page.evaluate(sessionId => { (window as any).confirmed = { sessionId, count: 2, score: 1 }; }, answers[0].sessionId);
    await page.addScriptTag({ content: script });
    await page.getByText("Synthetic question 3", { exact: true }).waitFor();
    expect(await page.locator(".practice-position").innerText()).toBe("Question 3 of 10");
    expect(await page.evaluate(() => (window as any).saves)).toEqual([]);
    expect(await page.evaluate(() => (window as any).starts[0].resume.questionIds)).toEqual([1,2,3,4,5,6,7,8,9,10]);
    for (let i = 3; i <= 10; i++) {
      await page.getByRole("button", { name: /Synthetic correct/ }).click();
      await page.getByRole("button", { name: i === 10 ? "See my result" : "Next question" }).click();
    }
    await page.getByText("9 of 10", { exact: true }).waitFor();
    const resumed = await page.evaluate(() => (window as any).saves);
    expect(resumed.map((row: any) => row.questionId)).toEqual([3,4,5,6,7,8,9,10]);
    expect(resumed.every((row: any) => row.sessionId === answers[0].sessionId)).toBe(true);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(answers[0].sessionId);
  } finally { await page.close(); }
}, 30000);

it("keeps the round hint private to one actor and drops it when the server declines resumption", async () => {
  const page = await setup(390);
  try {
    await page.getByRole("button", { name: /Synthetic correct/ }).click();
    await page.getByRole("button", { name: "Next question" }).click();
    await page.evaluate(() => { (window as any).actor = "other"; dispatchEvent(new Event("synthetic-actor")); });
    await page.getByText("Synthetic question 1", { exact: true }).waitFor();
    expect(await page.evaluate(() => (window as any).starts.at(-1).resume)).toBeUndefined();
    await page.evaluate(() => { (window as any).actor = "synthetic-learner"; dispatchEvent(new Event("synthetic-actor")); });
    await page.getByText(/couldn’t verify the previous round/).waitFor();
    expect(await page.evaluate(() => (window as any).starts.at(-1).resume)).toBeDefined();
    expect(await page.evaluate(() => (window as any).saves.length)).toBe(1);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain("quick10:v1:");
  } finally { await page.close(); }
}, 20000);

it("uses a new OIT preview when paid access changes across a refresh", async () => {
  const page = await setup(390, "quiz", false, false, "?course=oit");
  try {
    await page.getByRole("button", { name: /Synthetic correct/ }).click();
    await page.getByRole("button", { name: "Next question" }).click();
    const saved = await page.evaluate(() => (window as any).saves[0].sessionId);
    await page.reload();
    await page.evaluate(() => { (window as any).locked = true; });
    await page.addScriptTag({ content: script });
    await page.getByText(/couldn’t verify the previous round/).waitFor();
    await page.getByText(/trying the free preview/).waitFor();
    expect(await page.locator(".practice-position").innerText()).toBe("Question 1 of 10");
    expect(await page.evaluate(() => (window as any).starts[0].resume)).toMatchObject({ sessionId: saved, locked: false });
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain(saved);
    expect(await page.evaluate(() => (window as any).saves)).toEqual([]);
  } finally { await page.close(); }
}, 20000);

it("keeps the confirmed OIT wastewater round usable when tab storage is full", async () => {
  const page = await setup(390, "quiz", false, false, "?course=oit-ww");
  try {
    await page.evaluate(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith("echelon:quick10:")) throw new DOMException("Full", "QuotaExceededError");
        write.call(this, key, value);
      };
    });
    await page.getByRole("button", { name: /Synthetic correct/ }).click();
    await page.getByText(/Refreshing starts a new round/).waitFor();
    await page.getByRole("button", { name: "Next question" }).click();
    await page.getByText("Synthetic question 2", { exact: true }).waitFor();
    expect(await page.evaluate(() => (window as any).saves.length)).toBe(1);
    expect(await page.evaluate(() => (window as any).starts.length)).toBe(1);
    expect(await page.evaluate(() => JSON.stringify([sessionStorage, localStorage]))).not.toContain("quick10:v1:");
  } finally { await page.close(); }
}, 20000);
