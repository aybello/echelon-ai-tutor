#!/usr/bin/env python3
"""Production-safe anonymous product checks with evidence and explicit coverage.

Usage:
  python3 scripts/product-journeys.py --base-url https://echeloninstitute.ca \
      --courses /path/to/active-courses.json --output-dir /path/to/evidence

The manifest must come from getAllCourses().filter(course => course.isActive).
A route smoke is not an answer journey. Only representative answer/flip journeys
are interactive. No account identity or entitlement is injected. No mock exam is
started, no form submitted, and no tutor prompt or Send action is invoked.

Selectors reuse journey-checks.py's real study-card markers, plus current
QuizShell, AITutor, CourseFinder, Teams, Careers and EquipmentLab DOM contracts.
Do not import journey-checks.py: it installs a browser at import time and its
legacy restore check submits an email. Install Chromium explicitly if absent.
"""
from __future__ import annotations

import argparse
import asyncio
from collections import Counter
from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
from http.client import HTTPConnection, HTTPSConnection
import json
import os
from pathlib import Path
import re
import sys
import time
from typing import Any, Awaitable, Callable
from urllib.parse import parse_qsl, unquote, urljoin, urlsplit

from playwright.async_api import async_playwright, expect

VIEWPORTS = {"desktop": {"width": 1440, "height": 900},
             "mobile": {"width": 390, "height": 844}}
SURFACES = {"quiz": "quizPath", "mock": "mockExamPath", "flashcards": "flashcardPath"}
QUICK_PROMPTS = [
    "Show the full calculation: Given, Formula and why, Substitute, Answer and Check",
    "Why exactly was I wrong?", "Give me a similar question",
    "How does this apply on the job?",
]
REGIONS = ["Ontario (MOECP / OWWCO)", "Western Canada (WPI)", "Nova Scotia (NSECC)"]
# These background writes are intentionally denied, not treated as broken UI.
EXPECTED_BACKGROUND_WRITES = {"assessmentActivity.resume", "funnelAnalytics.track", "marketingAnalytics.track",
                              "training.start", "training.heartbeat", "training.complete"}
EXPECTED_ANONYMOUS_READS = {"auth.me", "dashboardAuth.me", "teamFlex.checkoutIdentity"}
FATAL_HEADINGS = re.compile(
    r"^(?:404(?:\s*[:|-].*)?|Page not found|Not found|Something went wrong|"
    r"This page could not finish loading)$", re.I)
