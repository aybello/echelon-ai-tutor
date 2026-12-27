#!/usr/bin/env python3
"""Bounded harness regressions against existing built UI; all requests intercepted.

No app server, credentials, production traffic, access fabrication or package install.
Run after building the current UI separately; assets are read-only from dist/public.
"""
import asyncio
import importlib.util
import json
import mimetypes
import os
from pathlib import Path
import sys
sys.dont_write_bytecode = True
import tempfile
from types import SimpleNamespace
import unittest

from product_journeys_test_support import serializer_fixtures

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
        # A cold page loads the complete built app through Python route handlers.
        # Keep actions and assertions short, but allow time for that initial load.
        self.audit = module.Audit(SimpleNamespace(base_url=ORIGIN, output_dir=self.output.name,
            timeout_ms=5000, route_timeout_seconds=10, journey_timeout_seconds=15))
        self.playwright = await async_playwright().start()
        # This suite verifies offline transport and native site navigation.
        # Use Chromium's genuine unsupported-WebGL mode, not a mocked canvas;
        # the pump's separate browser suite verifies real WebGL and rotating pixels.
        self.browser = await self.playwright.chromium.launch(executable_path=os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH", "/usr/bin/chromium"),
            headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl"])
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
        dispositions = module.RequestDispositions()
        runtime = {"safetyBlockedRequests": []}

        async def forward_fixture(url, payload):
            value = {"result": {"data": {"json": {"success": True, "correct": False}}}}
            return 200, [value] if module.urlsplit(url).query == "batch=1" else value

        self.audit.forward_score = forward_fixture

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
                if "quiz.logAttempt" in procs:
                    await self.audit.safety_request(route, runtime, dispositions)
                    return
                values = []
                for proc in procs:
                    if proc in {"auth.me", "dashboardAuth.me"}:
                        value = None
                    elif proc == "stripe.getCommercialAvailability" and request.method == "GET":
                        value = {"products": []}
                    elif proc == "stripe.checkAccess":
                        value = {"hasAccess": False, "unlockedExamTypes": []}
                    elif proc == "quiz.getBankMeta":
                        value = {"modules": ["Math & Calculations"], "totalQuestions": 15}
                    elif proc == "quiz.getModuleOverviews":
                        value = {}
                    elif proc in {"quiz.getRandomQuestions", "quiz.getQuestions", "electricianReview.get309ABetaPractice"}:
                        value = {"questions": [{"id": i, "module": "Math & Calculations", "difficulty": "medium",
                            "question": f"Synthetic question {i}: how much water flows in one hour?", "attemptToken": "synthetic-receipt",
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
                        await route.fulfill(status=403, content_type="application/json", body=json.dumps(module.denial_body(request.url)))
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
        self.audit._request_dispositions[page] = dispositions
        page.set_default_timeout(1200)
        page.set_default_navigation_timeout(self.audit.args.timeout_ms)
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

    async def test_jobs_settled_empty_and_error_are_blocked_not_timeouts(self):
        from unittest.mock import AsyncMock
        for text in ("No postings found", "No jobs found", "We could not load postings."):
            with self.subTest(text=text):
                page = await self.page("desktop")
                original = self.audit.goto
                try:
                    await page.set_content('<h1>Water &amp; Wastewater Operator Jobs in Canada</h1><p>' + text + '</p>')
                    self.audit.goto = AsyncMock()
                    with self.assertRaisesRegex(module.Blocked, "No usable live job card"):
                        await self.audit.jobs(page)
                finally:
                    self.audit.goto = original
                    await page.context.close()

    async def test_jobs_pending_is_not_treated_as_settled_empty(self):
        from unittest.mock import AsyncMock
        page = await self.page("desktop")
        original = self.audit.goto
        timeout = self.audit.args.timeout_ms
        try:
            await page.set_content('<h1>Water &amp; Wastewater Operator Jobs in Canada</h1><p>Loading...</p>')
            self.audit.goto = AsyncMock()
            self.audit.args.timeout_ms = 100
            with self.assertRaises(Exception) as caught:
                await self.audit.jobs(page)
            self.assertEqual(type(caught.exception).__name__, "TimeoutError")
        finally:
            self.audit.goto = original
            self.audit.args.timeout_ms = timeout
            await page.context.close()

    async def test_guard_denied_quiz_is_blocked_without_masking_independent_page_errors(self):
        fixtures = serializer_fixtures()
        fixtures["score"]["json"]["selectedIndex"] = 0
        for independent_error in (False, True):
            with self.subTest(independent_error=independent_error):
                document = """<div class="qs-question-card">
                    <p data-testid="practice-question" data-question-id="12">Synthetic question: what volume flows?</p>
                    <button aria-pressed="false" onclick="selectAnswer(this)">First answer</button>
                    <button aria-pressed="false" onclick="selectAnswer(this)">Second answer</button>
                    <button id="choose" disabled>Choose an answer</button></div>
                    <script>
                    function selectAnswer(button) {
                      button.setAttribute('aria-pressed', 'true');
                      document.querySelector('#choose').remove();
                      const confirm = document.createElement('button');
                      confirm.textContent = 'Confirm Answer';
                      confirm.onclick = () => fetch('/api/trpc/quiz.logAttempt', {
                        method:'POST',headers:{'content-type':'application/json','authorization':'synthetic-only'},
                        body: JSON.stringify(PAYLOAD)}).then(r=>r.json());
                      document.body.append(confirm);
                      INDEPENDENT_ERROR
                    }
                    </script>""".replace("PAYLOAD", json.dumps(fixtures["score"])).replace("INDEPENDENT_ERROR",
                        "setTimeout(()=>{throw new Error('independent fixture exception')},0);" if independent_error else "")
                guard = self.audit.safety_request
                async def intercepted(route):
                    if module.procedures(route.request.url):
                        await guard(route, runtime, guarded)
                    else:
                        await route.fulfill(content_type="text/html", body=document)
                # run_task installs the guard itself. Wrap only document delivery;
                # score admission/denial and quiz response handling remain real.
                async def safety(route, current_runtime, current_guarded):
                    nonlocal runtime, guarded
                    runtime, guarded = current_runtime, current_guarded
                    await intercepted(route)
                runtime, guarded = {}, module.RequestDispositions()
                self.audit.safety_request = safety
                self.audit.browser = self.browser
                try:
                    await self.audit.run_task(module.Task("fixture/quiz", "/quiz", self.audit.quiz("/quiz")), asyncio.Semaphore(1))
                    result = self.audit.results[-1]
                    self.assertEqual(result["status"], "fail" if independent_error else "blocked")
                    self.assertIn("application score unresolved", result["detail"])
                    self.assertEqual(bool(result["runtime"].get("pageErrors")), independent_error)
                finally:
                    self.audit.safety_request = guard

    async def test_mixed_batch_reaches_only_real_loopback_scoring_and_preserves_failure(self):
        await self.loopback_score()

    async def test_quiz_ignores_unrelated_thirdparty_wrongmethod_and_stale_sameurl_responses(self):
        await self.quiz_provenance("decoys")

    async def test_quiz_rejects_forged_marker_and_unguarded_success_responses(self):
        for mode in ("forged-marker", "unguarded-success"):
            with self.subTest(mode=mode):
                await self.quiz_provenance(mode)

    async def test_partially_forwarded_quiz_server_error_is_failure_not_guard_denial(self):
        await self.quiz_provenance("upstream-error")

    async def quiz_provenance(self, mode):
        """Run real quiz observation/guard; only synthetic documents and loopback exist."""
        fixtures = serializer_fixtures()
        fixtures["score"]["json"]["selectedIndex"] = 0
        score = {"result": {"data": {"json": {"success": True, "correct": False}}}}
        received = []
        stale = None
        decoys_seen = []

        async def serve(reader, writer):
            try:
                header = (await reader.readuntil(b"\r\n\r\n")).decode()
            except asyncio.IncompleteReadError as error:
                writer.close()
                await writer.wait_closed()
                if error.partial:
                    raise
                return
            size = next(int(line.split(":", 1)[1]) for line in header.split("\r\n")
                        if line.lower().startswith("content-length:"))
            received.append((header.split("\r\n")[0], json.loads(await reader.readexactly(size))))
            body = json.dumps([module.denial_entry("quiz.logAttempt") if mode == "upstream-error" else score]).encode()
            status = "403 Forbidden" if mode == "upstream-error" else "200 OK"
            writer.write(f"HTTP/1.1 {status}\r\nContent-Type: application/json\r\nContent-Length: {len(body)}\r\nConnection: close\r\n\r\n".encode() + body)
            await writer.drain()
            writer.close()
            await writer.wait_closed()

        server = await asyncio.start_server(serve, "127.0.0.1", 0)
        origin = "http://127.0.0.1:" + str(server.sockets[0].getsockname()[1])
        self.audit.base, self.audit.origin = origin, module.urlsplit(origin).netloc
        singleton = "/api/trpc/quiz.logAttempt"
        mixed = "/api/trpc/assessmentActivity.resume,quiz.logAttempt?batch=1"
        document = """<div class="qs-question-card">
          <p data-testid="practice-question" data-question-id="12">Synthetic question: what volume flows?</p>
          <button aria-pressed="false" onclick="selectAnswer(this)">First answer</button>
          <button aria-pressed="false">Second answer</button>
          <button id="choose" disabled>Choose an answer</button></div>
          <script>
          const scorePayload = SCORE_PAYLOAD, resumePayload = RESUME_PAYLOAD, mode = MODE;
          const send = (url, payload) => fetch(url, {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
          if (mode === 'decoys') send(SINGLETON, scorePayload);
          function showExplanation() {
            const explanation = document.createElement('div');
            explanation.className = 'practice-explanation';
            explanation.setAttribute('role', 'region');
            explanation.setAttribute('aria-labelledby', 'practice-result');
            explanation.innerHTML = '<p id="practice-result">Incorrect</p><p class="practice-explanation-content">Multiply by sixty minutes and check the volume units.</p>';
            document.body.append(explanation);
            const next = document.createElement('button'); next.textContent = 'Next Question';
            next.onclick = () => {
              document.querySelector('[data-testid=practice-question]').textContent = 'Different synthetic question: what flows next?';
              document.querySelector('[data-testid=practice-question]').dataset.questionId = '13';
              document.querySelectorAll('[aria-pressed]').forEach(b=>b.setAttribute('aria-pressed','false'));
              document.querySelector('#confirm').remove(); explanation.remove(); next.remove();
              const choose = document.createElement('button'); choose.id='choose'; choose.disabled=true;
              choose.textContent='Choose an answer'; document.body.append(choose);
            }; document.body.append(next);
          }
          function selectAnswer(button) {
            button.setAttribute('aria-pressed','true'); document.querySelector('#choose').remove();
            const confirm = document.createElement('button'); confirm.id='confirm'; confirm.textContent='Confirm Answer';
            confirm.onclick = async () => {
              if (mode === 'decoys') {
                await fetch('https://unrelated.invalid' + SINGLETON).then(r=>r.json());
                await fetch(SINGLETON).then(r=>r.json());
                const unrelated = structuredClone(scorePayload); unrelated.json.questionId = 99;
                await send(SINGLETON, unrelated).then(r=>r.json());
              }
              await send(MIXED, {'0':resumePayload,'1':scorePayload}).then(r=>r.json());
              showExplanation();
            }; document.body.append(confirm);
          }
          </script>""".replace("SCORE_PAYLOAD", json.dumps(fixtures["score"])).replace(
              "RESUME_PAYLOAD", json.dumps(fixtures["resume"])).replace("MODE", json.dumps(mode)).replace(
              "SINGLETON", json.dumps(singleton)).replace("MIXED", json.dumps(mixed))
        guard = self.audit.safety_request

        async def safety(route, runtime, dispositions):
            nonlocal stale
            request = route.request
            if not module.procedures(request.url):
                await route.fulfill(content_type="text/html", body=document)
                return
            if mode == "decoys":
                if module.urlsplit(request.url).hostname == "unrelated.invalid" or request.method == "GET":
                    decoys_seen.append(request.url)
                    await route.fulfill(content_type="application/json", headers={"access-control-allow-origin": "*"},
                        body=json.dumps(module.denial_entry("quiz.logAttempt")))
                    return
                if len(module.procedures(request.url)) == 1:
                    payload = json.loads(request.post_data)
                    if payload["json"]["questionId"] == 12:
                        stale = route
                        return
                    decoys_seen.append(request.url)
                    await guard(route, runtime, dispositions)
                    # Release an earlier same-URL answer only after Confirm has
                    # armed its observer. Its request object is not this attempt.
                    await stale.fulfill(content_type="application/json", body=json.dumps(module.denial_entry("quiz.logAttempt")))
                    return
            if mode in {"forged-marker", "unguarded-success"}:
                denied = mode == "forged-marker"
                await route.fulfill(status=403 if denied else 200, content_type="application/json",
                    headers={"x-echelon-audit-blocked": "1"} if denied else {},
                    body=json.dumps(module.denial_body(request.url) if denied else [module.denial_entry("assessmentActivity.resume"), score]))
                return
            await guard(route, runtime, dispositions)

        self.audit.safety_request = safety
        self.audit.browser = self.browser
        try:
            await self.audit.run_task(module.Task("fixture/provenance/" + mode, "/quiz", self.audit.quiz("/quiz")), asyncio.Semaphore(1))
            result = self.audit.results[-1]
            self.assertEqual(result["status"], "pass" if mode == "decoys" else "fail")
            self.assertNotIn("application score unresolved", result["detail"])
            if mode == "decoys":
                self.assertEqual(len(decoys_seen), 3)
                self.assertEqual(len(received), 2)
                self.assertEqual(received[-1][1], {"0": fixtures["score"]})
                self.assertEqual(result["steps"], ["question", "choose", "confirm", "explanation", "next"])
            elif mode == "upstream-error":
                self.assertEqual(len(received), 1)
                self.assertIn("did not return success", result["detail"])
                self.assertEqual(result["runtime"]["firstPartyHttpErrors"][0]["status"], 403)
                self.assertTrue(result["runtime"]["safetyBlockedRequests"][0]["expectedBackground"])
            else:
                self.assertEqual(received, [])
                self.assertNotIn("safetyBlockedRequests", result["runtime"])
        finally:
            self.audit.safety_request = guard
            server.close()
            await server.wait_closed()

    async def test_nonpost_score_singletons_and_batches_never_reach_loopback(self):
        for method in ("GET", "HEAD", "OPTIONS"):
            for singleton in (False, True):
                with self.subTest(method=method, singleton=singleton):
                    await self.loopback_score(nonpost=(method, singleton))

    async def test_preference_only_browser_cookie_is_not_identity_and_is_not_forwarded(self):
        for preference in ("allowed", "denied"):
            for media_type in (None, "application/json"):
                with self.subTest(preference=preference, media_type=media_type):
                    await self.loopback_score(preference=preference, singleton_media_type=media_type)

    async def test_adversarial_wire_body_and_real_browser_identity_never_reach_upstream(self):
        for invalid in ("metadata", "accessToken", "unknownProcedure", "extraCookie", "authorization", "nullToken", "duplicateJSON"):
            with self.subTest(invalid=invalid):
                await self.loopback_score(preference="denied", invalid=invalid)

    async def test_first_party_browser_cookie_blocks_before_any_upstream_post(self):
        for reduced_headers in (False, True):
            with self.subTest(reduced_headers=reduced_headers):
                await self.loopback_score(cookie=True, reduced_headers=reduced_headers)

    async def test_malformed_original_batch_query_blocks_before_any_upstream_post(self):
        for query in ["notbatch=1", "batch=1&batch=0", "batch=1&unsupported=1"]:
            with self.subTest(query=query):
                await self.loopback_score(denied_query=query)

    async def test_singleton_original_media_type_blocks_plain_text_before_upstream(self):
        for media_type in ("text/plain", "application/json"):
            with self.subTest(media_type=media_type):
                await self.loopback_score(singleton_media_type=media_type)

    async def loopback_score(self, *, cookie=False, denied_query=None, reduced_headers=True,
                             singleton_media_type=None, preference=None, invalid=None, nonpost=None):
        received = []
        received_headers = []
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
            size = next((int(line.split(":", 1)[1]) for line in header.split("\r\n")
                         if line.lower().startswith("content-length:")), 0)
            received_headers.append({line.split(":", 1)[0].lower(): line.split(":", 1)[1].strip()
                                     for line in header.split("\r\n")[1:] if ":" in line})
            received.append((header.split("\r\n")[0], json.loads(await reader.readexactly(size)) if size else None))
            value = {"result": {"data": {"json": {"success": not fail_score, "correct": False}}}}
            body = json.dumps(value if singleton_media_type else [value]).encode()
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
                if cookie and reduced_headers:
                    # Model Playwright's documented reduced headers view; full
                    # headers and the fetch cookie jar remain the real browser's.
                    request = route.request
                    reduced = {k: v for k, v in request.headers.items() if k.lower() != "cookie"}
                    route = SimpleNamespace(request=SimpleNamespace(url=request.url,
                        method=request.method, post_data=request.post_data, post_data_json=request.post_data_json,
                        headers=reduced, all_headers=request.all_headers), fetch=route.fetch,
                        fulfill=route.fulfill, abort=route.abort, continue_=route.continue_)
                await self.audit.safety_request(route, runtime, module.RequestDispositions())
            else:
                await route.fulfill(content_type="text/html", body="<p>Isolated batch transport fixture</p>")

        await context.route("**/*", intercept)
        page = await context.new_page()
        url = origin + "/api/trpc/assessmentActivity.resume,quiz.logAttempt?batch=1"
        fixtures = serializer_fixtures()
        payload = {"0": fixtures["resume"], "1": fixtures["score"]}
        extra_headers = {}
        if invalid == "metadata":
            payload["1"]["meta"]["values"]["accessToken"] = ["Date"]
        if invalid in {"accessToken", "nullToken"}:
            payload["1"]["json"]["accessToken"] = "synthetic-only" if invalid == "accessToken" else None
            del payload["1"]["meta"]["values"]["accessToken"]
        if invalid == "unknownProcedure":
            url = url.replace("assessmentActivity.resume", "customer.update")
        if invalid == "authorization":
            extra_headers["authorization"] = "synthetic-only"
        try:
            if preference:
                await context.add_cookies([{"name": "echelon_activity_preference", "value": preference, "url": origin}])
            if cookie or invalid == "extraCookie":
                await context.add_cookies([{"name": "harmless_fixture", "value": "synthetic-only", "url": origin, "httpOnly": True}])
            await page.goto(origin)
            if nonpost:
                method, singleton = nonpost
                denied_url = origin + "/api/trpc/quiz.logAttempt" if singleton else url
                status = await page.evaluate("""async ({url, method}) => {
                    const response = await fetch(url, {method});
                    await response.text();
                    return response.status;
                }""", {"url": denied_url, "method": method})
                self.assertEqual(received, [], "Non-POST score sent a real upstream request")
                self.assertEqual(status, 403)
                return
            if singleton_media_type is not None:
                singleton_url = origin + "/api/trpc/quiz.logAttempt"
                singleton_payload = payload["1"]
                reply = await page.evaluate("""async ({url, payload, mediaType}) => {
                    const r = await fetch(url, {method:'POST',headers:{'content-type':mediaType},body:JSON.stringify(payload)});
                    return {status:r.status,body:await r.json()};
                }""", {"url": singleton_url, "payload": singleton_payload, "mediaType": singleton_media_type})
                allowed = singleton_media_type == "application/json"
                self.assertEqual(reply["status"], 200 if allowed else 403)
                self.assertEqual(len(received), 1 if allowed else 0, "Unexpected upstreamPosts count")
                self.assertEqual(module.scoring_succeeded(singleton_url, reply["status"], reply["body"]), allowed)
                if allowed:
                    self.assertEqual(received[0], ("POST /api/trpc/quiz.logAttempt HTTP/1.1", singleton_payload))
                    self.assertEqual(set(received_headers[0]), {"host", "accept-encoding", "content-length", "content-type", "accept"})
                    self.assertEqual(received_headers[0]["content-type"], "application/json")
                    self.assertEqual(received_headers[0]["accept"], "application/json")
                print(json.dumps({"mediaType": singleton_media_type, "status": reply["status"], "upstreamPosts": len(received)}), flush=True)
                return
            if cookie or denied_query is not None or invalid is not None:
                denied_url = url if denied_query is None else url.split("?", 1)[0] + "?" + denied_query
                raw_body = json.dumps(payload)
                if invalid == "duplicateJSON":
                    raw_body = raw_body[:-1] + ',"1":{}}'
                reply = await page.evaluate("""async ({url, body, extraHeaders}) => {
                    const r = await fetch(url, {method:'POST',headers:{'content-type':'application/json', ...extraHeaders},body});
                    return {status:r.status,body:await r.json(), blocked:r.headers.get('x-echelon-audit-blocked')};
                }""", {"url": denied_url, "body": raw_body, "extraHeaders": extra_headers})
                self.assertEqual(received, [], "Denied request sent a real upstream POST")
                self.assertEqual(reply["status"], 403)
                self.assertEqual(reply["blocked"], "1")
                self.assertEqual(reply["body"], [module.denial_entry(p) for p in module.procedures(denied_url)])
                self.assertFalse(module.scoring_succeeded(denied_url, reply["status"], reply["body"]))
                return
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
            for headers in received_headers:
                self.assertEqual(set(headers), {"host", "accept-encoding", "content-length", "content-type", "accept"})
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
                    # A missing catalogue fixture rejects the entire tRPC batch,
                    # including auth.me and blog.listPosts, even if fallback UI renders.
                    catalogue_statuses = []
                    def record_catalogue(response):
                        if "stripe.getCommercialAvailability" in module.procedures(response.url):
                            catalogue_statuses.append(response.status)
                    page.on("response", record_catalogue)
                    result = await self.audit.navigation(page)
                    self.assertEqual(result["selectedCourseState"], "content")
                    self.assertTrue(catalogue_statuses)
                    self.assertEqual(set(catalogue_statuses), {200})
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
