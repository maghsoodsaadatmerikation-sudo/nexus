"""Offline checks for controlled English and Persian statement input."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

SITE=Path(__file__).resolve().parents[1]/"public/merikation-entry/start/index.html"
URL="https://merikation-ai.onrender.com/start/"
VERIFY=r"""() => {
 const assert=(ok,key)=>{if(!ok)throw Error(key)};
 const state=(text,mode)=>{
   const p=readSentences(text,mode);
   assert(!p.error,text);
   return inferStatements(p.encoded).results[0];
 };
 let n=0;
 for(const mode of ['fa','en']){
  const fa=mode==='fa';
  const sentence=(term,neg,cond=false)=>fa?
   term+' '+(cond?(neg?'نباشد':'باشد'):(neg?'نیست':'است')):
   term.replace(' ',neg?' is not ':' is ');
  const [a,b,c]=fa?['در باز','اتاق آماده','ورود مجاز']:['door open','room ready','entry allowed'];
  for(let m=0;m<64;m++){
   const facts=[a,b,c].flatMap(x=>[sentence(x,false),sentence(x,true)]).filter((_,i)=>m&(1<<i));
   for(let k=0;k<8;k++){
    const left=sentence(a,k&1,true),right=sentence(b,k&2,true),out=sentence(c,k&4);
    const rule=fa?'اگر '+left+' و '+right+'، '+out:'If '+left+' and '+right+', then '+out+'.';
    const query=fa?'آیا ورود مجاز است؟':'Is entry allowed?';
    const res=state(facts.concat(rule,query).join('\n'),mode);
    const fire=!!(m&(k&1?2:1))&&!!(m&(k&2?8:4));
    assert(!!res.yes===(!!(m&16)||(fire&&!(k&4))),rule);
    assert(!!res.no===(!!(m&32)||(fire&&!!(k&4))),rule);
    n++;
   }
  }
  const bad=fa?['آیا در باز است','در باز است؟','شاید باز است','در باز یا بسته است','اگر باران ببارد','+در','اگر در باز باشد، ورود مجاز است؟','در باز نباشد','در باز است. اتاق آماده است.']:
   ['Is the door open','The door is open?','The door is not not open','She is ready','Maybe room is open','Door is open or closed','If door is open then','+A','Door is open. Room is ready.','Is entry not allowed?'];
  for(const s of bad){
   assert(readSentences(sentence(a,false)+'\n\n'+s,mode).error===3,s);
  }
  assert(readSentences('x'.repeat(513),mode).error===1,'length');
  assert(readSentences((sentence(a,false)+'\n').repeat(49),mode).error===49,'count');
 }
 const en=state('The DOOR is open.\n\nIf door is open, entry is allowed.\nIf entry is allowed then room is ready.\nIs the room ready?','en');
 assert(en.yes.join()==='1,3,4','source lines');
 assert(state('كتاب آماده است.\nآیا کتاب آماده است؟','fa').state==='yes','normalization');
 assert(state('اگر در باز باشد آنگاه ورود مجاز است.\nورود مجاز است.\nآیا در باز است؟','fa').state==='unknown','reverse');
 assert(state('If door is open then room is ready.\nIf room is ready then door is open.\nIs door open?','en').state==='unknown','cycle');
 return n;
}"""

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium'))
    p=browser.new_page(viewport={'width':320,'height':750})
    p.set_default_timeout(4000)
    requests,errors=[],[]
    p.on('request',lambda r:requests.append(r.url))
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',lambda r:r.fulfill(path=SITE,content_type='text/html; charset=utf-8')
            if r.request.url.split('#')[0]==URL else r.abort())
    p.goto(URL+'#fa')
    assert p.evaluate(VERIFY)==1024
    print("1024 signed cases and boundary checks passed")
    p.click('#logicTitle')
    for lang in 'fa en ar de fr es nl'.split():
        p.select_option('#lang',lang)
        for mode in ('fa','en'):
            p.select_option('#logicMode',mode)
            p.click('#logicExample')
            assert p.locator('#logicOutput [data-state=both]').count()==1
            assert '1, 2, 3' in p.inner_text('#logicOutput')
            assert '5 · ?' in p.inner_text('#logicOutput pre')
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),lang
            original=p.input_value('#logicInput')
            p.select_option('#logicMode','symbols')
            assert p.input_value('#logicInput')==original and not p.inner_text('#logicOutput')
            p.select_option('#logicMode',mode)
            p.fill('#logicInput',original+'\n<img src=x>')
            p.click('#logicCheck')
            assert p.inner_text('#logicOutput').endswith('6')
            assert not p.locator('#logicOutput [data-state], #logicOutput pre').count()
            p.click('#logicClear')
        assert p.evaluate('localStorage.length+sessionStorage.length')==0
        print(lang,'passed')
    assert len(requests)==1 and not errors,(requests,errors)
    browser.close()
