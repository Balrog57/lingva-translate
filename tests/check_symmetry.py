"""Run against a Lingva instance with LibreTranslate and Whisper installed.

Usage: python tests/check_symmetry.py http://localhost:3000
Requires Playwright and Chrome. No translation or upload is submitted.
"""
import re
import sys
from playwright.sync_api import sync_playwright

WIDTHS = (2375, 1280, 768, 375)


def check_text(page, buttons):
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 920})
        page.locator("#query").focus()
        page.wait_for_function("""count =>
            document.querySelector('#query').parentElement.nextElementSibling
                .querySelectorAll('button').length === count""", arg=buttons)
        left, right, gaps = page.evaluate("""() => {
            const source = document.querySelector('#query').parentElement;
            const target = document.querySelector('#translation').parentElement;
            const a = source.getBoundingClientRect(), b = target.getBoundingClientRect();
            const gaps = Array.from(source.nextElementSibling.querySelectorAll('button'), button => {
                const c = button.getBoundingClientRect();
                return innerWidth >= 768 ? [c.left-a.right, b.left-c.right] : [c.top-a.bottom, b.top-c.bottom];
            });
            return [a.width, b.width, gaps];
        }""")
        assert abs(left - right) < 1, (width, left, right)
        assert all(a > 0 and abs(a - b) < 1 for a, b in gaps), (width, gaps)
        print(width, "text", gaps)


def check_audio(page):
    page.get_by_text(re.compile("^Transcri.*audio", re.I)).first.click()
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 920})
        a, b = [page.locator("#voice-" + name).bounding_box() for name in ("model", "engine")]
        assert a and b
        assert abs(a["width"] - b["width"]) < 1 and a["height"] == b["height"]
        if width >= 768:
            assert abs(a["y"] - b["y"]) < 1 and a["x"] + a["width"] <= b["x"]
        else:
            assert abs(a["x"] - b["x"]) < 1 and a["y"] + a["height"] <= b["y"]
        inputs = page.locator("textarea:visible")
        assert inputs.count() == 2
        left, right = [inputs.nth(i).bounding_box() for i in range(2)]
        assert abs(left["width"] - right["width"]) < 1
        if width >= 768:
            assert abs(left["y"] - right["y"]) < 1
            buttons = page.locator('button[aria-label="Traduire"]:visible, button[aria-pressed][aria-label*="traduction automatique"]:visible')
            assert buttons.count() == 2
            for i in range(2):
                button = buttons.nth(i).bounding_box()
                gap = button["x"] - left["x"] - left["width"]
                assert gap > 0 and abs(gap - (right["x"] - button["x"] - button["width"])) < 1
        print(width, "audio", a["width"], b["width"])


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True)
        page = browser.new_page(locale="fr-FR")
        page.set_default_timeout(10000)
        page.goto(sys.argv[1])
        engine = page.locator("select").filter(has=page.locator("option[value=libretranslate]")).first
        engine.select_option("google-scraper")
        check_text(page, 2)
        engine.select_option("libretranslate")
        check_text(page, 2)
        check_audio(page)
        browser.close()
