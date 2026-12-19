import { expect, it } from 'vitest';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';

it('keeps keyboard focus on a playable match, tracks retries and can restart after the final round', async () => {
  const { outputFiles } = await build({
    bundle: true, write: false, outfile: 'match.js', jsx: 'automatic',
    alias: { '@': process.cwd() + '/client/src', '@shared': process.cwd() + '/shared' },
    stdin: { loader: 'tsx', resolveDir: process.cwd(), contents: `
      import { createRoot } from 'react-dom/client';
      import { MatchGame } from '@/courseSuite/StudyTools';
      const rounds = [1, 2].map(number => ({number, pairs: ['Inlet', 'Outlet'].map((prompt, i) => ({
        id: number + '-' + i, area: '1', prompt, answer: i ? 'Flow leaving the tank' : 'Flow entering the tank'
      }))}));
      createRoot(document.querySelector('main')).render(<MatchGame rounds={rounds} onExit={() => {}} />);
    ` },
  });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 740 }, offline: true });
    page.setDefaultTimeout(3500);
    await page.setContent('<!doctype html><main></main>');
    await page.addStyleTag({ content: outputFiles.find(f => f.path.endsWith('.css'))!.text });
    await page.addScriptTag({ content: outputFiles.find(f => f.path.endsWith('.js'))!.text });
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const focused = () => page.locator('button:focus').innerText();
    const progress = page.getByRole('progressbar', { name: 'Pairs matched this round' });
    const status = page.getByRole('status');
    await button('Inlet').press('Enter');
    expect(await focused()).toMatch(/^Flow/);
    expect(await button('Outlet').isVisible()).toBe(false);
    expect(await status.innerText()).toContain('Inlet');
    await button('Change question').press('Enter');
    expect(await focused()).toBe('Inlet');
    await page.keyboard.press('Space');
    await button('Flow leaving the tank').press('Enter');
    expect(await status.innerText()).toContain('Try again');
    expect(await progress.getAttribute('value')).toBe('0');
    await button('Flow entering the tank').press('Enter');
    expect(await focused()).toBe('Outlet');
    expect(await progress.getAttribute('value')).toBe('1');
    await page.keyboard.press('Enter');
    expect(await focused()).toBe('Flow leaving the tank');
    await page.keyboard.press('Enter');
    expect(await status.innerText()).toContain('1 of 2 matched on the first try.');
    expect(await page.getByText('Matched after a retry').count()).toBe(1);
    expect(await focused()).toBe('Next round');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press('Enter');
    await page.setViewportSize({ width: 1280, height: 800 });
    expect(await progress.getAttribute('value')).toBe('0');
    expect(await button('Flow entering the tank').isDisabled()).toBe(true);
    await button('Outlet').click();
    await button('Flow leaving the tank').click();
    await button('Inlet').click();
    await button('Flow entering the tank').click();
    expect(await status.innerText()).toContain('2 of 2 matched on the first try.');
    await button('Start from round 1').click();
    await page.getByText('Round 1 of 2.', { exact: true }).waitFor();
    expect(await progress.getAttribute('value')).toBe('0');
    expect(await focused()).toMatch(/^(Inlet|Outlet)$/);
  } finally {
    await browser.close();
  }
}, 20_000);
