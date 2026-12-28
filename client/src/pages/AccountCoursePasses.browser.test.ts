import { afterAll, beforeAll, expect, it } from "vitest";
import { chromium, type Browser, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { build } from "esbuild";

let browser: Browser;
let script: string;
const origin = "https://account.fixture.invalid";
const pass = (status = "invited") => ({ id: 91, courseKey: "class2-ww", courseName: "Class 2 Wastewater Treatment", status, termMonths: 6, activationDeadline: "2035-01-01T00:00:00Z" });

beforeAll(async () => {
  const mocks: Record<string, string> = {
    "@/_core/hooks/useAuth": "export const useAuth=()=>({isAuthenticated:false,logout:()=>{},user:null});",
    "@/hooks/usePageMeta": "export const usePageMeta=()=>{};",
    "@/components/OperatorReceipts": "export const OperatorReceipts=()=>null;",
    "@/components/MyCertificates": "export const MyCertificates=()=>null;",
    "@/lib/trpc": `
      import {useQuery} from "@tanstack/react-query";
      const branch = path => new Proxy({}, {get:(_,key)=>{
        if(key === "useQuery") return (input,options) => useQuery({...options,queryKey:[path,input],queryFn:async()=>{
          if(path === "dashboardAuth.me") return {email:"operator@example.test"};
          if(path === "teamFlex.myLicences") {
            await new Promise(r=>setTimeout(r,Number(sessionStorage.delay||0)));
            if(sessionStorage.fail === "yes") throw Error("Synthetic read failure");
            return JSON.parse(sessionStorage.rows||"[]");
          }
          if(path === "access.auditMyEntitlements") return {isManager:false,purchasedProductKeys:[],accessibleCourses:JSON.parse(sessionStorage.courses).map(courseKey=>({courseKey}))};
          if(path.startsWith("stripe.")) return {subscriptions:[],purchases:[],unlockedExamTypes:[]};
          return {};
        }});
        if(key === "useMutation") return ()=>({isPending:false,mutate(){sessionStorage.mutations="unexpected";throw Error("No account mutations expected");}});
        return branch(path ? path+"."+key : key);
      }});
      export const trpc=branch("");
    `,
  };
  for (const name of ["SiteNav", "ExamDateTracker", "GamesPassButton"]) mocks["@/components/"+name] = "export default ()=>null;";
  const result = await build({ bundle:true,write:false,format:"iife",jsx:"automatic",loader:{".css":"empty"},
    stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
      import {createRoot} from "react-dom/client";
      import {QueryClient,QueryClientProvider} from "@tanstack/react-query";
      import {AccountContent} from "./client/src/pages/Account";
      const Account = () => <AccountContent isCurrent={() => true} returning={false} />;
      const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
      if(sessionStorage.cached) client.setQueryData(["teamFlex.myLicences",undefined],JSON.parse(sessionStorage.cached));
      createRoot(document.getElementById("root")).render(<QueryClientProvider client={client}><Account/></QueryClientProvider>);
    `},alias:{"@":process.cwd()+"/client/src","@shared":process.cwd()+"/shared"},
    plugins:[{name:"offline-account",setup(builder){
      builder.onResolve({filter:/^@\//},args=>args.path in mocks ? {path:args.path,namespace:"mock"} : undefined);
      builder.onLoad({filter:/.*/,namespace:"mock"},args=>({loader:"js",resolveDir:process.cwd(),contents:mocks[args.path]}));
    }}] });
  script=result.outputFiles[0].text;
  browser=await chromium.launch({headless:true,executablePath:existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined});
},30000);
afterAll(async()=>{await browser?.close();});

async function fixture(rows: unknown[], run:(page:Page)=>Promise<void>, options:{width?:number;fail?:boolean;delay?:number;cached?:unknown[];personal?:boolean;active?:boolean;courses?:string[]}={}) {
  const page=await browser.newPage({viewport:{width:options.width??390,height:844},serviceWorkers:"block"});
  page.setDefaultTimeout(5000);
  await page.addInitScript(({rows,options})=>{
    sessionStorage.rows=JSON.stringify(rows);
    sessionStorage.fail=options.fail ? "yes" : "no";
    sessionStorage.delay=String(options.delay??0);
    if(options.cached) sessionStorage.cached=JSON.stringify(options.cached);
    sessionStorage.courses=JSON.stringify(options.courses ?? (options.active ? ["class1-water"] : []));
  },{rows,options});
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin) return route.abort();
    if(url.pathname==="/fixture.js") return route.fulfill({contentType:"application/javascript",body:script});
    return route.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div><script src="/fixture.js"></script>'});
  });
  try {
    await page.goto(origin+"/account"+(options.personal ? "?billing=personal" : ""));
    await run(page);
    expect(await page.evaluate(()=>sessionStorage.mutations)).toBeUndefined();
  } finally {await page.close();}
}

it.each([320,390,1440])("shows the paid invitation and exact next steps at %i pixels without a second-purchase prompt",async width=>{
  await fixture([pass()],async page=>{
    await page.getByRole("heading",{name:"Course Passes waiting to start"}).waitFor();
    expect(await page.getByText("Class 2 Wastewater Treatment",{exact:true}).count()).toBe(1);
    expect(await page.getByText(/No additional purchase is needed/).count()).toBe(1);
    expect(await page.getByText(/Claim Course Pass, then Activate Course/).count()).toBe(1);
    expect(await page.getByText(/manager to use Resend/).count()).toBe(1);
    expect(await page.getByText("No active passes or subscriptions",{exact:true}).count()).toBe(0);
    expect(await page.getByRole("link",{name:/Browse Practice Passes/}).count()).toBe(0);
    expect(await page.getByRole("link",{name:"Continue to activation"}).count()).toBe(0);
    const section=page.getByRole("region",{name:"Course Passes waiting to start"});
    expect(await section.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  },{width});
});
it.each([320,1440])("lets a mixed-pass learner return to Québec practice at %i pixels", async width => {
  await fixture([], async page => {
    const section = page.getByRole("region", { name: "Cours du Québec" });
    await section.getByRole("heading", { name: /\(ORD\)/ }).waitFor();
    expect(await section.getAttribute("lang")).toBe("fr");
    const tools = section.getByRole("link");
    expect(await tools.evaluateAll(links => links.map(a => a.getAttribute("href")))).toEqual([
      "/quebec/pratique/qc-ord", "/quebec/examen/qc-ord", "/quebec/cartes/qc-ord",
    ]);
    expect(await section.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return Array.from(el.querySelectorAll("a")).every(a => {
        const rect = a.getBoundingClientRect();
        return rect.width > 0 && rect.left >= bounds.left && rect.right <= Math.min(bounds.right, innerWidth);
      });
    })).toBe(true);
    expect(await page.locator('a[href="/us/wastewater/collection"]').count()).toBeGreaterThan(0);
    await section.getByRole("link", { name: /Pratiquer/ }).click();
    expect(new URL(page.url()).pathname).toBe("/quebec/pratique/qc-ord");
  }, { width, courses: ["us-ww-collection", "qc-ord"] });
});

it.each([320,1440])("lets an Ontario and Québec learner return to Québec practice at %i pixels", async width => {
  await fixture([], async page => {
    const section = page.getByRole("region", { name: "Cours du Québec" });
    await section.getByRole("heading", { name: /\(ORD\)/ }).waitFor();
    expect(await section.getAttribute("lang")).toBe("fr");
    const tools = section.getByRole("link");
    expect(await tools.evaluateAll(links => links.map(a => a.getAttribute("href")))).toEqual([
      "/quebec/pratique/qc-ord", "/quebec/examen/qc-ord", "/quebec/cartes/qc-ord",
    ]);
    expect(await section.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return Array.from(el.querySelectorAll("a")).every(a => {
        const rect = a.getBoundingClientRect();
        return rect.width > 0 && rect.left >= bounds.left && rect.right <= Math.min(bounds.right, innerWidth);
      });
    })).toBe(true);
    expect(await page.locator('a[href="/class1-water"]').count()).toBeGreaterThan(0);
    await section.getByRole("link", { name: /Pratiquer/ }).click();
    expect(new URL(page.url()).pathname).toBe("/quebec/pratique/qc-ord");
  }, { width, courses: ["class1-water", "qc-ord"] });
});

it("links an assigned pass to the existing activation page without invoking a writer",async()=>{
  await fixture([pass("assigned")],async page=>{
    const link=page.getByRole("link",{name:"Continue to activation"});
    await link.waitFor();
    expect(await link.getAttribute("href")).toBe("/course-pass/claim");
    await link.click();
    expect(new URL(page.url()).pathname).toBe("/course-pass/claim");
  });
});
it("keeps active course cards alongside multiple pending passes",async()=>{
  await fixture([pass(),{...pass("assigned"),id:92,courseName:"Class 3 Wastewater Treatment"}],async page=>{
    await page.getByRole("heading",{name:"Course Passes waiting to start"}).waitFor();
    expect(await page.getByRole("heading",{name:"Class 3 Wastewater Treatment"}).count()).toBe(1);
    expect(await page.getByText("Class 1 Water Treatment Pass",{exact:true}).count()).toBe(1);
  },{active:true});
});
it("does not advertise activation after the deadline",async()=>{
  await fixture([{...pass("assigned"),activationDeadline:"2000-01-01T00:00:00Z"}],async page=>{
    await page.getByText(/activation deadline has passed/).waitFor();
    expect(await page.getByRole("link",{name:"Continue to activation"}).count()).toBe(0);
  });
});
it("offers retry on an inventory error without a purchase prompt",async()=>{
  await fixture([],async page=>{
    const retry=page.getByRole("button",{name:"Retry Course Pass check"});
    await retry.waitFor();
    expect(await page.getByRole("link",{name:/Browse Practice Passes/}).count()).toBe(0);
    await page.evaluate(()=>{sessionStorage.fail="no";sessionStorage.rows=JSON.stringify([{id:91,courseName:"Recovered paid pass",status:"invited",termMonths:6,activationDeadline:"2035-01-01"}]);});
    await retry.click();
    await page.getByRole("heading",{name:"Recovered paid pass"}).waitFor();
  },{fail:true});
});
it("hides another mount's cached inventory until the current server read finishes",async()=>{
  await fixture([pass()],async page=>{
    await page.getByRole("status").filter({hasText:"Checking your Course Pass invitations"}).waitFor();
    expect(await page.getByText("Prior account private pass",{exact:true}).count()).toBe(0);
    expect(await page.getByRole("link",{name:/Browse Practice Passes/}).count()).toBe(0);
    await page.getByRole("heading",{name:"Class 2 Wastewater Treatment"}).waitFor();
    expect(await page.getByText("Prior account private pass",{exact:true}).count()).toBe(0);
  },{delay:1000,cached:[{...pass(),courseName:"Prior account private pass"}]});
});
it("preserves the personal-billing view without displaying team invitations",async()=>{
  await fixture([pass()],async page=>{
    await page.getByRole("heading",{name:"No active individual passes or subscriptions"}).waitFor();
    expect(await page.getByRole("heading",{name:"Course Passes waiting to start"}).count()).toBe(0);
  },{personal:true});
});
it("preserves the ordinary empty state after a successful empty inventory read",async()=>{
  await fixture([],async page=>{await page.getByRole("heading",{name:"No active passes or subscriptions"}).waitFor();});
});
