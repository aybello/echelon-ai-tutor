import { chromium, type Browser, type Page } from "@playwright/test";
import { build } from "esbuild";
import { afterAll, beforeAll, expect, it } from "vitest";
let browser: Browser;
let html: string;
beforeAll(async () => {
  const assets = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
 import {flushSync} from "react-dom"
 import {createRoot} from "react-dom/client"
 import {PracticeBookmarks} from "./client/src/powerEngineering/PracticeBookmarks"
 const root=createRoot(document.querySelector("main"))
 const practice=Array.from({length:3},(_,i)=>({id:"PE-4A-P-"+(9001+i),area:i?"A2":"A1",topic:i?"A2":"A1"}))
 const store=new Set()
 window.writes=0;window.seed=(i=1)=>store.add(practice[i].id)
 window.view=(ownerKey="owner",mode="paid",i=0,practiceModule="all",focus)=>{
   const scope=ownerKey?{ownerKey,mode,paper:"4A",version:"fixture"}:null
   const available=mode==="paid"?practice:practice.slice(0,2)
   async function read(){
     if(window.down)throw Error()
     const ids=ownerKey==="owner"?[...store]:[]
     if(window.pause==="read") await new Promise(r=>{window.release=r})
     return ids
   }
   async function set(id,wanted){
     window.writes++
     if(window.pause==="write")await new Promise(r=>{window.release=r})
     if(window.before)throw Error()
     if(wanted)store.add(id)
     else store.delete(id)
     if(window.after)throw Error()
   }
   const onReview=ids=>{window.review=ids}
   flushSync(()=>root.render(<PracticeBookmarks scope={scope} current={practice[i].id}
    practice={available} session={{saved:{practiceModule},practiceFocus:focus&&new Set(focus)}} read={read} set={set} onReview={onReview}/>))
 }
 import {BookmarkRound} from "./client/src/powerEngineering/BookmarkRound"
 window.round=(ownerKey="owner")=>{
   const scope={ownerKey,mode:"paid",paper:"4A",version:"fixture"}
   const session={saved:{practiceModule:"all",pid:practice[2].id},save:()=>true}
   const ids=practice.map(row=>row.id)
   flushSync(()=>root.render(<BookmarkRound scope={scope} practice={practice} ids={ids} session={session}>
   {round=>{
     const current=round.saved.pid||ids[0]
     const next=ids[(ids.indexOf(current)+1)%ids.length]
     return <><output>{current}</output><button onClick={()=>round.save({pid:next})}>Advance</button></>
   }}
   </BookmarkRound>))
 }
 window.view()
 `,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    outfile: "fixture.js",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const js = assets.outputFiles.find(f => f.path.endsWith(".js"))!.text;
  const css = assets.outputFiles.find(f => f.path.endsWith(".css"))!.text;
  html =
    "<!doctype html><style>body{margin:0;padding:12px}" +
    css +
    "</style><main></main><script>" +
    js.replaceAll("</script", "<\\/script") +
    "</script>";
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});
async function fixture(width: number, check: (p: Page) => Promise<void>) {
  const p = await browser.newPage({ viewport: { width, height: 844 } });
  const errors: string[] = [];
  p.on("pageerror", e => errors.push(e.message));
  try {
    await p.route("**/*", route =>
      route.request().url() === "https://study.invalid/"
        ? route.fulfill({ contentType: "text/html", body: html })
        : route.abort()
    );
    await p.goto("https://study.invalid/");
    await p.getByRole("button", { name: "Bookmark", exact: true }).waitFor();
    await check(p);
    expect(errors).toEqual([]);
  } finally {
    await p.close();
  }
}
it.each([390, 1440])(
  "recovers a lost save acknowledgement without toggling again at %d",
  async width => {
    await fixture(width, async p => {
      await p.evaluate("window.after=true");
      await p.getByRole("button", { name: "Bookmark", exact: true }).click();
      await p.getByRole("alert").waitFor();
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth
        )
      ).toBe(true);
      const retry = p.getByRole("button", { name: "Retry" });
      expect((await retry.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await retry.click();
      const on = p.getByRole("button", { name: "Bookmarked", exact: true });
      await on.waitFor();
      expect(await on.getAttribute("aria-pressed")).toBe("true");
      expect(await p.evaluate("window.writes")).toBe(1);
      await p.getByRole("button", { name: /Review saved.*1/ }).click();
      expect(await p.evaluate("window.review")).toEqual(["PE-4A-P-9001"]);
      await p.evaluate("window.after=false");
      await on.click();
      await p.getByRole("button", { name: "Bookmark", exact: true }).waitFor();
      expect(await p.evaluate("window.writes")).toBe(2);
      expect(
        await p.getByRole("button", { name: /Review saved/ }).isDisabled()
      ).toBe(true);
    });
  }
);
it("keeps a failed save unconfirmed and reloads after a read failure", async () => {
  await fixture(320, async p => {
    await p.evaluate("window.before=true");
    const button = p.getByRole("button", { name: "Bookmark", exact: true });
    await button.click();
    const retry = p.getByRole("button", { name: "Retry" });
    await retry.waitFor();
    await p.evaluate("window.down=true");
    await retry.click();
    await p.getByText(/load bookmarks/i).waitFor();
    await p.evaluate("window.down=false;window.before=false");
    await retry.click();
    await button.waitFor();
    expect(await button.getAttribute("aria-pressed")).toBe("false");
    await button.click();
    await p.getByRole("button", { name: "Bookmarked" }).waitFor();
  });
});
it("blocks double activation, stale replies and unavailable targets", async () => {
  await fixture(390, async p => {
    await p.evaluate(
      "window.pause='write';const b=document.querySelector('button');b.click();b.click()"
    );
    await p.waitForFunction("!!window.release");
    expect(await p.evaluate("window.writes")).toBe(1);
    await p.evaluate("window.pause=null;window.view('other');window.release()");
    await p.getByRole("button", { name: "Bookmark", exact: true }).waitFor();
    await p.evaluate("window.pause='read';window.release=null;window.view()");
    await p.waitForFunction("!!window.release");
    await p.evaluate("window.pause=null;window.view('other');window.release()");
    await p.getByRole("button", { name: "Bookmark", exact: true }).waitFor();
    expect(
      await p.getByRole("button", { name: /Review saved/ }).isDisabled()
    ).toBe(true);
    await p.evaluate("window.view('owner','preview',2)");
    expect(await p.getByRole("button").count()).toBe(0);
    await p.evaluate("window.view('')");
    expect(await p.getByRole("button").count()).toBe(0);
  });
});

it("counts just the active section or exact focus and keeps the current item separate", async () => {
  await fixture(390, async p => {
    await p.evaluate("window.seed();window.view('owner','paid',1,'A2')");
    await p.getByRole("button", { name: "Bookmarked", exact: true }).waitFor();
    expect(
      await p.getByRole("button", { name: /Review saved/ }).innerText()
    ).toContain("(1)");
    await p.evaluate("window.view('owner','paid',1,'A1')");
    const review = p.getByRole("button", { name: /Review saved/ });
    expect(await review.innerText()).toContain("(0)");
    expect(await review.isDisabled()).toBe(true);
    await p.evaluate("window.view('owner','paid',1,'A2',[])");
    expect(await review.isDisabled()).toBe(true);
    expect(
      await p
        .getByRole("button", { name: "Bookmarked", exact: true })
        .getAttribute("aria-pressed")
    ).toBe("true");
    await p.evaluate("window.view('owner','paid',1,'A1',['PE-4A-P-9002'])");
    await review.click();
    expect(await p.evaluate("window.review")).toEqual(["PE-4A-P-9002"]);
  });
});

it("uses the fresh result on return even if the earlier read is still pending", async () => {
  await fixture(390, async p => {
    await p.evaluate(
      "window.pause='read';window.dispatchEvent(new Event('pageshow'))"
    );
    await p.waitForFunction("!!window.release");
    await p.evaluate(
      "window.seed(0);window.pause=null;window.dispatchEvent(new Event('online'));window.release()"
    );
    await p.evaluate(
      () =>
        new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );
    expect(await p.locator("button").first().getAttribute("aria-pressed")).toBe(
      "true"
    );
    expect(await p.evaluate("window.writes")).toBe(0);
  });
});

it("aborts a stalled write and checks the saved state without repeating the change", async () => {
  await fixture(390, async p => {
    await p.clock.install();
    await p.evaluate("window.pause='write'");
    await p.getByRole("button", { name: "Bookmark", exact: true }).click();
    await p.waitForFunction("!!window.release");
    await p.clock.fastForward(15001);
    await p.getByRole("alert").waitFor();
    await p.evaluate("window.pause=null;window.release()");
    await p.getByRole("button", { name: "Retry" }).click();
    await p.getByRole("button", { name: "Bookmarked", exact: true }).waitFor();
    expect(await p.evaluate("window.writes")).toBe(1);
  });
});

it("isolates the saved position and keeps moving when storage fails", async () => {
  await fixture(390, async p => {
    const position = () => p.getByRole("status").innerText();
    const advance = () => p.getByRole("button", { name: "Advance" }).click();
    await p.evaluate("window.round()");
    await advance();
    expect(await position()).toBe("PE-4A-P-9002");
    await p.evaluate("window.round('other')");
    expect(await position()).toBe("PE-4A-P-9001");
    await p.evaluate("window.round()");
    expect(await position()).toBe("PE-4A-P-9002");
    await p.evaluate("Storage.prototype.setItem=()=>{throw Error()}");
    await advance();
    expect(await position()).toBe("PE-4A-P-9003");
    expect(await p.getByRole("alert").innerText()).toContain("refresh");
    await advance();
    expect(await position()).toBe("PE-4A-P-9001");
    await p.evaluate("window.round('other');window.round()");
    expect(await position()).toBe("PE-4A-P-9001");
  });
});
