import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
let browser: Browser;
let script: string;
beforeAll(async () => {
  const result = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", loader: { ".css": "empty" },
    define: { "import.meta.env": '{"VITE_OAUTH_PORTAL_URL":"https://unused.invalid","VITE_APP_ID":"fixture"}' },
    alias: { "@": `${process.cwd()}/client/src`, "@shared": `${process.cwd()}/shared` },
    plugins: [{ name: "memory-router", setup(b) {
      b.onResolve({ filter: /^wouter$/ }, () => ({ path: "router", namespace: "fixture" }));
      b.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ resolveDir: process.cwd(), loader: "jsx", contents: `
        import React from 'react';
        export const useSearch=()=>{const [url,set]=React.useState(window.__url||'/team?view=desk'); React.useEffect(()=>{window.__listeners.push(set);return()=>{window.__listeners=window.__listeners.filter(v=>v!==set);}},[]);return url.split('?')[1]?.split('#')[0]||'';};
        export const useLocation=()=>['/team',url=>{window.__url=url;window.__routes.push(url);window.__listeners.forEach(set=>set(url));}];
        export const Link=({href,children,...props})=><a href={href} {...props}>{children}</a>;
        export const useRoute=()=>[false,{}];
      ` }));
    } }],
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
      import React from 'react';
      import {createRoot} from 'react-dom/client';
      import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
      import {observable} from '@trpc/server/observable';
      import {TRPCClientError} from '@trpc/client';
      import {trpc} from './client/src/lib/trpc';
      import ManagedTrainingDesk from './client/src/components/ManagedTrainingDesk';
      import ManagedDeskAdmin from './client/src/components/ManagedDeskAdmin';
      import { OrgDashboard } from './client/src/pages/OrgDashboard';
      const now=new Date('2026-11-29T12:00:00Z');
      const f=window.__fixture;
      f.actor ||= 'manager@example.test';
      window.__calls=[]; window.__held=[]; window.__settled=[]; window.__writes=[]; window.__routes=[]; window.__listeners=[];
      const scope={coveredMemberIds:[1],coveredCourseKeys:['oit'],supervisorName:'Supervisor',escalationContact:'manager@example.test',contactCadence:'weekly',maxFollowUps:1,workingHours:'Weekdays Eastern',responseCommitment:'Two working days',reportDay:1,exclusions:'No regulatory filing',...f.scope};
      f.account={orgId:7,serviceOwnerUserId:9,serviceOwnerEmail:'admin@example.test',scope,scopeConfirmedAt:now,scopeConfirmedByEmail:f.actor,state:'active',version:3,createdAt:now,updatedAt:now,...f.account};
      f.members ||= [{id:1,name:'Operator',email:'operator@example.test',courseKeys:['oit']}];
      f.plans ||= []; f.tasks ||= []; f.feedback ||= [];
      f.certificates ||= [];
      const brief={id:'11111111-1111-4111-8111-111111111111',orgId:7,period:'2026-11',body:'Private reviewed body',sourceSnapshot:{generatedAt:now.toISOString(),plans:[],tasks:[],certificates:[]},generatedAt:now,status:'draft',version:1,publishedAt:null,approvedByEmail:null,createdAt:now,updatedAt:now};
      f.briefs ||= [];
      const data=c=>({orgId:7,actorEmail:c.actor,organizationName:'Private Utility',pricing:'free',delivery:'in_app_only',account:c.account,members:c.members,plans:c.plans,tasks:c.tasks,briefs:c.briefs,certificates:c.certificates,internalHelpPending:false,feedback:c.feedback});
      const qc=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});window.__qc=qc;
      const rpc=trpc.createClient({links:[()=>({op})=>observable(observer=>{
        const run=async()=>{
          window.__calls.push({path:op.path,input:op.input,type:op.type});
          const c=structuredClone(f), i=op.input;
          if(f.hold===op.path || (f.holdExposure && op.path==='managedDesk.announcementEvent' && i.event==='exposure')) {
            const failure=await new Promise(resolve=>window.__held.push(resolve));
            if(failure) throw TRPCClientError.from({error:{message:failure,code:-32003,data:{code:failure}}});
          }
          const failure=f.failures?.[op.path];
          if(failure) throw TRPCClientError.from({error:{message:failure,code:-32003,data:{code:failure}}});
          // Synthetic transport authority is independent of the mounted React actor.
          // The SQL service's real pre-write guard is covered by server integration tests.
          if(op.type==='mutation' && op.path.startsWith('managedDesk.') && op.path!=='managedDesk.announcementEvent') {
            if(i.expectedActorEmail!==(f.backendActor||f.actor)) throw TRPCClientError.from({error:{message:'FORBIDDEN',code:-32003,data:{code:'FORBIDDEN'}}});
            window.__writes.push({path:op.path,input:i});
          }
          let value;
          if(op.path==='auth.me') return f.admin?{id:9,role:'admin',email:'admin@example.test'}:null;
          else if(op.path==='org.listManagedOrganizations') value=[{id:7,name:'Private Utility',status:'active'}];
          else if(op.path==='org.getOrgOverview') value={orgId:7,orgName:'Private Utility',managerEmail:c.overviewActor||c.actor,province:'ontario',tier:'all-access',billingType:'invoice',status:'active',seatsTotal:10,seatsAssigned:1,termStart:now,termEnd:new Date('2030-01-01'),activeThisWeek:0,avgReadiness:0,onTrackCount:0};
          else if(op.path==='managedDesk.status') value={orgId:7,actorEmail:c.statusActor||c.actor,available:true};
          else if(op.path==='managedDesk.dashboard'||op.path==='managedDesk.admin.getAccount') value=data(c);
          else if(op.path==='managedDesk.admin.accounts') value=[{orgId:7,organizationName:'Private Utility',organizationStatus:'active',state:'active',serviceOwnerUserId:9,serviceOwnerEmail:'admin@example.test',version:f.account.version}];
          else if(op.path==='managedDesk.admin.claimAccount') value=f.account={...f.account,version:i.expectedVersion+1};
          else if(/managedDesk\\.(admin\\.)?(saveScope|confirmScope|setServiceState)$/.test(op.path)) value=f.account={...f.account,...(i.scope?{scope:i.scope,state:'pending_scope',scopeConfirmedAt:null}:i.state?{state:i.state}:{state:'active',scopeConfirmedAt:now}),version:i.expectedVersion+1};
          else if(/managedDesk\\.(admin\\.)?(createPlan|updatePlan)$/.test(op.path)) {value={...c.plans.find(p=>p.id===i.id),...i,id:i.id||'22222222-2222-4222-8222-222222222222',version:(i.expectedVersion||0)+1,createdAt:now,updatedAt:now};f.plans=[value];}
          else if(/managedDesk\\.(admin\\.)?(createTask|updateTask)$/.test(op.path)) {value={...c.tasks.find(t=>t.id===i.id),...i,id:i.id||'33333333-3333-4333-8333-333333333333',version:(i.expectedVersion||0)+1,createdAt:now,updatedAt:now};f.tasks=[value];}
          else if(op.path==='managedDesk.admin.draftBrief') {value={...brief,period:i.period};f.briefs=[value];}
          else if(op.path==='managedDesk.admin.updateBrief') {value={...(c.briefs.find(b=>b.id===i.id)||brief),body:i.body,version:i.expectedVersion+1};f.briefs=[value];}
          else if(op.path==='managedDesk.admin.publishBrief') {value={...(c.briefs.find(b=>b.id===i.id)||brief),status:'published',version:i.expectedVersion+1,publishedAt:now,approvedByEmail:'admin@example.test'};f.briefs=[value];}
          else if(op.path==='managedDesk.feedback') {value={id:'feedback',createdAt:now};f.feedback.push({...i,id:'feedback',actorEmail:c.actor,createdAt:now});}
          else if(op.path==='org.getAttention') value={atRisk:[],stalled:[]};
          else if(op.path==='teamFlex.getFlexProgress'||op.path.startsWith('orgIntel.')) throw new Error('Optional unrelated summary unavailable in isolated desk test');
          else if(op.path==='hiring.status') value={active:false,owner:false};
          else value=[];
          return Array.isArray(value)?value:{...value,...f.override?.[op.path]};
        };
        let live=true;run().then(data=>{window.__settled.push({path:op.path,input:op.input});if(live){observer.next({result:{data}});observer.complete();}},error=>{window.__settled.push({path:op.path,input:op.input,error:error.data?.code});if(live)observer.error(error);});return()=>{live=false;};
      })]});
      const root=createRoot(document.getElementById('root'));
      window.__render=()=>root.render(<trpc.Provider client={rpc} queryClient={qc}><QueryClientProvider client={qc}>
        {f.parent?<OrgDashboard/>:f.admin?<ManagedDeskAdmin/>:<ManagedTrainingDesk orgId={7} identityKey={f.expectedActor||f.actor} meaningfulUse={f.meaningful}/>}
      </QueryClientProvider></trpc.Provider>);
      window.__render();
    ` },
  });
  script = result.outputFiles[0].text;
  browser = await chromium.launch({ headless: true });
}, 30000);
afterAll(async () => { await browser?.close(); });
async function panel(fixture: Record<string, unknown>, run: (page: Page) => Promise<void>) {
  const page = await browser.newPage();
  page.setDefaultTimeout(3000);
  page.on("pageerror", error => console.error("Fixture page error:", error.message));
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url()));
  await page.route("**/*", route => route.abort());
  try {
    await page.setContent('<!doctype html><html><body><div id="root"></div></body></html>');
    await page.evaluate(value => { (window as any).__fixture = value; }, fixture);
    await page.addScriptTag({ content: script });
    if (fixture.admin) {
      await page.getByLabel("Service account").selectOption("7");
      await page.getByRole("button", { name: "Claim account & open workspace" }).click();
    }
    await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
    await run(page);
    expect(requests).toEqual([]);
  } catch (error) {
    console.error("Fixture state:", await page.locator("body").innerText(), await page.evaluate(() => (window as any).__calls));
    throw error;
  } finally { await page.close(); }
}
const calls = (page: Page, path: string) => page.evaluate(path => (window as any).__calls.filter((call: any) => call.path === path), path);
async function change(page: Page, patch: Record<string, unknown>) {
  await page.evaluate(patch => { Object.assign((window as any).__fixture, patch); (window as any).__render(); }, patch);
}
async function refetchDesk(page: Page, patch: Record<string, unknown>) {
  await page.evaluate(async patch => {
    const w = window as any;
    Object.assign(w.__fixture, patch);
    await w.__qc.invalidateQueries({ predicate: (query: any) => query.queryKey[0].join(".") === "managedDesk.dashboard" });
    // Let the successful authorized read rerender the still-mounted editor.
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
  }, patch);
}
async function task(page: Page) {
  await page.getByRole("tab", { name: "Tasks", exact: true }).click();
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await page.getByLabel("Task title").fill("Private draft task");
  await page.getByLabel("Responsible owner email").fill("manager@example.test");
  await page.getByLabel("Due date", { exact: true }).fill("2026-12-01");
}
async function taskSaveSection(page: Page) {
  await page.getByRole("button", { name: "Next: Source", exact: true }).click();
  await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
}
async function saveTask(page: Page) {
  await taskSaveSection(page);
  await page.getByRole("button", { name: "Save task", exact: true }).click();
}
async function firstSection(page: Page) {
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await page.getByRole("button", { name: "Back", exact: true }).click();
}
async function scopeSaveSection(page: Page) {
  await page.getByRole("button", { name: "Next: Contacts & delivery", exact: true }).click();
  await page.getByRole("button", { name: "Next: Boundaries & review", exact: true }).click();
}
async function denied(page: Page) {
  await page.getByRole("alert").filter({ hasText: "authorization changed" }).waitFor();
  expect(await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).count()).toBe(0);
  expect(await page.getByRole("dialog").count()).toBe(0);
  expect(await page.getByText("Private draft task", { exact: true }).count()).toBe(0);
}

describe("managed desk privacy and recovery (real React DOM, QueryClient and tRPC; synthetic network-blocked RPC)", () => {
  it("retains scope values through all sections and only saves from the final section", async () => {
    await panel({}, async page => {
      await page.getByRole("button", { name: "Edit scope", exact: true }).click();
      expect(await page.getByRole("heading", { name: "People & courses", exact: true }).count()).toBe(1);
      expect(await page.getByRole("button", { name: "Save scope for manager confirmation", exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: "Next: Contacts & delivery", exact: true }).click();
      await page.getByLabel("Named supervisor").fill("Retained supervisor");
      await page.getByLabel("Contact cadence").selectOption("fortnightly");
      expect(await page.getByRole("checkbox", { name: "Operator", exact: true }).count()).toBe(0);
      expect(await page.getByRole("button", { name: "Save scope for manager confirmation", exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: "Next: Boundaries & review", exact: true }).click();
      await page.getByLabel("Exclusions & service boundaries").fill("Retained private boundaries");
      await page.getByLabel("Monthly in-app report day (1–28)").fill("14");
      await firstSection(page);
      expect(await page.getByRole("checkbox", { name: "Operator", exact: true }).isChecked()).toBe(true);
      expect(await page.getByRole("checkbox", { name: "OIT · Water Treatment", exact: true }).isChecked()).toBe(true);
      await page.getByRole("button", { name: "Next: Contacts & delivery", exact: true }).click();
      expect(await page.getByLabel("Named supervisor").inputValue()).toBe("Retained supervisor");
      expect(await page.getByLabel("Contact cadence").inputValue()).toBe("fortnightly");
      await page.getByRole("button", { name: "Next: Boundaries & review", exact: true }).click();
      expect(await page.getByLabel("Exclusions & service boundaries").inputValue()).toBe("Retained private boundaries");
      expect(await page.getByLabel("Monthly in-app report day (1–28)").inputValue()).toBe("14");
      expect(await calls(page, "managedDesk.saveScope")).toEqual([]);
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
      await page.getByRole("button", { name: "Save scope for manager confirmation", exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      expect((await calls(page, "managedDesk.saveScope"))[0].input).toMatchObject({
        orgId: 7, expectedActorEmail: "manager@example.test", expectedVersion: 3,
        scope: { coveredMemberIds: [1], coveredCourseKeys: ["oit"], supervisorName: "Retained supervisor", contactCadence: "fortnightly", reportDay: 14, exclusions: "Retained private boundaries" },
      });
    });
  });
  it("retains plan values through Goal, Schedule and Notes without changing course eligibility", async () => {
    await panel({}, async page => {
      await page.getByRole("tab", { name: "Plans", exact: true }).click();
      await page.getByRole("button", { name: "Create plan", exact: true }).click();
      await page.getByLabel("Covered operator", { exact: true }).selectOption("1");
      expect(await page.getByLabel("Assigned covered course").locator("option").allTextContents()).toEqual(["Choose course", "OIT · Water Treatment"]);
      await page.getByLabel("Assigned covered course").selectOption("oit");
      await page.getByLabel("Agreed learning goal").fill("Retained learning goal");
      await page.getByLabel("Planned study work").fill("Retained study work");
      expect(await page.getByRole("button", { name: "Save plan", exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: "Next: Schedule", exact: true }).click();
      await page.getByLabel("Minutes per week").fill("125");
      await page.getByLabel("Plan status").selectOption("needs_support");
      await page.getByLabel("Target date (optional)").fill("2026-12-20");
      await page.getByLabel("Next review date").fill("2026-12-07");
      expect(await page.getByLabel("Agreed learning goal").count()).toBe(0);
      expect(await page.getByRole("button", { name: "Save plan", exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      await page.getByLabel("Review notes").fill("Retained plan notes");
      await firstSection(page);
      expect(await page.getByLabel("Covered operator", { exact: true }).inputValue()).toBe("1");
      expect(await page.getByLabel("Assigned covered course").inputValue()).toBe("oit");
      expect(await page.getByLabel("Agreed learning goal").inputValue()).toBe("Retained learning goal");
      expect(await page.getByLabel("Planned study work").inputValue()).toBe("Retained study work");
      await page.getByRole("button", { name: "Next: Schedule", exact: true }).click();
      expect(await page.getByLabel("Minutes per week").inputValue()).toBe("125");
      expect(await page.getByLabel("Plan status").inputValue()).toBe("needs_support");
      expect(await page.getByLabel("Target date (optional)").inputValue()).toBe("2026-12-20");
      expect(await page.getByLabel("Next review date").inputValue()).toBe("2026-12-07");
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      expect(await page.getByLabel("Review notes").inputValue()).toBe("Retained plan notes");
      expect(await calls(page, "managedDesk.createPlan")).toEqual([]);
      await page.getByRole("button", { name: "Save plan", exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      expect((await calls(page, "managedDesk.createPlan"))[0].input).toMatchObject({
        orgId: 7, expectedActorEmail: "manager@example.test", memberId: 1, courseKey: "oit",
        goal: "Retained learning goal", plannedWork: "Retained study work", weeklyMinutes: 125,
        status: "needs_support", notes: "Retained plan notes",
      });
      expect(new Date((await calls(page, "managedDesk.createPlan"))[0].input.nextReviewAt).toISOString()).toBe("2026-12-07T00:00:00.000Z");
      expect(new Date((await calls(page, "managedDesk.createPlan"))[0].input.targetDate).toISOString()).toBe("2026-12-20T00:00:00.000Z");
    });
  });
  it("retains task values and readable saved-plan selection through Action, Source and Notes", async () => {
    const planId = "44444444-4444-4444-8444-444444444444";
    await panel({ plans: [{ id: planId, orgId: 7, memberId: 1, courseKey: "oit", goal: "Practise safe sampling", status: "active", nextReviewAt: "2026-12-01", version: 2 }] }, async page => {
      await task(page);
      await page.getByLabel("Task status").selectOption("in_progress");
      expect(await page.getByRole("button", { name: "Save task", exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: "Next: Source", exact: true }).click();
      await page.getByLabel("Record source (fixed after creation)").selectOption("plan");
      const planLabels = await page.getByLabel("Existing study plan").locator("option").allTextContents();
      expect(planLabels).toHaveLength(2);
      expect(planLabels[0]).toBe("Choose saved record");
      expect(planLabels[1]).toContain("Practise safe sampling");
      await page.getByLabel("Existing study plan").selectOption(planId);
      expect(await page.getByRole("dialog").innerText()).not.toContain(planId);
      expect(await page.getByLabel("Task title").count()).toBe(0);
      expect(await page.getByRole("button", { name: "Save task", exact: true }).count()).toBe(0);
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      await page.getByLabel("Action & follow-up notes").fill("Retained task notes");
      await firstSection(page);
      expect(await page.getByLabel("Task title").inputValue()).toBe("Private draft task");
      expect(await page.getByLabel("Responsible owner email").inputValue()).toBe("manager@example.test");
      expect(await page.getByLabel("Due date", { exact: true }).inputValue()).toBe("2026-12-01");
      expect(await page.getByLabel("Task status").inputValue()).toBe("in_progress");
      await page.getByRole("button", { name: "Next: Source", exact: true }).click();
      expect(await page.getByLabel("Record source (fixed after creation)").inputValue()).toBe("plan");
      expect(await page.getByLabel("Existing study plan").inputValue()).toBe(planId);
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      expect(await page.getByLabel("Action & follow-up notes").inputValue()).toBe("Retained task notes");
      expect(await calls(page, "managedDesk.createTask")).toEqual([]);
      await page.getByRole("button", { name: "Save task", exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      expect((await calls(page, "managedDesk.createTask"))[0].input).toMatchObject({
        orgId: 7, expectedActorEmail: "manager@example.test", title: "Private draft task", ownerEmail: "manager@example.test",
        status: "in_progress", sourceType: "plan", sourceId: planId, notes: "Retained task notes",
      });
      expect(new Date((await calls(page, "managedDesk.createTask"))[0].input.dueAt).toISOString()).toBe("2026-12-01T00:00:00.000Z");
    });
  });
  it.each(["plan", "certificate"] as const)("blocks create task when its hidden %s source disappears after a fresh authorized read, retaining the draft for repair", async sourceType => {
    const planId = "44444444-4444-4444-8444-444444444444";
    const replacementId = "55555555-5555-4555-8555-555555555555";
    const plans = [planId, replacementId].map((id, index) => ({ id, orgId: 7, memberId: 1, courseKey: "oit", goal: `Saved goal ${index}`, status: "active", nextReviewAt: "2026-12-01", version: 2 }));
    const certificates = [81, 82].map(id => ({ id, version: 1, certificateType: `Water Treatment ${id}`, expiresAt: "2027-02-03T00:00:00Z", followUpStatus: "open" }));
    const sourceLabel = sourceType === "plan" ? "Existing study plan" : "Existing certificate register record";
    const sourceId = sourceType === "plan" ? planId : "81";
    const repairedId = sourceType === "plan" ? replacementId : "82";
    await panel({ plans, certificates }, async page => {
      await task(page);
      await page.getByLabel("Task status").selectOption("in_progress");
      await page.getByRole("button", { name: "Next: Source", exact: true }).click();
      await page.getByLabel("Record source (fixed after creation)").selectOption(sourceType);
      await page.getByLabel(sourceLabel, { exact: true }).selectOption(sourceId);
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      await page.getByLabel("Action & follow-up notes").fill("Keep these source-repair notes");
      expect(await page.getByLabel(sourceLabel, { exact: true }).count()).toBe(0);
      await refetchDesk(page, sourceType === "plan" ? { plans: plans.slice(1) } : { certificates: certificates.slice(1) });
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(2);
      expect(await page.getByLabel("Action & follow-up notes").inputValue()).toBe("Keep these source-repair notes");
      await page.getByRole("button", { name: "Save task", exact: true }).click();
      expect(await calls(page, "managedDesk.createTask")).toEqual([]);
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
      await page.getByRole("alert").filter({ hasText: /no longer available.*choose/i }).waitFor();
      expect(await page.getByRole("heading", { name: "Source", exact: true }).count()).toBe(1);
      expect(await page.getByLabel("Record source (fixed after creation)").inputValue()).toBe(sourceType);
      expect(await page.getByLabel(sourceLabel, { exact: true }).locator(`option[value="${sourceId}"]`).count()).toBe(0);
      await page.getByRole("button", { name: "Back", exact: true }).click();
      expect(await page.getByLabel("Task title").inputValue()).toBe("Private draft task");
      expect(await page.getByLabel("Responsible owner email").inputValue()).toBe("manager@example.test");
      expect(await page.getByLabel("Due date", { exact: true }).inputValue()).toBe("2026-12-01");
      expect(await page.getByLabel("Task status").inputValue()).toBe("in_progress");
      await page.getByRole("button", { name: "Next: Source", exact: true }).click();
      await page.getByLabel(sourceLabel, { exact: true }).selectOption(repairedId);
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      expect(await page.getByLabel("Action & follow-up notes").inputValue()).toBe("Keep these source-repair notes");
      await page.getByRole("button", { name: "Save task", exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      expect((await calls(page, "managedDesk.createTask"))[0].input).toMatchObject({ expectedActorEmail: "manager@example.test", sourceType, sourceId: repairedId, title: "Private draft task", ownerEmail: "manager@example.test", status: "in_progress", notes: "Keep these source-repair notes" });
    });
  });
  it.each(["removed member", "uncovered member", "unassigned course", "uncovered course"] as const)("blocks create plan with a hidden %s after a fresh authorized read, retaining all values", async kind => {
    await panel({}, async page => {
      await page.getByRole("tab", { name: "Plans", exact: true }).click();
      await page.getByRole("button", { name: "Create plan", exact: true }).click();
      await page.getByLabel("Covered operator", { exact: true }).selectOption("1");
      await page.getByLabel("Assigned covered course").selectOption("oit");
      await page.getByLabel("Agreed learning goal").fill("Keep this learning goal");
      await page.getByLabel("Planned study work").fill("Keep this planned study work");
      await page.getByRole("button", { name: "Next: Schedule", exact: true }).click();
      await page.getByLabel("Minutes per week").fill("125");
      await page.getByLabel("Plan status").selectOption("needs_support");
      await page.getByLabel("Target date (optional)").fill("2026-12-20");
      await page.getByLabel("Next review date").fill("2026-12-07");
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      await page.getByLabel("Review notes").fill("Keep these plan notes");
      expect(await page.getByLabel("Covered operator", { exact: true }).count()).toBe(0);
      const original = await page.evaluate(() => ({ account: (window as any).__fixture.account, members: (window as any).__fixture.members }));
      const scope = original.account.scope;
      const patch = kind === "removed member" ? { members: [] }
        : kind === "unassigned course" ? { members: original.members.map((member: any) => ({ ...member, courseKeys: [] })) }
        : { account: { ...original.account, scope: { ...scope, ...(kind === "uncovered member" ? { coveredMemberIds: [] } : { coveredCourseKeys: [] }) } } };
      await refetchDesk(page, patch);
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(2);
      expect(await page.getByLabel("Review notes").inputValue()).toBe("Keep these plan notes");
      await page.getByRole("button", { name: "Save plan", exact: true }).click();
      expect(await calls(page, "managedDesk.createPlan")).toEqual([]);
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
      await page.getByRole("alert").filter({ hasText: kind.includes("member") ? /operator.*no longer.*choose/i : /course.*no longer.*choose/i }).waitFor();
      expect(await page.getByRole("heading", { name: "Goal", exact: true }).count()).toBe(1);
      const staleSelect = page.getByLabel(kind.includes("member") ? "Covered operator" : "Assigned covered course", { exact: true });
      expect(await staleSelect.locator(`option[value="${kind.includes("member") ? "1" : "oit"}"]`).count()).toBe(0);
      expect(await page.getByLabel("Agreed learning goal").inputValue()).toBe("Keep this learning goal");
      expect(await page.getByLabel("Planned study work").inputValue()).toBe("Keep this planned study work");
      // Restoring eligibility must expose the retained selection without reentry.
      await refetchDesk(page, original);
      await expect.poll(() => page.getByLabel("Covered operator", { exact: true }).inputValue()).toBe("1");
      expect(await page.getByLabel("Assigned covered course").inputValue()).toBe("oit");
      await page.getByRole("button", { name: "Next: Schedule", exact: true }).click();
      expect(await page.getByLabel("Minutes per week").inputValue()).toBe("125");
      expect(await page.getByLabel("Plan status").inputValue()).toBe("needs_support");
      expect(await page.getByLabel("Target date (optional)").inputValue()).toBe("2026-12-20");
      expect(await page.getByLabel("Next review date").inputValue()).toBe("2026-12-07");
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      expect(await page.getByLabel("Review notes").inputValue()).toBe("Keep these plan notes");
      await page.getByRole("button", { name: "Save plan", exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      expect((await calls(page, "managedDesk.createPlan"))[0].input).toMatchObject({ expectedActorEmail: "manager@example.test", memberId: 1, courseKey: "oit", goal: "Keep this learning goal", plannedWork: "Keep this planned study work", weeklyMinutes: 125, status: "needs_support", notes: "Keep these plan notes" });
    });
  });
  it.each(["plan", "certificate"] as const)("still edits a task whose fixed %s source disappears after a fresh authorized read", async sourceType => {
    const sourceId = sourceType === "plan" ? "44444444-4444-4444-8444-444444444444" : "81";
    const row = { id: "66666666-6666-4666-8666-666666666666", orgId: 7, title: "Fixed-source task", ownerEmail: "manager@example.test", dueAt: "2026-12-01T00:00:00Z", status: "open", notes: "", sourceType, sourceId, version: 3 };
    await panel({ tasks: [row], plans: [{ id: sourceId, orgId: 7, memberId: 1, courseKey: "oit", goal: "Existing plan", status: "active", nextReviewAt: "2026-12-01", version: 2 }], certificates: [{ id: 81, version: 1, certificateType: "Water Treatment", expiresAt: "2027-02-03", followUpStatus: "open" }] }, async page => {
      await page.getByRole("tab", { name: "Tasks", exact: true }).click();
      await page.getByRole("button", { name: "Edit task", exact: true }).click();
      await taskSaveSection(page);
      await page.getByLabel("Action & follow-up notes").fill("Updated fixed-source notes");
      await refetchDesk(page, { plans: [], certificates: [], tasks: [{ ...row, version: 9 }] });
      await page.getByRole("button", { name: "Save task", exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      const [call] = await calls(page, "managedDesk.updateTask");
      expect(call.input).toMatchObject({ id: row.id, expectedVersion: 3, expectedActorEmail: "manager@example.test", notes: "Updated fixed-source notes" });
      expect(call.input).not.toHaveProperty("sourceId");
      expect(call.input).not.toHaveProperty("sourceType");
      expect(await calls(page, "managedDesk.createTask")).toEqual([]);
      expect(await page.evaluate(() => (window as any).__fixture.tasks[0])).toMatchObject({ sourceType, sourceId });
    });
  });
  it("still edits a plan after its fixed operator and course lose current eligibility", async () => {
    const row = { id: "44444444-4444-4444-8444-444444444444", orgId: 7, memberId: 1, courseKey: "oit", goal: "Existing goal", plannedWork: "Existing work", weeklyMinutes: 60, targetDate: null, nextReviewAt: "2026-12-01", status: "active", notes: "", version: 2 };
    await panel({ plans: [row] }, async page => {
      await page.getByRole("tab", { name: "Plans", exact: true }).click();
      await page.getByRole("button", { name: "Edit plan", exact: true }).click();
      await page.getByRole("button", { name: "Next: Schedule", exact: true }).click();
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      await page.getByLabel("Review notes").fill("Updated ineligible-plan notes");
      const account = await page.evaluate(() => (window as any).__fixture.account);
      await refetchDesk(page, { members: [], account: { ...account, scope: { ...account.scope, coveredMemberIds: [], coveredCourseKeys: [] } }, plans: [{ ...row, version: 9 }] });
      await page.getByRole("button", { name: "Save plan", exact: true }).click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      const [call] = await calls(page, "managedDesk.updatePlan");
      expect(call.input).toMatchObject({ id: row.id, expectedVersion: 2, expectedActorEmail: "manager@example.test", notes: "Updated ineligible-plan notes" });
      expect(call.input).not.toHaveProperty("memberId");
      expect(call.input).not.toHaveProperty("courseKey");
      expect(await calls(page, "managedDesk.createPlan")).toEqual([]);
    });
  });
  it.each(["scope", "plan", "task"])("blocks %s save when an earlier unmounted section is invalid, without any mutation", async editor => {
    await panel({}, async page => {
      const mutation = editor === "scope" ? "saveScope" : editor === "plan" ? "createPlan" : "createTask";
      if (editor === "scope") {
        await page.getByRole("button", { name: "Edit scope", exact: true }).click();
        await page.getByRole("button", { name: "Next: Contacts & delivery", exact: true }).click();
        await page.getByLabel("Named supervisor").fill("");
        await page.getByRole("button", { name: "Next: Boundaries & review", exact: true }).click();
        expect(await page.getByLabel("Named supervisor").count()).toBe(0);
      } else if (editor === "plan") {
        await page.getByRole("tab", { name: "Plans", exact: true }).click();
        await page.getByRole("button", { name: "Create plan", exact: true }).click();
        await page.getByLabel("Covered operator", { exact: true }).selectOption("1");
        await page.getByLabel("Assigned covered course").selectOption("oit");
        await page.getByLabel("Agreed learning goal").fill("Private valid goal");
        await page.getByLabel("Planned study work").fill("Private valid study work");
        await page.getByRole("button", { name: "Next: Schedule", exact: true }).click();
        await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
        expect(await page.getByLabel("Next review date").count()).toBe(0);
      } else {
        await task(page);
        await page.getByLabel("Task title").fill("");
        await taskSaveSection(page);
        expect(await page.getByLabel("Task title").count()).toBe(0);
      }
      const save = editor === "scope" ? "Save scope for manager confirmation" : `Save ${editor}`;
      await page.getByRole("button", { name: save, exact: true }).click();
      await page.getByRole("alert").waitFor();
      const invalidField = editor === "scope" ? "Named supervisor" : editor === "plan" ? "Next review date" : "Task title";
      expect(await page.getByLabel(invalidField, { exact: true }).inputValue()).toBe("");
      expect(await page.getByRole("heading", { name: editor === "scope" ? "Contacts & delivery" : editor === "plan" ? "Schedule" : "Action", exact: true }).count()).toBe(1);
      expect(await calls(page, `managedDesk.${mutation}`)).toEqual([]);
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
      expect(await page.evaluate(() => ({ version: (window as any).__fixture.account.version, plans: (window as any).__fixture.plans, tasks: (window as any).__fixture.tasks }))).toEqual({ version: 3, plans: [], tasks: [] });
      expect(await page.getByRole("dialog").count()).toBe(1);
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(1);
    });
  });
  it("shows readable licence sources and unavailable saved links without exposing record IDs", async () => {
    const unavailableId = "55555555-5555-4555-8555-555555555555";
    const missingTask = { id: "66666666-6666-4666-8666-666666666666", orgId: 7, title: "Unavailable linked task", ownerEmail: "manager@example.test", dueAt: "2026-12-01T00:00:00Z", status: "open", notes: "", sourceType: "plan", sourceId: unavailableId, version: 3 };
    const licenceTask = { ...missingTask, id: "77777777-7777-4777-8777-777777777777", title: "Current licence follow-up", sourceType: "certificate", sourceId: "987654321" };
    await panel({ tasks: [missingTask, licenceTask], certificates: [{ id: 987654321, version: 5, certificateType: "Water Treatment Class 1", expiresAt: "2027-02-03T00:00:00Z", followUpStatus: "open" }] }, async page => {
      await page.getByRole("tab", { name: "Tasks", exact: true }).click();
      const missing = page.locator("article").filter({ has: page.getByRole("heading", { name: "Unavailable linked task", exact: true }) });
      const licence = page.locator("article").filter({ has: page.getByRole("heading", { name: "Current licence follow-up", exact: true }) });
      expect(await missing.innerText()).toContain("Linked study plan no longer available");
      expect(await licence.innerText()).toContain("Water Treatment Class 1");
      expect(await licence.innerText()).toContain("Feb 3, 2027");
      expect(await page.getByRole("tabpanel").innerText()).not.toContain(unavailableId);
      expect(await page.getByRole("tabpanel").innerText()).not.toContain("987654321");
      await missing.getByRole("button", { name: "Edit task", exact: true }).click();
      await page.getByRole("button", { name: "Next: Source", exact: true }).click();
      expect(await page.getByLabel("Record source (fixed after creation)").isDisabled()).toBe(true);
      expect(await page.getByLabel("Existing study plan").isDisabled()).toBe(true);
      expect(await page.getByLabel("Existing study plan").locator("option:checked").innerText()).toBe("Linked study plan no longer available");
      expect(await page.getByRole("dialog").innerText()).not.toContain(unavailableId);
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await page.getByRole("button", { name: "Create task", exact: true }).click();
      await page.getByRole("button", { name: "Next: Source", exact: true }).click();
      await page.getByLabel("Record source (fixed after creation)").selectOption("certificate");
      const licenceLabels = await page.getByLabel("Existing certificate register record").locator("option").allTextContents();
      expect(licenceLabels).toHaveLength(2);
      expect(licenceLabels[0]).toBe("Choose saved record");
      expect(licenceLabels[1]).toContain("Water Treatment Class 1");
      expect(licenceLabels[1]).toContain("Feb 3, 2027");
      expect(licenceLabels[1]).not.toContain("987654321");
      await page.getByLabel("Existing certificate register record").selectOption("987654321");
      expect(await page.getByRole("dialog").innerText()).not.toContain("987654321");
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
    });
  });
  it("opens the monthly narrative separately from supporting frozen records without raw JSON or live substitution", async () => {
    const snapshot = {
      generatedAt: "2026-10-31T00:00:00.000Z",
      plans: [{ id: "frozen-source-plan", memberId: 1, courseKey: "oit", status: "needs_support", nextReviewAt: "2026-11-05T00:00:00.000Z", version: 7 }],
      tasks: [{ id: "frozen-source-task", title: "Frozen <script>task evidence</script>", status: "in_progress", dueAt: "2026-11-07T00:00:00.000Z", ownerEmail: "frozen-owner@example.test", sourceType: "plan", sourceId: "frozen-source-plan", version: 9 }],
      certificates: [{ id: 7654321, certificateType: "Frozen Water Treatment", expiresAt: "2027-01-08T00:00:00.000Z", followUpStatus: "needs_review", version: 10 }],
    };
    const brief = { id: "88888888-8888-4888-8888-888888888888", orgId: 7, period: "2026-10", body: "Frozen approved <script>monthly narrative</script>", sourceSnapshot: snapshot, generatedAt: "2026-10-31T00:00:00.000Z", status: "published", version: 4, publishedAt: "2026-11-01T00:00:00.000Z", approvedByEmail: "reviewer@example.test" };
    await panel({ briefs: [brief], plans: [{ id: "frozen-source-plan", goal: "Live replacement goal", status: "completed", version: 999 }], tasks: [{ id: "frozen-source-task", title: "Live replacement task", version: 999 }], certificates: [{ id: 7654321, certificateType: "Live replacement licence", expiresAt: "2030-01-01", version: 999 }] }, async page => {
      await page.getByRole("tab", { name: "Reports", exact: true }).click();
      const narrative = page.locator("details").filter({ has: page.locator(":scope > summary", { hasText: "Read monthly brief" }) });
      expect(await narrative.getAttribute("open")).toBeNull();
      await page.getByText("Read monthly brief", { exact: true }).click();
      expect(await narrative.getAttribute("open")).not.toBeNull();
      expect(await narrative.innerText()).toContain("Frozen approved <script>monthly narrative</script>");
      const evidence = narrative.locator("details");
      expect(await evidence.getAttribute("open")).toBeNull();
      await page.getByText("View supporting records", { exact: true }).click();
      expect(await evidence.getAttribute("open")).not.toBeNull();
      expect(await evidence.getByRole("region", { name: "Saved study plan evidence", exact: true }).innerText()).toContain("Saved version 7");
      expect(await evidence.getByRole("region", { name: "Saved follow-up evidence", exact: true }).innerText()).toContain("Frozen <script>task evidence</script>");
      expect(await evidence.getByRole("region", { name: "Saved licence evidence", exact: true }).innerText()).toContain("Saved version 10");
      expect(await evidence.innerText()).toContain("frozen-owner@example.test");
      expect(await evidence.innerText()).toContain("Nov 7, 2026");
      expect(await evidence.innerText()).toContain("Jan 8, 2027");
      expect(await evidence.locator("div.grid > div").allTextContents()).toEqual(["1Study plans", "1Tasks", "1Licence records"]);
      expect(await narrative.locator("pre, script").count()).toBe(0);
      for (const text of ['"plans":', '"generatedAt":', "Live replacement", "frozen-source-plan", "frozen-source-task", "7654321"]) expect(await narrative.innerText()).not.toContain(text);
      await page.getByText("View supporting records", { exact: true }).click();
      expect(await evidence.getAttribute("open")).toBeNull();
      expect(await narrative.getAttribute("open")).not.toBeNull();
      expect(await page.evaluate(() => (window as any).__fixture.briefs[0].sourceSnapshot)).toEqual(snapshot);
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
    });
  });
  it.each(["UNAUTHORIZED", "FORBIDDEN"])("unmounts manager private content and portals on %s and requires a fresh successful read", async code => {
    await panel({ failures: { "managedDesk.createTask": code } }, async page => {
      await task(page);
      await saveTask(page);
      await denied(page);
      await change(page, { failures: { "managedDesk.dashboard": code } });
      await page.getByRole("button", { name: "Retry desk" }).click();
      await page.getByRole("alert").filter({ hasText: code }).waitFor();
      expect(await page.getByRole("dialog").count()).toBe(0);
      await change(page, { failures: {} });
      await page.getByRole("button", { name: "Retry desk" }).click();
      await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(3);
      await task(page);
      expect(await page.getByLabel("Task title").inputValue()).toBe("Private draft task");
    });
  });
  it.each(["CONFLICT", "INTERNAL_SERVER_ERROR"])("preserves editable manager draft on non-authorization %s", async code => {
    await panel({ failures: { "managedDesk.createTask": code } }, async page => {
      await task(page); await saveTask(page);
      await page.getByRole("alert").filter({ hasText: code }).waitFor();
      await firstSection(page);
      expect(await page.getByLabel("Task title").inputValue()).toBe("Private draft task");
      expect(await page.getByRole("heading", { name: "Training & Licence Desk", exact: true, includeHidden: true }).count()).toBe(1);
    });
  });
  it("applies the same denial fence to manager feedback mutations", async () => {
    await panel({ meaningful: true, failures: { "managedDesk.feedback": "FORBIDDEN" } }, async page => {
      await page.getByText("Tried the desk? Share optional private feedback").click();
      await page.getByLabel("What should we keep or improve? (optional)").fill("Private feedback draft");
      await page.getByRole("button", { name: "Save private feedback" }).click();
      await denied(page);
      expect(await page.getByText("Private feedback draft").count()).toBe(0);
    });
  });
  it.each(["feedback", "saveScope", "confirmScope"])("binds an old mounted %s form to verified actor A when backend session changes to same-org manager B before submit", async mutation => {
    await panel({ meaningful: true, ...(mutation === "confirmScope" ? { account: { state: "pending_scope", scopeConfirmedAt: null } } : {}) }, async page => {
      if (mutation === "feedback") {
        await page.getByText("Tried the desk? Share optional private feedback").click();
        await page.getByLabel("What should we keep or improve? (optional)").fill("Manager A private comment");
      } else if (mutation === "saveScope") {
        await page.getByRole("button", { name: "Edit scope", exact: true }).click();
        await page.getByRole("button", { name: "Next: Contacts & delivery", exact: true }).click();
        await page.getByLabel("Named supervisor").fill("Manager A scope edit");
        await page.getByRole("button", { name: "Next: Boundaries & review", exact: true }).click();
      } else {
        await page.getByRole("button", { name: "Review & confirm scope", exact: true }).click();
      }
      // No React render, invalidation or identity notification: A's original form stays mounted.
      await page.evaluate(() => { (window as any).__fixture.backendActor = "delegate@example.test"; });
      const submit = mutation === "feedback" ? "Save private feedback" : mutation === "saveScope" ? "Save scope for manager confirmation" : "I approve & activate scope";
      await page.getByRole("button", { name: submit, exact: true }).click();
      await denied(page);
      expect((await calls(page, `managedDesk.${mutation}`))[0].input.expectedActorEmail).toBe("manager@example.test");
      const state = await page.evaluate(() => ({
        writes: (window as any).__writes,
        feedback: (window as any).__fixture.feedback,
        account: (window as any).__fixture.account,
        errors: (window as any).__settled.filter((c: any) => c.error).map((c: any) => c.error),
      }));
      expect(state.errors).toContain("FORBIDDEN");
      expect(state.writes).toEqual([]);
      expect(state.feedback).toEqual([]);
      expect(state.account.version).toBe(3);
      expect(state.account.scope.supervisorName).toBe("Supervisor");
      if (mutation === "confirmScope") expect(state.account.scopeConfirmedAt).toBeNull();
      expect(await page.getByText("Thank you. Your private service feedback has been saved.").count()).toBe(0);
      expect(await page.getByText("Manager A private comment").count()).toBe(0);
    });
  });
  it("unmounts assigned-admin workspace, feedback and open brief portal on denied brief mutation", async () => {
    await panel({ admin: true, actor: "admin@example.test", failures: { "managedDesk.admin.updateBrief": "FORBIDDEN" } }, async page => {
      await page.getByRole("tab", { name: "Reports", exact: true }).click();
      await page.getByRole("button", { name: "Prepare draft" }).click();
      await page.getByLabel("Reviewed report text").fill("Secret admin draft");
      await page.getByRole("button", { name: "Save reviewed draft" }).click();
      await denied(page);
      expect(await page.getByLabel("Service account").count()).toBe(0);
      expect(await page.getByText("Secret admin draft").count()).toBe(0);
    });
  });
  it("rejects a dashboard actor mismatch even when organization matches", async () => {
    const page = await browser.newPage();
    try {
      await page.route("**/*", route => route.abort());
      await page.setContent('<div id="root"></div>');
      await page.evaluate(() => { (window as any).__fixture = { actor: "delegate@example.test", expectedActor: "owner@example.test" }; });
      await page.addScriptTag({ content: script });
      await page.getByRole("button", { name: "Retry desk" }).waitFor();
      expect(await page.getByText("Private Utility").count()).toBe(0);
    } finally { await page.close(); }
  });
  it("discards same-org actor draft and ignores its held response after identity transition", async () => {
    await panel({ hold: "managedDesk.createTask" }, async page => {
      await task(page); await saveTask(page);
      await expect.poll(() => calls(page, "managedDesk.createTask")).toHaveLength(1);
      await change(page, { actor: "delegate@example.test" });
      await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
      expect(await page.getByRole("dialog").count()).toBe(0);
      await page.evaluate(() => { (window as any).__held.splice(0).forEach((resolve: () => void) => resolve()); });
      await page.waitForTimeout(80);
      expect(await page.getByText("Private draft task", { exact: true }).count()).toBe(0);
      await page.getByRole("tab", { name: "Tasks", exact: true }).click();
      await page.getByRole("button", { name: "Create task", exact: true }).click();
      expect(await page.getByLabel("Task title").inputValue()).toBe("");
    });
  });
  it("parent unmounts an open draft on same-org status actor mismatch, then freshly mounts the verified delegate", async () => {
    await panel({ parent: true }, async page => {
      await task(page);
      await page.evaluate(async () => {
        const w = window as any;
        w.__fixture.statusActor = "delegate@example.test";
        await w.__qc.invalidateQueries({ predicate: (query: any) => query.queryKey[0].join(".") === "managedDesk.status" });
      });
      await page.getByRole("button", { name: "Retry desk", exact: true }).waitFor();
      expect(await page.getByRole("dialog").count()).toBe(0);
      expect(await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).count()).toBe(0);
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(1);
      await page.evaluate(async () => {
        const w = window as any;
        w.__fixture.actor = "delegate@example.test";
        await w.__qc.invalidateQueries({ predicate: (query: any) => query.queryKey[0].join(".") === "org.getOrgOverview" });
      });
      await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(2);
      await page.getByRole("tab", { name: "Tasks", exact: true }).click();
      await page.getByRole("button", { name: "Create task", exact: true }).click();
      expect(await page.getByLabel("Task title").inputValue()).toBe("");
    });
  });
  it("parent also hides the private desk on a denied announcement mutation and requires fresh status on retry", async () => {
    await panel({ parent: true }, async page => {
      await task(page);
      await page.getByRole("button", { name: "Close", exact: true }).click();
      await change(page, { failures: { "managedDesk.announcementEvent": "FORBIDDEN" } });
      await page.getByRole("button", { name: "What's new", exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Try it" }).click();
      await page.getByRole("button", { name: "Retry desk", exact: true }).waitFor();
      expect(await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).count()).toBe(0);
      await change(page, { failures: {} });
      await page.getByRole("button", { name: "Retry desk", exact: true }).click();
      await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
      expect((await calls(page, "managedDesk.status")).length).toBeGreaterThan(1);
    });
  });
  it("handles each overlapping announcement invocation: older exposure FORBIDDEN removes the later successful desk and its portal, and retry reauthorizes", async () => {
    await panel({ parent: true, holdExposure: true }, async page => {
      await expect.poll(() => page.evaluate(() => (window as any).__held.length)).toBe(1);
      await page.getByRole("button", { name: "Operators and access", exact: true }).click();
      await page.getByRole("button", { name: "Try it", exact: true }).click();
      await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
      await expect.poll(() => calls(page, "managedDesk.dashboard")).toHaveLength(2);
      await expect.poll(() => page.evaluate(() => (window as any).__settled.some((c: any) => c.path === "managedDesk.announcementEvent" && c.input.event === "try" && !c.error))).toBe(true);
      await task(page);
      await taskSaveSection(page);
      await page.getByLabel("Action & follow-up notes").fill("Private hidden-step denial notes");
      expect(await page.getByLabel("Task title").count()).toBe(0);
      await page.evaluate(() => { (window as any).__held.shift()("FORBIDDEN"); });
      await page.getByRole("button", { name: "Retry desk", exact: true }).waitFor();
      expect(await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).count()).toBe(0);
      expect(await page.getByRole("dialog").count()).toBe(0);
      expect(await page.getByText("Private draft task", { exact: true }).count()).toBe(0);
      expect(await page.getByText("Private hidden-step denial notes", { exact: true }).count()).toBe(0);
      expect(await page.getByLabel("Action & follow-up notes").count()).toBe(0);
      expect(await page.evaluate(() => (window as any).__writes)).toEqual([]);
      const reads = (await calls(page, "managedDesk.dashboard")).length;
      const statuses = (await calls(page, "managedDesk.status")).length;
      await change(page, { holdExposure: false, failures: { "managedDesk.status": "FORBIDDEN" } });
      await page.getByRole("button", { name: "Retry desk", exact: true }).click();
      await page.getByRole("alert").filter({ hasText: "FORBIDDEN" }).waitFor();
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(reads);
      expect((await calls(page, "managedDesk.status")).length).toBeGreaterThan(statuses);
      await change(page, { failures: {}, hold: "managedDesk.dashboard" });
      await page.getByRole("button", { name: "Retry desk", exact: true }).click();
      await page.getByRole("status").filter({ hasText: "Loading training desk" }).waitFor();
      expect(await page.getByRole("dialog").count()).toBe(0);
      expect(await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).count()).toBe(0);
      await page.evaluate(() => { (window as any).__held.splice(0).forEach((resolve: () => void) => resolve()); });
      await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(reads + 1);
      await task(page);
      expect(await page.getByLabel("Task title").inputValue()).toBe("Private draft task");
    });
  });
  it("does not let an older different-actor announcement denial hide the newly verified same-org desk or portal", async () => {
    await panel({ parent: true, holdExposure: true }, async page => {
      await expect.poll(() => page.evaluate(() => (window as any).__held.length)).toBe(1);
      await page.evaluate(async () => {
        const w = window as any;
        w.__fixture.actor = "delegate@example.test";
        w.__fixture.holdExposure = false;
        await w.__qc.invalidateQueries({ predicate: (query: any) => query.queryKey[0].join(".") === "org.getOrgOverview" });
      });
      await expect.poll(() => calls(page, "managedDesk.dashboard")).toHaveLength(2);
      await page.getByRole("heading", { name: "Training & Licence Desk", exact: true }).waitFor();
      await task(page);
      await page.evaluate(() => { (window as any).__held.shift()("FORBIDDEN"); });
      await expect.poll(() => page.evaluate(() => (window as any).__settled.some((c: any) => c.path === "managedDesk.announcementEvent" && c.error === "FORBIDDEN"))).toBe(true);
      expect(await page.getByRole("heading", { name: "Training & Licence Desk", exact: true, includeHidden: true }).count()).toBe(1);
      expect(await page.getByRole("dialog").count()).toBe(1);
      expect(await page.getByLabel("Task title").inputValue()).toBe("Private draft task");
      expect(await page.getByRole("button", { name: "Retry desk", exact: true }).count()).toBe(0);
      await saveTask(page);
      await page.getByRole("dialog").waitFor({ state: "detached" });
      expect((await calls(page, "managedDesk.createTask"))[0].input.expectedActorEmail).toBe("delegate@example.test");
    });
  });
  it.each(["revoked", "course-less"])("can repair and reconfirm a scope with a %s selected operator", async kind => {
    await panel({ scope: { coveredMemberIds: [1, 2], coveredCourseKeys: ["oit", "stale-course"] }, members: [
      { id: 1, name: "Operator", email: "operator@example.test", courseKeys: ["oit"] },
      ...(kind === "course-less" ? [{ id: 2, name: "Lost courses", email: "lost@example.test", courseKeys: [] }] : []),
      { id: 3, name: "Ineligible", email: "ineligible@example.test", courseKeys: [] },
    ] }, async page => {
      await page.getByRole("button", { name: "Edit scope", exact: true }).click();
      const removed = page.getByRole("checkbox", { name: kind === "revoked" ? /Removed operator #2/ : /Lost courses/ });
      expect(await removed.isEnabled()).toBe(true);
      expect(await page.getByRole("checkbox", { name: /Ineligible/ }).isDisabled()).toBe(true);
      await page.getByRole("checkbox", { name: /Course no longer in catalogue/ }).click();
      expect(await page.getByRole("checkbox", { name: /Course no longer in catalogue/ }).count()).toBe(0);
      await removed.click();
      await scopeSaveSection(page);
      await page.getByRole("button", { name: "Save scope for manager confirmation" }).click();
      await page.getByRole("button", { name: "Review & confirm scope" }).click();
      await page.getByRole("button", { name: "I approve & activate scope" }).click();
      await expect.poll(() => calls(page, "managedDesk.confirmScope")).toHaveLength(1);
      expect((await calls(page, "managedDesk.saveScope"))[0].input.scope).toMatchObject({ coveredMemberIds: [1], coveredCourseKeys: ["oit"] });
    });
  });
  it.each([{ orgId: 8 }, { version: 8 }, { sourceType: "plan", sourceId: "other" }])("does not close a task editor or mark meaningful use on mismatched returned record %j", async override => {
    await panel({ override: { "managedDesk.createTask": override } }, async page => {
      await task(page); await saveTask(page);
      await page.getByRole("alert").waitFor();
      await firstSection(page);
      expect(await page.getByLabel("Task title").inputValue()).toBe("Private draft task");
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(1);
    });
  });
  it("keeps the scope editor open when its save response belongs to another organization", async () => {
    await panel({ override: { "managedDesk.saveScope": { orgId: 8 } } }, async page => {
      await page.getByRole("button", { name: "Edit scope", exact: true }).click();
      await scopeSaveSection(page);
      await page.getByRole("button", { name: "Save scope for manager confirmation" }).click();
      await page.getByRole("alert").waitFor();
      expect(await page.getByRole("dialog").count()).toBe(1);
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(1);
    });
  });
  it("keeps the plan draft open when the returned operator/course does not match", async () => {
    await panel({ override: { "managedDesk.createPlan": { memberId: 99 } } }, async page => {
      await page.getByRole("tab", { name: "Plans", exact: true }).click();
      await page.getByRole("button", { name: "Create plan", exact: true }).click();
      await page.getByLabel("Covered operator", { exact: true }).selectOption("1");
      await page.getByLabel("Assigned covered course").selectOption("oit");
      await page.getByLabel("Agreed learning goal").fill("Private plan goal");
      await page.getByLabel("Planned study work").fill("Review operator notes");
      await page.getByRole("button", { name: "Next: Schedule", exact: true }).click();
      await page.getByLabel("Next review date").fill("2026-12-01");
      await page.getByRole("button", { name: "Next: Notes", exact: true }).click();
      await page.getByRole("button", { name: "Save plan", exact: true }).click();
      await page.getByRole("alert").waitFor();
      await firstSection(page);
      expect(await page.getByLabel("Agreed learning goal").inputValue()).toBe("Private plan goal");
      expect((await calls(page, "managedDesk.dashboard")).length).toBe(1);
    });
  });
  it("never opens an editor for a draft response from another organization", async () => {
    await panel({ admin: true, actor: "admin@example.test", override: { "managedDesk.admin.draftBrief": { orgId: 8, body: "Other organization secret" } } }, async page => {
      await page.getByRole("tab", { name: "Reports", exact: true }).click();
      await page.getByRole("button", { name: "Prepare draft" }).click();
      await page.getByRole("alert").waitFor();
      expect(await page.getByRole("dialog").count()).toBe(0);
      expect(await page.getByText("Other organization secret").count()).toBe(0);
    });
  });
  it("does not report publication success or close the reviewed editor for a different returned brief", async () => {
    await panel({ admin: true, actor: "admin@example.test", override: { "managedDesk.admin.publishBrief": { id: "other-brief" } } }, async page => {
      await page.getByRole("tab", { name: "Reports", exact: true }).click();
      await page.getByRole("button", { name: "Prepare draft" }).click();
      await page.getByRole("checkbox", { name: /I am the human reviewer/ }).check();
      await page.getByRole("button", { name: "Approve & publish in-app" }).click();
      await page.getByRole("alert").waitFor();
      expect(await page.getByLabel("Reviewed report text").inputValue()).toBe("Private reviewed body");
      expect(await page.getByRole("dialog").count()).toBe(1);
    });
  });
  it.each([{ orgId: 8 }, { id: "other" }, { version: 8 }, { period: "2026-10" }, { sourceSnapshot: { plans: [{ id: "other-source", version: 99 }], tasks: [], certificates: [] } }])("does not install mismatched brief content into the open editor %j", async override => {
    await panel({ admin: true, actor: "admin@example.test", override: { "managedDesk.admin.updateBrief": { ...override, body: "WRONG RESPONSE SECRET" } } }, async page => {
      await page.getByRole("tab", { name: "Reports", exact: true }).click();
      await page.getByRole("button", { name: "Prepare draft" }).click();
      await page.getByLabel("Reviewed report text").fill("Local reviewed edit");
      await page.getByRole("button", { name: "Save reviewed draft" }).click();
      await page.getByRole("alert").waitFor();
      expect(await page.getByLabel("Reviewed report text").inputValue()).toBe("Local reviewed edit");
      expect(await page.getByText("WRONG RESPONSE SECRET").count()).toBe(0);
    });
  });
  it("real parent feedback callback preserves meaningful use across view unmount and saves in the verified actor/org", async () => {
    await panel({ parent: true }, async page => {
      await task(page); await saveTask(page);
      await page.getByRole("dialog").waitFor({ state: "detached" });
      await page.getByRole("button", { name: "Operators and access", exact: true }).click();
      await page.getByRole("button", { name: "What's new", exact: true }).click();
      await page.getByRole("button", { name: "Share feedback", exact: true }).click();
      await page.getByRole("button", { name: "Save private feedback", exact: true }).waitFor();
      expect(await page.locator("#desk-feedback").getAttribute("open")).not.toBeNull();
      await page.getByLabel("What should we keep or improve? (optional)").fill("Useful task follow-up");
      await page.getByRole("button", { name: "Save private feedback", exact: true }).click();
      await page.getByText("Thank you. Your private service feedback has been saved.").waitFor();
      expect((await calls(page, "managedDesk.feedback"))[0].input.orgId).toBe(7);
      expect(await page.evaluate(() => (window as any).__fixture.feedback[0].actorEmail)).toBe("manager@example.test");
      expect(await page.evaluate(() => (window as any).__routes)).toContain("/team?view=desk#desk-feedback");
      await change(page, { parent: false, admin: true, actor: "admin@example.test" });
      await page.getByLabel("Service account").selectOption("7");
      await page.getByRole("button", { name: "Claim account & open workspace" }).click();
      await page.getByRole("heading", { name: "Private manager feedback", exact: true }).waitFor();
      expect(await page.getByText("Useful task follow-up", { exact: true }).count()).toBe(1);
      expect(await page.getByText("4/5 · manager@example.test", { exact: true }).count()).toBe(1);
    });
  });
});
