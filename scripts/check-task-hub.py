"""Isolated task-switching, clipboard, mobile layout and routing checks."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

SITE=Path(__file__).resolve().parents[1]/"public/merikation-entry/start/index.html"
URL="https://merikation-ai.onrender.com/start/"
def check_hub(browser):
    p=browser.new_page(viewport={'width':320,'height':750})
    p.set_default_timeout(3500)
    requests,errors=[],[]
    p.on('request',lambda r:requests.append(r.url))
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.fulfill(path=SITE,content_type='text/html; charset=utf-8')
            if r.request.url.split('#')[0].split('?')[0]==URL else r.abort())
    p.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.clip=s}})")
    def fit():
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),p.url
    def task(name):
        p.click('[data-task="'+name+'"]')
        fit()
    p.goto(URL+'?promo=private#fa&task=home')
    p.select_option('#lang','hi')
    task('write')
    assert p.input_value('#replyLang')=='hi'
    p.select_option('#replyLang','fr')
    p.select_option('#lang','zh-Hans')
    assert p.input_value('#replyLang')=='fr'
    p.click('#allTools')
    for query,task_name in [('ईमेल','write'),('写邮件','write'),('提取数字','figures'),('तर्क','logic'),('对比','compare')]:
        p.fill('#toolFilter',query)
        assert p.locator('#localList button').count()==1,query
        assert p.locator('#studioList a').count()==0,query
        p.press('#toolFilter','Enter')
        assert p.url.endswith('&task='+task_name),query
        p.click('#allTools')
    for lang in 'fa en ar de fr es nl zh-Hans hi'.split():
        p.select_option('#lang',lang)
        assert p.locator('#localList button').count()==4
        assert p.locator('#studioList a').count()==19
        assert p.locator('#studioList').is_hidden()
        assert p.get_attribute('#studioTitle','href')=='https://nexus-studio-merikation.onrender.com/#lang='+lang+'&tool=tools'
        assert p.locator('#studioList a[rel="noopener noreferrer"]').count()==19
        fit()
        for term in ['پژوهش','research','csv','voice','music']:
            p.fill('#toolFilter',term)
            assert p.locator('#studioList a:visible').count()>=1
            fit()
        p.fill('#toolFilter','')
        task('compare')
        p.locator('#grid input').first.fill('Private decision')
        p.select_option('#priority','0')
        p.click('#allTools')
        task('logic')
        p.select_option('#logicMode','en')
        p.fill('#logicInput','Door is open.\nIs door open?')
        p.click('#logicCheck')
        assert p.locator('#logicOutput [data-state=yes]').count()==1
        p.click('#returnDesk')
        task('write')
        p.select_option('#replyLang',lang)
        p.fill('#workReply','Private draft '+lang)
        p.select_option('#replyTone','1')
        p.select_option('#replyTone','0')
        p.click('#restoreWork')
        p.click('#undoWork')
        p.click('#copyWork')
        assert p.evaluate('window.clip')=='Private draft '+lang
        p.click('#copyTask')
        assert p.evaluate('window.clip')==URL+'#'+lang+'&task=write'
        p.click('#allTools')
        task('figures')
        p.fill('#draft','A ۲۰\nB ٢٠\nC २०\nD ２０\nE 20\nF 21')
        for digits in ['20','۲۰','٢٠','२०','２０']:
            p.fill('#numberFilter',digits)
            assert p.inner_text('#found').splitlines()==['A ۲۰','B ٢٠','C २०','D ２０','E 20']
        p.fill('#draft','A 42\nB ۲۰\nA no digits')
        p.fill('#numberFilter','b')
        assert p.inner_text('#found')=='B ۲۰'
        p.click('#clear')
        assert not p.input_value('#numberFilter')
        p.click('#allTools')
        task('compare')
        assert p.input_value('#priority')=='0' and p.locator('#grid input').first.input_value()=='Private decision'
        p.go_back()
        p.wait_for_selector('#desk')
        task('write')
        assert p.input_value('#workReply')=='Private draft '+lang
        p.click('#allTools')
        assert p.evaluate('localStorage.length+sessionStorage.length')==0
        task('figures')
        p.fill('#draft','A 42\nB ۲۰\nA no digits')
        p.click('#allTools')
        for query in ('数据分析','डाटा विश्लेषण','ＣＳＶ','تحليل فايل اکسل','data CSV','analyse données','datos análisis','تحليل بيانات','Daten Excel','gegevens analyse'):
            p.fill('#toolFilter',query)
            assert p.locator('#studioList a:visible').count()==1,query
            p.press('#toolFilter','Enter')
            assert p.evaluate('document.activeElement.hash')=='#lang='+lang+'&tool=data-card',query
        p.fill('#toolFilter','unlikely-private-query')
        assert p.is_visible('#emptyList') and p.is_hidden('#studioTitle')
        p.click('#clearSearch')
        assert p.locator('#localList button').count()==4
        p.fill('#toolFilter','reply work')
        p.press('#toolFilter','Enter')
        assert p.input_value('#workReply')=='Private draft '+lang
        for name in ['logic','figures','compare','write']:
            p.select_option('#switchTask',name)
            assert p.url==URL+'#'+lang+'&task='+name
            fit()
        assert p.input_value('#workReply')=='Private draft '+lang
        assert p.locator('#grid input').first.input_value()=='Private decision'
        assert p.input_value('#draft')=='A 42\nB ۲۰\nA no digits'
        p.click('#allTools')
        assert p.evaluate('localStorage.length+sessionStorage.length')==0
        print(lang,'passed')
    assert len(requests)==1 and not errors,(requests,errors)
    p.context.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=which('chromium'))
        check_hub(browser)
        browser.close()
