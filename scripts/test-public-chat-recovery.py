#!/usr/bin/env python3
"""Exercise the built mobile chat in Chromium with synthetic and loopback requests.

Requires Python Playwright and Chromium (set NEXUS_PWA_CHROME if needed).
The fixture never contacts a gateway or model.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import importlib.util
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1] / "public" / "studio"
SITE = "https://nexus-studio-merikation.onrender.com"
API = "https://nexus-studio-connections.onrender.com/studio-api/public/"
CORS = {"access-control-allow-origin": SITE}
STATUS = dict(configured=True, authority="none", reply_receipt_version=1,
              provider_host="openrouter.ai", slot="primary",
              model="example/long-synthetic-model-identifier-for-mobile:free",
              configuration_id="b" * 64, remaining_process_attempts=1,
              max_input_bytes=8192, max_output_tokens=512, max_messages=9)
REPLY = dict(origin="model", authority="none", model=STATUS["model"],
             configuration_id=STATUS["configuration_id"], model_slot="primary",
             independent_verification=False, semantic_review_performed=False)


def check(browser, lang, outcome, width):
    context = browser.new_context(viewport={"width": width, "height": 780},
                                  is_mobile=True, has_touch=True, service_workers="block")
    page = context.new_page()
    page.set_default_timeout(5000)
    reads, posts, errors = [], [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))

    def respond(route):
        url = route.request.url
        if url.startswith(SITE + "/"):
            path = (ROOT / (url[len(SITE) + 1:] or "index.html")).resolve()
            if path.is_relative_to(ROOT) and path.is_file():
                return route.fulfill(path=path)
        if url == API + "status" and route.request.method == "GET":
            reads.append(url)
            return route.fulfill(json=STATUS, headers=CORS)
        if url == API + "respond" and route.request.method == "POST":
            posts.append(route)
            return
        errors.append("Unexpected request")
        route.abort()

    try:
        context.route("**/*", respond)
        page.goto(SITE + "/#lang=" + lang + "&tool=conversation-card")
        expect(page.locator("#public-send-disclosure")).to_be_visible()
        field = page.locator("#message")
        send = page.locator("#studio-compose-send")
        for blank in ("\u200f\u200c\u200b", "\u3164\u2800", "\ufe0f\u0300"):
            field.fill(blank)
            expect(send).to_be_disabled()
            field.press("Enter")
        assert not posts
        prompt = "می‌خواهم تمرین کنم 👩‍⚕️" if lang == "fa" else "Hello 👩‍⚕️"
        field.fill(prompt)
        with page.expect_request(API + "respond"):
            send.click()
        preview = page.locator("#model-stream-preview")
        expect(preview).to_be_visible()
        expect(page.locator("#model-stream-text")).to_be_empty()
        assert preview.bounding_box()["height"] < 48
        assert posts[0].request.post_data_json["messages"][-1]["content"].endswith(prompt)
        expect(send).to_be_enabled()
        if outcome == "stop":
            send.click()
            posts[0].fulfill(json=dict(REPLY, text="Late response"), headers=CORS)
        elif outcome == "error":
            posts[0].fulfill(status=502, json={}, headers=CORS)
        else:
            text = "\u200f\u200b" if outcome == "blank" else prompt
            posts[0].fulfill(json=dict(REPLY, text=text), headers=CORS)
        expect(preview).to_be_hidden()
        expect(page.locator("#studio-public-first-run")).to_be_hidden()
        assert page.evaluate("window.NexusStudioUI.modelAvailability().remainingRequests") == 1
        assert len(reads) == 2 and len(posts) == 1
        answers = page.locator("#messages .assistant")
        if outcome == "success":
            expect(answers).to_have_count(1)
            expect(answers.locator(".body")).to_contain_text(prompt)
            receipt = answers.locator(".chat-model-details small")
            expect(receipt).to_be_hidden()
            answers.locator(".chat-model-details summary").click()
            expect(receipt).to_be_visible()
            expect(receipt).to_contain_text(STATUS["model"])
            page.locator("#messages .user button").first.click()
        else:
            expect(answers).to_have_count(0)
            expect(page.locator("#studio-answer-notice")).to_be_visible()
        expect(field).to_be_editable()
        expect(field).to_have_value(prompt)
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert len(posts) == 1 and not errors, errors
    finally:
        context.close()


class LocalFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def check_offline_update(browser):
    # Generate a distinct integrity-pinned follow-up build in memory.
    spec = importlib.util.spec_from_file_location(
        "studio_build", Path(__file__).with_name("build-studio-static.py"))
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    builder.PUBLIC_METADATA += '<meta name="offline-upgrade-test" content="second">'
    updated = builder.artifacts()
    with TemporaryDirectory() as folder, ThreadingHTTPServer(
            ("127.0.0.1", 0), partial(LocalFiles, directory=folder)) as server:
        shutil.copytree(ROOT, folder, dirs_exist_ok=True)
        Thread(target=server.serve_forever, daemon=True).start()
        context = browser.new_context(locale="en-US")
        try:
            page = context.new_page()
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            for version in (1, 2):
                if version == 2:
                    context.set_offline(False)
                    for name, content in updated.items():
                        (Path(folder) / name).write_bytes(content)
                page.evaluate("document.getElementById('studio-offline').click()")
                expect(page.locator("#studio-offline-state")).to_have_text(
                    "Offline app code is ready. Save your session separately.", timeout=30000)
                context.set_offline(True)
                page.reload()
                expect(page.locator('meta[name="offline-upgrade-test"]')).to_have_count(version - 1)
                expect(page.locator("#studio-compose-send")).to_be_visible()
            page.locator("#message").fill("Compare a recording with an evening class.")
            page.locator("#studio-compose-send").click()
            expect(page.locator("#messages .assistant")).to_have_count(1)
        finally:
            context.close()
            server.shutdown()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("NEXUS_PWA_CHROME")
                                     or shutil.which("chromium"))
        try:
            for language in ("fa", "en", "ar", "fr", "es", "de", "nl", "zh-Hans", "hi"):
                check(browser, language, "success", 360)
            for case in ("stop", "error", "blank"):
                check(browser, "fa", case, 320)
            print("Public chat recovery passed in 12 mobile scenarios")
            check_offline_update(browser)
            print("Offline upgrade and offline local reply passed")
        finally:
            browser.close()
