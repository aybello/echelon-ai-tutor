import { chromium, type Browser } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
import { resolve } from "node:path";

let browser: Browser;
let html: string;
beforeAll(async () => {
  const result = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
     import {createRoot} from "react-dom/client";
     import {practiceKeys} from "./client/src/powerEngineering/practiceTopics";
     import {useSignedSession} from "./client/src/courseSuite/useSignedSession";
     import {writeSignedQuick10,readSignedQuick10} from "./client/src/courseSuite/signedQuick10";
     const book={lessons:[{area:"A1"},{area:"A2"}],practice:Array.from({length:15},(_,i)=>({id:"PE-4A-P-"+(9001+i),area:i<10?"A1":"A2"}))};
     const keys=practiceKeys({ownerKey:"fixture",paper:"4A",version:"fixture",mode:"paid"});
     function Session(){
       const {session,warning}=useSignedSession(keys.saved,book,100,()=>{}, {mode:"paid"});
       function start(){
         writeSignedQuick10(keys.quick10,{module:"all",topic:"",ids:book.practice.slice(0,10).map(q=>q.id),cursor:0,checked:[],selection:2});
       }
       return <>
         <button onClick={start}>Start</button>
         <button onClick={()=>session.changeModule("A2")}>Switch section</button>
         <button onClick={()=>session.save({seen:[book.practice[0].id]})}>Save</button>
         <output>{session.saved.practiceModule} / {session.saved.seen.length} / {readSignedQuick10(keys.quick10)?.selection??"none"}</output>
         {warning&&<p role="alert">{warning}</p>}
       </>
     }
     createRoot(document.querySelector("main")).render(<Session/>);
   `,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    outfile: "fixture.js",
    alias: { "@": resolve("client/src"), "@shared": resolve("shared") },
    loader: { ".woff": "dataurl", ".woff2": "dataurl", ".ttf": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const js = result.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  html =
    "<!doctype html><main></main><script>" +
    js.replaceAll("</script", "<\\/script") +
    "</script>";
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});

it("keeps a first Quick 10 selection in its own tab after a section change elsewhere", async () => {
  const context = await browser.newContext();
  try {
    await context.route("**/*", route =>
      route.request().url() === "https://fixture.invalid/"
        ? route.fulfill({ contentType: "text/html", body: html })
        : route.abort()
    );
    const first = await context.newPage();
    const second = await context.newPage();
    await first.goto("https://fixture.invalid/");
    await first.getByRole("button", { name: "Start" }).click();
    await second.goto("https://fixture.invalid/");
    await second.getByRole("button", { name: "Switch section" }).click();
    await second.getByText("A2 / 0 / none", { exact: true }).waitFor();
    await first.reload();
    await first.locator("output").waitFor();
    expect(await first.locator("output").innerText()).toBe("all / 0 / 2");
    expect(await first.getByRole("alert").innerText()).toContain("Another tab");
    await first.getByRole("button", { name: "Save" }).click();
    await first.getByText("all / 1 / 2", { exact: true }).waitFor();
    await second.reload();
    expect(await second.locator("output").innerText()).toBe("A2 / 0 / none");
  } finally {
    await context.close();
  }
});
