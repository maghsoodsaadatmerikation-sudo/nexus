"""Build the nine static entry points and example pages. Run with Python 3."""
import json
import replies
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1] / "public" / "merikation-entry"
HOST = "https://merikation-ai.onrender.com"
CHAT = "https://nexus-studio-merikation.onrender.com/"
NAMES = dict(en="English", fa="فارسی", ar="العربية", de="Deutsch", fr="Français", es="Español", nl="Nederlands", **{"zh-Hans": "简体中文", "hi": "हिन्दी"})
LOCALES = dict(en="en_US", fa="fa_IR", ar="ar_EG", de="de_DE", fr="fr_FR", es="es_ES", nl="nl_NL", **{"zh-Hans": "zh_CN", "hi": "hi_IN"})
COPY = json.loads((HERE / "copy.json").read_text())
TOOLS = dict(en="Quick local tools", fa="ابزارهای سریع محلی", ar="أدوات محلية",
             de="Lokale Werkzeuge", fr="Outils locaux", es="Herramientas locales",
             nl="Lokale hulpmiddelen", **{"zh-Hans": "本地快捷工具", "hi": "स्थानीय टूल"})
for lang, text in COPY.items():
    text["workReplies"] = replies.REPLIES[lang]["link"]
    text["tools"] = TOOLS[lang]
CODE = json.loads((HERE / "code.json").read_text())
CSS = (HERE / "site.css").read_text()
JS = (HERE / "site.js").read_text()
VERIFY = '<meta name="google-site-verification" content="TAXs7qS46oGsHUdMl_DR7e7pmQY07ETpA-bRehxRSfo" />'


def route(lang, book=False):
    return ("/" if lang == "en" else f"/{lang}/") + ("examples/" if book else "")


