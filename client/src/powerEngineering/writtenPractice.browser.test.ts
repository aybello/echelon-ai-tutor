import { build } from "esbuild";
import { chromium, type Browser, type Page } from "@playwright/test";
import { beforeAll, afterAll, it, expect } from "vitest";

let browser: Browser;
let html: string;
beforeAll(async () => {
  const bundle = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
  import {createRoot} from "react-dom/client";
  import {WrittenPractice} from "./client/src/powerEngineering/WrittenPractice";
  import {createWrittenFixture} from "./client/src/powerEngineering/writtenFixture.test-support";
  let now=1000;
  const a=createWrittenFixture(()=>now, id=>({
    p1:"1a", p2:"1b", p3:"1c and 1d", p4:"1c and 1d", p5:"1f and 1l", p6:"1g", p7:"1e and 1h"
  })[id]);
  const b=createWrittenFixture(()=>now);
  let drop="",release;
  let writes=0;
  async function host(req){
   if(req.type==="save")writes++;
   const response=await a(req);
   if(req.type===drop){drop="";throw Error("Lost response")}
   if((drop==="wait"&&req.type==="save")||(drop==="wait-resume"&&req.type==="resume")){
    drop="";
    await new Promise(r=>release=r);
    release=undefined;
   }
   return response;
  }
  const root=createRoot(document.querySelector("main"));
  function render(name){root.render(<WrittenPractice scopeKey={name} attemptId="trial" host={name==="A"?host:b} nunavut/>)}
  window.fixture={render,lose:type=>drop=type,finish:()=>release(),written:()=>writes,expire(){now+=210*60000;window.dispatchEvent(new Event("online"))},
  waiting:()=>!!release, advance:ms=>now+=ms,
  hidden(value){
   Object.defineProperty(document,"hidden",{configurable:true,value});
   document.dispatchEvent(new Event("visibilitychange"));
  },
  async saved(){
   const {snapshot}=await a({type:"resume",attemptId:"trial"});
   return snapshot.entries[0];
  },
  async other(typed="Other edit",sketch=[]){
   const {snapshot}=await a({type:"resume",attemptId:"trial"});
   await a({type:"save",attemptId:"trial",expectedRevision:snapshot.state.revision,id:"p1",typed,sketch});
  }};
  render("A");`,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    outfile: "screen.js",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const content = (ext: string) =>
    bundle.outputFiles.find(o => o.path.endsWith(ext))!.text;
  html =
    "<!doctype html><style>body{margin:0}" +
    content(".css") +
    "</style><main></main><script>" +
    content(".js").replaceAll("</script", "<\\/script") +
    "</script>";
  browser = await chromium.launch();
});
afterAll(async () => {
  await browser?.close();
});
async function run(width: number, check: (page: Page) => Promise<void>) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  const problems: string[] = [];
  page.on("pageerror", e => problems.push(e.message));
  try {
    page.setDefaultTimeout(1800);
    await page.route("**/*", r => {
      problems.push(r.request().resourceType());
      return r.abort();
    });
    await page.setContent(html);
    await page.getByRole("timer").waitFor();
    await check(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(width);
    expect(problems).toEqual([]);
  } finally {
    await page.close();
  }
}
const action = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();
const start = async (page: Page, n: number) => {
  if (n !== 1)
    await page
      .getByRole("button", { name: new RegExp("^Question " + n + "(,|$)") })
      .click();
  await action(page, "Start question " + n);
};
it.each([390, 1440])(
  "reserves compulsory work and marks the five attempts at %d",
  async width => {
    await run(width, async p => {
      expect(await p.getByRole("timer").innerText()).toBe("03:30:00");
      for (const n of [1, 3, 4, 6]) await start(p, n);
      await action(p, "Question 5");
      expect(
        await p
          .getByText("Complete the compulsory selection first.")
          .isVisible()
      ).toBe(true);
      expect(await p.getByText("Marking guide").count()).toBe(0);
      await start(p, 7);
      await action(p, "Submit paper");
      expect(await p.getByText("Marking guide").count()).toBe(0);
      expect(await p.getByText(/Rankine and Brayton/).count()).toBe(0);
      await action(p, "Confirm submission");
      await p.getByText("Guide 7").waitFor();
      expect(await p.getByLabel("Your answer").isEditable()).toBe(false);
      await action(p, "Check my score");
      expect(await p.getByRole("alert").innerText()).toContain("Give every");
      for (const field of await p.locator(".pe-grade input").all())
        await field.fill("13");
      await action(p, "Check my score");
      const score = await p.locator(".pe-grade [role=status]").innerText();
      expect(score).toContain("65 / 100");
      expect(score).toContain("Reached the national");
      expect(score).toContain("Below the Nunavut");
      const results = p.getByRole("region", { name: "Syllabus results" });
      expect(await results.locator("dd").allTextContents()).toEqual([
        "13 / 20",
        "26 / 40",
        "13 / 20",
        "13 / 20",
      ]);
      expect(await results.locator(".pe-tip").innerText()).toContain(
        "Rankine and Brayton"
      );
      await p.locator(".pe-grade input").first().fill("20");
      expect(await results.count()).toBe(0);
      await action(p, "Check my score");
      expect(await results.locator(".pe-tip").innerText()).toContain(
        "Non-flow processes"
      );
    });
  }
);
it("recovers a lost acknowledgement and preserves a sketch across remounts", async () => {
  await run(320, async p => {
    await start(p, 1);
    const pad = p.locator(".pe-sketch svg");
    await pad.scrollIntoViewIfNeeded();
    const b = (await pad.boundingBox())!;
    await p.mouse.move(b.x + 14, b.y + 12);
    await p.mouse.down();
    await p.mouse.move(b.x + 64, b.y + 74);
    await p.mouse.up();
    await p.getByText("1 stroke", { exact: true }).waitFor();
    await p.evaluate("fixture.lose('save')");
    await p.getByLabel("Your answer").fill("Local edit");
    await action(p, "Save now");
    await p.getByRole("alert").waitFor();
    await action(p, "Retry");
    await p.getByText("Saved", { exact: true }).waitFor();
    expect(await p.evaluate("fixture.written()")).toBe(1);
    await p.evaluate("fixture.render('B')");
    await p.getByText("0 of 5 started").waitFor();
    expect(await p.locator("textarea").count()).toBe(0);
    expect(await p.locator(".pe-sketch").count()).toBe(0);
    await p.evaluate("fixture.render('A')");
    await p.getByText("1 stroke", { exact: true }).waitFor();
    expect(await p.getByLabel("Your answer").inputValue()).toBe("Local edit");
    await action(p, "Clear");
    await action(p, "Cancel");
    await action(p, "Undo");
    expect(await pad.locator("path").count()).toBe(0);
  });
});
it("keeps newer edits made while a save is in flight and detects a concurrent edit", async () => {
  await run(390, async p => {
    await start(p, 1);
    const field = p.getByLabel("Your answer");
    await p.evaluate("fixture.lose('wait')");
    await field.fill("Old edit");
    await action(p, "Save now");
    await p.waitForFunction("fixture.written()===1");
    await field.fill("New edit");
    await p.evaluate("fixture.finish()");
    await action(p, "Save now");
    await p.getByText("Saved", { exact: true }).waitFor();
    expect(await field.inputValue()).toBe("New edit");
    await p.evaluate("fixture.other()");
    await field.fill("Third edit");
    await action(p, "Save now");
    await p.getByRole("alert").waitFor();
    expect(await field.inputValue()).toBe("Third edit");
    expect(await p.locator(".pe-warning").innerText()).toContain("Other edit");
    await action(p, "Use saved version");
    expect(await field.inputValue()).toBe("Other edit");
    expect(await p.evaluate("fixture.written()")).toBe(3);
  });
});

it("locks an expired attempt on reconnect and separates unconfirmed work", async () => {
  await run(390, async p => {
    await start(p, 1);
    await p.getByLabel("Your answer").fill("Pending");
    await p.evaluate("fixture.expire()");
    await p.getByText("Review your work").waitFor();
    expect(await p.getByLabel("Your answer").inputValue()).toBe("");
    expect(await p.locator("details").textContent()).toContain("Pending");
    expect(await p.getByRole("timer").count()).toBe(0);
    expect(await p.getByText("Guide 1").isVisible()).toBe(true);
    await p.locator(".pe-grade input").fill("20");
    await action(p, "Check my score");
    expect(await p.locator(".pe-grade [role=status]").innerText()).toContain(
      "20 / 100"
    );
    const results = p.getByRole("region", { name: "Syllabus results" });
    expect(await results.innerText()).toContain("You started 1 of 5");
    expect(await results.locator("dd").allTextContents()).toEqual(["20 / 20"]);
    expect(await results.innerText()).not.toContain("Review first");
  });
});

it("saves while the learner types continuously", async () => {
  await run(390, async p => {
    await start(p, 1);
    const field = p.getByLabel("Your answer");
    await p.clock.install();
    for (const value of ["abc", "abcdef", "abcdefghi", "abcdefghijkl"]) {
      await field.fill(value);
      await p.clock.runFor(200);
    }
    expect(await p.evaluate("fixture.written()")).toBeGreaterThan(0);
    await p.clock.runFor(700);
    await p.getByText("Saved", { exact: true }).waitFor();
    expect(await field.inputValue()).toBe("abcdefghijkl");
  });
});
it("rechecks host expiry after a wake during a delayed save", async () => {
  await run(390, async p => {
    await start(p, 1);
    await p.evaluate("fixture.lose('wait')");
    await p.getByLabel("Your answer").fill("Saved in time");
    await action(p, "Save now");
    await p.waitForFunction("fixture.written()===1");
    await p.evaluate("fixture.expire(); fixture.finish()");
    await p.getByText("Review your work").waitFor();
    expect(await p.getByLabel("Your answer").inputValue()).toBe(
      "Saved in time"
    );
    expect(await p.getByLabel("Your answer").isEditable()).toBe(false);
  });
});
it("offers recovery after a stalled response, ignoring its late arrival", async () => {
  await run(390, async p => {
    await p.clock.install();
    await start(p, 1);
    await p.evaluate("fixture.lose('wait')");
    await p.getByLabel("Your answer").fill("A");
    await action(p, "Save now");
    await p.clock.fastForward(20000);
    await action(p, "Retry");
    await p.getByText("Saved", { exact: true }).waitFor();
    await p.getByLabel("Your answer").fill("B");
    await action(p, "Save now");
    await p.getByText("Saved", { exact: true }).waitFor();
    await p.evaluate("fixture.finish()");
    expect(await p.getByLabel("Your answer").inputValue()).toBe("B");
  });
});
it.each([390, 1440])(
  "recovers the first failed load on reconnect at %d",
  async width => {
    await run(width, async p => {
      await start(p, 1);
      await p.getByLabel("Your answer").fill("A");
      await action(p, "Save now");
      await p.getByText("Saved", { exact: true }).waitFor();
      await p.evaluate("fixture.render('B')");
      await p.getByText("0 of 5 started").waitFor();
      await p.evaluate("fixture.lose('resume'); fixture.render('A')");
      await p.getByRole("alert").waitFor();
      await p.evaluate("window.dispatchEvent(new Event('online'))");
      await p.getByRole("timer").waitFor();
      expect(await p.getByLabel("Your answer").inputValue()).toBe("A");
      expect(await p.evaluate("fixture.written()")).toBe(1);
    });
  }
);
it.each([390, 1440])(
  "queues reconnect during the first load and retrieves newer work at %d",
  async width => {
    await run(width, async p => {
      await action(p, "Question 2");
      await p.getByRole("button", { name: "Start question 2" }).waitFor();
      await p.evaluate("fixture.render('B')");
      await p.getByRole("button", { name: "Start question 1" }).waitFor();
      await p.evaluate("fixture.lose('wait-resume'); fixture.render('A')");
      await p.waitForFunction("fixture.waiting()");
      await p.evaluate("fixture.other('A')");
      await p.evaluate(
        "window.dispatchEvent(new Event('online')); fixture.finish()"
      );
      expect(await p.getByLabel("Your answer").inputValue()).toBe("A");
      expect(await p.evaluate("fixture.written()")).toBe(0);
    });
  }
);
it.each([390, 1440])(
  "flushes a draft before suspension and checks expiry on return at %d",
  async width => {
    await run(width, async p => {
      await start(p, 1);
      await p.clock.install();
      await p.clock.pauseAt(new Date(Date.now() + 10_000));
      const field = p.getByLabel("Your answer");
      await field.fill("A");
      await p.evaluate("fixture.hidden(true)");
      expect(await p.evaluate("fixture.written()")).toBe(1);
      await p.evaluate("fixture.expire(); fixture.hidden(false)");
      await p.getByText("Review your work").waitFor();
      expect(await field.inputValue()).toBe("A");
      expect(await field.isEditable()).toBe(false);
      expect(await p.evaluate("fixture.written()")).toBe(1);
    });
  }
);
it.each([390, 1440])(
  "checks the next hidden save against a competing edit at %d",
  async width => {
    await run(width, async p => {
      await start(p, 1);
      await p.clock.install();
      await p.clock.pauseAt(new Date(Date.now() + 10_000));
      const field = p.getByLabel("Your answer");
      await p.evaluate("fixture.lose('wait')");
      await field.fill("A");
      await action(p, "Save now");
      await p.waitForFunction("fixture.waiting()");
      await field.fill("B");
      await p.evaluate("fixture.other('C')");
      await p.evaluate("fixture.hidden(true); fixture.finish()");
      await p.getByText("Review changes").waitFor();
      expect(await field.inputValue()).toBe("B");
      expect(await p.evaluate("fixture.saved()")).toMatchObject({ typed: "C" });
      await action(p, "Use saved version");
      expect(await field.inputValue()).toBe("C");
      expect(await p.evaluate("fixture.written()")).toBe(2);
    });
  }
);
it.each([390, 1440])(
  "keeps newer edits after losing the previous save response at %d",
  async width => {
    await run(width, async p => {
      await start(p, 1);
      await p.clock.install();
      const field = p.getByLabel("Your answer");
      await p.evaluate("fixture.lose('wait')");
      await field.fill("A");
      await action(p, "Save now");
      await field.fill("B");
      await p.clock.fastForward(20_000);
      await action(p, "Retry");
      await p.getByText("Saved", { exact: true }).waitFor();
      await p.evaluate("fixture.finish()");
      expect(await field.inputValue()).toBe("B");
      expect(await p.evaluate("fixture.written()")).toBe(2);
      expect(await p.evaluate("fixture.saved()")).toEqual({
        id: "p1",
        typed: "B",
        sketch: [],
      });
    });
  }
);
it("keeps a real sketch conflict after a lost save response", async () => {
  await run(390, async p => {
    await start(p, 1);
    const field = p.getByLabel("Your answer");
    await p.evaluate("fixture.lose('save')");
    await field.fill("A");
    await action(p, "Save now");
    await p.getByRole("alert").waitFor();
    await field.fill("B");
    await p.evaluate("fixture.other('A', [[[0,1]]])");
    await action(p, "Retry");
    await p.getByText("Review changes").waitFor();
    await p.evaluate("fixture.hidden(true)");
    expect(await p.evaluate("fixture.written()")).toBe(1);
    expect(await field.inputValue()).toBe("B");
    await action(p, "Use saved version");
    expect(await field.inputValue()).toBe("A");
    await p.getByText("1 stroke", { exact: true }).waitFor();
  });
});
it("preserves a deliberate clear in a second tab after a lost reply", async () => {
  await run(390, async p => {
    await start(p, 1);
    const field = p.getByLabel("Your answer");
    await p.evaluate("fixture.lose('save')");
    await field.fill("A");
    await action(p, "Save now");
    await p.getByRole("alert").waitFor();
    await field.fill("B");
    await p.evaluate("fixture.other('')");
    await action(p, "Retry");
    await p.getByText("Review changes", { exact: true }).waitFor();
    await p.evaluate("window.dispatchEvent(new Event('pageshow'))");
    await p.getByText("Review changes", { exact: true }).waitFor();
    expect(await field.inputValue()).toBe("B");
    expect(await p.evaluate("fixture.written()")).toBe(1);
    await action(p, "Use saved version");
    expect(await field.inputValue()).toBe("");
  });
});

it("ignores a previous learner’s delayed save on a new workspace", async () => {
  await run(390, async p => {
    await start(p, 1);
    const field = p.getByLabel("Your answer");
    await p.evaluate("fixture.lose('wait')");
    await field.fill("A");
    await action(p, "Save now");
    await p.waitForFunction("fixture.waiting()");
    await p.evaluate("fixture.render('B')");
    await p.getByText("0 of 5 started").waitFor();
    await start(p, 1);
    await field.fill("B");
    await action(p, "Save now");
    await p.getByText("Saved", { exact: true }).waitFor();
    await p.evaluate("fixture.finish()");
    await p.waitForFunction("!fixture.waiting()");
    expect(await field.inputValue()).toBe("B");
    expect(await p.getByRole("alert").count()).toBe(0);
    await p.evaluate("fixture.render('A')");
    await p.getByText("Sample area 1").waitFor();
    await p.waitForFunction("document.querySelector('textarea')?.value==='A'");
    expect(await p.evaluate("fixture.written()")).toBe(1);
  });
});

it("retrieves a committed manual submission after its reply is lost", async () => {
  await run(1440, async p => {
    for (const n of [1, 2, 3, 4, 7]) await start(p, n);
    await action(p, "Submit paper");
    await p.evaluate("fixture.lose('submit')");
    await action(p, "Confirm submission");
    await p.getByRole("alert").waitFor();
    expect(await p.getByText("Marking guide").count()).toBe(0);
    await action(p, "Retry");
    await p.getByText("Review your work").waitFor();
    await p.getByText("Guide 7").waitFor();
    expect(await p.getByLabel("Your answer").isEditable()).toBe(false);
    expect(await p.getByRole("timer").count()).toBe(0);
  });
});

it("lets the host seal the paper as the countdown runs out without a reconnect", async () => {
  await run(390, async p => {
    await p.clock.install();
    await start(p, 1);
    await p.evaluate(
      "fixture.advance(210*60000-2000);window.dispatchEvent(new Event('pageshow'))"
    );
    await p.getByText("00:00:02", { exact: true }).waitFor();
    await p.evaluate("fixture.advance(2000)");
    await p.clock.runFor(3500);
    await p.getByText("Review your work").waitFor();
    await p.getByText("Guide 1").waitFor();
    expect(await p.getByRole("timer").count()).toBe(0);
  });
});
