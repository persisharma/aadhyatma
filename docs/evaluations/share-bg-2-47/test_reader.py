"""Run with Python Playwright, Pillow and a locally installed Chromium browser."""
import argparse
import io
import json
import os
import re
import shutil
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
STORE_URLS = [
    "https://apps.apple.com/app/id6766086529",
    "https://play.google.com/store/apps/details?id=com.prashantsharma.vedansh",
]
LANGUAGES = ("en", "hi", "gu", "kn")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def capture(page, path, full_page=False):
    data = page.screenshot(full_page=full_page, animations="disabled")
    Image.open(io.BytesIO(data)).convert("RGB").save(path, quality=84)


def verify(browser, url, evidence):
    source = json.loads((ROOT / "mobile/src/data/gita/chapter-02.json").read_text())
    verse = next(v for v in source["verses"] if v["id"] == "bg-2-47")
    share = (ROOT / "mobile/src/data/shareLinks.ts").read_text()
    assert "https://vedansh.app/get" in share
    assert "'6766086529'" in share and STORE_URLS[1] in share
    context = browser.new_context()
    errors, outside = [], []

    def handle(route):
        target = urlsplit(route.request.url)
        if target.hostname == "127.0.0.1":
            route.continue_()
        elif route.request.url in STORE_URLS and route.request.is_navigation_request():
            route.fulfill(content_type="text/html", body="<title>Store handoff</title>")
        else:
            outside.append(route.request.url)
            route.abort()

    context.route("**/*", handle)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    for width, height in [(1280, 900), (390, 844), (320, 640)]:
        page.set_viewport_size({"width": width, "height": height})
        for lang in LANGUAGES:
            page.goto(url + "?lang=" + lang)
            assert page.locator("html").get_attribute("lang") == lang
            assert page.locator("article").get_attribute("data-verse-id") == verse["id"]
            assert page.locator("#language").input_value() == lang
            assert page.locator("#roman").text_content() == "".join(verse["transliteration"])
            if lang in ("hi", "en"):
                assert page.locator("#verse p").all_text_contents() == verse["sanskrit"]
                assert page.locator("#meaning").inner_text() == verse["meaning" + lang.title()]
            else:
                pattern = r"[\u0a80-\u0aff]" if lang == "gu" else r"[\u0c80-\u0cff]"
                assert re.search(pattern, page.locator("#verse").inner_text())
                assert re.search(pattern, page.locator("#meaning").inner_text())
            for scale in (100, 135, 200):
                page.evaluate("scale => document.documentElement.style.fontSize = scale + '%'", scale)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, lang, scale)
                assert page.locator(".painting").evaluate("el => el.complete && el.naturalWidth === 720")
                for anchor, expected in zip(page.locator(".links a").all(), STORE_URLS, strict=True):
                    assert anchor.get_attribute("href") == expected
                    anchor.scroll_into_view_if_needed()
                    assert anchor.bounding_box()["height"] >= 44
            page.evaluate("document.documentElement.style.fontSize = ''")
            if evidence and lang == "en" and width != 320:
                page.evaluate("scrollTo(0, 0)")
                capture(page, HERE / ("after-desktop.webp" if width == 1280 else "after-mobile.webp"),
                        full_page=width == 390)
    page.goto(url)
    page.locator("#language").select_option("hi")
    page.wait_for_url("**/?lang=hi")
    page.reload()
    assert page.locator("#meaning").inner_text() == verse["meaningHi"]
    page.locator("summary").focus()
    page.keyboard.press("Enter")
    assert page.locator("#roman").is_visible()
    for i, target in enumerate(STORE_URLS):
        page.locator(".links a").nth(i).click()
        page.wait_for_url(target)
        page.go_back()
        assert page.locator("#language").input_value() == "hi"
    page.go_back()
    assert page.locator("#language").input_value() == "en"
    page.goto(url + "?lang=constructor")
    assert page.locator("html").get_attribute("lang") == "en"
    assert not errors and not outside, (errors, outside)
    context.close()

    with browser.new_context(java_script_enabled=False) as plain:
        page = plain.new_page()
        page.goto(url)
        assert page.locator("#meaning").inner_text() == verse["meaningEn"]
        assert page.locator("#verse p").all_text_contents() == verse["sanskrit"]
        assert not page.locator("#language-control").is_visible()
        assert [a.get_attribute("href") for a in page.locator(".links a").all()] == STORE_URLS


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--evidence", action="store_true")
    options = args.parse_args()
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=HERE))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            chromium = os.environ.get("CHROMIUM") or shutil.which("chromium")
            with playwright.chromium.launch(executable_path=chromium, args=["--no-sandbox"]) as browser:
                verify(browser, f"http://127.0.0.1:{server.server_port}/", options.evidence)
        print("PASS: 36 browser layouts, script/source mapping, original art, language selection and Back, "
              "store handoffs, Latin reading, JavaScript-off and outbound-request guard.")
    finally:
        server.shutdown()