EMAIL = re.compile(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", re.I)
URL_IN_TEXT = re.compile(r"https?://[^\s\"'<>]+")


def chromium_launch_options() -> dict[str, Any]:
    """Explicit system browser opt-in only; otherwise preserve Playwright's cache default."""
    options = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage",
               "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]}
    executable = os.environ.get("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH")
    if executable is not None:
        if not Path(executable).is_absolute() or re.search(r"[\x00-\x1f\x7f]", executable):
            raise ValueError("Playwright Chromium executable must be an absolute file path without control characters")
        options["executable_path"] = executable
    return options


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def safe_url(value: str) -> str:
    """No query parameters, fragments, credentials or potential tokens in evidence."""
    try:
        u = urlsplit(value)
        path = re.sub(r"(?<=/)[A-Za-z0-9_-]{48,}(?=/|$)", "[redacted]", u.path)
        return f"{u.scheme}://{u.hostname or ''}{':' + str(u.port) if u.port else ''}{path}"
    except (ValueError, TypeError):
        return "[invalid URL]"


def clean(value: Any, length: int = 1800) -> str:
    text = str(value).replace("\u2014", "-")
    text = URL_IN_TEXT.sub(lambda match: safe_url(match.group(0)), text)
    text = EMAIL.sub("[redacted-email]", text)
    text = re.sub(r"(?i)(token|cookie|authorization|password|secret)([=:]\s*)\S+",
                  r"\1\2[redacted]", text)
    return text[:length]


def procedures(url: str) -> list[str]:
    path = unquote(urlsplit(url).path)
    return path.split("/api/trpc/", 1)[1].split(",") if "/api/trpc/" in path else []


def score_transport_valid(url: str) -> bool:
    """Admit only canonical source-supported score transports, never query rewrites."""
    target = urlsplit(url)
    procs = procedures(url)
    if (target.scheme not in {"http", "https"} or target.username or target.password or target.fragment or
            target.path != "/api/trpc/" + ",".join(procs) or procs.count("quiz.logAttempt") != 1):
        return False
    if not target.query:
        return procs == ["quiz.logAttempt"]
    try:
        return target.query == "batch=1" and parse_qsl(target.query, strict_parsing=True) == [("batch", "1")]
    except ValueError:
        return False


def anonymous_score_headers(headers: dict[str, str]) -> bool:
    # Full headers only. Unknown/private headers are denied, never forwarded.
    public = {"accept", "accept-encoding", "accept-language", "connection", "content-length",
              "content-type", "host", "origin", "referer", "user-agent", "priority",
              "sec-ch-ua", "sec-ch-ua-mobile", "sec-ch-ua-platform", "sec-fetch-dest",
              "sec-fetch-mode", "sec-fetch-site"}
    # Parsed JSON alone is not proof: Playwright also parses text/plain bodies.
    media_types = [value for key, value in headers.items() if key.lower() == "content-type"]
    if len(media_types) != 1 or media_types[0].split(";", 1)[0].strip() != "application/json":
        return False
    if len({key.lower() for key in headers}) != len(headers):
        return False
    return all(key.lower() in public or
               (key.lower() == "x-echelon-activity" and value in {"allowed", "denied"}) or
               (key.lower() == "cookie" and re.fullmatch(
                   r"echelon_activity_preference=(?:allowed|denied)", value.strip()) is not None)
               for key, value in headers.items())


def scoring_succeeded(url: str, status: int, body: Any) -> bool:
    """Only the exact score slot may prove success, including server correctness."""
    procs = procedures(url)
    entries = body if isinstance(body, list) else [body]
    if not score_transport_valid(url) or not 200 <= status < 300 or len(entries) != len(procs):
        return False
    if isinstance(body, list) != (urlsplit(url).query == "batch=1"):
        return False
    entry = entries[procs.index("quiz.logAttempt")]
    if not isinstance(entry, dict) or set(entry) != {"result"}:
        return False
    result = entry["result"]
    if not isinstance(result, dict) or not isinstance(result.get("data"), dict):
        return False
    data = result["data"].get("json")
    return isinstance(data, dict) and data.get("success") is True and isinstance(data.get("correct"), bool)


def strict_request_payload(raw: Any) -> Any:
    """Fail closed on duplicate keys/non-JSON constants, before lossy parsing."""
    def pairs(items: list) -> dict:
        result = {}
        for key, value in items:
            if key in result:
                raise ValueError("Duplicate request key")
            result[key] = value
        return result
    def constant(_value: str) -> None:
        raise ValueError("Non-JSON request constant")
    if not isinstance(raw, str):
        raise ValueError("Missing JSON request body")
    return json.loads(raw, object_pairs_hook=pairs, parse_constant=constant)


def anonymous_score_payload(payload: Any, procedure: str = "quiz.logAttempt") -> bool:
    """Validate the entire wire wrapper before forwarding; metadata is not input.

    Only installed SuperJSON's source-observed top-level undefined annotations
    are accepted. No arbitrary transformer tags, paths, aliases or extra fields.
    Credentials must be absent, or accessToken must be *exactly* undefined.
    """
    if not isinstance(payload, dict) or set(payload) not in ({"json"}, {"json", "meta"}):
        return False
    data = payload["json"]
    if not isinstance(data, dict):
        return False
    optional = {"accessToken"} if procedure == "assessmentActivity.resume" else {
        "accessToken", "operationId", "sessionId", "confidence", "bookmarked", "quizMode"}
    undefined = set()
    if "meta" in payload:
        meta = payload["meta"]
        if not isinstance(meta, dict) or set(meta) != {"values"}:
            return False
        values = meta["values"]
        if not isinstance(values, dict) or not values:
            return False
        for key, annotation in values.items():
            if key not in optional or annotation != ["undefined"] or key not in data or data[key] is not None:
                return False
            undefined.add(key)
    if "accessToken" in data and "accessToken" not in undefined:
        return False
    value = {key: item for key, item in data.items() if key not in undefined}
    def text(key: str, limit: int) -> bool:
        return isinstance(value.get(key), str) and 1 <= len(value[key]) <= limit
    if procedure == "assessmentActivity.resume":
        return set(value) == {"capability"} and text("capability", 2048)
    if procedure != "quiz.logAttempt":
        return False
    required = {"examType", "questionId", "selectedIndex", "bankKey", "attemptToken"}
    if not required <= set(value) or not set(value) <= required | (optional - {"accessToken"}):
        return False
    if not (text("examType", 64) and text("bankKey", 64) and text("attemptToken", 16384) and
            type(value["questionId"]) is int and value["questionId"] > 0 and
            type(value["selectedIndex"]) is int and 0 <= value["selectedIndex"] <= 3):
        return False
    uuid = r"[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}"
    for key in ("operationId", "sessionId"):
        if key in value and not (key == "sessionId" and value[key] is None):
            if not isinstance(value[key], str) or not re.fullmatch(uuid, value[key]):
                return False
    return (("confidence" not in value or value["confidence"] is None or
             isinstance(value["confidence"], str) and value["confidence"] in {"low", "medium", "high"}) and
            ("bookmarked" not in value or type(value["bookmarked"]) is bool) and
            ("quizMode" not in value or isinstance(value["quizMode"], str) and value["quizMode"] in {
                "standard", "quick10", "missed", "qotd", "mock", "bookmarked", "low-confidence"}))


def denial_entry(procedure: str) -> dict:
    return {"error": {"json": {"message": "Blocked by anonymous product audit safety policy",
        "code": -32003, "data": {"code": "FORBIDDEN", "httpStatus": 403, "path": procedure}}}}


def denial_body(url: str) -> Any:
    procs = procedures(url)
    entries = [denial_entry(proc) for proc in procs] or [denial_entry("")]
    batch = len(procs) > 1 or any(key == "batch" for key, _ in parse_qsl(urlsplit(url).query))
    return entries if batch else entries[0]


class RequestDispositions:
    """Task-local identity ledger; retain objects so ids cannot be reused."""
    def __init__(self) -> None:
        self._entries: dict[int, tuple[Any, str]] = {}

    def record(self, request: Any, disposition: str) -> None:
        self._entries[id(request)] = (request, disposition)

    def get(self, request: Any) -> str | None:
        entry = self._entries.get(id(request))
        return entry[1] if entry is not None and entry[0] is request else None


def harness_blocked_score(response: Any, body: Any, dispositions: RequestDispositions | None = None) -> bool:
    """A remote marker cannot establish that this exact request was locally denied."""
    return (dispositions is not None and dispositions.get(response.request) == "denied" and
            response.status == 403 and response.headers.get("x-echelon-audit-blocked") == "1" and
            body == denial_body(response.url))


def literal_name_pattern(text: str) -> re.Pattern:
    # Playwright serializes Python patterns into /pattern/flags selector syntax.
    # re.escape does not escape '/', but that selector delimiter must be escaped.
    return re.compile("^" + re.escape(text).replace("/", r"\/") + "$", re.IGNORECASE)


def expected_surface_state(course: dict, surface: str) -> str:
    # Existing pages expose practice to everyone, OIT previews and the free beta.
    # Other mock/flashcard pages use PurchaseGate in their current source.
    return "content" if surface == "quiz" or course.get("track") == "oit" or course.get("isFreeBeta") else "gate"


def safety_status(current: str, unexpected_write: bool) -> str:
    return "fail" if current == "fail" else "blocked" if unexpected_write else current


def expected_background_write(is_first: bool, procs: list[str]) -> bool:
    return is_first and bool(procs) and all(p in EXPECTED_BACKGROUND_WRITES for p in procs)


def telemetry_destination(url: str) -> bool:
    target = urlsplit(url)
    host = (target.hostname or "").lower()
    return target.path.rstrip("/").endswith("/umami") or any(
        host == suffix or host.endswith("." + suffix)
        for suffix in ["googletagmanager.com", "google-analytics.com", "googleadservices.com", "doubleclick.net"])


class Blocked(Exception):
    """Cannot verify this behavior without authentication, unsafe actions or data."""


class ExpectedAuthGate(Exception):
    """Signed-out access state observed where authentication is required."""


@dataclass
class Task:
    name: str
    path: str
    check: Callable[[Any], Awaitable[dict[str, Any]]]
    viewport: str = "desktop"
    kind: str = "journey"
    courses: list[str] = field(default_factory=list)
    surface: str | None = None


class Audit:
    def __init__(self, args: argparse.Namespace):
        self.args = args
        self.base = args.base_url.rstrip("/")
        self.origin = urlsplit(self.base).netloc
        self.output = Path(args.output_dir).resolve()
        self.output.mkdir(parents=True, exist_ok=True)
        self.results: list[dict[str, Any]] = []
        self.started = now()
        self.started_clock = time.monotonic()
        self.coverage: dict[str, Any] = {}
        self.browser = None
        self._request_dispositions: dict[Any, RequestDispositions] = {}

    def destination(self, path: str) -> str:
        if not path.startswith("/") or path.startswith("//"):
            raise ValueError(f"Expected a same-origin route: {clean(path)}")
        url = urljoin(self.base + "/", path)
        if urlsplit(url).netloc != self.origin:
            raise ValueError("Cross-origin route is not allowed")
        return url

    async def goto(self, page: Any, path: str) -> None:
        response = await page.goto(self.destination(path), wait_until="domcontentloaded",
                                   timeout=self.args.timeout_ms)
        if response is None:
            raise AssertionError("Navigation produced no document response")
        if response.status >= 400:
            raise AssertionError(f"Document returned HTTP {response.status}")
        if urlsplit(page.url).netloc != self.origin:
            raise AssertionError("Unexpected cross-origin navigation")
        await page.locator("body").wait_for(state="visible")

    async def fatal_ui(self, page: Any) -> None:
        for text in await page.locator("h1,h2").all_inner_texts():
            if FATAL_HEADINGS.match(text.strip()):
                raise AssertionError(f"Unexpected error page: {clean(text, 150)}")
        if await page.get_by_role("button", name="Retry loading questions", exact=True).is_visible():
            raise AssertionError("Question delivery error panel is visible")

    async def gate(self, page: Any) -> str | None:
        heading = page.get_by_role("heading", name=re.compile(r"^Unlock .+|^Sign in to .+", re.I)).first
        if await heading.is_visible():
            # A gate must have a real access destination, not just marketing text.
            scope = page.locator(".pg-outer")
            if not await scope.count():
                scope = page.locator("main").last
            links = scope.locator('a[href*="/pricing"],a[href*="/account"],a[href*="/login"]')
            for link in await links.all():
                if await link.is_visible():
                    await link.click(trial=True)
                    return "signed-out access gate with a reachable access link"
        return None

    async def await_surface(self, page: Any, surface: str, *, actionable: bool = True) -> str:
        selectors = {
            "quiz": '[data-testid="practice-question"],h2',
            "mock": '.mes-start-button,h2',
            "flashcards": '[data-testid="flashcard-study-card"],h2',
        }
        # Wait on concrete state, not networkidle or arbitrary delays. h2 is
        # included only as a candidate for a source-backed access/error gate.
        await page.wait_for_function("""surface => {
          const visible = e => !!e && e.getClientRects().length &&
            getComputedStyle(e).visibility !== 'hidden';
          const question = document.querySelector('[data-testid="practice-question"]');
          const card = document.querySelector('[data-testid="flashcard-prompt"]');
          const start = document.querySelector('.mes-start-button');
          const gate = [...document.querySelectorAll('h1,h2')].some(e => visible(e) &&
            /^(Unlock .+|Sign in to .+|Something went wrong|This page could not finish loading|Page not found|404)/i.test(e.innerText));
          const failed = [...document.querySelectorAll('button')].some(e =>
            visible(e) && e.innerText.trim() === 'Retry loading questions');
          return gate || failed || (surface === 'quiz' && visible(question) && question.innerText.trim().length > 5) ||
            (surface === 'mock' && visible(start)) ||
            (surface === 'flashcards' && visible(card) && card.textContent.trim().length > 3);
        }""", arg=surface, timeout=self.args.timeout_ms)
        await self.fatal_ui(page)
        access_gate = await self.gate(page)
        if access_gate:
            return "gate"
        if surface == "quiz":
            q = page.get_by_test_id("practice-question")
            await expect(q).to_be_visible()
            if len((await q.inner_text()).strip()) < 6:
                raise AssertionError("Question stem is empty")
            options = page.locator(".qs-question-card button[aria-pressed]")
            if await options.count() < 2:
                raise AssertionError("Question rendered without at least two answer options")
            for option in await options.all():
                if len((await option.inner_text()).strip()) < 4:
                    raise AssertionError("An answer option has no answer text")
            choose = page.get_by_role("button", name="Choose an answer", exact=True)
            await expect(choose).to_be_visible()
            await expect(choose).to_be_disabled()
            await expect(page.get_by_role("button", name="Confirm Answer", exact=True)).to_have_count(0)
            if actionable:
                await options.first.click(trial=True)
        elif surface == "mock":
            start = page.locator(".mes-start-button")
            await expect(start).to_be_enabled()
            await start.click(trial=True)  # Never create a mock session or result.
            await expect(page.locator("h1").first).to_be_visible()
            for label in ["Questions", "Time Limit", "Pass Mark"]:
                await expect(page.get_by_text(label, exact=True).first).to_be_visible()
        else:
            await expect(page.get_by_test_id("flashcard-prompt")).to_be_visible()
            await page.get_by_test_id("flashcard-study-card").click(trial=True)
        return "content"

    def smoke(self, path: str, surface: str, expected_state: str) -> Callable:
        async def check(page: Any) -> dict[str, Any]:
            await self.goto(page, path)
            state = await self.await_surface(page, surface)
            if state != expected_state:
                raise AssertionError(f"Expected signed-out {expected_state}, observed {state} for {path}")
            details = {"quiz": "Question stem, answer options and disabled Choose an answer rendered; selection required before confirmation",
                       "mock": "Real enabled Start Exam control and exam metadata rendered; not started",
                       "flashcards": "Non-empty study-card prompt and actionable flip target rendered"}
            return {"detail": "Valid signed-out gate rendered" if state == "gate" else details[surface],
                    "observedState": state, "expectedState": expected_state, "depth": "route-render-only"}
        return check

    def quiz_score_request(self, request: Any, page: Any, question_id: str | None) -> bool:
        """Select this page's current answer POST, not a score-shaped decoy."""
        target, base = urlsplit(request.url), urlsplit(self.base)
        if (request.method != "POST" or (target.scheme, target.netloc) != (base.scheme, self.origin) or
                not score_transport_valid(request.url) or request.frame.page is not page):
            return False
        try:
            payload = strict_request_payload(request.post_data)
            if target.query == "batch=1":
                payload = payload[str(procedures(request.url).index("quiz.logAttempt"))]
            data = payload["json"]
            return (isinstance(data, dict) and type(data.get("questionId")) is int and
                    str(data["questionId"]) == question_id and type(data.get("selectedIndex")) is int and
                    data["selectedIndex"] == 0)
        except (ValueError, TypeError, KeyError):
            return False

    def quiz(self, path: str) -> Callable:
        async def check(page: Any) -> dict[str, Any]:
            await self.goto(page, path)
            if await self.await_surface(page, "quiz") == "gate":
                raise ExpectedAuthGate("Signed-out authentication gate is expected; anonymous answer flow requires authentication")
            q = page.get_by_test_id("practice-question")
            before = await q.inner_text()
            before_id = await q.get_attribute("data-question-id")
            choice = page.locator(".qs-question-card button[aria-pressed]").first
            await choice.click()
            await expect(choice).to_have_attribute("aria-pressed", "true")
            confirm = page.get_by_role("button", name="Confirm Answer", exact=True)
            await expect(confirm).to_be_enabled()
            dispositions = self._request_dispositions.get(page, RequestDispositions())
            attempt = None

            def requested(request: Any) -> bool:
                nonlocal attempt
                if not self.quiz_score_request(request, page, before_id):
                    return False
                attempt = request
                return True

            def responded(response: Any) -> bool:
                return (attempt is not None and response.request is attempt and
                        response.url == attempt.url and
                        dispositions.get(attempt) in {"score-forwarded", "denied"})

            async with page.expect_response(responded) as scored:
                async with page.expect_request(requested):
                    await confirm.click()
            scoring = await scored.value
            body = await scoring.json()
            if harness_blocked_score(scoring, body, dispositions):
                raise Blocked("Anonymous practice scoring was stopped by audit safety policy; application score unresolved")
            if dispositions.get(attempt) != "score-forwarded" or not scoring_succeeded(scoring.url, scoring.status, body):
                raise AssertionError("Anonymous practice scoring did not return success")
            explanation = page.locator(".practice-explanation")
            await expect(explanation).to_be_visible()
            # Read the announced result, not incidental words in the explanation.
            await expect(explanation).to_have_accessible_name(re.compile(r"^(?:Correct!?$|Incorrect\b)"))
            content = page.locator(".practice-explanation-content")
            if not await content.count() or len((await content.inner_text()).strip()) < 15:
                raise AssertionError("Answer result lacks substantive explanation content")
            await page.get_by_role("button", name="Next Question", exact=False).click()
            await page.wait_for_function("""old => {
              const q = document.querySelector('[data-testid="practice-question"]');
              return q && q.innerText.trim() &&
                (q.innerText !== old.text || (old.id && q.dataset.questionId !== old.id));
            }""", arg={"text": before, "id": before_id}, timeout=self.args.timeout_ms)
            await expect(page.get_by_role("button", name="Choose an answer", exact=True)).to_be_disabled()
            await expect(page.locator('.qs-question-card button[aria-pressed="true"]')).to_have_count(0)
            await expect(page.get_by_role("button", name="Confirm Answer", exact=True)).to_have_count(0)
            await expect(page.locator(".practice-explanation")).to_have_count(0)
            return {"detail": "Guest selected an answer, confirmed, read a substantive explanation and advanced to a different question",
                    "steps": ["question", "choose", "confirm", "explanation", "next"],
                    "depth": "representative-anonymous-answer", "coursePath": path}
        return check

    async def in_view(self, page: Any, locator: Any, label: str) -> None:
        await expect(locator).to_be_visible()
        box = await locator.bounding_box()
        view = page.viewport_size
        if not box or box["x"] < -1 or box["y"] < -1 or \
                box["x"] + box["width"] > view["width"] + 1 or \
                box["y"] + box["height"] > view["height"] + 1:
            raise AssertionError(f"{label} is clipped or outside the viewport")

    async def centre_target(self, locator: Any, label: str) -> None:
        await locator.click(trial=True)
        hit = await locator.evaluate("""e => {
          const r=e.getBoundingClientRect();
          const x=r.x+r.width/2,y=r.y+r.height/2;
          const hit=document.elementFromPoint(x,y);
          return {reachable: !!hit && (hit === e || e.contains(hit)),
                  width:r.width,height:r.height};
        }""")
        if not hit["reachable"] or hit["width"] < 20 or hit["height"] < 20:
            raise AssertionError(f"{label} centre is obstructed or hit target is smaller than 20px")

    def tutor(self, path: str) -> Callable:
        async def check(page: Any) -> dict[str, Any]:
            await self.goto(page, path + ("&" if "?" in path else "?") + "panel=tutor")
            if await self.await_surface(page, "quiz", actionable=False) == "gate":
                raise ExpectedAuthGate("Signed-out authentication gate is expected; tutor UI requires authentication")
            panel = page.get_by_role("complementary", name="AI Tutor", exact=True)
            # Reach the phone panel in natural document flow before checking bounds.
            await panel.scroll_into_view_if_needed()
            await self.in_view(page, panel, "Tutor panel")
            prompts = panel.locator(".ai-tutor-prompts button")
            await expect(prompts).to_have_count(4)
            sizes = []
            for text in QUICK_PROMPTS:
                prompt = panel.get_by_role("button", name=text, exact=True)
                await self.in_view(page, prompt, "Quick prompt")
                await self.centre_target(prompt, "Quick prompt")
                box = await prompt.bounding_box()
                sizes.append({"width": round(box["width"]), "height": round(box["height"])})
            composer = panel.get_by_role("textbox", name="Ask the AI Tutor", exact=True)
            await self.in_view(page, composer, "Tutor composer")
            await self.centre_target(composer, "Tutor composer")
            await composer.fill("Synthetic audit text, do not send")
            send = panel.get_by_role("button", name="Send", exact=True)
            await expect(send).to_be_enabled()
            await self.in_view(page, send, "Tutor Send button")
            await self.centre_target(send, "Tutor Send button")
            await composer.fill("")
            await composer.press("Escape")
            await expect(panel).to_have_count(0)
            if "panel=tutor" in page.url:
                raise AssertionError("Escape closed tutor but left its reopening URL parameter")
            # The open mobile Tutor is the active surface. Verify the quiz's
            # hit target after closing it, rather than clicking through it.
            await self.await_surface(page, "quiz")
            return {"detail": "Four quick prompts have reachable centres; panel, composer and Send fit viewport; Escape closes and removes deep-link parameter. No prompt or Send invoked",
                    "promptHitTargets": sizes, "depth": "tutor-ui-only-no-llm"}
        return check

    def flashcards(self, path: str) -> Callable:
        async def check(page: Any) -> dict[str, Any]:
            await self.goto(page, path)
            if await self.await_surface(page, "flashcards") == "gate":
                raise ExpectedAuthGate("Signed-out authentication gate is expected; flashcard interaction requires authentication")
            card = page.get_by_test_id("flashcard-study-card")
            prompt = await page.get_by_test_id("flashcard-prompt").inner_text()
            await card.click()
            await expect(card).to_have_attribute("aria-pressed", "true")
            answer = card.locator(".fc-back")
            await expect(answer).to_be_visible()
            answer_parts = answer.locator(":scope > div")
            if await answer_parts.count() < 3 or len((await answer_parts.nth(1).inner_text()).strip()) < 2:
                raise AssertionError("Flipped card has no answer content")
            learning = page.get_by_role("button", name="Still Learning", exact=True)
            got_it = page.get_by_role("button", name="Got It!", exact=True)
            await expect(learning).to_be_visible()
            await expect(got_it).to_be_visible()
            await got_it.click(trial=True)
            await learning.click()  # Guest state only, isolated context, no account identity.
            await expect(card).to_have_attribute("aria-pressed", "false")
            await page.wait_for_function("""old => {
              const p=document.querySelector('[data-testid="flashcard-prompt"]');
              return p && p.innerText.trim() && p.innerText !== old;
            }""", arg=prompt, timeout=self.args.timeout_ms)
            return {"detail": "Card flip reveals answer and learning controls; guest Still Learning advances to a different prompt",
                    "depth": "representative-anonymous-flip"}
        return check

    async def navigation(self, page: Any) -> dict[str, Any]:
        await self.goto(page, "/")
        await expect(page.locator("h1").first).to_be_visible()
        finder = page.locator(".course-finder")
        await expect(finder).to_be_visible()
        nav = page.get_by_role("navigation", name="Global navigation", exact=True)
        await expect(nav).to_be_visible()
        if page.viewport_size["width"] < 720:
            await page.get_by_role("button", name="Open navigation menu", exact=True).click()
            menu = page.locator(".echelon-mobile-menu")
            await expect(menu).to_be_visible()
            target = menu.get_by_role("link", name="Blog", exact=True)
        else:
            await nav.get_by_role("button", name="Resources", exact=True).click()
            target = nav.locator("#echelon-resources-menu a[href='/blog']")
        await expect(target).to_be_visible()
        await target.click()
        await expect(page).to_have_url(re.compile(r"/blog(?:[?#]|$)"))
        await expect(page.get_by_role("heading", name="Operator Certification, Careers & Workforce Readiness", exact=True)).to_be_visible()
        await self.goto(page, "/")
        await finder.locator("select").nth(0).select_option("on")
        await finder.locator("select").nth(1).select_option("water-treatment")
        await finder.locator("select").nth(2).select_option("oit")
        await expect(finder.get_by_role("link", name="Try this course", exact=False)).to_be_visible()
        await page.reload(wait_until="domcontentloaded")
        await expect(finder.locator("select").nth(2)).to_have_value("oit")
        target = finder.get_by_role("link", name="Try this course", exact=False)
        if urlsplit(urljoin(page.url, await target.get_attribute("href"))).path != "/quiz":
            raise AssertionError("Course finder selected OIT but points at a different course")
        await target.click()
        state = await self.await_surface(page, "quiz")
        return {"detail": "Homepage Resources/Blog navigation works through its actual desktop/mobile menu; province, system and level selection survives reload and opens the selected OIT course. Jobs is checked by the separate Jobs journey",
                "selectedCourseState": state, "depth": "navigation-and-course-selection"}

    async def select_region(self, page: Any, label: str) -> None:
        await page.locator("main").last.get_by_role("combobox").first.click()
        await page.get_by_role("option", name=label, exact=True).click()
        await expect(page.locator("main").last.get_by_role("combobox").first).to_contain_text(label)

    async def employer_only(self, page: Any) -> None:
        main = page.locator("body")
        bad = []
        for link in await main.locator("a[href]").all():
            href = await link.get_attribute("href") or ""
            if await link.is_visible() and urlsplit(urljoin(page.url, href)).path.startswith("/pricing"):
                bad.append(safe_url(urljoin(page.url, href)))
        text = await main.inner_text()
        individual_ad = re.search(r"Individual Exam Pass|Buy (?:an? )?Individual|Individual (?:plans?|pricing)", text, re.I)
        if bad or individual_ad:
            raise AssertionError("Individual pricing advertisement/link on employer page: " + clean(bad or individual_ad.group()))

    async def teams(self, page: Any) -> dict[str, Any]:
        await self.goto(page, "/teams")
        await expect(page.get_by_role("heading", name="Configure an annual plan", exact=True)).to_be_visible()
        await self.employer_only(page)
        for region in REGIONS:
            await self.select_region(page, region)
            main = page.locator("main").last
            await main.get_by_role("button", name=re.compile(r"^Single stream\b")).click()
            stream = main.get_by_role("combobox", name="Choose a stream", exact=True)
            await stream.click()
            await page.get_by_role("option", name="Water Treatment", exact=True).click()
            await expect(stream).to_contain_text("Water Treatment")
            await expect(main).to_contain_text("Total before tax")
            if region.startswith("Nova Scotia"):
                await expect(main).to_contain_text("Distribution and collection cover Classes I to III.")
        await page.get_by_role("button", name=re.compile(r"^Teams 6-Month\b")).click()
        await expect(page.get_by_role("heading", name="Set up six-month access", exact=True)).to_be_visible()
        await expect(page.get_by_text("Renews every 6 months until cancelled.", exact=True)).to_be_visible()
        await page.get_by_role("button", name=re.compile(r"^Teams Flex\b")).click()
        await expect(page.get_by_text("Build a Teams Flex order", exact=True)).to_be_visible()
        observations = []
        for region in REGIONS:
            await self.select_region(page, region)
            course = page.locator("main").last.get_by_role("combobox").nth(1)
            await expect(course).to_contain_text("Select a released course")
            await expect(course).to_be_visible()
            await course.click()
            options = page.get_by_role("option")
            await expect(options.first).to_be_visible()
            labels = await options.all_inner_texts()
            if region.startswith("Nova Scotia"):
                forbidden = [s for s in labels if re.search(r"Class\s*(?:4|IV)\s*(?:Water Distribution|Wastewater Collection)", s, re.I)]
                if forbidden:
                    raise AssertionError("Nova Scotia Flex offers unsupported Class IV distribution/collection")
                if not any(re.search(r"Class\s*(?:3|III).*Distribution", s, re.I) for s in labels):
                    raise AssertionError("Nova Scotia Flex is missing Class III distribution scope")
            first_label = labels[0]
            await options.first.click()
            await expect(course).to_contain_text(first_label)
            await expect(page.locator("main").last).to_contain_text("Total before tax")
            observations.append({"region": region, "availableCourseCount": len(labels)})
        await self.employer_only(page)
        menu_button = page.get_by_role("button", name="Open navigation menu", exact=True)
        if await menu_button.is_visible():
            await page.evaluate("window.scrollTo(0, 0)")
            await menu_button.click()
            await expect(page.locator(".echelon-mobile-menu")).to_be_visible()
            await self.employer_only(page)
        return {"detail": "Employer page and open mobile navigation have no individual pricing ads/links; Annual and Flex region/course selectors work for Ontario, Western Canada and Nova Scotia. The six-month plan displays its renewal terms. No checkout or inquiry submitted",
                "flexRegions": observations, "depth": "employer-configuration-only"}

    async def jobs(self, page: Any) -> dict[str, Any]:
        await self.goto(page, "/jobs")
        await expect(page.get_by_role("heading", name="Water & Wastewater Operator Jobs in Canada", exact=True)).to_be_visible()
        await page.wait_for_function("""() => {
          const card=document.querySelector('button h2');
          return !!card || /No postings found|No jobs found|No positions|Unable to load|could not load/i.test(document.body.innerText);
        }""", timeout=self.args.timeout_ms)
        cards = page.locator("button").filter(has=page.locator("h2"))
        if not await cards.count():
            raise Blocked("No usable live job card; job detail and apply destination not verified")
        card = cards.first
        title = (await card.locator("h2").inner_text()).strip()
        await card.focus()
        await page.keyboard.press("Enter")
        # Job-card feeds may title-case words that the dialog renders in
        # sentence case. Keep the full accessible-name assertion while
        # treating capitalization as presentation, not a route failure.
        dialog = page.get_by_role("dialog", name=literal_name_pattern(title))
        await expect(dialog).to_be_visible()
        await expect(dialog).to_have_attribute("aria-modal", "true")
        await page.wait_for_function("() => document.querySelector('[role=dialog]')?.contains(document.activeElement)")
        for key in ["Tab", "Shift+Tab"]:
            await page.keyboard.press(key)
            if not await dialog.evaluate("e => e.contains(document.activeElement)"):
                raise AssertionError("Keyboard focus escapes the job detail dialog")
        posting = page.get_by_role("link", name="View Full Posting", exact=False)
        await expect(posting).to_be_visible()
        href = await posting.get_attribute("href") or ""
        u = urlsplit(href)
        close = dialog.get_by_role("button", name="Close", exact=True)
        await posting.focus()
        await page.keyboard.press("Tab")
        await expect(close).to_be_focused()
        await page.keyboard.press("Shift+Tab")
        await expect(posting).to_be_focused()
        if u.scheme not in {"http", "https"} or not u.hostname or u.username or u.password or \
                u.hostname in {"localhost", "example.com", "example.test"} or u.path in {"", "/"}:
            raise AssertionError("Job detail has an invalid or non-specific apply/posting destination")
        await posting.click(trial=True)
        if await posting.get_attribute("target") == "_blank":
            rel = await posting.get_attribute("rel") or ""
            if "noopener" not in rel:
                raise AssertionError("External posting opens a new tab without noopener")
        await page.keyboard.press("Escape")
        await expect(dialog).to_have_count(0)
        await expect(card).to_be_focused()
        await card.click()
        await expect(dialog).to_be_visible()
        await page.get_by_role("button", name="Close", exact=True).click()
        await expect(dialog).to_have_count(0)
        await expect(card).to_be_focused()
        return {"detail": "Live job detail has a named modal, keyboard focus containment, Escape/Close dismissal with focus return, and a reachable specific HTTP(S) posting link. Destination inspected only, not fetched or applied",
                "postingDestination": safe_url(href), "depth": "list-detail-keyboard-link-inspection"}

    async def chlorine(self, page: Any) -> dict[str, Any]:
        await self.goto(page, "/chem-calc")
        form = page.get_by_label("Chemical Form", exact=True)
        await expect(form).to_be_visible()
        await form.select_option("gas")
        await expect(page.get_by_text("25.13 kg/day", exact=True)).to_be_visible()
        await expect(page.get_by_text("17.45 g/min", exact=True)).to_be_visible()
        purity = page.get_by_label(re.compile("Available Cl₂"))
        await expect(purity).to_have_value("99.5")
        await expect(purity).to_be_disabled()
        await form.select_option("granular")
        await purity.fill("30")
        await expect(page.get_by_text("83.33 kg/day", exact=True)).to_be_visible()
        await form.select_option("liquid")
        await expect(purity).to_have_value("12.5")
        await expect(page.get_by_text("166.67 L/day", exact=True)).to_be_visible()
        await expect(page.get_by_text("115.74 mL/min", exact=True)).to_be_visible()
        await form.select_option("granular")
        await purity.fill("")
        await expect(page.get_by_role("status").filter(has_text="finite positive")).to_be_visible()
        await expect(page.get_by_text("83.33 kg/day", exact=True)).to_have_count(0)
        await form.select_option("gas")
        await expect(page.get_by_text("25.13 kg/day", exact=True)).to_be_visible()
        return {"detail": "Chlorine gas, granular and liquid outputs match the displayed form and units; liquid ignores previously edited granular purity; invalid granular input hides results without breaking fixed forms. Existing density assumption retained. No operational dosing or write performed",
                "depth": "calculator-form-switch-numeric-regression"}

    async def account(self, page: Any) -> dict[str, Any]:
        await self.goto(page, "/account")
        email = page.locator('input[type="email"]').first
        await expect(email).to_be_visible()
        await email.fill("audit@echelon.test")
        await expect(email).to_have_value("audit@echelon.test")
        if not await email.evaluate("e => e.checkValidity()"):
            raise AssertionError("Restore form rejects a syntactically valid synthetic email")
        action = page.get_by_role("button", name="Sign In with Code", exact=False)
        await expect(action).to_be_visible()
        await expect(action).to_be_enabled()
        await action.click(trial=True)
        await email.fill("")
        return {"detail": "Restore form accepts a valid synthetic email and exposes a reachable sign-in control. Form was not submitted and no OTP/email requested",
                "depth": "form-input-only"}

    async def formulas(self, page: Any) -> dict[str, Any]:
        await self.goto(page, "/formulas")
        await expect(page.get_by_role("heading", name="Formula library", exact=True)).to_be_visible()
        content = page.locator(".formulas-content")
        await expect(content).to_be_visible()
        await expect(content).to_contain_text("Q = A × V")
        await page.get_by_role("button", name="Expand all", exact=True).click()
        await expect(content).to_contain_text("WORKED EXAMPLE")
        # Scroll the actual last formula card into view. This exercises nested
        # overflow containers too, unlike checking document.scrollY alone.
        last_formula = content.get_by_text("WORKED EXAMPLE", exact=True).last
        await last_formula.scroll_into_view_if_needed()
        await self.in_view(page, last_formula, "Last formula worked example")
        overflow = await page.evaluate("document.documentElement.scrollWidth - innerWidth")
        if overflow > 2:
            raise AssertionError(f"Formula page has {overflow}px horizontal viewport overflow")
        return {"detail": "Real formula content and expanded worked examples render; final formula example is scroll-reachable without horizontal viewport overflow",
                "depth": "formula-render-expand-scroll"}

    async def equipment(self, page: Any) -> dict[str, Any]:
        await self.goto(page, "/equipment-lab")
        await expect(page.get_by_role("heading", name="Inside a circular clarifier", exact=True)).to_be_visible()
        await page.wait_for_function("""() => {
          const c=document.querySelector('canvas[data-scene-ready="true"]');
          const s=document.querySelector('svg[aria-label="Interactive circular clarifier illustration"]');
          return !!((c && c.width > 0 && c.height > 0) || (s && s.getClientRects().length));
        }""", timeout=self.args.timeout_ms)
        canvas = page.locator('canvas[data-scene-ready="true"]')
        if await canvas.is_visible():
            target, mode = canvas, "3d-scene-ready-canvas"
        else:
            target = page.get_by_role("img", name="Interactive circular clarifier illustration", exact=True)
            await expect(target).to_be_visible()
            mode = "accessible-svg-fallback"
        await target.scroll_into_view_if_needed()
        image = self.output / ("equipment-" + str(page.viewport_size["width"]) + ".png")
        await target.screenshot(path=str(image))
        return {"detail": "Equipment Lab renders a scene-ready canvas or source-backed accessible SVG fallback. Screenshot captured for human visual review; visual/model accuracy is not asserted",
                "renderMode": mode, "screenshot": str(image), "depth": "model-render-only"}

    async def screenshot(self, page: Any, name: str) -> str | None:
        path = self.output / (re.sub(r"[^a-zA-Z0-9_-]", "-", name)[:100] + "-" +
                              hashlib.sha256(name.encode()).hexdigest()[:8] + ".png")
        try:
            # Redact all inputs and arbitrary user-content surfaces even though
            # each context is anonymous. Never export HTML, cookies or storage.
            await page.screenshot(path=str(path), full_page=False, timeout=6000,
                                  mask=[page.locator("input,textarea,[contenteditable=true]")])
            return str(path)
        except Exception:
            return None

    async def safety_request(self, route: Any, runtime: dict, dispositions: RequestDispositions) -> None:
        request = route.request
        procs = procedures(request.url)
        target = urlsplit(request.url)
        base = urlsplit(self.base)
        is_first = (target.scheme, target.netloc) == (base.scheme, self.origin) and not (target.username or target.password)

        def blocked(procedures_: list[str], *, expected: bool) -> None:
            runtime["safetyBlockedRequests"].append({"url": safe_url(request.url),
                "method": request.method, "expectedBackground": expected, "procedures": procedures_})

        if telemetry_destination(request.url):
            blocked(procs, expected=True)
            dispositions.record(request, "denied")
            await route.abort("blockedbyclient")
            return
        # A fresh anonymous context must never forward a cookie/authorization or
        # identity-bearing score. Only the source-verified guest branch is safe.
        guest_score = False
        payload = None
        if is_first and request.method == "POST" and "quiz.logAttempt" in procs:
            try:
                payload = strict_request_payload(request.post_data)
                headers = await request.all_headers()
                guest_score = (score_transport_valid(request.url) and anonymous_score_headers(headers) and
                    procs in (["quiz.logAttempt"], ["assessmentActivity.resume", "quiz.logAttempt"],
                              ["quiz.logAttempt", "assessmentActivity.resume"]) and isinstance(payload, dict))
                if target.query == "batch=1":
                    guest_score = guest_score and set(payload) == {str(i) for i in range(len(procs))} and all(
                        anonymous_score_payload(payload[str(i)], proc) for i, proc in enumerate(procs))
                else:
                    guest_score = guest_score and procs == ["quiz.logAttempt"] and anonymous_score_payload(payload)
            except Exception:
                guest_score = False
        # Preserve real tRPC batching without ever sending optional activity
        # writes. The score subrequest alone reaches the server; the original
        # response slots are reassembled with explicit FORBIDDEN telemetry errors.
        split_score = (guest_score and len(procs) > 1 and procs.count("quiz.logAttempt") == 1 and
                       all(p in {"quiz.logAttempt", "assessmentActivity.resume"} for p in procs))
        if split_score:
            blocked([p for p in procs if p != "quiz.logAttempt"], expected=True)
            target = urlsplit(request.url)
            score_url = target._replace(path="/api/trpc/quiz.logAttempt", query="batch=1").geturl()
            status, real = await self.forward_score(score_url, {"0": payload[str(procs.index("quiz.logAttempt"))]})
            if not isinstance(real, list) or len(real) != 1 or not isinstance(real[0], dict):
                raise AssertionError("Unknown server scoring response shape; no score proof")
            entries = [real[0] if p == "quiz.logAttempt" else denial_entry(p) for p in procs]
            dispositions.record(request, "score-forwarded")
            await route.fulfill(status=207 if 200 <= status < 300 else status,
                                content_type="application/json", body=json.dumps(entries))
            return
        guest_score = guest_score and procs == ["quiz.logAttempt"]
        if guest_score:
            status, body = await self.forward_score(request.url, payload)
            dispositions.record(request, "score-forwarded")
            await route.fulfill(status=status, content_type="application/json", body=json.dumps(body))
            return
        dangerous = any(re.search(r"(?i)(tutor\.(?:chat|saveSession)|create.*checkout|createOrder|"
            r"requestOtp|sendOtp|sendCode|contact\.|municipal\.request|"
            r"mock(?:Exam)?\.(?:start|submit|finish)|exam\.(?:start|submit))", p) for p in procs)
        if "quiz.logAttempt" in procs or request.method not in {"GET", "HEAD", "OPTIONS"} or dangerous:
            expected = expected_background_write(is_first, procs)
            blocked(procs, expected=expected)
            dispositions.record(request, "denied")
            await route.fulfill(status=403, content_type="application/json",
                                headers={"x-echelon-audit-blocked": "1"},
                                body=json.dumps(denial_body(request.url)))
            return
        await route.continue_()

    async def forward_score(self, url: str, payload: dict) -> tuple[int, Any]:
        """One direct request: no browser jar, inherited headers, proxies, auth or redirects."""
        target = urlsplit(url)
        base = urlsplit(self.base)
        if (target.scheme, target.netloc) != (base.scheme, self.origin) or not score_transport_valid(url):
            raise ValueError("Unsafe scoring transport destination")

        def send() -> tuple[int, Any]:
            connection = (HTTPSConnection if target.scheme == "https" else HTTPConnection)(
                target.hostname, target.port, timeout=self.args.timeout_ms / 1000)
            try:
                connection.request("POST", target.path + ("?" + target.query if target.query else ""),
                    body=json.dumps(payload).encode(), headers={"Content-Type": "application/json", "Accept": "application/json"})
                response = connection.getresponse()
                if 300 <= response.status < 400:
                    raise AssertionError("Scoring redirect refused; no score proof")
                return response.status, json.loads(response.read())
            finally:
                connection.close()

        return await asyncio.to_thread(send)

    async def run_task(self, task: Task, semaphore: asyncio.Semaphore) -> None:
        async with semaphore:
            start = time.monotonic()
            result: dict[str, Any] = {"name": task.name, "status": "blocked", "detail": "Not completed", "completed": False,
                                      "kind": task.kind, "viewport": task.viewport,
                                      "viewportSize": VIEWPORTS[task.viewport], "courseKeys": task.courses,
                                      "url": safe_url(self.destination(task.path))}
            if task.surface:
                result["surface"] = task.surface
            runtime: dict[str, list[Any]] = {"pageErrors": [], "failedFirstPartyChunks": [],
                "failedFirstPartyRequests": [], "firstPartyHttpErrors": [],
                "consoleErrors": [], "safetyBlockedRequests": []}
            context = None
            page = None
            dispositions = RequestDispositions()
            finishing = False
            cancelled = False

            async def safety(route: Any) -> None:
                await self.safety_request(route, runtime, dispositions)

            def pageerror(error: Any) -> None:
                if not finishing:
                    runtime["pageErrors"].append(clean(error))

            def failed(request: Any) -> None:
                if finishing or urlsplit(request.url).netloc != self.origin or dispositions.get(request) == "denied":
                    return
                entry = {"url": safe_url(request.url), "resourceType": request.resource_type,
                         "failure": clean(request.failure or "Unknown failure", 500)}
                runtime["failedFirstPartyRequests"].append(entry)
                if request.resource_type in {"script", "stylesheet"}:
                    runtime["failedFirstPartyChunks"].append(entry)

            def response_error(response: Any) -> None:
                if (finishing or response.status < 400 or urlsplit(response.url).netloc != self.origin or
                        dispositions.get(response.request) == "denied"):
                    return
                procs = procedures(response.url)
                expected = response.status in {401, 403} and bool(procs) and all(p in EXPECTED_ANONYMOUS_READS for p in procs)
                entry = {"url": safe_url(response.url), "status": response.status,
                         "resourceType": response.request.resource_type,
                         "expectedAnonymousGate": expected}
                runtime["firstPartyHttpErrors"].append(entry)
                if response.request.resource_type in {"script", "stylesheet"}:
                    runtime["failedFirstPartyChunks"].append(entry)

            try:
                context = await self.browser.new_context(viewport=VIEWPORTS[task.viewport],
                    is_mobile=task.viewport == "mobile", has_touch=task.viewport == "mobile",
                    service_workers="block", accept_downloads=False,
                    user_agent="EchelonProductAudit/1.0")
                await context.route("**/*", safety)
                page = await context.new_page()
                self._request_dispositions[page] = dispositions
                page.set_default_timeout(self.args.timeout_ms)
                page.set_default_navigation_timeout(self.args.timeout_ms)
                page.on("pageerror", pageerror)
                page.on("requestfailed", failed)
                page.on("response", response_error)
                page.on("console", lambda message: runtime["consoleErrors"].append(clean(message.text, 700))
                        if message.type == "error" and not finishing else None)
                payload = await asyncio.wait_for(task.check(page), timeout=self.args.route_timeout_seconds if task.kind == "route-smoke" else self.args.journey_timeout_seconds)
                await self.fatal_ui(page)
                result.update(payload)
                result["status"] = "pass"
            except Blocked as error:
                result.update(status="blocked", detail=clean(error))
            except ExpectedAuthGate as error:
                result.update(status="expected_auth_gate", detail=clean(error))
            except asyncio.CancelledError:
                cancelled = True
                result.update(status="blocked", detail="Overall audit deadline reached; check not completed")
            except asyncio.TimeoutError:
                result.update(status="fail", detail="Concrete UI condition or bounded route/journey deadline timed out")
            except Exception as error:
                result.update(status="fail", detail=clean(error))
            finally:
                if runtime["pageErrors"] or runtime["failedFirstPartyChunks"]:
                    result.update(status="fail", detail=clean(result["detail"] + "; unexpected page exception or failed first-party code/style chunk"))
                unexpected_writes = [r for r in runtime["safetyBlockedRequests"] if not r["expectedBackground"]]
                if unexpected_writes:
                    result.update(status=safety_status(result["status"], True),
                        detail=clean(result["detail"] + "; unexpected write was stopped by safety policy; behavior not fully verified"))
                read_errors = [r for r in runtime["firstPartyHttpErrors"] if not r["expectedAnonymousGate"]]
                if result["status"] == "pass" and (read_errors or runtime["failedFirstPartyRequests"]):
                    result.update(status="warn", detail=clean(result["detail"] + "; non-chunk first-party resource/API failures require review"))
                if page:
                    result["url"] = safe_url(page.url)
                    if result["status"] in {"fail", "blocked", "warn"}:
                        image = await self.screenshot(page, task.name)
                        if image:
                            result["screenshot"] = image
                finishing = True  # Ignore intentional context-close aborts only.
                if context:
                    try:
                        await asyncio.wait_for(context.close(), timeout=8)
                    except Exception:
                        pass
                if page:
                    self._request_dispositions.pop(page, None)
                # A deadline cancellation does not establish that this planned
                # check ran to a terminal observation. Failed, blocked, and
                # warning checks that returned normally do establish coverage.
                result["completed"] = not cancelled
                result["durationMs"] = round((time.monotonic() - start) * 1000)
                result["runtime"] = {k: v[:30] for k, v in runtime.items() if v}
                self.results.append(result)
                self.write_report()
                print(f"[{result['status'].upper()}] {task.name}: {clean(result['detail'], 210).splitlines()[0]}", flush=True)

    def write_report(self) -> None:
        counts = Counter(result["status"] for result in self.results)
        completed = [r for r in self.results if r.get("completed") is True]
        smoke = [r for r in completed if r.get("kind") == "route-smoke"]
        planned_names = self.coverage.get("plannedCheckNames", [])
        actual_names = [r["name"] for r in completed]
        self.coverage["completedAllPlannedChecks"] = bool(planned_names) and (
            len(actual_names) == len(planned_names) and set(actual_names) == set(planned_names))
        report = {"schemaVersion": 2, "timestamp": now(), "startedAt": self.started,
            "baseUrl": self.base, "durationMs": round((time.monotonic() - self.started_clock) * 1000),
            "coverage": {**self.coverage, "routeSmokesCompleted": len(smoke),
                         "routeSmokeStates": dict(Counter(r.get("observedState", r["status"]) for r in smoke)),
                         "completedChecks": len(completed),
                         "representativeJourneyResults": len(completed) - len(smoke)},
            "safety": {"anonymousFreshContexts": True, "noInjectedIdentityOrEntitlements": True,
                       "firstPartyWritesDeniedExceptAnonymousPracticeScoring": True, "tutorLlmInvoked": False,
                       "mockExamsStarted": False, "formsSubmitted": False,
                       "note": "Only quiz.logAttempt is allowed: its source-verified guest branch scores without saving learner history. All other first-party writes, including background telemetry/training, are denied and enumerated. Mixed resume/score batches forward only anonymous scoring and preserve the real server score slot alongside explicit telemetry errors. No success response is fabricated. Screenshots contain public anonymous UI with inputs masked."},
            "summary": {status: counts[status] for status in ["pass", "expected_auth_gate", "fail", "warn", "blocked", "skipped"]},
            "results": self.results}
        temporary = self.output / "product-journeys.json.tmp"
        temporary.write_text(json.dumps(report, indent=2, ensure_ascii=True) + "\n", encoding="utf-8")
        temporary.replace(self.output / "product-journeys.json")

    def plan(self, manifest: Any) -> list[Task]:
        if isinstance(manifest, dict):
            manifest = manifest.get("courses", manifest.get("activeCourses"))
        if not isinstance(manifest, list) or not manifest:
            raise ValueError("Course manifest must be a non-empty array, or an object with courses/activeCourses array")
        courses = [c for c in manifest if isinstance(c, dict) and c.get("isActive", True) is True]
        if not courses or any(not isinstance(c.get("courseKey"), str) for c in courses):
            raise ValueError("Active manifest courses require courseKey")
        if len({c["courseKey"] for c in courses}) != len(courses):
            raise ValueError("Manifest contains duplicate courseKey values")
        selected = courses[:self.args.limit_courses] if self.args.limit_courses else courses
        routes: dict[tuple[str, str], list[str]] = {}
        missing = []
        for course in selected:
            for surface, key in SURFACES.items():
                path = course.get(key)
                if path is None and surface == "flashcards":
                    missing.append({"courseKey": course["courseKey"], "surface": surface, "reason": "Not offered in manifest"})
                    continue
                if not isinstance(path, str) or not path:
                    raise ValueError(f"{course['courseKey']} is missing required {key}")
                self.destination(path)
                routes.setdefault((surface, path), []).append(course["courseKey"])
        by_key = {course["courseKey"]: course for course in selected}
        tasks = [Task(f"route/{surface}/{'+'.join(keys)}", path, self.smoke(path, surface, expected_surface_state(by_key[keys[0]], surface)),
                      kind="route-smoke", courses=keys, surface=surface)
                 for (surface, path), keys in routes.items()]
        # Choose at most three genuinely representative study families, not all
        # courses. All selected courses still receive their separate route smoke.
        reps = []
        for candidate in [next((c for c in selected if c["courseKey"] == "oit"), None),
                          next((c for c in selected if c.get("examFamily") == "western"), None),
                          selected[0]]:
            if candidate and candidate["courseKey"] not in {c["courseKey"] for c in reps}:
                reps.append(candidate)
        for view in VIEWPORTS:
            for course in reps:
                key, path = course["courseKey"], course["quizPath"]
                tasks.append(Task(f"journey/{view}/answer/{key}", path, self.quiz(path), view, courses=[key]))
                flash = course.get("flashcardPath")
                if flash:
                    tasks.append(Task(f"journey/{view}/flashcard/{key}", flash, self.flashcards(flash), view, courses=[key]))
            tutor_course = reps[0]
            tasks.append(Task(f"journey/{view}/tutor-ui/{tutor_course['courseKey']}", tutor_course["quizPath"], self.tutor(tutor_course["quizPath"]), view, courses=[tutor_course["courseKey"]]))
            for name, path, check in [("navigation", "/", self.navigation), ("teams", "/teams", self.teams),
                ("jobs", "/jobs", self.jobs), ("restore-form", "/account", self.account),
                ("formulas-scroll", "/formulas", self.formulas), ("equipment-render", "/equipment-lab", self.equipment),
                ("chlorine-calculator", "/chem-calc", self.chlorine)]:
                tasks.append(Task(f"journey/{view}/{name}", path, check, view))
        self.coverage = {"scope": "partial" if len(selected) < len(courses) else "full-active-route-matrix",
            "activeCoursesInManifest": len(courses), "selectedCourseCount": len(selected),
            "selectedCourseKeys": [c["courseKey"] for c in selected],
            "omittedCourseKeys": [c["courseKey"] for c in courses if c not in selected],
            "uniqueRoutesPlanned": len(routes), "deduplicatedBy": ["surface", "path"],
            "surfaceRouteCounts": dict(Counter(s for s, _ in routes)),
            "manifestUnavailableSurfaces": missing, "representativeAnswerCourseKeys": [c["courseKey"] for c in reps],
            "plannedChecks": len(tasks), "plannedCheckNames": [task.name for task in tasks], "viewports": VIEWPORTS,
            "depthNote": "Full means every active route was scheduled for DOM smoke, not full course flow coverage. Only named representative courses have guest answer/flip journeys. Authenticated, paid, submission and LLM behavior are not tested."}
        # Run core desktop/mobile journeys first so route failures cannot starve them.
        return sorted(tasks, key=lambda t: t.kind == "route-smoke")

    async def run(self) -> int:
        tasks: list[Task] = []
        try:
            manifest = json.loads(Path(self.args.courses).read_text(encoding="utf-8"))
            tasks = self.plan(manifest)
            self.write_report()
            print(f"Product journeys: {self.coverage['scope']}; {self.coverage['selectedCourseCount']}/{self.coverage['activeCoursesInManifest']} active courses; {self.coverage['uniqueRoutesPlanned']} unique route smokes; concurrency {self.args.concurrency}", flush=True)
            expect.set_options(timeout=self.args.timeout_ms)
            async with async_playwright() as playwright:
                self.browser = await playwright.chromium.launch(**chromium_launch_options())
                semaphore = asyncio.Semaphore(self.args.concurrency)
                pending = [asyncio.create_task(self.run_task(t, semaphore)) for t in tasks]
                done, not_done = await asyncio.wait(pending, timeout=self.args.max_seconds)
                if not_done:
                    for job in not_done:
                        job.cancel()
                    await asyncio.gather(*not_done, return_exceptions=True)
                for job in done:
                    if not job.cancelled() and job.exception():
                        raise job.exception()
                await self.browser.close()
        except Exception as error:
            self.results.append({"name": "browser-or-manifest-setup", "status": "blocked",
                                 "detail": clean(error), "kind": "setup"})
            print("[BLOCKED] " + clean(error, 300).splitlines()[0], flush=True)
        finally:
            completed = {r["name"] for r in self.results}
            for task in tasks:
                if task.name not in completed:
                    self.results.append({"name": task.name, "status": "blocked", "kind": task.kind, "completed": False,
                        "detail": "Not executed before setup failure or overall deadline", "viewport": task.viewport,
                        "courseKeys": task.courses, "surface": task.surface, "url": safe_url(self.destination(task.path))})
            self.write_report()
        counts = Counter(r["status"] for r in self.results)
        print("Product journey summary: " + ", ".join(f"{counts[s]} {s}" for s in ["pass", "fail", "warn", "blocked", "skipped"]), flush=True)
        print(f"Evidence: {self.output / 'product-journeys.json'}", flush=True)
        return 1 if counts["fail"] or counts["blocked"] else 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base-url", default="https://echeloninstitute.ca")
    parser.add_argument("--courses", required=True, help="Actual active course registry JSON manifest")
    parser.add_argument("--output-dir", required=True)
    parser.add_argument("--limit-courses", type=int, default=0, help="Targeted partial smoke; 0 checks all manifest courses")
    parser.add_argument("--concurrency", type=int, choices=[1, 2, 3], default=3)
    parser.add_argument("--timeout-ms", type=int, default=30000, help="Concrete UI wait timeout")
    parser.add_argument("--route-timeout-seconds", type=int, default=55)
    parser.add_argument("--journey-timeout-seconds", type=int, default=100)
    parser.add_argument("--max-seconds", type=int, default=840, help="Total execution deadline, capped at 15 minutes")
    args = parser.parse_args()
    u = urlsplit(args.base_url)
    if u.scheme not in {"http", "https"} or not u.hostname or u.username or u.password or u.query or u.fragment or u.path not in {"", "/"}:
        parser.error("--base-url must be an HTTP(S) origin without credentials, path or query")
    if args.limit_courses < 0 or not 1000 <= args.timeout_ms <= 60000 or not 1 <= args.max_seconds <= 900 or \
            not 1 <= args.route_timeout_seconds <= 120 or not 1 <= args.journey_timeout_seconds <= 180:
        parser.error("Invalid limit/deadline; use positive bounded timeouts and 0 or more limit-courses")
    return asyncio.run(Audit(args).run())


if __name__ == "__main__":
    sys.exit(main())
