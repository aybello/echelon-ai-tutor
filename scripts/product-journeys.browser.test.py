#!/usr/bin/env python3
"""Bounded harness regressions against existing built UI; all requests intercepted.

No app server, credentials, production traffic, access fabrication or package install.
Run after building the current UI separately; assets are read-only from dist/public.
"""
import importlib.util
import json
import mimetypes
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest

from playwright.async_api import async_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("product_journeys", ROOT / "scripts/product-journeys.py")
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)
ORIGIN = "https://harness.invalid"
ASSETS = ROOT / "dist/public"


class HarnessBrowserTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.output = tempfile.TemporaryDirectory()
        self.audit = module.Audit(SimpleNamespace(base_url=ORIGIN, output_dir=self.output.name,
            timeout_ms=1200, route_timeout_seconds=10, journey_timeout_seconds=15))
        self.playwright = await async_playwright().start()
        self.browser = await self.playwright.chromium.launch(executable_path="/usr/bin/chromium",
            headless=True, args=["--no-sandbox", "--disable-dev-shm-usage"])
        expect.set_options(timeout=1200)
        self.blocked = []
        self.calls = {}

    async def asyncTearDown(self):
        await self.browser.close()
        await self.playwright.stop()
        self.output.cleanup()

    async def page(self, viewport):
        context = await self.browser.new_context(viewport=module.VIEWPORTS[viewport], service_workers="block")
        await context.add_init_script("localStorage.setItem('umami.disabled', 'true')")

        async def intercept(route):
            request = route.request
            url = module.urlsplit(request.url)
            self.calls.setdefault(request.frame.page, []).append((request.method, request.url))
            if url.netloc != "harness.invalid":
                self.blocked.append(request.url)
                await route.abort()
                return
            if url.path.startswith("/api/trpc/"):
                procs = module.procedures(request.url)
                values = []
                for proc in procs:
                    if proc in {"auth.me", "dashboardAuth.me"}:
                        value = None
                    elif proc == "stripe.checkAccess":
                        value = {"hasAccess": False, "unlockedExamTypes": []}
                    elif proc == "quiz.getBankMeta":
                        value = {"modules": ["Math & Calculations"], "totalQuestions": 15}
                    elif proc == "quiz.getModuleOverviews":
                        value = {}
                    elif proc in {"quiz.getRandomQuestions", "quiz.getQuestions", "electricianReview.get309ABetaPractice"}:
                        value = {"questions": [{"id": i, "module": "Math & Calculations", "difficulty": "medium",
                            "question": f"Synthetic question {i}: how much water flows in one hour?",
                            "options": ["7200 litres", "120 litres", "2 litres", "1200 litres"],
                            "correctIndex": 0, "correctAnswer": 0,
                            "explanation": "Multiply the flow by sixty minutes and check the resulting volume units.",
                            "isCalc": True} for i in range(1, 16)], "total": 15, "hasMore": False, "locked": True}
                    elif proc in {"dashboard.bookmarkedQuestions", "dashboard.lowConfidenceQuestions", "blog.listPosts"}:
                        value = []
                    elif proc == "quiz.getMissedQuestions":
                        value = {"questions": [], "total": 0}
                    elif proc == "quiz.logAttempt":
                        # Local synthetic success only; no request is continued.
                        value = {"success": True}
                    else:
                        await route.fulfill(status=403, content_type="application/json", body='{"error":"Unknown fixture procedure"}')
                        return
                    values.append({"result": {"data": {"json": value}}})
                await route.fulfill(content_type="application/json", body=json.dumps(values if "batch=" in url.query else values[0]))
                return
            if request.method != "GET":
                await route.abort()
                return
            file = (ASSETS / url.path.lstrip("/")).resolve()
            if file.is_relative_to(ASSETS.resolve()) and file.is_file():
                await route.fulfill(path=str(file), content_type=mimetypes.guess_type(file)[0] or "application/octet-stream")
            elif request.resource_type == "document":
                await route.fulfill(path=str(ASSETS / "index.html"), content_type="text/html")
            else:
                await route.abort()

        await context.route("**/*", intercept)
        page = await context.new_page()
        page.set_default_timeout(1200)
        self.calls[page] = []
        return page

    def assert_quiz_attempt(self, page):
        self.assertTrue(any(method == "POST" and "quiz.logAttempt" in module.procedures(url)
            for method, url in self.calls[page]), "Current page did not POST quiz.logAttempt")

    async def test_representative_answer_order_and_reset(self):
        for viewport in module.VIEWPORTS:
            for path in ["/quiz", "/wpi-class1-water", "/us-class1-water", "/electrician-309a"]:
                with self.subTest(viewport=viewport, path=path):
                    page = await self.page(viewport)
                    try:
                        result = await self.audit.quiz(path)(page)
                        self.assertEqual(result["steps"], ["question", "choose", "confirm", "explanation", "next"])
                        self.assert_quiz_attempt(page)
                    finally:
                        await page.context.close()

    async def test_attempt_evidence_is_page_specific_and_exact(self):
        previous = await self.page("desktop")
        # Even another page in the same intercepted context cannot share evidence.
        current = await previous.context.new_page()
        self.calls[current] = []
        try:
            for page in (previous, current):
                await page.goto(f"{ORIGIN}/api/trpc/auth.me")
            await previous.evaluate("fetch('/api/trpc/quiz.logAttempt', {method: 'POST'})")
            self.assert_quiz_attempt(previous)
            with self.assertRaisesRegex(AssertionError, "Current page did not POST"):
                self.assert_quiz_attempt(current)
            status = await current.evaluate("fetch('/api/trpc/quiz.logAttemptExtra', {method: 'POST'}).then(r => r.status)")
            self.assertEqual(status, 403)
            with self.assertRaisesRegex(AssertionError, "Current page did not POST"):
                self.assert_quiz_attempt(current)
            await current.evaluate("fetch('/api/trpc/quiz.getBankMeta,quiz.logAttempt?batch=1', {method: 'POST'})")
            self.assert_quiz_attempt(current)
        finally:
            await previous.context.close()

    async def test_formula_library_expand_and_scroll(self):
        for viewport in module.VIEWPORTS:
            with self.subTest(viewport=viewport):
                page = await self.page(viewport)
                try:
                    result = await self.audit.formulas(page)
                    self.assertEqual(result["depth"], "formula-render-expand-scroll")
                finally:
                    await page.context.close()

    async def test_homepage_navigation_and_course_selection(self):
        for viewport in module.VIEWPORTS:
            with self.subTest(viewport=viewport):
                page = await self.page(viewport)
                try:
                    result = await self.audit.navigation(page)
                    self.assertEqual(result["selectedCourseState"], "content")
                finally:
                    await page.context.close()

    async def test_surface_rejects_confirm_before_answer_selection(self):
        page = await self.page("desktop")
        try:
            await page.set_content('''<div class="qs-question-card">
                <p data-testid="practice-question">Synthetic valid question stem?</p>
                <button aria-pressed="false">First answer</button>
                <button aria-pressed="false">Second answer</button>
                <button>Confirm Answer</button></div>''')
            with self.assertRaises(AssertionError):
                await self.audit.await_surface(page, "quiz")
        finally:
            await page.context.close()


if __name__ == "__main__":
    unittest.main()
