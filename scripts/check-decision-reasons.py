"""Independent checks for the local explanation panel. No outbound traffic."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1] / "public/merikation-entry/start/index.html"
URL = "https://merikation-ai.onrender.com/start/"
VERIFY = """() => {
 let count=0;
 for(let id=0;id<15625;id++){
  const v=Array.from({length:6},(_,i)=>Math.floor(id/5**i)%5+1);
  for(let weight=-1;weight<3;weight++){
   const r=explainScores(v,weight);
   function totals(skip){
    const t=[0,0];
    for(let i=0;i<6;i++){
     if(Math.floor(i/2)===skip)continue;
     t[i%2]+=v[i];
     if(Math.floor(i/2)===weight)t[i%2]+=v[i];
    }
    return t[0]-t[1];
   }
   if(r.margin!==totals(-1))throw Error('margin '+id);
   for(let i=0;i<3;i++){
    if(r.without[i]!==totals(i)||r.parts[i]!==totals(-1)-totals(i))
     throw Error('criterion '+id);
   }
   count++;
  }
 }
 return count;
}"""


def check(p, lang):
    p.select_option("#lang",lang)
    p.click("#reset")
    assert p.input_value("#forecast") == ""
    assert not p.inner_text("#forecastResult")
    assert "B ·" in p.inner_text("#whyTotal")
    assert "A ·" in p.locator("#whyRows small").nth(1).inner_text()
    original = p.input_value("#manual")
    p.select_option("#forecast","1")
    mismatch = p.inner_text("#forecastResult")
    assert mismatch and p.input_value("#manual") == original
    p.select_option("#priority","0")
    match = p.inner_text("#forecastResult")
    assert match and mismatch != match
    assert "A ·" in p.inner_text("#whyTotal")
    assert "B ·" in p.locator("#whyRows small").first.inner_text()
    for box in p.locator("#grid input").all():
        box.fill("<b>"+"X"*35)
    assert p.locator("#why b").count() == 0
    assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for item in p.locator("#grid select").all():
        item.select_option("3")
    assert p.inner_text("#forecastResult")==mismatch
    p.select_option("#forecast","0")
    assert p.inner_text("#forecastResult")==match
    assert p.evaluate("localStorage.length+sessionStorage.length")==0
    p.click("#keepTitle")
    p.click("#saveScores")
    assert p.evaluate("localStorage.getItem('merikation.compare.scores.v1')")=="3333331"
    p.click("#restoreScores")
    assert not p.input_value("#forecast") and not p.inner_text("#forecastResult")
    p.click("#deleteScores")
    p.click("#keepTitle")
    print(lang,"passed")


with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which("chromium"))
    page=browser.new_page(viewport={"width":320,"height":740})
    page.set_default_timeout(4000)
    requests=[]
    page.on("request",lambda r:requests.append(r.url))
    page.route("**/*",lambda r:r.fulfill(path=SITE,content_type="text/html; charset=utf-8")
               if r.request.url.split("#")[0]==URL else r.abort())
    page.goto(URL+"#en")
    assert page.evaluate(VERIFY)==62500
    print("62500 explanations verified")
    page.click("#whyTitle")
    for lang in "en fa ar de fr es nl".split():
        check(page,lang)
    assert len(requests)==1,requests
    browser.close()
