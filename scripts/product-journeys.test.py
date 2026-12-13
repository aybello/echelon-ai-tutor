#!/usr/bin/env python3
"""Offline regressions; explicit Chromium opt-in also exercises a no-network launch fixture."""
import asyncio
import copy
import importlib.util
import json
from pathlib import Path
import sys
sys.dont_write_bytecode = True
import tempfile
from types import SimpleNamespace
import unittest

from product_journeys_test_support import serializer_fixtures
from unittest.mock import AsyncMock, Mock, patch

spec = importlib.util.spec_from_file_location("product_journeys", Path(__file__).with_name("product-journeys.py"))
module = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = module
spec.loader.exec_module(module)


class DetectorTests(unittest.TestCase):
    def test_browser_cache_default_is_preserved_without_explicit_executable(self):
        with patch.object(module.os, "environ", {}):
            self.assertNotIn("executable_path", module.chromium_launch_options())

    def test_explicit_browser_executable_is_used_without_shell_or_fallback(self):
        with patch.object(module.os, "environ", {"PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH": "/installed browser/chromium"}):
            options = module.chromium_launch_options()
            self.assertEqual(options["executable_path"], "/installed browser/chromium")
            self.assertTrue(options["headless"])

    def test_invalid_explicit_executable_fails_closed(self):
        for value in ("", "chromium", "https://invalid/chromium", "/bin/chromium\n", "/bin/chromium\x00", "/bin/chromium\x7f"):
            with self.subTest(value=value), patch.object(module.os, "environ", {"PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH": value}):
                with self.assertRaisesRegex(ValueError, "executable.*absolute"):
                    module.chromium_launch_options()

    def test_serializer_fixture_subprocess_never_inherits_production_credentials(self):
        import product_journeys_test_support as support
        with patch.dict(support.os.environ, {"DATABASE_URL": "synthetic-production", "SERVICE_API_KEY": "synthetic-only",
                "NODE_OPTIONS": "--unsafe-inherited-option"}), patch.object(support.subprocess, "run") as run:
            run.return_value.stdout = "{}"
            self.assertEqual(support.serializer_fixtures(), {})
            env = run.call_args.kwargs["env"]
            self.assertNotIn("DATABASE_URL", env)
            self.assertNotIn("SERVICE_API_KEY", env)
            self.assertNotIn("NODE_OPTIONS", env)
            self.assertEqual(env["NODE_ENV"], "test")
            self.assertEqual(env["DOTENV_CONFIG_PATH"], "/dev/null")
            self.assertEqual(env["HOME"], env["TMPDIR"])
            self.assertIn("--require", run.call_args.args[0])

    def test_free_and_preview_routes_require_content(self):
        self.assertEqual(module.expected_surface_state({"isFreeBeta": True}, "quiz"), "content")
        self.assertEqual(module.expected_surface_state({"isFreeBeta": True}, "mock"), "content")
        self.assertEqual(module.expected_surface_state({"track": "oit"}, "flashcards"), "content")
        self.assertEqual(module.expected_surface_state({}, "quiz"), "content")

    def test_advanced_study_surfaces_require_existing_access_gate(self):
        self.assertEqual(module.expected_surface_state({"track": "water-treatment"}, "mock"), "gate")
        self.assertEqual(module.expected_surface_state({"track": "water-distribution"}, "flashcards"), "gate")

    def test_demonstrated_failure_is_not_hidden_by_safety_block(self):
        self.assertEqual(module.safety_status("fail", True), "fail")
        self.assertEqual(module.safety_status("pass", True), "blocked")
        self.assertEqual(module.safety_status("warn", False), "warn")

    def test_source_verified_tracking_endpoints_are_denied(self):
        self.assertTrue(module.telemetry_destination("https://www.googletagmanager.com/gtag/js?id=test"))
        self.assertTrue(module.telemetry_destination("https://analytics.example.test/umami"))
        self.assertTrue(module.telemetry_destination("https://region1.google-analytics.com/g/collect"))
        self.assertFalse(module.telemetry_destination("https://fonts.googleapis.com/css2?family=Inter"))
        self.assertFalse(module.telemetry_destination("https://echeloninstitute.ca/api/trpc/quiz.getQuestions"))

    def test_unknown_external_write_is_not_expected_background(self):
        self.assertFalse(module.expected_background_write(False, []))
        self.assertFalse(module.expected_background_write(False, [next(iter(module.EXPECTED_BACKGROUND_WRITES))]))
        self.assertTrue(module.expected_background_write(True, [next(iter(module.EXPECTED_BACKGROUND_WRITES))]))
        self.assertEqual(module.safety_status("pass", True), "blocked")
        self.assertEqual(module.safety_status("fail", True), "fail")

    def test_evidence_removes_query_tokens_and_email(self):
        value = module.clean("https://example.test/path?token=private audit@echelon.test")
        self.assertNotIn("private", value)
        self.assertNotIn("audit@", value)


