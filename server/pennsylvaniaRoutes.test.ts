import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { appRouter } from "./routers";
import { mockSpecification, scoredMockQuestionNums, verifyMockSession, mockOwner, issuedMockQuestions } from "./mockExamSession";
import { isCurrentStatement, isCurrentTechnicianItem } from "./stateMixedMock";
import { getDb } from "./db";
import { questions } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks";
import { getCourseByKey } from "../shared/courseRegistry";
import * as courseRegistry from "../shared/courseRegistry";
import { courseActivityScope } from "./courseActivityScope";
import { resolveUSStudyContext } from "./usStudyContextServer";
import { issueSubscriptionToken } from "./_core/subscriptionToken";
vi.mock("./stripe/stripe", () => ({ stripe: {} }));
vi.mock("./db", async original => ({ ...await original<typeof import("./db")>(), getDb: vi.fn() }));
// Preserve resolveAccessForRequest and its verified identity/token recheck logic.
// Only the authoritative entitlement lookup is synthetic; no production PA SKU exists.
vi.mock("./_core/access", async original => {
  const actual = await original<typeof import("./_core/access")>();
  return { ...actual, resolveAccessByEmail: vi.fn(async (_email: string, key: string) => ({ hasAccess: owned.has(key) })),
    resolveAccess: vi.fn(async (_user: unknown, key: string) => ({ hasAccess: owned.has(key), isOwner: false })) };
});
vi.mock("./teams/attemptAttribution", () => ({ resolveAttemptAttribution: vi.fn(async () => ({ orgId:null, organizationMemberId:null, flexLicenceId:null })), validateIssuedAttribution: vi.fn() }));
const owned = new Set<string>();
const dialect = new MySqlDialect();
// Parameterize the required cohort, not the current flags: held banks must fail.
const activeBanks = US_STATE_PRACTICE_BANKS;
const fixtures = US_STATE_PRACTICE_BANKS.flatMap((bank, index) => Array.from({length:bank.count},(_,i)=>({
  id:index*1000+i+1,questionNum:i+1,bankKey:bank.courseKey,module:i%2?'Safety':'Operations',question:`${bank.courseKey} synthetic fixture ${i+1}`,
  options:'["A","B","C","D"]',correctIndex:0,explanation:'Synthetic explanation',steps:null,tip:null,isCalc:'no',difficulty:'easy',topic:'Fixture',cognitiveLevel:'recall',
})));
function caller(email: string | null = null) {
  return appRouter.createCaller({user:null,studentEmail:email,req:{headers:{},cookies:{}},res:{setHeader:vi.fn()}} as any);
}
beforeEach(()=>{
  owned.clear();ENV.cookieSecret='test-only-pennsylvania-secret';
  vi.mocked(getDb).mockResolvedValue({ select:()=>{
    let selected: any[]=[];const chain:any={
      from(table:unknown){selected=table===questions?fixtures:[];return chain;},
      where(condition:any){const {params}=dialect.sqlToQuery(condition);const key=params.find(p=>US_STATE_PRACTICE_BANKS.some(b=>b.courseKey===p));selected=selected.filter(r=>r.bankKey===key);return chain;},
      orderBy(){return chain;},limit(n:number){return Promise.resolve(selected.slice(0,n));},
      then(resolve:any,reject:any){return Promise.resolve(selected).then(resolve,reject);},
    };return chain;
  }} as any);
});
afterEach(() => vi.restoreAllMocks());
describe('Independent state practice protected quiz and mock boundaries',()=>{
  it('covers every registered state bank without vacuous access cohorts',()=>{
    expect(US_STATE_PRACTICE_BANKS).toHaveLength(139);
    expect(activeBanks.filter(bank => getCourseByKey(bank.courseKey)?.isActive)).toHaveLength(139);
    expect(activeBanks.filter(bank => !getCourseByKey(bank.courseKey)?.isActive)).toHaveLength(0);
    expect(US_STATE_PRACTICE_BANKS.every(bank => getCourseByKey(bank.courseKey))).toBe(true);
  });
  it.each(activeBanks)('bounds anonymous $courseKey practice and flashcards to 15, without mock access',async bank=>{
    for(const previewSurface of ['practice','flashcards'] as const){
      const result=await caller().quiz.getQuestions({bankKey:bank.courseKey,previewSurface});
      expect(result).toMatchObject({locked:true,total:bank.count,trialLimit:15});expect(result.questions).toHaveLength(15);
      expect(result.questions.every(q=>q.question.startsWith(bank.courseKey))).toBe(true);
    }
    await expect(caller().exam.startMock({courseKey:bank.courseKey})).rejects.toMatchObject({code:'FORBIDDEN'});
  });
  it.each(activeBanks)('does not unlock $courseKey with Canadian, Texas, other state or all-access ownership',async bank=>{
    for(const key of ['class1-water','wpi-class1-water','us-class1-water','us-texas-class-d-water','all-access',...US_STATE_PRACTICE_BANKS.filter(b=>b.courseKey!==bank.courseKey).map(b=>b.courseKey)]){
      owned.clear();owned.add(key);const result=await caller('learner@example.test').quiz.getQuestions({bankKey:bank.courseKey});expect(result.locked).toBe(true);expect(result.questions).toHaveLength(15);
      await expect(caller('learner@example.test').exam.startMock({courseKey:bank.courseKey})).rejects.toMatchObject({code:'FORBIDDEN'});
    }
    const wrongState = bank.stateCode === 'TX' ? 'CA' : 'TX';
    expect(resolveUSStudyContext(bank.courseKey,wrongState,'US')).toBeNull();expect(resolveUSStudyContext(bank.courseKey,'PA','CA')).toBeNull();
  });
  it.each(activeBanks)('allows a hypothetical exact owned $courseKey bounded working set only from its own bank',async bank=>{
    owned.add(bank.courseKey);const result=await caller('learner@example.test').quiz.getQuestions({bankKey:bank.courseKey});
    expect(result.locked).toBe(false);expect(result.questions).toHaveLength(Math.min(200,bank.count));expect(result.questions.every(q=>q.question.startsWith(bank.courseKey))).toBe(true);
    // The regional format tests pin grade lengths. This boundary also checks
    // that the authorized learner receives exactly the signed form.
    const email = 'learner@example.test';
    const issued = await caller(email).exam.startMock({courseKey:bank.courseKey});
    const spec = mockSpecification(bank.courseKey);
    const manifest = verifyMockSession(issued.token, mockOwner({userId:null, studentEmail:email}));
    const ids = issued.questions.map(q => q.id);
    expect(ids).toHaveLength(spec.count);
    expect(new Set(ids).size).toBe(spec.count);
    expect(manifest.courseKey).toBe(bank.courseKey);
    expect(manifest.questionNums).toEqual(ids);
    expect(scoredMockQuestionNums(manifest)).toHaveLength(spec.scoredCount);
    const snapshots = issuedMockQuestions(manifest);
    const supplemental = issued.questions.filter(q => !q.question.startsWith(bank.courseKey));
    const expectedSupplemental = bank.courseKey === 'de-wastewater-treatment' ? 10
      : ['ok-water-distribution', 'ok-wastewater-collection'].includes(bank.courseKey) ? 15 : 0;
    expect(supplemental).toHaveLength(expectedSupplemental);
    for (const q of issued.questions) {
      expect(q).not.toHaveProperty('correctIndex');
      expect(q).not.toHaveProperty('explanation');
      if (q.question.startsWith(bank.courseKey)) continue;
      const snapshot = snapshots?.find(row => row.questionNum === q.id);
      expect(snapshot).toBeDefined();
      expect(snapshot).toMatchObject({ question: q.question, module: q.module, options: q.options });
      expect(bank.courseKey === 'de-wastewater-treatment'
        ? isCurrentStatement(snapshot!) : isCurrentTechnicianItem(snapshot!)).toBe(true);
    }
  });
  it.each(activeBanks)('rechecks revoked signed $courseKey access and returns only the bounded preview',async bank=>{
    const accessToken=await issueSubscriptionToken({email:'learner@example.test',examTypes:[bank.courseKey]});
    owned.add(bank.courseKey);expect((await caller().quiz.getQuestions({bankKey:bank.courseKey,accessToken})).locked).toBe(false);
    owned.clear();const result=await caller().quiz.getQuestions({bankKey:bank.courseKey,accessToken});expect(result.locked).toBe(true);expect(result.questions).toHaveLength(15);
    await expect(caller().exam.startMock({courseKey:bank.courseKey,accessToken})).rejects.toMatchObject({code:'FORBIDDEN'});
  });
  it('keeps a synthetically retired bank closed even with ownership or a signed token, while preserving history',async()=>{
    const bank = US_STATE_PRACTICE_BANKS.find(bank => bank.courseKey === 'de-water-treatment')!;
    const original = getCourseByKey(bank.courseKey)!;
    expect(original.isActive).toBe(true);
    const inactive = { ...original, aliases: [...original.aliases], isActive: false };
    const realGet = courseRegistry.getCourseByKey;
    const realResolve = courseRegistry.resolveCourseKey;
    vi.spyOn(courseRegistry, 'getCourseByKey').mockImplementation(key => key === bank.courseKey ? inactive : realGet(key));
    vi.spyOn(courseRegistry, 'resolveCourseKey').mockImplementation(key => key === bank.courseKey ? inactive : realResolve(key));
    expect(courseActivityScope(bank.courseKey)).toMatchObject({ course: inactive, keys: [bank.courseKey] });
    const accessToken=await issueSubscriptionToken({email:'learner@echelon.test',examTypes:[bank.courseKey]});
    owned.add(bank.courseKey);
    for(const ownership of ['owned','revoked'] as const){
      if(ownership==='revoked') owned.clear();
      for(const identity of [
        {email:null,accessToken:undefined},
        {email:'learner@echelon.test',accessToken:undefined},
        {email:null,accessToken},
      ]){
        for(const previewSurface of ['practice','flashcards'] as const){
          await expect(caller(identity.email).quiz.getQuestions({bankKey:bank.courseKey,previewSurface,accessToken:identity.accessToken}))
            .rejects.toMatchObject({code:'BAD_REQUEST',message:'Unknown study course.'});
        }
        await expect(caller(identity.email).exam.startMock({courseKey:bank.courseKey,accessToken:identity.accessToken}))
          .rejects.toMatchObject({code:'BAD_REQUEST',message:'Unknown mock exam course.'});
      }
    }
    expect(original).not.toBe(inactive);
    expect(courseRegistry.getAllCourses().find(course => course.courseKey === bank.courseKey)).toBe(original);
  });
  it('keeps unknown keys closed and the separate electrician route restriction intact',async()=>{
    await expect(caller().quiz.getQuestions({bankKey:'pa-unknown'})).rejects.toThrow();
    await expect(caller().quiz.getInteractiveQuestions({bankKey:'electrician-309a'})).rejects.toThrow();
  });
});
