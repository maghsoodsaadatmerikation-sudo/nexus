"""Generate localized, quota-free reply templates and a missing-page recovery link."""
import json
from html import escape as esc
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPLIES = json.loads((HERE / 'replies.json').read_text())
JS = (HERE / 'replies.js').read_text()
EXTRA = """
.work{max-width:870px}
.work h1{font-size:clamp(2rem,4vw,3rem)}
.work h2{color:var(--mint)}
#builder{margin:22px 0;padding:clamp(14px,3vw,26px);border:1px solid #554b70;border-radius:20px;
 background:linear-gradient(130deg,#251f36,#151720 70%)}
.work label{display:block;color:var(--dim);font-size:.92rem}
.pick{display:grid;grid-template-columns:1.55fr 1fr 1fr;gap:12px;margin-bottom:16px}
.pick label{min-width:0}
.pick select,textarea{width:100%;margin-top:5px;font:inherit;font-size:1rem}
textarea{display:block;min-height:8.5rem;padding:16px;border:1px solid #6f6684;border-radius:12px;
 background:#0e0e17;color:#faf8ff;resize:vertical;line-height:1.7}
.work button:disabled{opacity:.52;cursor:default}
.work .actions{margin:16px 0 0;gap:10px}
.work .actions button{font-size:.93rem}
#message:not(:empty){margin-top:12px}
.work #note{margin-top:16px}
.work nav{gap:12px 22px}
.work nav a,.work footer a{display:inline-flex;min-height:44px;align-items:center}
.work details p{line-height:1.8}
@media(max-width:680px){
 .pick{grid-template-columns:1fr 1fr;gap:10px}
 .pick label:first-child{grid-column:1/-1}
 .work .actions button{flex:1 1 auto;padding:9px}
}
"""
def path(code):
    return ('/' if code == 'en' else '/' + code + '/') + 'replies/'

def tags(names, code):
    return ''.join(f'<option value="{k}" lang="{k}"{" selected" if code == k else ""}>{v}</option>'
                   for k,v in names.items())

def render(code,names,copy,host,css,serialize):
    assert set(REPLIES)==set(names)
    t = REPLIES[code]
    c = copy[code]
    assert len(t['cases']) == len(t['replies']) == 3 and len(t['tones']) == 2
    assert all(len(x)==2 and all(x) for x in t['replies'])
    title=esc(t['title'])+' | MERIKATION AI'
    description=esc(t['intro'])
    base='/' if code=='en' else '/'+code+'/'
    home=base+('#en' if code=='en' else '')
    url=host+path(code)
    languages='\n'.join(f'<link rel="alternate" hreflang="{lang}" href="{host+path(lang)}">'
                        for lang in names)
    links=' '.join(f'<a lang="{lang}" href="{path(lang)}">{name}</a>' for lang,name in names.items())
    schema={'@context':'https://schema.org','@type':'WebApplication','name':t['title'],
            'url':url,'inLanguage':code,'description':t['intro'],'operatingSystem':'Any',
            'isAccessibleForFree':True,'applicationCategory':'BusinessApplication',
            'isPartOf':{'@type':'WebSite','url':host+'/','name':'MERIKATION AI'}}
    def select(index, ident, options):
        return f'<label>{esc(t["labels"][index])}<select id="{ident}" autocomplete="off">{options}</select></label>'
    def choices(values):
        return ''.join(f'<option value="{i}">{esc(v)}</option>' for i,v in enumerate(values))
    static=''.join('<details><summary>'+esc(case)+'</summary>'+''.join(
        f'<p><b>{esc(tone)}</b></p><p>{esc(reply)}</p>' for tone,reply in zip(t['tones'],pair))+'</details>'
        for case,pair in zip(t['cases'],t['replies']))
    messages=serialize({k:v['replies'] for k,v in REPLIES.items()})
    return f'''<!doctype html>
<html lang="{code}" dir="{'rtl' if code in ('ar','fa') else 'ltr'}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>{title}</title><meta name="description" content="{description}">
<link rel="canonical" href="{url}">
{languages}
<link rel="alternate" hreflang="x-default" href="{host+path('en')}">
<link rel="icon" type="image/png" href="/brand.png">
<meta property="og:url" content="{url}"><meta property="og:type" content="website">
<meta property="og:site_name" content="MERIKATION AI">
<meta property="og:title" content="{title}"><meta property="og:description" content="{description}">
<meta property="og:image" content="{host}/brand.png"><meta property="og:image:alt" content="MERIKATION AI">
<meta property="og:image:width" content="512"><meta property="og:image:height" content="512">
<meta name="twitter:card" content="summary"><meta name="twitter:image" content="{host}/brand.png">
<script type="application/ld+json">{serialize(schema)}</script>
<style>{css}{EXTRA}</style></head>
<body><main class="work">
<header><a href="{home}"><b dir="ltr"><img width="38" height="38" src="/brand.png" alt="">MERIKATION AI</b></a>
<select hidden autocomplete="off" id="language" aria-label="{esc(c['language'])}">{tags(names,code)}</select></header>
<noscript>{links}</noscript>
<small id="badge">{esc(c['free'])}</small>
<h1>{esc(t['title'])}</h1><p>{description}</p>
<section id="builder" hidden>
<div class="pick">{select(0,"purpose",choices(t['cases']))}{select(1,"tone",choices(t['tones']))}{select(2,"target",tags(names,code))}</div>
<label for="reply">{esc(t['labels'][3])}</label>
<textarea spellcheck="false" autocomplete="off" id="reply" rows="4" maxlength="8000" aria-describedby="note"></textarea>
<div class="actions">
<button type="button" class="primary" id="copyText" data-done="{esc(c['done'])}" data-manual="{esc(t['manual'])}">{esc(c['copyText'])}</button>
<button type="button" id="restore">{esc(t['reset'])}</button>
<button type="button" id="link" data-done="{esc(c['copied'])}">{esc(c['copy'])}</button></div>
<output id="message" role="status" dir="auto"></output><small id="note">{esc(t['note'])}</small>
</section>
<nav><a href="{base}examples/#week">{esc(c['weekTitle'])}</a><a data-hub href="/start/#{code}&amp;task=home">{esc(c['tools'])}</a></nav>
<h2>{esc(c['library'])}</h2>{static}
<footer><a href="/review/#{code}">{esc(c['review'])}</a>
<a href="mailto:maryamnajafi4991@gmail.com">{esc(c['contact'])}</a></footer>
</main><script>const messages={messages};
{JS}</script></body></html>
'''