class LauncherTests(unittest.IsolatedAsyncioTestCase):
    @unittest.skipUnless(module.os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH"),
                         "Real launch requires explicit installed Chromium; never installs a browser")
    async def test_actual_audit_launcher_renders_local_fixture_with_missing_cache(self):
        with tempfile.TemporaryDirectory() as output:
            manifest = Path(output) / "courses.json"
            manifest.write_text("[]")
            audit = module.Audit(SimpleNamespace(base_url="http://offline.test", output_dir=output,
                courses=str(manifest), timeout_ms=2000, concurrency=1, max_seconds=10,
                route_timeout_seconds=5, journey_timeout_seconds=5))

            async def fixture(page):
                # No server, production request, package install or application/DB write.
                await page.set_content("<h1>Installed Chromium fixture</h1>")
                self.assertEqual(await page.locator("h1").inner_text(), "Installed Chromium fixture")
                return {"detail": "Actual audit launcher rendered an offline fixture"}

            def plan(_manifest):
                audit.coverage = {"scope": "fixture", "selectedCourseCount": 0, "activeCoursesInManifest": 0,
                    "uniqueRoutesPlanned": 0, "plannedChecks": 1, "plannedCheckNames": ["launcher/fixture"]}
                return [module.Task("launcher/fixture", "/", fixture)]

            with patch.object(audit, "plan", side_effect=plan), patch.dict(module.os.environ,
                    {"PLAYWRIGHT_BROWSERS_PATH": str(Path(output) / "missing-cache")}):
                self.assertEqual(await audit.run(), 0)
            report = json.loads((Path(output) / "product-journeys.json").read_text())
            self.assertEqual(report["summary"]["pass"], 1)
            self.assertTrue(report["coverage"]["completedAllPlannedChecks"])


