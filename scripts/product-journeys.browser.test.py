#!/usr/bin/env python3
"""Bounded harness regressions against existing built UI; all requests intercepted.

No app server, credentials, production traffic, access fabrication or package install.
Run after building the current UI separately; assets are read-only from dist/public.
"""
import asyncio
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
                        value = {"success": True, "correct": False}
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

    async def test_jobs_full_name_locator_accepts_slash_and_literal_regex_characters(self):
        page = await self.page("desktop")
        try:
            title = "Operator (Distribution/Collection) [II]+?"
            await page.set_content(f'<div role="dialog" aria-label="{title.lower()}">Synthetic job detail</div>')
            await expect(page.get_by_role("dialog", name=module.literal_name_pattern(title))).to_be_visible()
            self.assertEqual(await page.get_by_role("dialog", name=module.literal_name_pattern("Operator")).count(), 0)
        finally:
            await page.context.close()

    async def test_mixed_batch_reaches_only_real_loopback_scoring_and_preserves_failure(self):
        received = []
        fail_score = False

        async def serve(reader, writer):
            try:
                header = (await reader.readuntil(b"\r\n\r\n")).decode()
            except asyncio.IncompleteReadError as error:
                # Chromium may open and close a speculative connection without
                # sending a request. A partial HTTP request is still a failure.
                writer.close()
                await writer.wait_closed()
                if error.partial:
                    raise
                return
            size = next(int(line.split(":", 1)[1]) for line in header.split("\r\n")
                        if line.lower().startswith("content-length:"))
            received.append((header.split("\r\n")[0], json.loads(await reader.readexactly(size))))
            value = {"result": {"data": {"json": {"success": not fail_score, "correct": False}}}}
            body = json.dumps([value]).encode()
            writer.write(f"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode() + body)
            await writer.drain()
            writer.close()
            await writer.wait_closed()

        server = await asyncio.start_server(serve, "127.0.0.1", 0)
        origin = "http://127.0.0.1:" + str(server.sockets[0].getsockname()[1])
        self.audit.base = origin
        self.audit.origin = module.urlsplit(origin).netloc
        runtime = {"safetyBlockedRequests": []}
        context = await self.browser.new_context(service_workers="block")

        async def intercept(route):
            if module.procedures(route.request.url):
                await self.audit.safety_request(route, runtime, set())
            else:
                await route.fulfill(content_type="text/html", body="<p>Isolated batch transport fixture</p>")

        await context.route("**/*", intercept)
        page = await context.new_page()
        url = origin + "/api/trpc/assessmentActivity.resume,quiz.logAttempt?batch=1"
        payload = {"0": {"json": {"capability": "synthetic-activity"}}, "1": {"json": {
            "questionId": 12, "bankKey": "oit", "selectedIndex": 1, "attemptToken": "synthetic-receipt"}}}
        try:
            await page.goto(origin)
            for failed in (False, True):
                fail_score = failed
                reply = await page.evaluate("""async ({url, payload}) => {
                    const r = await fetch(url, {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
                    return {status:r.status,body:await r.json()};
                }""", {"url": url, "payload": payload})
                self.assertEqual(reply["status"], 207)
                self.assertIn("error", reply["body"][0])
                self.assertEqual(reply["body"][1]["result"]["data"]["json"], {"success": not failed, "correct": False})
                self.assertEqual(module.scoring_succeeded(url, reply["status"], reply["body"]), not failed)
            self.assertEqual(len(received), 2)
            for request_line, forwarded in received:
                self.assertEqual(request_line, "POST /api/trpc/quiz.logAttempt?batch=1 HTTP/1.1")
                self.assertEqual(forwarded, {"0": payload["1"]})
            self.assertEqual(len(runtime["safetyBlockedRequests"]), 2)
        finally:
            await context.close()
            server.close()
            await server.wait_closed()

    async def test_tutor_checks_its_own_controls_without_trial_clicking_underlying_question(self):
        for viewport in module.VIEWPORTS:
            with self.subTest(viewport=viewport):
                page = await self.page(viewport)
                try:
                    result = await self.audit.tutor("/quiz")(page)
                    self.assertEqual(result["depth"], "tutor-ui-only-no-llm")
                    self.assertFalse(any("tutor.chat" in module.procedures(url)
                        for _, url in self.calls[page]))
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
