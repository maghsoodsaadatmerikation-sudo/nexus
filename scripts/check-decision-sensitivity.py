"""Local-only Chromium test for joint decision sensitivity."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1] / "public/merikation-entry/start/index.html"
URL = "https://merikation-ai.onrender.com/start/"

# Independent oracle builds the distribution of score differences one column
# at a time, without using the app's calculate() or enumerating score tuples.
VERIFY = """() => {
 function distribution(v,w){
  let sums = new Map([[0,1]]);
  for(let i=0;i<6;i++){
   const k=(i%2?-1:1)*(Math.floor(i/2)===w?2:1);
   const next=new Map();
   for(const [d,n] of sums){
    for(let s=1;s<=5;s++){
     if(Math.abs(s-v[i])>1)continue;
     const key=d+s*k;
     next.set(key,(next.get(key)||0)+n);
    }
   }
   sums=next;
  }
  const out=[0,0,0];
  for(const [d,n] of sums)out[d>0?0:d<0?1:2]+=n;
  return out;
 }
 let tested=0;
 for(let id=0;id<15625;id++){
  const scores=Array.from({length:6},(_,i)=>Math.floor(id/5**i)%5+1);
  for(let w=-1;w<3;w++){
   const expected=distribution(scores,w);
   const got=sensitivity(scores,w);
   if(expected.join()!==got.join())throw Error([id,w,expected,got].join('/'));
   tested++;
  }
 }
 return tested;
}"""


def counts(page):
    return [int(s) for s in page.locator("#stabilityRows strong").all_text_contents()]


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page(viewport={"width": 320, "height": 720})
    page.set_default_timeout(4000)
    requests = []
    page.on("request", lambda r: requests.append(r.url))
    page.route("**/*", lambda r: r.fulfill(path=SITE, content_type="text/html; charset=utf-8")
               if r.request.url.split("#")[0] == URL else r.abort())
    page.goto(URL + "#en")
    assert page.evaluate(VERIFY) == 62500
    print("62500 input/weight combinations passed")
    page.click("#stabilityTitle")
    for lang in "en fa ar de fr es nl".split():
        page.select_option("#lang",lang)
        page.click("#reset")
        baseline = counts(page)
        assert sum(baseline) == 324
        page.select_option("#priority","0")
        weighted = counts(page)
        assert weighted[0] > weighted[1] and baseline[0] < baseline[1]
        print(lang, baseline, weighted)
        page.locator("#grid input").first.fill("X"*40)
        assert "X"*40 in page.inner_text("#stabilityRows")
        for i,select in enumerate(page.locator("#grid select").all()):
            select.select_option("5" if i%2==0 else "1")
        assert counts(page) == [64,0,0]
        for select in page.locator("#grid select").all():
            select.select_option("3")
        a,b,t = counts(page)
        assert a==b and t>0 and a+b+t==729
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert page.evaluate("localStorage.length+sessionStorage.length") == 0
    assert len(requests)==1,requests
    browser.close()
