import { expect, it } from "vitest";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

it("compares the posting locally, gives scoped practice and clears answers on replacement", async () => {
  const bundle = await build({
    bundle: true, write: false, format: "iife", jsx: "automatic", outfile: "qualifications.js",
    alias: {"@": process.cwd() + "/client/src", "@shared":process.cwd() + "/shared"},
    stdin: {loader:"tsx",resolveDir:process.cwd(),contents:`
      import {createRoot} from 'react-dom/client';
      import Check from './client/src/components/JobQualificationCheck';
      import './client/src/pages/Careers.css';
      createRoot(document.getElementById("root")).render(<Check province="BC" description="Level II Wastewater Treatment certificate required. University degree preferred."/>);
    `},
  });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({viewport:{width:360,height:720}});
    const visits: string[] = [];
    await page.route("**/*", route => {
      visits.push(route.request().url());
      return route.abort();
    });
    await page.setContent('<main class="jobs-modal" id="root"></main>');
    await page.addStyleTag({content:bundle.outputFiles.find(file => file.path.endsWith(".css"))!.text});
    await page.addScriptTag({content:bundle.outputFiles.find(file => file.path.endsWith(".js"))!.text});
    await page.locator("summary").click();
    await page.getByRole("combobox").first().selectOption("no");
    await page.getByRole("combobox").last().selectOption("yes");
    expect(await page.getByRole("status").textContent()).toContain("1 required · 0 preferred");
    expect(await page.getByRole("link",{name:/Review the certification/}).getAttribute("href")).toBe("/career?province=bc&track=wastewater&level=level2");
    expect(await page.getByRole("link",{name:/Practise for/}).getAttribute("href")).toContain("province=BC");
    await page.locator("textarea").fill("Class II Water Treatment certificate required within 12 months.");
    await page.getByRole("button",{name:"Compare this text"}).click();
    expect(await page.getByRole("combobox").count()).toBe(1);
    expect(await page.getByRole("combobox").inputValue()).toBe("check");
    await page.getByRole("combobox").selectOption("no");
    expect(await page.getByRole("link",{name:/Practise for/}).count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(visits).toEqual([]);
  } finally { await browser.close(); }
}, 20_000);
