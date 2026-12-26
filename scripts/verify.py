"""Browser check for dotvision.io. Usage: python scripts/verify.py (see .claude/skills/verify/SKILL.md)."""
import functools
import html
import http.server
import json
import re
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
WIDTHS = (1440, 768, 375, 320)
HEADERS = [
    (h["key"], h["value"])
    for rule in json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))["headers"]
    if rule["source"] == "/(.*)"
    for h in rule["headers"]
]
PAGES = ["/"] + sorted(
    "/" + p.stem for p in PUBLIC.glob("*.html") if p.stem not in ("index", "404")
)
fails = []


def fail(where, what):
    fails.append(f"FAIL {where}: {what}")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        for key, value in HEADERS:
            if key != "Strict-Transport-Security":  # local server has no TLS
                self.send_header(key, value.replace("upgrade-insecure-requests", ""))
        super().end_headers()

    def do_GET(self):
        path = self.path.split("?")[0]
        if path != "/" and "." not in path:
            self.path = path + ".html" if path in PAGES else "/404.html"
        super().do_GET()

    def log_message(self, *args):
        pass


def check_text():
    """Wording rules that a script can check. The rest is in docs/PRINCIPLES.md."""
    files = [*PUBLIC.glob("*.html"), PUBLIC / "llms.txt", PUBLIC / "index.md"]
    for f in files:
        raw = f.read_text(encoding="utf-8")
        text = html.unescape(raw)
        if re.search("[\u2013\u2014]", text):
            fail(f.name, "em or en dash")
        for hit in re.findall(r"[$\u20ac\u00a3]\s?\d[\d.,]*\s?[kKmM]?", text):
            if hit.replace(" ", "") != "$2M":  # the ENS Vision raise, public
                fail(f.name, f"looks like a price: {hit}")
        if f.suffix == ".html":
            if re.search(r"\sstyle=|<style", raw):
                fail(f.name, "inline style")
            if re.search(r"\son[a-z]+=", raw):
                fail(f.name, "inline event handler")
    sitemap = (PUBLIC / "sitemap.xml").read_text(encoding="utf-8")
    for page in PAGES:
        if f"https://dotvision.io{page}<" not in sitemap:
            fail(page, "missing from sitemap.xml")


MEASURE = """() => ({
  over: document.documentElement.scrollWidth - innerWidth,
  h1: document.querySelectorAll('h1').length,
  dup: [...document.querySelectorAll('[id]')].map(e => e.id).filter((x, i, a) => a.indexOf(x) !== i),
  wide: [...document.querySelectorAll('main *')]
    .filter(e => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('.hp'))
    .slice(0, 3).map(e => e.className || e.tagName),
  small: innerWidth < 500 ? [...document.querySelectorAll('button,.btn,.nav a')]
    .filter(e => e.offsetHeight && e.offsetHeight < 40).map(e => e.textContent.trim()) : []
})"""


def check_layout(browser, base, shots):
    links = set()
    for width in WIDTHS:
        ctx = browser.new_context(viewport={"width": width, "height": 850}, reduced_motion="reduce")
        page = ctx.new_page()
        log = []

        def on_console(m, log=log):
            # Outside services (Cloudflare, Google) can be out of reach here. Header violations still count.
            outside = m.text.startswith("Failed to load resource") and not m.location["url"].startswith(base)
            if m.type == "error" and not outside:
                log.append(m.text[:200])

        page.on("console", on_console)
        page.on("pageerror", lambda e: log.append(str(e)[:200]))
        for path in [*PAGES, "/no-such-page"]:
            log.clear()
            page.goto(base + path, wait_until="load")
            page.wait_for_timeout(150)
            r = page.evaluate(MEASURE)
            where = f"{path} at {width}px"
            if r["over"] > 0 or r["wide"]:
                fail(where, f"scrolls sideways {r['wide']}")
            if r["h1"] != 1:
                fail(where, f"{r['h1']} h1 headings")
            if r["dup"]:
                fail(where, f"duplicate ids {r['dup']}")
            if r["small"]:
                fail(where, f"buttons under 40 px {r['small']}")
            for line in set(log):
                fail(where, f"console: {line}")
            links |= set(page.eval_on_selector_all('a[href^="/"],a[href^="#"]', "a => a.map(x => x.href)"))
            if width in (1440, 375):
                page.evaluate("document.getElementById('consent')?.classList.remove('show')")
                page.screenshot(path=str(shots / f"{width}{path.replace('/', '_')}.png"), full_page=True)
        ctx.close()

    page = browser.new_page()
    for link in sorted(links):
        url, _, anchor = link.partition("#")
        path = url.replace(base, "")
        if path == "/no-such-page":
            continue
        if "." in path:
            if not (PUBLIC / path.lstrip("/")).is_file():
                fail(link, "broken link")
            continue
        if path not in PAGES:
            fail(link, "broken link")
            continue
        if anchor:
            page.goto(url)
            if not page.evaluate("id => !!document.getElementById(id)", anchor):
                fail(link, "anchor not found")
    page.close()