class CoverageTests(unittest.IsolatedAsyncioTestCase):
    def make_audit(self, output):
        args = SimpleNamespace(base_url="http://offline.test", output_dir=output,
                               timeout_ms=1000, route_timeout_seconds=10, journey_timeout_seconds=10)
        audit = module.Audit(args)
        page = Mock(url="http://offline.test/route")
        context = SimpleNamespace(route=AsyncMock(), new_page=AsyncMock(return_value=page), close=AsyncMock())
        audit.browser = SimpleNamespace(new_context=AsyncMock(return_value=context))
        audit.fatal_ui = AsyncMock()
        audit.screenshot = AsyncMock(return_value=None)
        audit.coverage = {"plannedChecks": 1, "plannedCheckNames": ["route/test"]}
        return audit, page

    async def test_cancelled_route_with_runtime_error_is_not_completed(self):
        with tempfile.TemporaryDirectory() as output:
            audit, page = self.make_audit(output)
            entered = asyncio.Event()

            async def check(_page):
                entered.set()
                await asyncio.Event().wait()

            def register(event, callback):
                if event == "pageerror":
                    callback(RuntimeError("offline simulated page error"))

            page.on.side_effect = register
            task = module.Task("route/test", "/route", check, kind="route-smoke")
            job = asyncio.create_task(audit.run_task(task, asyncio.Semaphore(1)))
            await entered.wait()
            job.cancel()
            await job
            report = json.loads((Path(output) / "product-journeys.json").read_text())
            self.assertFalse(report["results"][0]["completed"])
            self.assertIn("page exception", report["results"][0]["detail"])
            self.assertFalse(report["coverage"]["completedAllPlannedChecks"])
            self.assertEqual(report["coverage"]["routeSmokesCompleted"], 0)
            self.assertEqual(report["coverage"]["completedChecks"], 0)

    async def test_observed_blocked_route_is_complete_but_missing_plan_is_not(self):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = self.make_audit(output)

            async def blocked(_page):
                raise module.Blocked("Signed-out access gate")

            await audit.run_task(module.Task("route/test", "/route", blocked, kind="route-smoke"), asyncio.Semaphore(1))
            report = json.loads((Path(output) / "product-journeys.json").read_text())
            self.assertTrue(report["results"][0]["completed"])
            self.assertTrue(report["coverage"]["completedAllPlannedChecks"])
            self.assertEqual(report["summary"]["blocked"], 1)
            self.assertEqual(report["coverage"]["routeSmokesCompleted"], 1)
            audit.coverage["plannedChecks"] = 2
            audit.coverage["plannedCheckNames"].append("not-started")
            audit.write_report()
            report = json.loads((Path(output) / "product-journeys.json").read_text())
            self.assertFalse(report["coverage"]["completedAllPlannedChecks"])

    async def test_expected_auth_gate_is_terminal_expected_state(self):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = self.make_audit(output)

            async def gated(_page):
                raise module.ExpectedAuthGate("Signed-out authentication gate is expected")

            await audit.run_task(module.Task("journey/desktop/answer/paid", "/paid", gated), asyncio.Semaphore(1))
            report = json.loads((Path(output) / "product-journeys.json").read_text())
            self.assertTrue(report["results"][0]["completed"])
            self.assertEqual(report["results"][0]["status"], "expected_auth_gate")
            self.assertEqual(report["summary"]["expected_auth_gate"], 1)
            self.assertEqual(report["summary"]["blocked"], 0)

    async def test_public_page_assertion_remains_a_failure(self):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = self.make_audit(output)

            async def public_failure(_page):
                raise AssertionError("Required public control is missing")

            await audit.run_task(module.Task("journey/desktop/public", "/public", public_failure), asyncio.Semaphore(1))
            report = json.loads((Path(output) / "product-journeys.json").read_text())
            self.assertEqual(report["results"][0]["status"], "fail")
            self.assertEqual(report["summary"]["fail"], 1)

    async def test_denied_request_does_not_suppress_another_sameurl_http_or_chunk_failure(self):
        with tempfile.TemporaryDirectory() as output:
            audit, page = self.make_audit(output)
            listeners = {}
            page.on.side_effect = lambda event, callback: listeners.update({event: callback})
            denied = SimpleNamespace(url="http://offline.test/shared", resource_type="script", failure="synthetic")
            unrelated = copy.copy(denied)

            async def check(_page):
                audit._request_dispositions[page].record(denied, "denied")
                for request in (denied, unrelated):
                    listeners["requestfailed"](request)
                    listeners["response"](SimpleNamespace(url=request.url, request=request, status=403))
                return {"detail": "Fixture observed"}

            await audit.run_task(module.Task("route/test", "/route", check), asyncio.Semaphore(1))
            result = audit.results[0]
            self.assertEqual(result["status"], "fail")
            self.assertEqual(len(result["runtime"]["failedFirstPartyRequests"]), 1)
            self.assertEqual(len(result["runtime"]["firstPartyHttpErrors"]), 1)
            self.assertEqual(len(result["runtime"]["failedFirstPartyChunks"]), 2)
            self.assertNotIn(page, audit._request_dispositions)


class FixtureRequest(SimpleNamespace):
    @property
    def post_data(self):
        return getattr(self, "raw_body", json.dumps(self.post_data_json))