def to_js(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")


def page(code, book):
    rtl = code in ("fa", "ar")
    t = COPY[code]
    assert len(t["days"]) == 7 and set(t) == set(COPY["en"])
    path = route(code, book)
    url = HOST + path
    home = "/#en" if code == "en" else route(code)
    title = escape(t["libraryTitle" if book else "seo"]) + " | MERIKATION AI"
    description = escape(t["sub" if book else "intro"])
    alternates = {lang: HOST + route(lang, book) for lang in NAMES}
    alternates["x-default"] = alternates["en"]
    languages = "\n".join(f'<link rel="alternate" hreflang="{lang}" href="{href}">' for lang, href in alternates.items())
    switch = "".join(f'<option value="{lang}"{" selected" if lang == code else ""}>{name}</option>'
                     for lang, name in NAMES.items())
    fallback = " ".join(f'<a lang="{lang}" hreflang="{lang}" href="{route(lang, book)}{"#en" if lang == "en" and not book else ""}">{name}</a>' for lang, name in NAMES.items())
    schema = {"@context": "https://schema.org", "@type": "WebSite", "name": "MERIKATION AI",
              "url": HOST + "/", "inLanguage": list(NAMES)}
    if book:
        schema = {"@context": "https://schema.org", "@type": "CollectionPage", "name": t["libraryTitle"],
                  "url": url, "inLanguage": code, "description": t["sub"],
                  "isPartOf": {"@type": "WebSite", "name": "MERIKATION AI", "url": HOST + "/"}}
    kind = "examples" if book else "compare"
    card = f"{HOST}/cards/{kind}-{code}.jpg"
    alt = escape(t["libraryTitle"] if book else t["cardAlt"])
    # The unqualified root can switch to a browser language without redirects or requests.
    messages = {code: t}
    if not book:
        exclude = "days weekTitle replyText replyTitle lead adapt done sub copyText libraryTitle direct keep info completed unavailable deletion".split()
        messages = {k: {key: v for key, v in data.items() if key not in exclude}
                    for k, data in COPY.items() if k == code or code == "en"}

    if not book and code == "en":
        for key, message in messages.items():
            message["locale"] = LOCALES[key]

    def text(key, tag="span", attrs=""):
        return f'<{tag} data-text="{key}"{attrs}>{escape(t[key])}</{tag}>'

    def chat(example="", label=None):
        target = f"{CHAT}#lang={code}" + (f"&amp;example={example}" if example else "")
        # Studio currently has localized interface labels but not these two
        # pre-filled example sets. Keep examples on the localized brand page;
        # readers can copy the actual example and explicitly open Studio.
        if code in ("zh-Hans", "hi") and example:
            target = f"{CHAT}#lang={code}" if book else (
                route(code) + "#demo" if example == "course" else route(code, True) + "#" + example)
        return text(label or example or "chat", "a", f' class="btn{" primary" if not example else ""}" data-chat="{example}" href="{target}"')

    local = text("action", "a", f' class="btn primary" data-local href="/start/#{code}"')
    hub = text("tools", "a", f' class="btn" data-hub href="/start/#{code}&amp;task=home"')
    work = text("workReplies", "a", f' id="workReplies" class="library" href="{replies.path(code)}"')
    brand = '<b dir="ltr"><img width="38" height="38" src="/brand.png" alt="">MERIKATION AI</b>'
    matrix_guide = '<p><a id="matrixGuide" href="/decision-matrix/" lang="en" hreflang="en">Read the decision matrix guide (English)</a></p>' if code == "en" else ""
    if book:
        brand = f'<a href="{home}">{brand}</a>'
        title_lab, about, how, download, open_chat = map(escape, CODE[code])
        days = "".join(f'<li><label><input hidden type="checkbox" autocomplete="off">'
                       f'<span>{escape(line)}</span></label></li>' for line in t["days"])

        def tools(name):
            return f'''<div class="actions"><button hidden id="copy-{name}">{escape(t["copyText"])}</button>
{chat(name, "adapt")}<button hidden id="link-{name}">{escape(t["direct"])}</button></div>
<output role="status" id="state-{name}"></output>'''

        content = f'''{text("libraryTitle", "h1")}<p>{description}</p>
<div class="pills"><a href="#reply">{escape(t["replyTitle"])}</a><a href="#week">{escape(t["weekTitle"])}</a><a href="#code">{title_lab}</a></div>
{text("draft", "small")}{text("notice", "small")}
<article id="reply">{text("replyTitle", "h2")}{text("replyText", "p")}{tools("reply")}{work}</article>
<article id="week">{text("weekTitle", "h2")}{text("lead", "p")}
<div id="progress" hidden><label><input type="checkbox" id="rememberDays" autocomplete="off" aria-describedby="storageNote">{text("keep")}</label>
{text("info", "small", ' id="storageNote"')}<output role="status" id="storageStatus"></output>
<div class="top"><output role="status" id="total"></output><progress id="meter" aria-labelledby="total" max="7" value="0"></progress></div></div>
<ol>{days}</ol>{tools("week")}</article>
<article id="code"><h2>{title_lab}</h2><p>{about}</p><p>{how}</p>
<div class="actions">
<a id="code-project" class="btn primary" href="/examples/merikation-language-check.json" download="merikation-language-check.json">{download}</a>
<a id="code-studio" class="btn" href="{CHAT}#lang={code}&amp;tool=code-card">{open_chat}</a>
<button id="link-code" hidden>{escape(t["direct"])}</button></div>
<output role="status" id="state-code"></output></article>
<div class="pills">{hub}<a href="{home}">{escape(t["demo"])}</a>{text("trial", "a", f' id="guidedTrial" href="/pilot/#{code}"')}</div>'''
    else:
        options = "".join(f'<option value="{i-1}" data-text="{key}">{escape(t[key])}</option>'
                          for i, key in enumerate(("equal", "benefit", "feasible", "reverse")))
        rows = "".join(f'<tr><th scope="row"><button type="button" data-choice="{i}" data-text="{key}">'
                       f'{escape(t[key])}</button></th><td>{a}</td><td>{b}</td></tr>'
                       for i, (key, a, b) in enumerate((("benefit",5,3),("tablefeasible",3,5),("tablereverse",3,4))))
        def task_link(key, task, href):
            return f'<a class="task-link" data-launch="{task}" href="{href}">{text(key, "strong")}{text(key + "Desc", "small")}</a>'
        paths = "".join(task_link(key, task, f"/start/#{code}&amp;task={task}") for key, task in
                        (("taskCompare", "compare"), ("taskWrite", "write"), ("taskLogic", "logic")))
        paths += task_link("taskData", "data", CHAT + f"#lang={code}&amp;tool=data-card")
        content = f'''{text("headline", "h1")}{text("intro", "p")}
<nav>{chat()}{hub}</nav>
{text("notice", "small", ' id="notice"')}
<section id="tasks" aria-labelledby="tasktitle">{text("taskHeading", "h2", ' id="tasktitle"')}<div class="task-grid">{paths}</div></section>
<section id="demo" aria-labelledby="demotitle">
{text("demo", "h2", ' id="demotitle"')}
<div class="interactive">
{text("question", "label", ' for="demoPriority"')}<select id="demoPriority">{options}</select>
<output id="demoResult" aria-live="polite" aria-atomic="true"></output>
{text("hint", "p", ' id="hint" hidden')}</div>
<noscript><p>{escape(t["explain"])}</p></noscript>
<details hidden id="challenge">{text("quiz", "summary")}
<p id="prompt" data-text="prompt">{escape(t["prompt"])}</p>
<table aria-labelledby="prompt"><thead><tr><th></th>{text("tablelive","th",' scope="col"')}{text("tablerecorded","th",' scope="col"')}</tr></thead>
<tbody>{rows}</tbody></table>
<output role="status" id="answer"></output>
{text("quizLink", "button", ' id="copyChallenge" hidden')}<output role="status" id="quizState"></output></details>
<div class="next">{local}{text("trial", "a", f' class="library" id="guidedTrial" href="/pilot/#{code}"')}</div>
<details>{text("how", "summary")}{text("explain", "p")}</details>{matrix_guide}
</section>
<section id="examples" aria-labelledby="sampleLabel">
{text("samples", "h2", ' id="sampleLabel"')}{text("draft", "small")}
<div class="pills">{chat("course")}{chat("reply")}{chat("week")}</div>
<div class="next">{work}{text("library", "a", f' class="library" id="library" href="{route(code, True)}"')}</div>
</section>'''
    return f'''<!doctype html>
<html lang="{code}" dir="{'rtl' if rtl else 'ltr'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
{VERIFY if path == '/' else ''}
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{url}">
{languages}
<link rel="icon" type="image/png" href="/brand.png">
<meta property="og:url" content="{url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="{LOCALES[code]}">
<meta property="og:site_name" content="MERIKATION AI">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="{card}">
<meta property="og:image:alt" content="{alt}">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{card}"><meta name="twitter:image:alt" content="{alt}">
<script type="application/ld+json">{to_js(schema)}</script>
<style>{CSS}</style>
<noscript><style>#language,.interactive{{display:none}}</style></noscript></head>
<body><main class="{'book' if book else 'home'}">
<header>{brand}<select id="language" aria-label="{escape(t['language'])}">{switch}</select></header>

<small id="badge">{text("badge")} · {text("free")}</small>
{content}
<details>{text("privacy", "summary")}{text("disclosure", "p")}<small dir="ltr">Maryam Najafi · maryamnajafi4991@gmail.com</small></details>
<footer>{text("share", "button", ' hidden id="share"')}{text("copy", "button", ' hidden id="copy"')}
{text("review", "a", f' id="review" href="/review/#{code}"')}{text("overview", "a", ' id="overview" hreflang="en" href="/showcase/"') if not book else ""}{text("contact", "a", ' href="mailto:maryamnajafi4991@gmail.com"')}</footer>
<div class="languages" aria-label="{escape(t['language'])}" role="navigation">{fallback}</div>
<output dir="auto" id="state" role="status" aria-live="polite"></output>
</main><script>
const messages={to_js(messages)};
{JS}</script></body></html>
'''


if __name__ == "__main__":
    urls = []
    for is_book in (False, True):
        for locale in NAMES:
            slug = route(locale, is_book)
            urls.append(HOST + slug)
            dest = SITE / slug.lstrip("/") / "index.html"
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(page(locale, is_book))
    for locale in NAMES:
        slug = replies.path(locale)
        urls.append(HOST + slug)
        dest = SITE / slug.lstrip("/") / "index.html"
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(replies.render(locale, NAMES, COPY, HOST, CSS, to_js))
    urls.append(HOST + "/start/")
    urls.append(HOST + "/decision-matrix/")
    (SITE / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<url><loc>{url}</loc></url>\n" for url in urls) + "</urlset>\n")
