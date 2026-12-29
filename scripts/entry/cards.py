"""Render fixed-size social previews from the same translated examples as the site."""
import base64
import os
from html import escape
from playwright.sync_api import sync_playwright
from build import COPY, SITE

LOGO = base64.b64encode((SITE / "brand.png").read_bytes()).decode()
STYLES = """
*{box-sizing:border-box}
body{margin:0;color:#f8f6ff;background:radial-gradient(ellipse at 85% 4%,#432659,transparent 58%),
radial-gradient(ellipse at 8% 100%,#114036,transparent 60%),#090910;
font:500 27px/1.36 Inter,system-ui,sans-serif}
main{width:1200px;height:630px;padding:60px 72px;display:flex;flex-direction:column;justify-content:space-between}
header,footer,article,section,.row{display:flex;align-items:center;justify-content:space-between;gap:22px}
header b{font-size:27px;letter-spacing:5px;display:flex;align-items:center;gap:16px}
header span,footer span{font-size:25px;color:#a0f4d0}
img{width:67px;border-radius:50%}
h1{font-size:71px;line-height:1.07;letter-spacing:-.043em;margin:0;text-wrap:balance}
h2{font-size:32px;margin:6px 0 0;color:#dbc8fd;font-weight:550}
article>div{max-width:560px}
aside,section{background:linear-gradient(137deg,#2c2540,#151622);padding:30px 34px;border-radius:26px;border:1px solid #625477}
aside{width:455px;flex-shrink:0;font-size:26px}
.row{margin:22px 0 10px}
.row b{color:var(--ink);font-size:32px}
.track{height:11px;background:#ffffff1a;border-radius:12px}
.track i{display:block;height:100%;border-radius:12px;background:var(--ink)}
footer{color:#c8bfdc;font-size:22px;padding-top:22px;border-top:1px solid #ffffff36}
.book h1{font-size:60px}
section{padding:21px 30px}
section b{color:#d8baff}
section span{max-width:47%;text-wrap:balance}
[dir=rtl] h1,[dir=rtl] h2{letter-spacing:normal;line-height:1.53}
[dir=rtl] h1{font-size:58px}
[dir=rtl] .book h1{font-size:50px}
"""


def render(code, t, book):
    def tr(key):
        return escape(t[key])

    def digits(n):
        system = {"ar": "٠١٢٣٤٥٦٧٨٩", "fa": "۰۱۲۳۴۵۶۷۸۹"}.get(code, "0123456789")
        return str(n).translate(str.maketrans("0123456789", system))

    def line(key, value, color):
        return f'''<div style="--ink:{color}"><div class="row"><span>{tr(key)}</span><b>{digits(value)}</b></div>
<div class="track"><i style="width:{100 * value / 15}%"></i></div></div>'''

    if book:
        body = f'''<h1>{tr("libraryTitle")}</h1>
<section><span><b>01</b>　{tr("reply")}</span><span><b>02</b>　{tr("weekTitle")}</span></section>'''
    else:
        body = f'''<article><div><h1>{tr("cardHeadline")}</h1><h2>{tr("demo")}</h2></div>
<aside>{tr("equal")}{line("recorded",12,"#96f4d0")}{line("live",11,"#d3b4ff")}</aside></article>'''
    return f'''<!doctype html><html lang="{code}" dir="{'rtl' if code in ('ar','fa') else 'ltr'}">
<meta charset="UTF-8"><style>{STYLES}</style><main class="{'book' if book else 'compare'}">
<header><b dir="ltr"><img src="data:image/png;base64,{LOGO}">MERIKATION AI</b><span>{tr("badge")}</span></header>
{body}
<footer><span>{tr("library" if book else "hint")}</span><bdi dir="ltr">merikation-ai.onrender.com</bdi></footer>
</main></html>'''


if __name__ == "__main__":
    directory = SITE / "cards"
    directory.mkdir(exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROME"))
        page = browser.new_page(viewport={"width": 1200, "height": 630})
        for lang, words in COPY.items():
            for kind in ("compare", "examples"):
                page.set_content(render(lang, words, kind == "examples"))
                page.evaluate("document.fonts.ready")
                gap = page.evaluate("""() => {
                  const nodes = [...document.querySelector('main').children].map(el => el.getBoundingClientRect());
                  return Math.min(...nodes.slice(1).map((r,i) => r.top - nodes[i].bottom));
                }""")
                assert gap > 10, (kind, lang, gap)
                page.screenshot(path=directory / f"{kind}-{lang}.jpg", quality=89)
        browser.close()
