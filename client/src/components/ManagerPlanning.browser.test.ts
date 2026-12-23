import { expect, it } from "vitest";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";

it("requires explicit scoped changes, checks advancement and produces an aggregate brief", async () => {
  const bundle = await build({
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    outfile: "planning.js",
    alias: {
      "@": process.cwd() + "/client/src",
      "@shared": process.cwd() + "/shared",
    },
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
      import {createRoot} from "react-dom/client";
      import {ManagerAccess} from "./client/src/components/ManagerAccess";
      import {WorkforceBrief} from "./client/src/components/WorkforceBrief";
      const org = {orgId:9,orgName:"Test utility"};
      createRoot(document.getElementById("root")).render(<>
        <ManagerAccess {...org} owner="owner@example.test"/>
        <WorkforceBrief {...org} region="ontario"
          operators={[{id:3,name:"Fixture Operator",memberStatus:"assigned",totalAttempts:5,readinessScore:22,mockExamsCompleted:0}]}
          risks={[{memberId:3,courseLabel:"Water",daysUntilExam:4}]}/>
      </>);
    `,
    },
    plugins: [
      {
        name: "isolated-team",
        setup(b) {
          b.onResolve({ filter: /^@\/lib\/trpc$/ }, () => ({
            path: "team",
            namespace: "test",
          }));
          b.onLoad({ filter: /.*/, namespace: "test" }, () => ({
            resolveDir: process.cwd(),
            contents: `
        import {useState} from "react";
        let managers=[];
        window.changes=[];
        const mutation=action=>({useMutation:()=>({mutateAsync:async input=>{
          window.changes.push({action,...input});
          managers=action==="add"?[{id:4,email:input.email,status:"assigned"}]:[];
        }})});
        export const trpc={org:{listDelegatedManagers:{useQuery:()=>{const [data,set]=useState(managers);return {data,refetch:()=>set(managers)}}},
          addDelegatedManager:mutation("add"),removeDelegatedManager:mutation("remove")},
          certificates:{list:{useQuery:()=>({data:[{id:6,operatorName:"Fixture Operator",operatorMemberId:3,certificateType:"class-1-water-treatment",certificateLabel:"Class 1",daysUntilExpiry:180,rosterReviewStatus:"not_needed"}]})}}};
      `,
          }));
        },
      },
    ],
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 780 },
    });
    page.setDefaultTimeout(5000);
    await page.route("**/*", r => r.abort());
    await page.setContent(
      '<meta name="viewport" content="width=device-width"><main id="root"></main>'
    );
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const changes = () => page.evaluate(() => (window as any).changes);
    await page.getByLabel(/work email/).fill("Boss@example.test");
    await page.getByRole("button", { name: "Review access" }).click();
    expect(await changes()).toEqual([]);
    await page.getByRole("button", { name: "Grant supervisor access" }).click();
    await page.getByRole("button", { name: /Remove access for boss/ }).click();
    expect(await changes()).toEqual([
      { action: "add", orgId: 9, email: "boss@example.test" },
    ]);
    await page.getByRole("button", { name: "Confirm removal" }).click();
    expect((await changes())[1]).toEqual({
      action: "remove",
      orgId: 9,
      email: "boss@example.test",
    });
    await page.getByText("Plan certification upgrades").click();
    await page.getByLabel("Qualifying months in this stream").fill("34");
    await page.getByText(/2 mo left/).waitFor();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByText("Download executive PDF").click(),
    ]);
    const bytes = await readFile(await download.path());
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
    expect(download.suggestedFilename()).toBe("Echelon-workforce-brief.pdf");
  } finally {
    await browser.close();
  }
}, 25_000);