class BatchSafetyTests(unittest.IsolatedAsyncioTestCase):
    def route(self, procs=None, payload=None, headers=None):
        procs = procs or ["assessmentActivity.resume", "quiz.logAttempt"]
        request = FixtureRequest(url="http://offline.test/api/trpc/" + ",".join(procs) + "?batch=1",
            method="POST", headers={"content-type": "application/json"} if headers is None else headers, post_data_json=payload if payload is not None else {
                "0": {"json": {"capability": "synthetic-capability"}},
                "1": {"json": {"examType": "oit", "bankKey": "oit", "questionId": 12, "selectedIndex": 1, "attemptToken": "synthetic-receipt"}}})
        score = {"result": {"data": {"json": {"success": True, "correct": False}}}}
        response = SimpleNamespace(status=200, json=AsyncMock(return_value=[score]))
        request.all_headers = AsyncMock(side_effect=lambda: request.headers)
        return SimpleNamespace(request=request, fetch=AsyncMock(return_value=response),
            fulfill=AsyncMock(), continue_=AsyncMock(), abort=AsyncMock()), score

    async def test_nonpost_scores_are_always_locally_denied(self):
        for method in ("GET", "HEAD", "OPTIONS"):
            for procs in (["quiz.logAttempt"], ["assessmentActivity.resume", "quiz.logAttempt"]):
                with self.subTest(method=method, procs=procs), tempfile.TemporaryDirectory() as output:
                    audit, _ = CoverageTests().make_audit(output)
                    route, _ = self.route(procs=procs)
                    route.request.method = method
                    audit.forward_score = AsyncMock()
                    await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
                    audit.forward_score.assert_not_awaited()
                    route.fetch.assert_not_awaited()
                    route.continue_.assert_not_awaited()
                    self.assertEqual(route.fulfill.call_args.kwargs["status"], 403)

    async def test_full_headers_credentials_never_forward(self):
        for name in ["cookie", "authorization", "proxy-authorization", "x-api-key", "x-private-token"]:
            with self.subTest(header=name), tempfile.TemporaryDirectory() as output:
                audit, _ = CoverageTests().make_audit(output)
                route, _ = self.route()
                route.request.all_headers = AsyncMock(return_value={name: "synthetic-only"})
                audit.forward_score = AsyncMock()
                await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
                audit.forward_score.assert_not_awaited()
                route.fetch.assert_not_awaited()
                route.continue_.assert_not_awaited()
                self.assertEqual(route.fulfill.call_args.kwargs["status"], 403)

    async def test_malformed_original_query_never_fetches_or_proves_scoring(self):
        queries = ["notbatch=1", "batch=10", "batch=1&batch=1", "batch=1&batch=0",
                   "batch=1&unsupported=1", "batch=1&", "batch=1;extra=1", "batch=1&token=synthetic",
                   "batch=1&input=x", "", "batch", "batch=%31", "%62atch=1"]
        for query in queries:
            with self.subTest(query=query), tempfile.TemporaryDirectory() as output:
                audit, _ = CoverageTests().make_audit(output)
                route, score = self.route()
                route.request.url = route.request.url.split("?", 1)[0] + "?" + query
                audit.forward_score = AsyncMock()
                await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
                audit.forward_score.assert_not_awaited()
                route.fetch.assert_not_awaited()
                route.continue_.assert_not_awaited()
                self.assertEqual(route.fulfill.call_args.kwargs["status"], 403)
                self.assertFalse(module.scoring_succeeded(route.request.url, 207, [{"error": {}}, score]))

    async def test_singleton_scores_preserve_original_payload_and_response(self):
        for batched in (False, True):
            with self.subTest(batched=batched), tempfile.TemporaryDirectory() as output:
                audit, _ = CoverageTests().make_audit(output)
                slot = {"json": {"examType": "oit", "bankKey": "oit", "questionId": 12, "selectedIndex": 1, "attemptToken": "synthetic-receipt"}}
                payload = {"0": slot} if batched else slot
                route, score = self.route(procs=["quiz.logAttempt"], payload=payload)
                if not batched:
                    route.request.url = route.request.url.split("?", 1)[0]
                real = [score] if batched else score
                audit.forward_score = AsyncMock(return_value=(200, real))
                await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
                audit.forward_score.assert_awaited_once_with(route.request.url, payload)
                route.continue_.assert_not_awaited()
                route.fetch.assert_not_awaited()
                self.assertEqual(json.loads(route.fulfill.call_args.kwargs["body"]), real)
                self.assertTrue(module.scoring_succeeded(route.request.url, 200, real))

    async def test_original_content_type_required_before_forwarding_parsed_singleton(self):
        for media_type in (None, "text/plain", "application/x-www-form-urlencoded", "application/jsonp",
                           "application/json", "application/json; charset=utf-8"):
            with self.subTest(media_type=media_type), tempfile.TemporaryDirectory() as output:
                audit, _ = CoverageTests().make_audit(output)
                payload = {"json": {"examType": "oit", "bankKey": "oit", "questionId": 12, "selectedIndex": 1, "attemptToken": "synthetic-receipt"}}
                headers = {} if media_type is None else {"Content-Type": media_type}
                route, score = self.route(procs=["quiz.logAttempt"], payload=payload, headers=headers)
                route.request.url = route.request.url.split("?", 1)[0]
                audit.forward_score = AsyncMock(return_value=(200, score))
                await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
                if media_type in {"application/json", "application/json; charset=utf-8"}:
                    audit.forward_score.assert_awaited_once_with(route.request.url, payload)
                    self.assertEqual(route.fulfill.call_args.kwargs["status"], 200)
                else:
                    audit.forward_score.assert_not_awaited()
                    self.assertEqual(route.fulfill.call_args.kwargs["status"], 403)
                route.fetch.assert_not_awaited()
                route.continue_.assert_not_awaited()

    async def test_direct_transport_has_only_fixed_headers_and_never_follows_redirects(self):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = CoverageTests().make_audit(output)
            connection = Mock()
            connection.getresponse.return_value.status = 302
            with patch.object(module, "HTTPConnection", return_value=connection):
                with self.assertRaisesRegex(AssertionError, "redirect refused"):
                    await audit.forward_score("http://offline.test/api/trpc/quiz.logAttempt?batch=1", {"0": {"json": {}}})
            connection.request.assert_called_once()
            self.assertEqual(connection.request.call_args.kwargs["headers"],
                             {"Content-Type": "application/json", "Accept": "application/json"})
            connection.close.assert_called_once()

    async def test_mixed_batch_forwards_only_guest_score_and_preserves_real_result(self):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = CoverageTests().make_audit(output)
            route, score = self.route()
            runtime = {"safetyBlockedRequests": []}
            dispositions = module.RequestDispositions()
            audit.forward_score = AsyncMock(return_value=(200, [score]))
            await audit.safety_request(route, runtime, dispositions)
            route.continue_.assert_not_awaited()
            route.fetch.assert_not_awaited()
            audit.forward_score.assert_awaited_once_with("http://offline.test/api/trpc/quiz.logAttempt?batch=1",
                                                       {"0": route.request.post_data_json["1"]})
            body = json.loads(route.fulfill.call_args.kwargs["body"])
            self.assertIn("error", body[0])
            self.assertEqual(body[1], score)
            self.assertTrue(runtime["safetyBlockedRequests"][0]["expectedBackground"])
            self.assertEqual(dispositions.get(route.request), "score-forwarded")
            self.assertIsNone(dispositions.get(copy.copy(route.request)))

    async def test_identity_unknown_writes_and_malformed_batches_never_forward(self):
        for change in ["identity", "guest", "auth", "cookie", "unknown", "external", "scheme", "duplicate", "shape", "extra", "nested", "headers-error"]:
            with self.subTest(change=change), tempfile.TemporaryDirectory() as output:
                audit, _ = CoverageTests().make_audit(output)
                route, _ = self.route()
                audit.forward_score = AsyncMock()
                if change == "identity": route.request.post_data_json["1"]["json"]["accessToken"] = "not-guest"
                if change == "guest": route.request.post_data_json["1"]["json"]["guestToken"] = "not-guest"
                if change == "nested": route.request.post_data_json["1"]["json"]["extra"] = {"email": "not-a-guest"}
                if change in {"auth", "cookie"}: route.request.headers = {"authorization" if change == "auth" else "cookie": "not-guest"}
                if change == "unknown": route.request.url = route.request.url.replace("assessmentActivity.resume", "customer.update")
                if change == "external": route.request.url = route.request.url.replace("offline.test", "not-allowed.test")
                if change == "duplicate": route.request.url = route.request.url.replace("assessmentActivity.resume", "quiz.logAttempt")
                if change == "shape": route.request.post_data_json = []
                if change == "extra": route.request.post_data_json["2"] = {"json": {"x": 1}}
                if change == "scheme": route.request.url = route.request.url.replace("http:", "https:")
                if change == "headers-error": route.request.all_headers.side_effect = RuntimeError("No full header proof")
                await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
                audit.forward_score.assert_not_awaited()
                route.fetch.assert_not_awaited()
                route.continue_.assert_not_awaited()
                self.assertEqual(route.fulfill.call_args.kwargs["status"], 403)

    async def test_reversed_batch_keeps_score_in_original_slot_without_inventing_success(self):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = CoverageTests().make_audit(output)
            route, _ = self.route()
            route.request.url = route.request.url.replace("assessmentActivity.resume,quiz.logAttempt", "quiz.logAttempt,assessmentActivity.resume")
            data = route.request.post_data_json
            route.request.post_data_json = {"0": data["1"], "1": data["0"]}
            failure = {"error": {"json": {"message": "Server rejected receipt", "data": {"code": "FORBIDDEN"}}}}
            route.fetch.return_value.status = 403
            route.fetch.return_value.json.return_value = [failure]
            audit.forward_score = AsyncMock(return_value=(403, [failure]))
            await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
            body = json.loads(route.fulfill.call_args.kwargs["body"])
            self.assertEqual(body[0], failure)
            self.assertFalse(module.scoring_succeeded(route.request.url, 207, body))

    def test_score_proof_must_belong_to_exact_scoring_slot_and_include_server_correctness(self):
        url = "http://offline.test/api/trpc/assessmentActivity.resume,quiz.logAttempt?batch=1"
        success = {"result": {"data": {"json": {"success": True, "correct": False}}}}
        error = {"error": {"json": {"message": "denied"}}}
        self.assertTrue(module.scoring_succeeded(url, 207, [error, success]))
        self.assertFalse(module.scoring_succeeded(url, 207, [success, error]))
        self.assertFalse(module.scoring_succeeded(url, 403, [error, success]))
        self.assertFalse(module.scoring_succeeded(url, 200, [success]))
        self.assertFalse(module.scoring_succeeded(url, 200, [error, {"result": {"data": {"json": {"success": True}}}}]))