def expect(ok, where, what):
    if not ok:
        fail(where, what)


def check_behaviour(browser, base):
    ctx = browser.new_context(viewport={"width": 375, "height": 800})
    page = ctx.new_page()
    page.set_default_timeout(5000)
    page.goto(base + "/")
    page.locator(".menu-btn").click()
    expect(page.locator(".nav").is_visible(), "menu", "does not open")
    page.locator(".menu-btn").click()
    expect(not page.locator(".nav").is_visible(), "menu", "does not close")
    if page.locator("#consent").is_visible():
        page.locator("#consent button").last.click()
        expect(not page.locator("#consent").is_visible(), "cookie banner", "does not close")
    page.locator("[data-consent-open]").click()
    expect(page.locator("#consent").is_visible(), "cookie settings", "do not reopen")
    page.locator("#consent button").last.click()

    page.goto(base + "/basics-check")
    for i in range(1, 6):
        page.check(f'input[name=q{i}][value="1"]')
    expect(page.locator(".result").inner_text().strip(), "basics check", "shows no result")

    page.goto(base + "/do-i-need-a-mica-white-paper")
    # answers to questions 1 to 6, and the heading they must give
    for answers, heading in (
        ("100010", "Likely yes"),
        ("100011", "Likely yes"),
        ("100001", "Possibly exempt"),
        ("100000", "Likely yes"),
        ("000000", "Probably not"),
        ("100100", "Probably not"),
        ("110010", "Stricter rules apply"),
        ("101010", "Other rules may apply"),
    ):
        for i, value in enumerate(answers, 1):
            page.check(f'input[name=m{i}][value="{value}"]')
        got = page.inner_text("#m-head")
        expect(got == heading, "MiCA check", f"{answers} gives '{got}', not '{heading}'")

    page.goto(base + "/contact")
    page.click("#contact-form button")
    page.wait_for_timeout(300)
    expect(page.inner_text("#form-status").strip(), "contact form", "no message when sent empty")
    ctx.close()

    ctx = browser.new_context(java_script_enabled=False)
    page = ctx.new_page()
    page.goto(base + "/")
    expect(page.locator("h1").is_visible(), "no JavaScript", "headline hidden")
    ctx.close()


def main():
    if not list((PUBLIC / "assets" / "fonts").glob("*.woff2")):
        sys.exit("Fonts are missing. Run: npm ci && npm run build")
    check_text()
    handler = functools.partial(Handler, directory=str(PUBLIC))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}"
    shots = Path(tempfile.mkdtemp(prefix="dotvision-verify-"))
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        check_layout(browser, base, shots)
        check_behaviour(browser, base)
        browser.close()
    server.shutdown()
    print("\n".join(fails) or f"PASS: {len(PAGES)} pages at {len(WIDTHS)} widths")
    print("Screenshots:", shots)
    sys.exit(bool(fails))


if __name__ == "__main__":
    main()
