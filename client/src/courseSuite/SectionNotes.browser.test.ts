import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser } from '@playwright/test';
import { build } from 'esbuild';
let browser: Browser, script: string, css: string;
beforeAll(async () => {
  const out = await build({ bundle: true, write: false, outfile: 'notes-fixture.js', format: 'iife', jsx: 'automatic', stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import React from 'react'; import {createRoot} from 'react-dom/client';
    import {StudyNotesBook, SectionQuickNotes} from './client/src/courseSuite/SectionNotes';
    import machinist from './server/private/machinist429aLessons.json';
    import {ELECTRICIAN_309A_NOTES} from './client/src/components/electrician309a/electrician309aNotes';
    const lessons = window.__course === 'electrician' ? Object.values(ELECTRICIAN_309A_NOTES) : machinist;
    createRoot(document.getElementById('root')).render(<main><StudyNotesBook lessons={lessons} answered={3} total={100} intro='Fixture study notes' practiceCounts={Object.fromEntries(lessons.map(l=>[l.area,12]))} onPracticeSection={area=>{document.body.dataset.practice=area}}/><SectionQuickNotes lesson={lessons[0]}/></main>);
  ` }, alias: { '@': `${process.cwd()}/client/src`, '@shared': `${process.cwd()}/shared` } });
  script = out.outputFiles.find(f => f.path.endsWith('.js'))!.text;
  css = out.outputFiles.find(f => f.path.endsWith('.css'))?.text ?? '';
  browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
}, 30000);
afterAll(async () => { await browser?.close(); });
describe('authored shared section notes in actual Chromium', () => {
  for (const course of ['machinist', 'electrician']) for (const width of [320, 1440]) {
    it(`${course} keeps authored notes and section practice usable at ${width}px`, async () => {
      const p = await browser.newPage({ viewport: { width, height: 900 } });
      const errors: string[] = []; p.on('pageerror', e => errors.push(e.message));
      await p.route('**/*', r => r.request().isNavigationRequest() ? r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><style>*{box-sizing:border-box}body{margin:0;font:16px Arial}main{padding:12px;max-width:900px;margin:auto}</style></head><body><div id="root"></div></body></html>' }) : r.abort());
      try {
        await p.goto('https://notes.fixture.invalid/'); await p.evaluate(c => { (window as any).__course = c; }, course);
        await p.addStyleTag({ content: css }); await p.addScriptTag({ content: script });
        const cards = p.locator('.section-notes-card'); await cards.first().waitFor();
        expect(await cards.count()).toBe(course === 'machinist' ? 8 : 5);
        await p.getByText('3 / 100 practice questions answered.', { exact: true }).waitFor();
        await p.locator('.section-notes-quick summary').click();
        await p.locator('.section-notes-quick').getByRole('heading', { name: 'Key facts to remember' }).waitFor();
        await p.locator('.section-notes-quick summary').click();
        await cards.first().click();
        await p.getByRole('heading', { name: 'Worked example', exact: true }).waitFor();
        await p.getByRole('heading', { name: 'Common mistakes', exact: true }).waitFor();
        expect(await p.locator('.section-notes-example ol li').count()).toBeGreaterThanOrEqual(3);
        if (course === 'machinist') {
          expect(await p.locator('.section-notes-full').getAttribute('open')).toBeNull();
          await p.getByText('Read the full lesson', { exact: true }).click();
          expect(await p.locator('.section-notes-full').getAttribute('open')).not.toBeNull();
          expect(await p.locator('.section-notes-full p').count()).toBeGreaterThan(0);
        } else expect(await p.locator('.section-notes-full').count()).toBe(0);
        await p.getByRole('button', { name: 'Practise Section A (12 questions)', exact: true }).click();
        expect(await p.evaluate(() => document.body.dataset.practice)).toBe('A');
        const next = p.locator('.section-notes-pager button').last(); await next.click();
        expect((await p.locator('.section-notes-eyebrow').innerText()).toLowerCase()).toContain('section b');
        expect(await p.evaluate(() => document.activeElement?.id)).toBe('notes-heading');
        await p.getByRole('button', { name: 'All sections', exact: true }).click();
        expect(await cards.count()).toBe(course === 'machinist' ? 8 : 5);
        for (let i = 0; i < (course === 'machinist' ? 8 : 5); i++) {
          await cards.nth(i).click();
          expect(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
          for (const table of await p.locator('.section-notes-table-wrap').all()) expect(await table.getAttribute('tabindex')).toBe('0');
          await p.getByRole('button', { name: 'All sections', exact: true }).click();
        }
        expect(errors).toEqual([]);
      } finally { await p.close(); }
    }, 20000);
  }
});
