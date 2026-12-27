"""Verify optional visit measurement and isolated chat in local Chromium."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1] / "public/merikation-entry"
URL = "https://merikation-ai.onrender.com/start/"
KEY = "merikation.start.optin.day.v1"


def check(browser, lang):
    ctx = browser.new_context(viewport={"width": 360, "height": 800})
    ctx.route("**/*", lambda route: route.fulfill(
        path=SITE / "start/index.html", content_type="text/html; charset=utf-8"
    ) if route.request.url.split("#")[0] == URL else route.fulfill(
        body="<title>Mock chat</title>", content_type="text/html"))
    page = ctx.new_page()
    page.set_default_timeout(3000)
    page.goto(URL + "#" + lang)
    page.locator("#grid input").first.fill("PRIVATE_OPTION")
    page.select_option("#priority", "0")
    page.click("#feedback")
    assert page.evaluate("localStorage.length") == 0
    page.check("#remember")
    page.click("#yes")
    assert page.inner_text("#report").endswith("day0")
    page.evaluate("""key => {
        const original = Storage.prototype.removeItem;
        Storage.prototype.removeItem = function(k) {
            if (k === key) throw Error('Deletion blocked');
            return original.call(this,k);
        };
        window.retry = () => Storage.prototype.removeItem = original;
    }""", KEY)
    page.click("#remember")
    assert page.is_checked("#remember") and page.is_visible("#visitWarning")
    assert page.is_hidden("#mail") and not page.get_attribute("#mail", "href")
    page.click("#no")
    assert page.inner_text("#report").endswith("unhelpful / skip")
    assert "PRIVATE_OPTION" not in page.get_attribute("#mail", "href")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.evaluate("void retry()")
    page.uncheck("#remember")
    assert page.is_hidden("#visitWarning") and page.is_hidden("#mail")
    assert page.evaluate("localStorage.length") == 0
    with page.expect_popup() as popup:
        page.click("#chat")
    chat = popup.value
    chat.wait_for_load_state()
    assert chat.url == "https://nexus-studio-merikation.onrender.com/#lang=" + lang
    assert chat.evaluate("!window.opener && !document.referrer")
    assert page.locator("#grid input").first.input_value() == "PRIVATE_OPTION"
    assert page.input_value("#priority") == "0"
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        for lang in "en fa ar de fr es nl".split():
            check(browser, lang)
            print("PASS", lang)
        browser.close()
