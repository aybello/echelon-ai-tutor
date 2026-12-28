import { existsSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";

// The unmodified release list must keep every draft tool unavailable. A second
// in-memory build exercises the real study route, course registry, quiz, access
// check, flashcards and profile picker without enabling an actual product.
let browser: Browser;
let inactive: string;
let preview: string;
const fixtures: Record<string, string> = {
  "@/components/SiteNav": "export default ()=>null;",
  "@/components/SiteFooter": "export default ()=>null;",
  "@/components/AITutor": "export default ()=>null;",
  "@/components/MockExamShell": `
    export default function Mock({qcProfile,examDuration,examQuestions,passThreshold,stream,productKey}){
      return <output data-testid="mock-props">{JSON.stringify({qcProfile,examDuration,examQuestions,passThreshold,stream,productKey})}</output>;
    }`,
  "@/components/ScoreHistory": "export default ()=>null;",
  "@/components/NextStepCard": "export default ()=>null;",
  "@/components/FeedbackModal": "export default ()=>null;",
  "@/components/ProductPulse": "export default ()=>null;",
  "@/components/PreviewStudyPlanPrompt": "export default ()=>null;",
  "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
  "@/hooks/useGeoRegion": "export const useGeoRegion=()=>({isUS:false});",
  "@/hooks/useLearningActivitySession": "export const useLearningActivitySession=()=>{};",
  "@/hooks/useAssessmentActivity": "const observe=()=>{},retry=async()=>{};export const useAssessmentActivity=()=>({observe,observeFor:observe,retry,saveError:null});",
  "@/lib/reviewFunnel": "export const shouldShowReviewPrompt=()=>false,GOOGLE_REVIEW_URL='',markReviewPromptShown=()=>{},markAsReviewed=()=>{};",
  "@/lib/anonymousAnalytics": "export const getAnonymousAnalyticsId=()=>undefined;",
  "@/lib/marketingAnalytics": "export const getMarketingAttribution=()=>({}),paidCheckoutContext=()=>({});",
  "@/_core/hooks/useAuth": "export const useAuth=()=>({user:null,isAuthenticated:false,loading:false});",
  "@/lib/trpc": `
    import {useQuery} from '@tanstack/react-query';
    const empty=[]; const missed={questions:empty,total:0};
    const access=location.pathname.includes('/cartes/') && !location.search ? {hasAccess:true,recoveryOwner:'b'.repeat(64)} : {hasAccess:false};
    const questions=Array.from({length:15},(_,i)=>({id:i+1,module:'Réseau',difficulty:'medium',question:'Question synthétique '+(i+1),options:['Alpha','Bravo','Charlie','Delta'],correctIndex:0,explanation:'Explication synthétique.',isCalc:false}));
    const meta={totalQuestions:250,modules:['Réseau'],moduleTargets:null,formulaLinks:null};
    window.calls={meta:[],full:[],preview:[],access:[]};
    function data(path,input){
      if(path==='quiz.getBankMeta'){window.calls.meta.push(input.bankKey);return ['qc-ow1-station-mecanisee','qc-ow2-etang-aere'].includes(input.bankKey)?meta:null;}
      if(path==='quiz.getModuleOverviews')return null;
      if(path==='quiz.getQuestions'){window.calls.full.push(input);return {questions,locked:!access.hasAccess,total:250};}
      if(path==='stripe.checkAccess')return access;
      if(path==='quiz.getMissedQuestions')return missed;
      if(path==='auth.me'||path==='dashboardAuth.me')return null;
      return empty;
    }
    const utils={client:{
      stripe:{checkAccess:{query:async input=>{window.calls.access.push(input.examType);return window.accessResponse ?? access;}}},
      quiz:{getRandomQuestions:{query:async input=>{
        window.calls.preview.push(input.bankKey);
        return {questions:questions.filter(q=>!input.excludeIds.includes(q.id)),locked:true,total:250,hasMore:false};
      }}}
    },dashboard:{bookmarkedQuestions:{fetch:async()=>empty,invalidate:async()=>{}}}};
    const proxy=(path='')=>new Proxy(()=>{}, {get:(_,key)=>{
      if(key==='useUtils')return ()=>utils;
      // The verified scope commits in a layout effect before the first full
      // question response arrives. Use a real asynchronous query for that read.
      if(key==='useQuery' && path==='quiz.getQuestions')return (input,opts)=>useQuery({
        ...opts,queryKey:[path,input],queryFn:async()=>data(path,input)
      });
      if(key==='useQuery')return (input,options)=>({data:options?.enabled===false?undefined:data(path,input),isLoading:false,isFetching:false,isError:false,isSuccess:true,refetch:async()=>{}});
      if(key==='useMutation')return ()=>({mutate:()=>{},mutateAsync:async()=>({success:true}),isPending:false,reset:()=>{}});
      return proxy(path?path+'.'+key:String(key));
    }});export const trpc=proxy();`,
};

async function bundle(withDrafts: boolean) {
  const result = await build({
    bundle: true, write: false, metafile: true, format: "iife", jsx: "automatic", outfile: "fixture.js",
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import {createRoot} from 'react-dom/client';
      import {Route} from 'wouter';
      import {Toaster} from 'sonner';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import QcBankStudyRoute from './client/src/pages/QcBankStudyRoute';
      createRoot(document.getElementById('root')).render(<QueryClientProvider client={new QueryClient()}>
        <Route path='/quebec/pratique/:courseKey'><QcBankStudyRoute tool='practice'/></Route>
        <Route path='/quebec/cartes/:courseKey'><QcBankStudyRoute tool='flashcards'/></Route>
        <Route path='/quebec/examen/:courseKey'><QcBankStudyRoute tool='mock'/></Route>
        <Toaster/>
      </QueryClientProvider>);` },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "offline-qc-wastewater", setup(b) {
      if (withDrafts) {
        b.onResolve({ filter: /(?:^|\/)quebecWastewaterRelease(?:\.ts)?$/ }, () => ({ path: "release", namespace: "preview" }));
        b.onLoad({ filter: /.*/, namespace: "preview" }, () => ({ contents: "export const RELEASED_QC_WASTEWATER=['qc-ow1','qc-ow2'];" }));
      }
      b.onResolve({ filter: /^@\// }, a => a.path in fixtures ? { path: a.path, namespace: "fixture" } : undefined);
      b.onLoad({ filter: /.*/, namespace: "fixture" }, a => ({ loader: "tsx", contents: fixtures[a.path], resolveDir: process.cwd() }));
    } }],
  });
  expect(Object.keys(result.metafile.inputs).filter(path => /qc-banks\/ow[12]\/questions\//.test(path))).toEqual([]);
  const style = result.outputFiles.find(f => f.path.endsWith(".css"))?.text ?? "";
  return "document.head.appendChild(document.createElement('style')).textContent=" + JSON.stringify(style) + ";\n"
    + result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
}

beforeAll(async () => {
  inactive = await bundle(false);
  preview = await bundle(true);
  browser = await chromium.launch({ executablePath: existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined, headless: true, args: ["--no-sandbox"] });
}, 30000);
afterAll(async () => { await browser?.close(); });

async function checkRoutes(viewport: {width: number; height: number}, check: (page: Page, open: (path: string, script?: string) => Promise<void>) => Promise<void>) {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", r => r.request().isNavigationRequest() && new URL(r.request().url()).hostname === "route.echelon.test"
    ? r.fulfill({ contentType: "text/html", body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div>' })
    : r.abort());
  try {
    await check(page, async (path, script = preview) => {
      await page.goto(`https://route.echelon.test/quebec/${path}`);
      await page.addScriptTag({ content: script });
      await page.locator("#root > *").first().waitFor({ state: "attached" });
      expect(errors).toEqual([]);
    });
    expect(errors).toEqual([]);
  } finally { await page.close(); }
}

