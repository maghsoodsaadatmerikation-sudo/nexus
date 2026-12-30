"""Run with Python, Playwright and Chromium. No live requests or model usage."""
from pathlib import Path
from shutil import which
from urllib.parse import urlsplit, urljoin, urldefrag
from xml.etree import ElementTree
import unicodedata

from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1] / "public/merikation-entry"
HOST = "https://merikation-ai.onrender.com"
LANGS = "en fa ar de fr es nl zh-Hans hi".split()


def serve(route):
    url = urlsplit(route.request.url)
    if url.hostname != urlsplit(HOST).hostname or not url.path.endswith("/"):
        route.abort()
        return
    path = SITE / url.path.strip("/") / "index.html"
    route.fulfill(path=path, content_type="text/html; charset=utf-8")


def digits(page, selector):
    return [unicodedata.decimal(c) for c in page.inner_text(selector) if c.isdecimal()]


def check_crawlable(page):
    """Check the actual HTML with scripts disabled, not an interactive simulation."""
    urls = {e.text for e in ElementTree.parse(SITE / "sitemap.xml").iterfind(".//{*}loc")}
    titles, descriptions, edges = set(), set(), {}
    localized = {}
    for family in ("", "examples/", "replies/"):
        alternates = {lang: HOST + "/" + ("" if lang == "en" else lang + "/") + family
                      for lang in LANGS}
        alternates["x-default"] = alternates["en"]
        for url in set(alternates.values()):
            localized[url] = alternates
    assert set(localized) <= urls
    for url in sorted(urls):
        response = page.goto(url)
        assert response and response.ok, url
        assert page.locator('link[rel=canonical]').count() == 1, url
        assert page.locator('link[rel=canonical]').get_attribute("href") == url, url
        assert not page.locator('meta[name=robots][content*="noindex" i]').count(), url
        title = page.title().strip()
        descriptions_meta = page.locator('meta[name=description]')
        assert descriptions_meta.count() == 1, url
        description = descriptions_meta.get_attribute("content").strip()
        assert title and title not in titles, url
        assert description and description not in descriptions, url
        titles.add(title)
        descriptions.add(description)
        assert page.locator("h1:visible").first.inner_text().strip(), url
        if url in localized:
            links = page.locator('link[rel=alternate][hreflang]').evaluate_all(
                "els => els.map(e => [e.hreflang, e.href])")
            assert len(links) == len(localized[url]), url
            assert dict(links) == localized[url], url
        edges[url] = {urldefrag(urljoin(url, href))[0]
                      for href in page.locator("a[href]:visible").evaluate_all(
                          "els => els.map(e => e.getAttribute('href'))")} & urls
    reached, pending = {HOST + "/"}, [HOST + "/"]
    while pending:
        for linked in edges[pending.pop()] - reached:
            reached.add(linked)
            pending.append(linked)
    assert reached == urls, sorted(urls - reached)
    page.goto(HOST + "/start/")
    assert page.get_by_role("link", name="worked examples").get_attribute("href") == "/examples/"
    assert page.get_by_role("link", name="work reply templates").get_attribute("href") == "/replies/"
    print(len(urls), "sitemap pages reachable without JavaScript; unique metadata and reciprocal locales")


