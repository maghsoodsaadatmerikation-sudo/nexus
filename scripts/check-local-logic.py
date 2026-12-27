"""Local Chromium verification. All network requests are intercepted."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

SITE = Path(__file__).resolve().parents[1] / "public/merikation-entry/start/index.html"
URL = "https://merikation-ai.onrender.com/start/"

VERIFY = r"""() => {
 const run = text=>inferStatements(text).results;
 const assert = (ok,id)=>{if(!ok)throw Error(id)};
 const sample=run('+B -> +C\n+A -> +B\n+A\n-C\n?C')[0];
 assert(sample.state==='both'&&sample.yes.join()==='3,2,1'&&sample.no.join()==='4','sources');
 assert(run('+A -> +B\n+B -> +A\n?B')[0].state==='unknown','cycle');
 assert(run('+B\n+A -> +B\n?A')[0].state==='unknown','reverse');
 assert(run('-B\n+A -> +B\n?A')[0].state==='unknown','contraposition');
 assert(run('+A\n-A\n?X').map(r=>r.state).join()==='unknown,both','unrelated');
 assert(run('+A\n-A\n-A -> -B\n?B')[0].state==='no','negative');
 assert(run('+آب\n+آب → −خشکی\n؟خشکی')[0].state==='no','Persian');
 assert(run('+e\u0301\n?é')[0].state==='yes','Unicode');
 assert(run('+constructor'+'\n?constructor')[0].state==='yes','identifier');
 assert(run('+A\n+A\n?A')[0].yes.join()==='1','duplicate');
 for(const bad of ['A','+','?','+A & +B','+A -> B','<b>','+A -> +B -> +C','+A ->','A B','+A\u202e','+A & -> +B','+'+'A'.repeat(49),' '.repeat(513)])
   assert(inferStatements('+A\n'+bad).error===2,'invalid '+bad);
 assert(run('+X\n'.repeat(48))[0].state==='yes','trailing newline');
 assert(inferStatements('+X\n'.repeat(48)+'?X').error===49,'line cap');
 const chain=Array.from({length:46},(_,i)=>'+T'+i+' -> +T'+(i+1)).reverse();
 assert(run(chain.concat('+T0','?T46').join('\n'))[0].yes.length===47,'long chain');
 // Enumerate every combination of positive, negative, both and unknown across four inputs.
 const lits=['+A','-A','+B','-B','+C','-C','+D','-D'];
 for(let m=0;m<256;m++){
  const facts=lits.filter((_,i)=>m&(1<<i));
  const result=run(facts.concat('+A & -B -> +X','+X & +C -> +Y','-D -> -Y','?Y').join('\n'))[0];
  assert(!!result.yes===((m&25)===25)&&!!result.no===!!(m&128),'truth table '+m);
 }
 return true;
}"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    p = browser.new_page(viewport={'width':320,'height':750})
    p.set_default_timeout(4000)
    requests,errors=[],[]
    p.on('request',lambda r:requests.append(r.url))
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.fulfill(path=SITE,content_type='text/html; charset=utf-8')
            if r.request.url.split('#')[0]==URL else r.abort())
    p.goto(URL+'#en')
    assert p.evaluate(VERIFY)
    print('PASS 256 combinations and edge cases')
    p.click('#logicTitle')
    for lang in 'en fa ar de fr es nl'.split():
        p.select_option('#lang',lang)
        p.click('#logicExample')
        assert p.locator('#logicOutput [data-state=both]').count()==1
        assert '1, 2, 3, 4' in p.inner_text('#logicOutput')
        assert p.is_disabled('#logicExample')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),lang
        p.fill('#logicInput','+PRIVATE\n+PRIVATE -> +Y\n?Y')
        assert not p.inner_text('#logicOutput')
        p.click('#logicCheck')
        assert p.locator('#logicOutput [data-state=yes]').count()==1
        assert 'PRIVATE' not in p.input_value('#manual') and 'PRIVATE' not in p.url
        p.fill('#logicInput','+X\n<img src=x>')
        p.click('#logicCheck')
        assert p.inner_text('#logicOutput').endswith('2')
        p.click('#logicClear')
        assert not p.input_value('#logicInput') and not p.inner_text('#logicOutput')
        assert p.evaluate('localStorage.length+sessionStorage.length')==0
        print(lang,'passed')
    assert len(requests)==1 and not errors,(requests,errors)
    browser.close()
