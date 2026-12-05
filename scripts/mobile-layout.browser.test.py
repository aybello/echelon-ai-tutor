#!/usr/bin/env python3
"""Actual built UI, synthetic intercepted data only. No production requests or writes."""
import importlib.util
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location('journey_browser_fixtures', ROOT / 'scripts/product-journeys.browser.test.py')
fixtures = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixtures)

class MobileLayoutTests(fixtures.HarnessBrowserTests):
    async def test_mobile_course_controls_fit_without_covering_answers(self):
        for width in (320, 390, 430, 768):
            for path in ('/class1-water', '/wpi-class1-water', '/us-class1-water', '/electrician-309a'):
                with self.subTest(width=width, path=path):
                    page = await self.page('mobile')
                    try:
                        await page.set_viewport_size({'width': width, 'height': 700})
                        await page.goto(fixtures.ORIGIN + path)
                        await page.locator('[data-testid="practice-question"]').wait_for()
                        await page.locator('.practice-options > summary').click()
                        metrics = await page.evaluate('''() => {
                          const rect = x => x.getBoundingClientRect();
                          const buttons = [...document.querySelectorAll('.qs-mode-card,.qs-mode-settings-btn')];
                          const options = [...document.querySelectorAll('button.qs-option')];
                          const action = document.querySelector('.practice-primary-actions');
                          return {width:innerWidth, docWidth:document.documentElement.scrollWidth,
                            buttons:buttons.map(x=>({text:x.textContent,width:x.clientWidth,scroll:x.scrollWidth,height:rect(x).height})),
                            actionPosition:getComputedStyle(action).position,
                            actionTop:rect(action).top, lastOptionBottom:rect(options.at(-1)).bottom};
                        }''')
                        self.assertLessEqual(metrics['docWidth'], width + 1, metrics)
                        self.assertEqual(len(metrics['buttons']), 4, metrics)
                        for button in metrics['buttons']:
                            self.assertLessEqual(button['scroll'], button['width'] + 1, button)
                            self.assertGreaterEqual(button['height'], 44, button)
                        self.assertEqual(metrics['actionPosition'], 'static', metrics)
                        self.assertGreaterEqual(metrics['actionTop'], metrics['lastOptionBottom'], metrics)
                        await page.get_by_role('button', name='Choose an answer', exact=True).scroll_into_view_if_needed()
                        self.assertTrue(await page.get_by_role('button', name='Choose an answer', exact=True).is_visible())
                    finally:
                        await page.context.close()

if __name__ == '__main__':
    suite = unittest.TestSuite([MobileLayoutTests('test_mobile_course_controls_fit_without_covering_answers')])
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    sys.exit(not result.wasSuccessful())