const phone = { width: 390, height: 844 };
const desktop = { width: 1440, height: 960 };
const calls = (page: Page) => page.evaluate(() => (window as any).calls);
const courses = [
  { key: "qc-ow1", bank: "qc-ow1-station-mecanisee", first: "acces", count: 50, upgrade: 35, wrong: "initial", viewport: phone },
  { key: "qc-ow2", bank: "qc-ow2-etang-aere", first: "initial", count: 40, upgrade: 32, wrong: "acces", viewport: desktop },
];

describe("Québec wastewater study routes", () => {
  it("blocks draft tools by default and never serves OW-3 in the fixture", async () => {
    await checkRoutes(phone, async (page, open) => {
      for (const key of ["qc-ow1", "qc-ow2", "qc-ow3"]) {
        for (const tool of ["pratique", "examen", "cartes"]) {
          await open(`${tool}/${key}?parcours=rehaussement`, key === "qc-ow3" ? preview : inactive);
          await page.getByRole("heading", { name: "Ce cours n'est pas offert" }).waitFor();
          expect(await calls(page)).toEqual({meta:[], full:[], preview:[], access:[]});
        }
      }
    });
  }, 25000);

  it.each(courses)("uses the right metadata and course for $key in practice and verified flashcards", async ({key, bank, viewport}) => {
    await checkRoutes(viewport, async (page, open) => {
      await open(`pratique/${key}`);
      await page.getByTestId("practice-question").waitFor();
      await page.locator(".qs-option").first().click();
      await page.getByRole("button", { name: "Confirmer la réponse", exact: true }).click();
      await page.getByText("Explication synthétique.", { exact: true }).first().waitFor();
      const quiz = await calls(page);
      expect([...new Set(quiz.meta)]).toEqual([bank]);
      expect([...new Set(quiz.preview)]).toEqual([key]);
      expect(quiz.full).toEqual([]);
      await open(`cartes/${key}`);
      const prompt = page.getByTestId("flashcard-prompt");
      expect(await prompt.textContent()).toMatch(/^Question synthétique /);
      await prompt.click();
      const back = page.locator('.fc-back[aria-hidden="false"]');
      await back.waitFor();
      expect(await back.textContent()).toContain("Alpha");
      expect(await back.textContent()).toContain("Explication synthétique.");
      const cards = await calls(page);
      expect([...new Set(cards.access)]).toEqual([key]);
      expect([...new Set(cards.meta)]).toEqual([bank]);
      expect(cards.full.length).toBeGreaterThan(0);
      for (const input of cards.full) expect(input).toMatchObject({bankKey:key, previewSurface:"flashcards"});
      expect(cards.preview).toEqual([]);
    });
  }, 25000);

  it.each([
    { key: "qc-ow1", tool: "pratique", response: {}, viewport: phone },
    { key: "qc-ow2", tool: "pratique", response: { hasAccess: false, recoveryOwner: "b".repeat(64) }, viewport: desktop },
    { key: "qc-ow1", tool: "cartes", response: { hasAccess: true, recoveryOwner: "invalid" }, viewport: phone },
    { key: "qc-ow2", tool: "cartes", response: { hasAccess: true }, viewport: desktop },
  ])("waits for a valid ownership retry on $tool/$key", async ({ key, tool, response, viewport }) => {
    await checkRoutes(viewport, async (page, open) => {
      await page.addInitScript(value => { (window as any).accessResponse = value; }, response);
      await open(`${tool}/${key}`);
      const retry = page.getByRole("button", { name: "Vérifier mon accès" });
      const unavailable = page.getByText(/Le paiement est temporairement indisponible/);
      const prompt = page.getByTestId(tool === "cartes" ? "flashcard-prompt" : "practice-question");
      await retry.or(unavailable).or(prompt).first().waitFor();
      expect(await retry.isVisible()).toBe(true);
      expect(await calls(page)).toMatchObject({ full: [], preview: [], access: [key] });
      expect(await unavailable.count()).toBe(0);

      await page.evaluate(() => { delete (window as any).accessResponse; });
      await retry.click();
      await prompt.waitFor();
      const retried = await calls(page);
      expect(retried.access).toEqual([key, key]);
      expect(tool === "cartes" ? retried.preview : retried.full).toEqual([]);
    });
  });

  it("does not advertise a paid offer on a held SKU after the free preview", async () => {
    await checkRoutes(phone, async (page, open) => {
      await open("pratique/qc-ow1");
      const question = page.getByTestId("practice-question");
      const seen = new Set<string>();
      for (let i = 1; i <= 15; ++i) {
        const id = await question.getAttribute("data-question-id");
        seen.add(id!);
        await page.locator(".qs-option").first().click();
        await page.getByRole("button", { name: "Confirmer la réponse", exact: true }).click();
        if (i === 13) {
          await page.getByText("Il reste 2 questions gratuites", { exact: true }).waitFor();
          expect(await page.locator("[data-sonner-toast]").allTextContents()).not.toEqual(
            expect.arrayContaining([expect.stringMatching(/12 mois|paiement/i)]),
          );
        }
        if (i < 15) {
          await page.getByRole("button", { name: /Question suivante/ }).click();
          await page.waitForFunction(old => document.querySelector('[data-testid="practice-question"]')?.getAttribute("data-question-id") !== old, id);
        }
      }
      expect(seen.size).toBe(15);
      await page.getByText(/Le paiement est temporairement indisponible/).waitFor();
      expect(await page.locator("body").innerText()).not.toMatch(/12 mois|50 questions, 3 heures|CA\$/);
    });
  }, 25000);

  it("withholds cards and offers from an unverified learner", async () => {
    await checkRoutes(desktop, async (page, open) => {
      await open("cartes/qc-ow2?locked=1");
      await page.getByText(/Le paiement est temporairement indisponible/).waitFor();
      expect(await page.getByTestId("flashcard-prompt").count()).toBe(0);
      const locked = await calls(page);
      expect(locked.full).toEqual([]);
      expect([...new Set(locked.access)]).toEqual(["qc-ow2"]);
      expect(await page.locator("body").innerText()).not.toMatch(/this course|12 mois|50 questions, 3 heures|CA\$/);
    });
  }, 25000);

  it.each(courses)("requires an unambiguous $key route before selecting exam settings", async ({key, bank, first, count, upgrade, wrong, viewport}) => {
    await checkRoutes(viewport, async (page, open) => {
      const path = `examen/${key}`;
      const props = page.getByTestId("mock-props");
      const pairs = [[first, count], ["rehaussement", upgrade]] as const;
      const invalid = [
        "?parcours=inconnu", `?parcours=${wrong}`, `?parcours=${first}&parcours=rehaussement`,
        `?parcours=${first}&parcours=${first}`, `?parcours=${first}&grade=1`,
        `?parcours=${first}&state=NY`, `?parcours=${first}&mode=mock`,
      ];
      for (const query of ["", ...invalid]) {
        await open(path + query);
        for (const [id] of pairs) await page.locator(`a[href="/quebec/${path}?parcours=${id}"]`).waitFor();
        expect(await page.getByRole("heading", {level:1}).textContent()).toBe("Choisissez votre parcours");
        expect(await page.getByRole("alert").count()).toBe(query ? 1 : 0);
        expect(await props.count()).toBe(0);
        expect(await calls(page)).toEqual({meta:[], full:[], preview:[], access:[]});
      }
      for (const [qcProfile, examQuestions] of pairs) {
        await open(path);
        await page.locator(`a[href="/quebec/${path}?parcours=${qcProfile}"]`).click();
        expect(JSON.parse((await props.textContent())!)).toEqual({
          productKey: key, qcProfile, examQuestions, examDuration: 10800, passThreshold: 0.6, stream: "wastewater",
        });
        expect([...new Set((await calls(page)).meta)]).toEqual([bank]);
      }
    });
  }, 25000);
});