def check(page):
    urls = [e.text for e in ElementTree.parse(SITE / "sitemap.xml").iterfind(".//{*}loc")]
    assert len(set(urls)) == len(urls)
    for url in urls:
        assert url.startswith(HOST + "/")
        page.goto(url)
        assert page.locator('link[rel=canonical]').get_attribute("href") == url, url
        assert page.locator('meta[property="og:url"]').get_attribute("content") == url, url
        assert not page.locator('meta[name=robots][content*="noindex" i]').count(), url
        assert page.locator("h1").first.is_visible(), url
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), url
    print(len(urls), "sitemap pages passed")
    for lang in LANGS:
        url = HOST + ("/" if lang == "en" else f"/{lang}/")
        assert url in urls
        page.goto(url + "#challenge")
        assert page.locator("nav a").count() == 2, url
        assert page.locator("nav a").first.get_attribute("data-chat") is not None
        assert page.locator("#tasks a").count() == 4
        assert page.locator("[data-launch=data]").get_attribute("href") == f"https://nexus-studio-merikation.onrender.com/#lang={lang}&tool=data-card"
        assert dict(page.locator(".languages a").evaluate_all("els=>els.map(e=>[e.hreflang,e.getAttribute('href')])")) == {
            code: ("/#en" if code == "en" else f"/{code}/") for code in LANGS}
        for task, panel in (("compare", "#comparison"), ("logic", "#logicInput"), ("write", "#workReply")):
            page.goto(url + "#challenge")
            direct = page.locator(f"[data-launch={task}]")
            assert direct.get_attribute("href") == f"/start/#{lang}&task={task}"
            direct.click()
            page.wait_for_url(HOST + f"/start/#{lang}&task={task}")
            assert page.locator(panel).is_visible(), (lang, task)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.goto(url + "#challenge")
        link = page.locator("[data-hub]")
        assert link.get_attribute("href") == f"/start/#{lang}&task=home", url
        link.click()
        page.wait_for_url(HOST + f"/start/#{lang}&task=home")
        assert page.locator("#desk").is_visible()
        assert page.locator("#localList button").count() == 4
        assert page.locator("#studioList a").count() == 19
        assert page.locator("#studioList").is_hidden()
        assert page.locator("#studioTitle").get_attribute("href") == f"https://nexus-studio-merikation.onrender.com/#lang={lang}&tool=tools"
        assert page.locator("#comparison").is_hidden()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), url
        page.go_back()
        page.wait_for_url(url + "#challenge")
        assert page.locator("html").get_attribute("lang") == lang, url
        assert page.locator("#challenge[open]").is_visible(), url
        assert digits(page, "#demoResult") == [1, 2, 1, 1], url
        page.locator('[data-choice="1"]').click()
        assert digits(page, "#demoResult") == [1, 7, 1, 4], url
        page.locator('[data-choice="0"]').click()
        assert digits(page, "#demoResult") == [1, 6, 1, 5], url
        link = page.locator("[data-local]:visible").first
        assert link.get_attribute("href") == f"/start/#{lang}&priority=0", url
        link.click()
        page.wait_for_url(HOST + f"/start/#{lang}")
        assert page.input_value("#lang") == lang, url
        assert page.input_value("#priority") == "0", url
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), url
        assert digits(page, "#result") == [1, 6, 1, 5], url
        print(lang, page.inner_text("#result"))


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        for width in (320, 390, 1280):
            page = browser.new_page(viewport={"width": width, "height": 800}, locale="en-US")
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.route("**/*", serve)
            page.set_default_timeout(3000)
            print(width)
            check(page)
            assert not errors, errors
            page.close()
        for lang in LANGS:
            page = browser.new_page(locale=lang, viewport={"width":320,"height":740})
            page.route("**/*", serve)
            page.goto(HOST + "/?utm_source=sample")
            assert page.locator("html").get_attribute("lang") == lang
            for task in ("compare", "write", "logic"):
                assert page.locator(f"[data-launch={task}]").get_attribute("href") == f"/start/#{lang}&task={task}"
            assert page.locator("[data-launch=data]").get_attribute("href").endswith(f"#lang={lang}&tool=data-card")
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert page.evaluate("localStorage.length + sessionStorage.length") == 0
            page.close()
        # Exact language paths win over browser preferences; do not silently
        # substitute Simplified Chinese for an explicitly Traditional locale.
        for preferences, expected in [
            (["zh-CN"], "zh-Hans"), (["zh-SG"], "zh-Hans"),
            (["zh-Hans"], "zh-Hans"), (["hi-IN"], "hi"),
            (["zh-TW", "hi-IN"], "hi"), (["zh-Hant-HK", "en-US"], "en"),
        ]:
            import json
            page = browser.new_page(locale="en-US", viewport={"width":320,"height":740})
            page.route("**/*", serve)
            page.add_init_script("Object.defineProperty(navigator,'languages',{value:"+json.dumps(preferences)+"})")
            for path in ("/", "/start/", "/review/"):
                page.goto(HOST+path)
                assert page.locator("html").get_attribute("lang") == expected, (path, preferences)
            page.goto(HOST+"/fa/")
            assert page.locator("html").get_attribute("lang") == "fa"
            page.close()
        page = browser.new_page(java_script_enabled=False)
        page.route("**/*", serve)
        check_crawlable(page)
        page.goto(HOST + "/")
        for code in LANGS:
            assert page.locator(f".languages a[hreflang={code}]").is_visible()
        assert page.locator("#tasks a").count()==4
        page.close()
        print("PASS: localized browser entry, crawlable links, direct task routing, zero automatic storage")
        browser.close()