class WireSafetyTests(unittest.IsolatedAsyncioTestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixtures = serializer_fixtures()

    async def exercise(self, mutate=lambda route: None, *, single=False):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = CoverageTests().make_audit(output)
            payload = copy.deepcopy(self.fixtures["score"] if single else
                                    {"0": self.fixtures["resume"], "1": self.fixtures["score"]})
            route, score = BatchSafetyTests().route(procs=["quiz.logAttempt"] if single else None, payload=payload,
                headers={"content-type": "application/json", "cookie": "echelon_activity_preference=allowed"})
            if single:
                route.request.url = route.request.url.split("?", 1)[0]
            mutate(route)
            audit.forward_score = AsyncMock(return_value=(200, score if single else [score]))
            runtime = {"safetyBlockedRequests": []}
            await audit.safety_request(route, runtime, module.RequestDispositions())
            route.continue_.assert_not_awaited()
            route.fetch.assert_not_awaited()
            return audit, route, runtime

    async def test_real_wire_preference_is_safe_only_when_exact_and_never_forwarded(self):
        for cookie in [None, "echelon_activity_preference=allowed", "echelon_activity_preference=denied"]:
            def mutate(route):
                if cookie is None:
                    route.request.headers.pop("cookie")
                else:
                    route.request.headers["cookie"] = cookie
            for single in (True, False):
                with self.subTest(cookie=cookie, single=single):
                    audit, route, _ = await self.exercise(mutate, single=single)
                    audit.forward_score.assert_awaited_once()
                    forwarded = audit.forward_score.await_args.args[1]
                    self.assertEqual(forwarded, self.fixtures["score"] if single else {"0": self.fixtures["score"]})
                    self.assertEqual(route.fulfill.call_args.kwargs["status"], 200 if single else 207)

    async def test_adversarial_cookies_headers_payload_and_metadata_are_denied(self):
        mutations = []
        for cookie in ["session=synthetic", "echelon_activity_preference=allowed; session=synthetic",
                       "echelon_activity_preference=allowed; other=x", "echelon_activity_preference=allowed; echelon_activity_preference=denied",
                       "echelon_activity_preference=", "echelon_activity_preference=ALLOWED", "echelon_activity_preference=%61llowed",
                       'echelon_activity_preference="allowed"', "echelon_activity_preference=allowed;", ""]:
            mutations.append(("cookie " + cookie, lambda r, c=cookie: r.request.headers.update(cookie=c)))
        for header in ["authorization", "proxy-authorization", "x-api-key", "x-private-token", "x-user-id"]:
            mutations.append((header, lambda r, h=header: r.request.headers.update({h: "synthetic"})))
        mutations.append(("duplicate header", lambda r: r.request.headers.update({"Cookie": "echelon_activity_preference=denied"})))
        for field in ["accessToken", "guestToken", "email", "userId", "studentEmail", "authorization", "cookie", "extra", "__proto__"]:
            for value in ["synthetic", None, "", False, {"accessToken": "nested"}]:
                def mutate(r, f=field, v=value):
                    r.request.post_data_json["1"]["json"][f] = v
                    if f == "accessToken":
                        del r.request.post_data_json["1"]["meta"]["values"]["accessToken"]
                mutations.append((field + repr(value), mutate))
        for metadata in [None, {}, [], {"values": {}}, {"values": {"accessToken": ["Date"]}},
                         {"values": {"accessToken": ["undefined"], "nested.accessToken": ["undefined"]}},
                         {"values": {"accessToken": ["undefined", "undefined"]}},
                         {"values": {"accessToken": ["undefined"]}, "referentialEqualities": {}},
                         {"values": {"accessToken": ["undefined"]}, "v": 1}]:
            mutations.append(("metadata " + repr(metadata), lambda r, m=metadata: r.request.post_data_json["1"].update(meta=m)))
        for field, value in [("questionId", True), ("questionId", -1), ("selectedIndex", True), ("selectedIndex", 4),
                             ("bankKey", []), ("attemptToken", ""), ("quizMode", []), ("confidence", {}), ("bookmarked", 1)]:
            mutations.append(("type " + field, lambda r, f=field, v=value: r.request.post_data_json["1"]["json"].update({f: v})))
        mutations.extend([
            ("extra wrapper", lambda r: r.request.post_data_json["1"].update(extra=True)),
            ("resume identity", lambda r: r.request.post_data_json["0"]["json"].update(accessToken="synthetic")),
            ("resume metadata", lambda r: r.request.post_data_json["0"].update(meta={"values": {"capability": ["undefined"]}})),
            ("unknown proc", lambda r: setattr(r.request, "url", r.request.url.replace("assessmentActivity.resume", "customer.update"))),
            ("duplicate resume", lambda r: setattr(r.request, "url", r.request.url.replace("assessmentActivity.resume", "assessmentActivity.resume,assessmentActivity.resume"))),
            ("duplicate JSON", lambda r: setattr(r.request, "raw_body", r.request.post_data[:-1] + ',"1":{}}')),
            ("non JSON", lambda r: setattr(r.request, "raw_body", '{"0":NaN}')),
            ("malformed JSON", lambda r: setattr(r.request, "raw_body", '{')),
        ])
        for name, mutate in mutations:
            with self.subTest(case=name):
                audit, route, _ = await self.exercise(mutate)
                audit.forward_score.assert_not_awaited()
                reply = route.fulfill.call_args.kwargs
                self.assertEqual(reply["status"], 403)
                self.assertEqual(reply["headers"], {"x-echelon-audit-blocked": "1"})
                entries = json.loads(reply["body"])
                self.assertEqual(len(entries), len(module.procedures(route.request.url)))
                for proc, entry in zip(module.procedures(route.request.url), entries):
                    self.assertEqual(entry, module.denial_entry(proc))

    async def test_mixed_background_writes_stay_blocked_but_expected(self):
        audit, route, runtime = await self.exercise(lambda r: setattr(r.request, "url",
            r.request.url.replace("quiz.logAttempt", "funnelAnalytics.track")))
        audit.forward_score.assert_not_awaited()
        self.assertTrue(runtime["safetyBlockedRequests"][0]["expectedBackground"])
        self.assertEqual(route.fulfill.call_args.kwargs["status"], 403)

    def test_malformed_or_wrong_slot_results_never_prove_success(self):
        url = "http://offline.test/api/trpc/quiz.logAttempt"
        for body in [None, [], {}, {"result": None}, {"result": {"data": None}},
                     {"result": {"data": {"json": {"success": True, "correct": 1}}}},
                     [{"result": {"data": {"json": {"success": True, "correct": False}}}}]]:
            with self.subTest(body=body):
                self.assertFalse(module.scoring_succeeded(url, 200, body))


class HarnessClassificationTests(unittest.IsolatedAsyncioTestCase):
    make_audit = CoverageTests.make_audit

    async def test_proven_guard_block_is_blocked_but_page_error_still_fails(self):
        for page_error in (False, True):
            with self.subTest(page_error=page_error), tempfile.TemporaryDirectory() as output:
                audit, page = self.make_audit(output)
                if page_error:
                    page.on.side_effect = lambda event, cb: cb(RuntimeError("independent application exception")) if event == "pageerror" else None
                async def check(_page):
                    raise module.Blocked("Anonymous practice scoring was stopped by audit safety policy; application score unresolved")
                await audit.run_task(module.Task("journey/test", "/route", check), asyncio.Semaphore(1))
                self.assertEqual(audit.results[0]["status"], "fail" if page_error else "blocked")

    def test_only_guard_provenance_marks_an_unproven_score_blocked(self):
        url = "http://offline.test/api/trpc/quiz.logAttempt"
        denial = module.denial_entry("quiz.logAttempt")
        for headers, expected in [({}, False), ({"x-echelon-audit-blocked": "1"}, False)]:
            self.assertEqual(module.harness_blocked_score(SimpleNamespace(url=url, status=403, headers=headers), denial), expected)

    async def test_exact_denied_request_identity_is_required_not_same_url_or_partial_guard(self):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = self.make_audit(output)
            route, _ = BatchSafetyTests().route(headers={"authorization": "synthetic"})
            dispositions = module.RequestDispositions()
            await audit.safety_request(route, {"safetyBlockedRequests": []}, dispositions)
            reply = route.fulfill.call_args.kwargs
            response = SimpleNamespace(request=route.request, url=route.request.url,
                status=reply["status"], headers=reply["headers"])
            body = json.loads(reply["body"])
            self.assertTrue(module.harness_blocked_score(response, body, dispositions))
            response.request = copy.copy(route.request)
            self.assertFalse(module.harness_blocked_score(response, body, dispositions))
            response.request = route.request
            dispositions.record(route.request, "score-forwarded")
            self.assertFalse(module.harness_blocked_score(response, body, dispositions))

    def test_quiz_request_must_match_origin_method_page_question_and_selection(self):
        with tempfile.TemporaryDirectory() as output:
            audit, page = self.make_audit(output)
            route, _ = BatchSafetyTests().route()
            request = route.request
            request.frame = SimpleNamespace(page=page)
            request.post_data_json["1"]["json"]["selectedIndex"] = 0
            self.assertTrue(audit.quiz_score_request(request, page, "12"))
            for change in ("origin", "scheme", "method", "page", "question", "selection"):
                with self.subTest(change=change):
                    other = copy.copy(request)
                    other.post_data_json = copy.deepcopy(request.post_data_json)
                    if change == "origin": other.url = other.url.replace("offline.test", "unrelated.test")
                    if change == "scheme": other.url = other.url.replace("http:", "https:")
                    if change == "method": other.method = "GET"
                    if change == "page": other.frame = SimpleNamespace(page=Mock())
                    if change == "question": other.post_data_json["1"]["json"]["questionId"] = 13
                    if change == "selection": other.post_data_json["1"]["json"]["selectedIndex"] = 1
                    self.assertFalse(audit.quiz_score_request(other, page, "12"))


async def wire_contract(fixtures):
    results = {}
    score = {"result": {"data": {"json": {"success": True, "correct": False}}}}
    for name in ("mixed", "denied", "singleDenied", "single"):
        with tempfile.TemporaryDirectory() as output:
            audit, _ = CoverageTests().make_audit(output)
            single = name in {"singleDenied", "single"}
            route, _ = BatchSafetyTests().route(
                procs=["quiz.logAttempt"] if single else None,
                payload=fixtures["score"] if single else {"0": fixtures["resume"], "1": fixtures["score"]},
                headers={"content-type": "application/json", "cookie": "echelon_activity_preference=denied"})
            if single:
                route.request.url = route.request.url.split("?", 1)[0]
            if name in {"denied", "singleDenied"}:
                route.request.headers["authorization"] = "synthetic-only"
            audit.forward_score = AsyncMock(return_value=(200, score if single else [score]))
            await audit.safety_request(route, {"safetyBlockedRequests": []}, module.RequestDispositions())
            reply = route.fulfill.call_args.kwargs
            results[name] = {"status": reply["status"], "body": json.loads(reply["body"]),
                "forwarded": [{"url": call.args[0], "payload": call.args[1]} for call in audit.forward_score.await_args_list]}
    results["realScore"] = score
    return results


if __name__ == "__main__":
    if "--wire-contract" in sys.argv:
        print(json.dumps(asyncio.run(wire_contract(json.load(sys.stdin)))))
    else:
        unittest.main()
