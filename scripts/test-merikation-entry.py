import subprocess
from pathlib import Path
subprocess.run(["node","scripts/test-flip-point.cjs"],cwd=Path(__file__).resolve().parents[1],check=True)
from playwright.sync_api import sync_playwright, expect
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading,os
from urllib.parse import unquote
from xml.etree import ElementTree
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
assert {n.text for n in ElementTree.parse("sitemap.xml").findall('.//{*}loc')}=={'https://merikation-ai.onrender.com/'+part for part in ['start/','decision-matrix/']+[prefix+end for prefix in ('','fa/','ar/','de/','fr/','es/','nl/','zh-Hans/','hi/') for end in ('','examples/','replies/')]}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME'))
 # Run the crawlability regression in the same CI Chromium, without network access.
 import runpy
 crawl=runpy.run_path(os.path.join(os.path.dirname(__file__),'check-launch-paths.py'))
 crawl_page=b.new_page(java_script_enabled=False,service_workers='block',locale='en-US')
 crawl_page.route('**/*',crawl['serve'])
 crawl['check_crawlable'](crawl_page)
 crawl_page.close()
 hub=runpy.run_path(os.path.join(os.path.dirname(__file__),'check-task-hub.py'))
 hub['check_hub'](b)
 # Exercise the distributed reader in a fresh offline browser context.
 import json, zipfile
 with zipfile.ZipFile("start/MERIKATION-Offline.zip") as bundle:
  reader, = [name for name in bundle.namelist() if name.split('/')[-1]=='reader.html']
  assert bundle.read(reader)==open("start/reader.html","rb").read()
 ctx=b.new_context(service_workers='block')
 page=ctx.new_page()
 page.goto(url+'/start/reader.html')
 requests=[]
 ctx.on('request',lambda r:requests.append(r.url))
 ctx.set_offline(True)
 sample=page.evaluate("""async () => {
  const enc=new TextEncoder(),b64=a=>btoa(String.fromCharCode(...new Uint8Array(a)));
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const e={schema:'nexus.studio.v1',revision:7,iterations:310000,salt:b64(salt),iv:b64(iv)};
  const raw=await crypto.subtle.importKey('raw',enc.encode('synthetic-only'),'PBKDF2',false,['deriveKey']);
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:e.iterations,hash:'SHA-256'},raw,
   {name:'AES-GCM',length:256},false,['encrypt']);
  const data={schema:e.schema,projects:[{name:'باغ 271'},{name:'Second'}]};
  const additionalData=enc.encode([e.schema,e.iterations,e.revision,e.salt].join('|'));
  e.ciphertext=b64(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData},key,enc.encode(JSON.stringify(data))));
  return e
 }""")
 for envelope,password,ok in [(sample,'wrong',False),(dict(sample,revision=8),'synthetic-only',False),(sample,'synthetic-only',True)]:
  page.set_input_files('#file',{'name':'synthetic.json','mimeType':'application/json','buffer':json.dumps(envelope).encode()})
  page.fill('#pass',password)
  page.click('#read')
  expect(page.locator('#result')).to_contain_text('باغ 271' if ok else 'Check the file')
  out=page.text_content('#result')
  if ok:assert json.loads(out)['projects']==[{'name':'باغ 271'},{'name':'Second'}]
  else:assert 'Check the file' in out and '271' not in out
  assert not page.input_value('#pass')
  page.click('#clear')
  assert not page.text_content('#result') and not page.input_value('#file')
 assert not requests and page.evaluate('localStorage.length+sessionStorage.length')==0
 ctx.close()
 # Every page works from a direct link, with no tracking, storage or automatic chat traffic.
 from pathlib import Path
 origin='https://merikation-ai.onrender.com'
 langs='en fa ar de fr es nl zh-Hans hi'.split()
 roots={code:('/' if code=='en' else '/'+code+'/') for code in langs}
 titles=set()
 entry_copy=json.loads(Path('../../scripts/entry/copy.json').read_text())
 for code,route in roots.items():
  ctx=b.new_context(locale='en',viewport={'width':320,'height':720})
  ctx.grant_permissions(['clipboard-read','clipboard-write'])
  page=ctx.new_page()
  errors=[];sent=[]
  page.set_default_timeout(4000)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:sent.append(r.url))
  for sub,kind in [('', 'compare'),('examples/','examples')]:
   suffix=route+sub
   page.goto(url+suffix+'?utm_source=demo&lang=xx')
   assert page.get_attribute('#workReplies','href')==route+'replies/'
   assert page.get_attribute('#guidedTrial','href')=='/pilot/#'+code
   expect(page.locator('#guidedTrial')).to_have_text(entry_copy[code]['trial'])
   assert page.locator('html').get_attribute('lang')==code
   assert page.locator('html').get_attribute('dir')==('rtl' if code in ('fa','ar') else 'ltr')
   assert page.title() not in titles
   titles.add(page.title())
   assert page.locator('link[rel=canonical]').get_attribute('href')==origin+suffix
   assert page.locator('meta[property="og:url"]').get_attribute('content')==origin+suffix
   assert page.get_attribute('meta[property="og:title"]','content')==page.title()
   variants=page.locator('link[hreflang]').evaluate_all('els=>els.map(e=>[e.hreflang,e.href])')
   assert dict(variants)=={lang:origin+base+sub for lang,base in {**roots,'x-default':'/'}.items()}
   card='/cards/'+kind+'-'+code+'.jpg'
   assert page.get_attribute('meta[property="og:image"]','content')==origin+card
   assert page.get_attribute('meta[name="twitter:image"]','content')==origin+card
   assert page.evaluate('''async path=>{const img=new Image();img.src=path;await img.decode();
     return [img.naturalWidth,img.naturalHeight]}''',card)==[1200,630]
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(code,sub)
   assert page.evaluate('localStorage.length+sessionStorage.length')==0
   if not sub:
    assert page.title()==entry_copy[code]['seo']+' | MERIKATION AI'
    assert page.get_attribute('meta[name=description]','content')==entry_copy[code]['intro']
    assert page.get_attribute('meta[property="og:description"]','content')==entry_copy[code]['intro']
    expect(page.locator('h1')).to_have_text(entry_copy[code]['headline'])
    page.click('#guidedTrial')
    assert page.url==url+'/pilot/#'+code
    expect(page.locator('#lang')).to_have_value(code)
    page.go_back()
    expect(page.locator('#guidedTrial')).to_be_visible()
    assert page.get_attribute('#overview','href')=='/showcase/'
    expect(page.locator('#overview')).to_have_text(entry_copy[code]['overview'])
    expect(page.locator('p[data-text="intro"]')).to_have_text(entry_copy[code]['intro'])
    expect(page.locator('nav a[data-chat]')).to_have_text(entry_copy[code]['chat'])
    expect(page.locator('#notice')).to_have_text(entry_copy[code]['notice'])
    assert page.get_attribute('nav a[data-chat]','href')=='https://nexus-studio-merikation.onrender.com/#lang='+code
    assert page.locator('nav a').count()==2
    assert page.get_attribute('nav a[data-hub]','href')=='/start/#'+code+'&task=home'
    assert page.locator('nav a').first.get_attribute('data-chat') is not None
    assert page.locator('#tasks a').count()==4
    assert page.get_attribute('[data-launch=data]','href')=='https://nexus-studio-merikation.onrender.com/#lang='+code+'&tool=data-card'
    assert dict(page.locator('.languages a').evaluate_all("els=>els.map(e=>[e.hreflang,e.getAttribute('href')])"))=={lang:('/#en' if lang=='en' else path) for lang,path in roots.items()}
    for task,panel in [('compare','#comparison'),('write','#workReply'),('logic','#logicInput')]:
     page.goto(url+suffix)
     link=page.locator('[data-launch='+task+']')
     assert link.get_attribute('href')=='/start/#'+code+'&task='+task
     link.click()
     expect(page.locator(panel)).to_be_visible()
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(code,task)
    page.goto(url+suffix)

    page.click('nav a[data-hub]')
    expect(page.locator('#desk')).to_be_visible()
    assert page.url==url+'/start/#'+code+'&task=home'
    assert page.locator('#localList button').count()==4
    page.go_back()
    expect(page.locator('#demoPriority')).to_be_visible()
    assert page.get_attribute('#library','href')==route+'examples/'
    page.select_option('#demoPriority','0')
    target='/start/#'+code+'&priority=0'
    assert page.get_attribute('#demo a[data-local]','href')==target
    page.click('#demo a[data-local]')
    expect(page.locator('#priority')).to_have_value('0')
    assert page.url==url+'/start/#'+code
    assert '16' in page.inner_text('#result') and '15' in page.inner_text('#result')
    page.goto(url+'/')
    page.goto(url+'/start/#'+code+'&priority=0&unknown=2')
    assert page.input_value('#priority')=='-1'
   else:
    assert page.get_attribute('a[data-hub]','href')=='/start/#'+code+'&task=home'
    assert page.locator('#week li').count()==7
    assert page.locator('article').count()==3
    page.click('.pills a[href="#code"]')
    assert page.get_attribute('#code-studio','href')=='https://nexus-studio-merikation.onrender.com/#lang='+code+'&tool=code-card'
    page.click('#link-code')
    expect(page.locator('#state-code')).not_to_have_text('')
    assert page.evaluate('navigator.clipboard.readText()')==origin+suffix+'#code'
    with page.expect_download() as downloading:
     page.click('#code-project')
    output=downloading.value
    assert output.suggested_filename=='merikation-language-check.json'
    project=json.loads(Path(output.path()).read_text())
    assert project['format']=='merikation.code.v1' and len(json.loads(project['tests']))==12
    assert json.loads(project['expected'])['count']==2
    assert Path(output.path()).read_bytes()==Path('examples/merikation-language-check.json').read_bytes()
    output.delete()
    for part in ('week','reply'):
     assert page.get_attribute('#'+part+' a','href')==('https://nexus-studio-merikation.onrender.com/#lang='+code+('' if code in ('zh-Hans','hi') else '&example='+part))
     page.click('#copy-'+part)
     expect(page.locator('#state-'+part)).not_to_have_text('')
     text=page.evaluate('navigator.clipboard.readText()')
     assert page.inner_text('#'+part+' p') in text
     assert all(line in text for line in page.locator('#'+part+' li').all_inner_texts())
     assert 'https://' not in text and 'utm_' not in text
    page.click('#copy')
    expect(page.locator('#state')).not_to_have_text('')
    assert page.evaluate('navigator.clipboard.readText()')==origin+suffix
    assert page.evaluate('localStorage.length+sessionStorage.length')==0
    page.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
    page.click('#copy-reply')
    expect(page.locator('#state-reply')).to_have_text(page.inner_text('#reply p'))
    page.click('.pills a[href="#week"]')
    other='ar' if code=='en' else 'en'
    page.select_option('#language',other)
    page.wait_for_url(url+roots[other]+'examples/#week')
  assert not errors,errors
  assert all(s.startswith(url+'/') for s in sent),sent
  ctx.close()
 assert len(titles)==18
 static=b.new_page(java_script_enabled=False)
 static.goto(url+'/fa/examples/')
 assert static.locator('article li').count()==7
 expect(static.locator('#reply p')).to_be_visible()
 static.close()
 print('PASS: 18 localized pages, image sizes, calculator handoff, examples, no external traffic')
 # A local work reply must stay separate from the page link and other templates.
 import json as _json
 replies=_json.loads(Path('../../scripts/entry/replies.json').read_text())
 assert len({text for data in replies.values() for case in data['replies'] for text in case})==54
 for code,route in roots.items():
  ctx=b.new_context(locale='en',viewport={'width':320,'height':720})
  ctx.grant_permissions(['clipboard-read','clipboard-write'])
  page=ctx.new_page()
  page.set_default_timeout(4000)
  sent=[];errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:sent.append(r.url))
  slug=route+'replies/'
  page.goto(url+slug+'?utm_source=private#untrusted')
  assert page.locator('html').get_attribute('lang')==code
  assert page.get_attribute('link[rel=canonical]','href')==origin+slug
  assert page.get_attribute('meta[property="og:url"]','content')==origin+slug
  assert page.locator('link[hreflang]').count()==10
  assert page.title() not in titles
  titles.add(page.title())
  assert page.get_attribute('a[data-hub]','href')=='/start/#'+code+'&task=home'
  expect(page.locator('#builder')).to_be_visible()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),code
  ctx.set_offline(True)
  for n,target in enumerate(langs):
   page.select_option('#target',target)
   page.select_option('#purpose',str(n%3))
   page.select_option('#tone',str(n%2))
   assert page.input_value('#reply')==replies[target]['replies'][n%3][n%2]
   assert page.get_attribute('#reply','lang')==target
   assert page.get_attribute('#reply','dir')==('rtl' if target in ('fa','ar') else 'ltr')
  page.select_option('#target','nl')
  page.select_option('#purpose','0')
  page.select_option('#tone','0')
  page.fill('#reply','private 1729')
  page.click('#copyText')
  expect(page.locator('#message')).not_to_have_text('')
  assert page.evaluate('navigator.clipboard.readText()')=='private 1729'
  page.click('#link')
  expect(page.locator('#message')).to_have_text(page.get_attribute('#link','data-done'))
  assert page.evaluate('navigator.clipboard.readText()')==origin+slug
  page.select_option('#tone','1')
  assert 'private' not in page.input_value('#reply')
  page.select_option('#tone','0')
  assert page.input_value('#reply')=='private 1729'
  page.click('#restore')
  assert page.input_value('#reply')==replies['nl']['replies'][0][0]
  page.evaluate("Object.defineProperty(navigator,'clipboard',{value:undefined})")
  page.click('#copyText')
  expect(page.locator('#message')).to_have_text(page.get_attribute('#copyText','data-manual'))
  assert page.evaluate('localStorage.length+sessionStorage.length')==0
  ctx.set_offline(False)
  other='ar' if code=='en' else 'en'
  page.select_option('#language',other)
  page.wait_for_url(url+roots[other]+'replies/')
  assert page.input_value('#target')==other
  assert all(s.startswith(url+'/') and '1729' not in s for s in sent),sent
  assert not errors,errors
  ctx.close()
 assert len(titles)==27
 static=b.new_page(java_script_enabled=False)
 static.goto(url+'/fa/replies/')
 assert static.locator('details').count()==3
 static.locator('summary').first.click()
 assert replies['fa']['replies'][0][0] in static.inner_text('details:first-of-type')
 static.close()
 print('PASS: reply languages, clean links, offline edits, clipboard fallback and static access')
 # A challenge URL never contains the answer. Save only after a deliberate opt-in.
 for code,route in roots.items():
  page=b.new_page(locale='en',viewport={'width':320,'height':700})
  page.context.grant_permissions(['clipboard-read','clipboard-write'])
  sent=[]
  page.on('request',lambda r:sent.append(r.url))
  page.goto(url+route+'?utm_source=private#challenge')
  expect(page.locator('#challenge table')).to_be_visible()
  assert not page.inner_text('#answer')
  for i in [1,2,0]:
   page.click('[data-choice="'+str(i)+'"]')
   expect(page.locator('#demoPriority')).to_have_value(str(i))
   expect(page.locator('#answer')).not_to_have_text('')
   assert page.get_attribute('#demo a[data-local]','href')=='/start/#'+code+'&priority='+str(i)
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.click('#copyChallenge')
  expect(page.locator('#quizState')).not_to_have_text('')
  assert page.evaluate('navigator.clipboard.readText()')==origin+route+'#challenge'
  assert page.evaluate('localStorage.length+sessionStorage.length')==0
  page.goto(url+route+'examples/?utm_source=private#week')
  tasks=page.locator('#week li input')
  tasks.first.check()
  assert page.get_attribute('#meter','value')=='1'
  assert page.evaluate('localStorage.length+sessionStorage.length')==0
  page.reload()
  expect(tasks.first).not_to_be_checked()
  page.check('#rememberDays')
  tasks.nth(1).check()
  tasks.last.check()
  assert page.evaluate('Object.values(localStorage)')==['0100001']
  page.reload()
  expect(tasks.nth(1)).to_be_checked()
  assert page.get_attribute('#meter','value')=='2'
  for section in ['week','reply','code']:
   page.click('#link-'+section)
   expect(page.locator('#state-'+section)).not_to_have_text('')
   assert page.evaluate('navigator.clipboard.readText()')==origin+route+'examples/#'+section
  lang2='ar' if code=='en' else 'en'
  page.select_option('#language',lang2)
  page.wait_for_url(url+roots[lang2]+'examples/#week')
  expect(tasks.last).to_be_checked()
  page.uncheck('#rememberDays')
  assert page.evaluate('localStorage.length+sessionStorage.length')==0
  page.reload()
  assert page.get_attribute('#meter','value')=='0'
  assert all(s.startswith(url+'/') for s in sent)
  page.context.close()
 blocked=b.new_page()
 blocked.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('disabled')}})")
 blocked.goto(url+'/examples/#week')
 blocked.click('#rememberDays')
 expect(blocked.locator('#rememberDays')).not_to_be_checked()
 expect(blocked.locator('#storageStatus')).not_to_have_text('')
 blocked.locator('#week li input').first.check()
 assert blocked.get_attribute('#meter','value')=='1'
 blocked.context.close()
 print('PASS: localized clean challenges, section links, optional weekly progress, deletion and unavailable storage')
 # Campaign tags must not override language or travel to the chat or clipboard.
 for code in 'fa ar de es fr nl en zh-Hans hi'.split():
  visitor=b.new_page(locale=code,viewport={'width':320,'height':720})
  visitor.context.grant_permissions(['clipboard-read','clipboard-write'])
  visitor.add_init_script("Object.defineProperty(navigator,'share',{value:async data=>{window.shared=data}})")
  visitor.goto(url+'/?utm_source=sample&fbclid=demo&lang=xx')
  assert visitor.locator('html').get_attribute('lang')==code,code
  assert visitor.title()==entry_copy[code]['seo']+' | MERIKATION AI'
  assert visitor.get_attribute('#guidedTrial','href')=='/pilot/#'+code
  expect(visitor.locator('#guidedTrial')).to_have_text(entry_copy[code]['trial'])
  expect(visitor.locator('#overview')).to_have_text(entry_copy[code]['overview'])
  expect(visitor.locator('nav a[data-chat]')).to_have_text(entry_copy[code]['chat'])
  assert visitor.get_attribute('nav a[data-hub]','href')=='/start/#'+code+'&task=home'
  for task in ('compare','write','logic'):
   assert visitor.get_attribute('[data-launch='+task+']','href')=='/start/#'+code+'&task='+task
  assert visitor.get_attribute('[data-launch=data]','href')=='https://nexus-studio-merikation.onrender.com/#lang='+code+'&tool=data-card'
  expect(visitor.locator('#notice')).to_have_text(entry_copy[code]['notice'])
  assert visitor.locator('html').get_attribute('dir')==('rtl' if code in ('fa','ar') else 'ltr')
  assert visitor.evaluate('document.documentElement.scrollWidth<=innerWidth'),code
  for i,kind in enumerate(['course','reply','week']):
   assert visitor.locator('#examples a[data-chat]').nth(i).get_attribute('href')==((roots[code]+('#demo' if kind=='course' else 'examples/#'+kind)) if code in ('zh-Hans','hi') else 'https://nexus-studio-merikation.onrender.com/#lang='+code+'&example='+kind)
  assert visitor.get_attribute('#workReplies','href')==roots[code]+'replies/'
  visitor.click('#copy')
  expect(visitor.locator('#state')).not_to_have_text('')
  assert visitor.evaluate('navigator.clipboard.readText()')=='https://merikation-ai.onrender.com/'+('#en' if code=='en' else code+'/')
  visitor.click('#share')
  assert visitor.evaluate('window.shared')=={'title':visitor.title(),'url':'https://merikation-ai.onrender.com/'+('#en' if code=='en' else code+'/')}
  assert visitor.get_attribute('meta[name=description]','content')==entry_copy[code]['intro']
  assert visitor.get_attribute('meta[property="og:title"]','content')==visitor.title()
  assert visitor.get_attribute('meta[property="og:url"]','content')==origin+roots[code]
  assert visitor.get_attribute('meta[property="og:locale"]','content').startswith(('zh' if code=='zh-Hans' else code)+'_')
  for tag in ['meta[property="og:image"]','meta[name="twitter:image"]']:
   assert visitor.get_attribute(tag,'content')==origin+'/cards/compare-'+code+'.jpg'
  visitor.click('#challenge summary')
  visitor.click('[data-choice="1"]')
  visitor.click('#share')
  assert visitor.evaluate('window.shared.url')==origin+roots[code]+'#challenge'
  other='de' if code!='de' else 'fa'
  visitor.select_option('#language',other)
  visitor.wait_for_url(url+roots[other]+'#challenge')
  expect(visitor.locator('#challenge table')).to_be_visible()
  assert not visitor.inner_text('#answer')
  visitor.goto(url+roots[other])
  visitor.evaluate("document.getElementById('challenge').open=false")
  visitor.goto(url+roots[other]+'#challenge')
  expect(visitor.locator('#challenge table')).to_be_visible()
  visitor.goto(url+roots[code]+'examples/?tracking=private#week')
  visitor.click('#share')
  assert visitor.evaluate('window.shared.url')==origin+roots[code]+'examples/#week'
  visitor.goto(url+'/index.html?utm_medium=social')
  assert visitor.locator('html').get_attribute('lang')==code
  if code!='en':
   visitor.click('#challenge summary')
   visitor.select_option('#language','en')
   expect(visitor.locator('html')).to_have_attribute('lang','en')
   expect(visitor.locator('#challenge table')).to_be_visible()
  visitor.goto(url+'/?utm_source=sample#en')
  assert visitor.locator('html').get_attribute('lang')=='en'
  visitor.context.close()
 for width in [360,1280]:
  context=b.new_context(viewport={'width':width,'height':800})
  p=context.new_page()
  errors=[];requests=[]
  p.set_default_timeout(4000)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.context.grant_permissions(['clipboard-read','clipboard-write'])
  p.goto(url+'/')
  assert p.locator('head meta[name="google-site-verification"]').count()==1
  assert p.locator('header img').evaluate('e=>e.naturalWidth')==512
  for code in 'en fa ar de fr es nl zh-Hans hi'.split():
   route='/' if code=='en' else '/'+code+'/'
   p.select_option('header select',code)
   expect(p.locator('html')).to_have_attribute('lang',code)
   assert p.locator('nav a[data-chat]').get_attribute('href')=='https://nexus-studio-merikation.onrender.com/#lang='+code
   assert p.locator('nav a[data-hub]').get_attribute('href')=='/start/#'+code+'&task=home'
   assert p.locator('link[rel="canonical"]').get_attribute('href')=='https://merikation-ai.onrender.com'+route
   p.locator('#demo details:not(#challenge) summary').click()
   for value,totals in [('-1',[12,11]),('0',[16,15]),('1',[17,14]),('2',[16,14])]:
    p.select_option('#demoPriority',value)
    import re
    assert list(map(int,re.findall(r'\d+',p.inner_text('#demoResult'))))==totals
   p.locator('#demo details:not(#challenge) summary').click()
   assert p.locator('link[hreflang]').count()==10
   assert p.locator('meta[property="og:image"]').get_attribute('content')=='https://merikation-ai.onrender.com/cards/compare-'+code+'.jpg'
   assert 'MERIKATION AI' in p.title()
   assert p.locator('meta[property="og:title"]').get_attribute('content')==p.title()
   assert p.locator('meta[name="description"]').get_attribute('content')==p.inner_text('main>p')
   assert json.loads(p.locator('script[type="application/ld+json"]').text_content())['name']=='MERIKATION AI'
   assert p.locator('#examples a[data-chat]').count()==3
   for idx,kind in enumerate(('course','reply','week')):
    link=p.locator('#examples a[data-chat]').nth(idx)
    assert link.get_attribute('href')==((roots[code]+('#demo' if kind=='course' else 'examples/#'+kind)) if code in ('zh-Hans','hi') else 'https://nexus-studio-merikation.onrender.com/#lang='+code+'&example='+kind)
    assert link.bounding_box()['height']>=44
   p.locator('summary').first.click()
   expect(p.locator('#challenge table')).to_be_visible()
   p.click('#challenge summary')
   expect(p.locator('#challenge table')).to_be_hidden()
   p.locator('summary').last.click()
   p.click('#copy')
   expect(p.locator('#state')).not_to_have_text('')
   assert p.evaluate('navigator.clipboard.readText()')=='https://merikation-ai.onrender.com'+route+('#en' if code=='en' else '')
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),code
   assert not errors,errors
  p.select_option('header select','en')
  p.wait_for_url(url+'/#en')
  fa=b.new_page(locale='fa-IR')
  fa.goto(url+'/')
  assert fa.locator('html').get_attribute('dir')=='rtl'
  assert fa.locator('nav a[data-chat]').get_attribute('href')=='https://nexus-studio-merikation.onrender.com/#lang=fa'
  assert fa.locator('nav a[data-hub]').get_attribute('href')=='/start/#fa&task=home'
  assert fa.locator('footer a').first.get_attribute('href')=='/review/#fa'
  assert fa.locator('#examples a[data-chat]').first.get_attribute('href').endswith('#lang=fa&example=course')
  assert fa.inner_text('#sampleLabel')=='با یک نمونه شروع کن'
  fa.select_option('header select','en')
  expect(fa.locator('html')).to_have_attribute('lang','en')
  assert fa.locator('nav a[data-hub]').get_attribute('href')=='/start/#en&task=home'
  fa.close()
  p.goto(url+'/start/#fa')
  p.select_option('#priority','0')
  p.locator('#grid input').first.fill('Private decision')
  p.select_option('#lang','de')
  assert p.url==url+'/start/#de'
  p.evaluate("location.hash='ar'")
  expect(p.locator('html')).to_have_attribute('lang','ar')
  assert p.input_value('#priority')=='0'
  assert p.locator('#grid input').first.input_value()=='Private decision'
  assert p.locator('html').get_attribute('dir')=='rtl'
  p.reload()
  assert p.input_value('#lang')=='ar'
  assert p.locator('#grid input').first.input_value()==''
  p.goto(url+'/')
  p.on('request',lambda r:requests.append(r.url))
  for path in ['/start/','/review/']:
   p.goto(url+path);requests.clear()
   if path=='/start/':
    p.locator('details summary').last.click()
    p.locator('#extractTitle').click()
    p.click('#briefTitle');p.click('#keepTitle')
   for code in 'en fa ar de fr es nl zh-Hans hi'.split():
    p.select_option('#lang',code)
    if path=='/start/':
     assert p.url==url+'/start/#'+code
     expected_title = 'Compare choices and use free local tools | MERIKATION AI' if code == 'en' else 'MERIKATION AI · '+p.inner_text('#title')
     assert p.title()==expected_title
     if code == 'en':
      assert p.get_attribute('meta[property="og:title"]','content')==expected_title
     assert p.get_attribute('#home','href')==('/#en' if code=='en' else '/'+code+'/')
     assert p.get_attribute('#chat','href')=='https://nexus-studio-merikation.onrender.com/#lang='+code
     assert p.get_attribute('#review','href')=='../review/#'+code
     p.click('#reset')
     assert '12' in p.inner_text('#result') and '11' in p.inner_text('#result')
     assert '→' in p.inner_text('#swing')
     def digits(value):
      import unicodedata
      return ''.join(str(unicodedata.decimal(c)) if c.isdecimal() else c for c in value)
     assert '3 → 5' in digits(p.inner_text('#scenario'))
     p.locator('#grid select').first.select_option('4')
     p.locator('#grid select').nth(3).select_option('4')
     assert '→' in p.inner_text('#swing')
     p.click('#reset')
     p.select_option('#priority','0')
     assert '16' in p.inner_text('#result')
     p.locator('#grid input').first.fill('TEST-271')
     assert '3 → 4' in digits(p.inner_text('#scenario'))
     p.click('#copyBrief')
     expect(p.locator('#copyState')).not_to_have_text('')
     copied=p.evaluate('navigator.clipboard.readText()')
     assert 'TEST-271' in copied and '3 → 4' in digits(copied) and '16' in digits(copied) and p.text_content('#scenario') in copied
     for i in range(6):
      p.locator('#grid select').nth(i).select_option('3')
     assert '3 → 4' in digits(p.inner_text('#scenario'))
     p.click('#jumpFlip')
     assert p.inner_text('#flipLead0')=='✓' and p.text_content('#flipChanges') in p.text_content('#scenario')
     for i in range(6):
      p.locator('#grid select').nth(i).select_option('1' if i%2 else '5')
     p.click('#jumpFlip')
     assert p.text_content('#flipChanges').count('→')==3
     assert p.text_content('#flipChanges') in p.text_content('#scenario')
     p.click('#reset')
     assert 'TEST-271' not in p.input_value('#manual')
     p.locator('#grid input').first.fill('TEST-271')
     p.fill('#draft','TEST-271\nplain\n۱۴\n٣\n<script>4</script>')
     assert p.text_content('#found')=='TEST-271\n۱۴\n٣\n<script>4</script>'
     p.select_option('#priority','2')
     p.click('#saveScores')
     assert p.evaluate("localStorage.getItem('merikation.compare.scores.v1')")=='5335343'
     p.click('#reset');p.click('#restoreScores')
     assert p.input_value('#priority')=='2'
     assert p.locator('#grid input').first.input_value()==''
     assert p.locator('#grid input').first.get_attribute('placeholder')=='A'
     assert p.input_value('#draft').startswith('TEST-271')
     p.click('#deleteScores')
     assert p.is_hidden('#restoreScores')
     assert p.input_value('#task')=='skip'
     assert p.locator('#task option').count()==4
     p.click('#yes')
     assert unquote(p.get_attribute('#mail','href')).endswith('MERIKATION / start-v2 / '+code+' / skip / useful / skip')
     p.select_option('#task','repeat')
     assert p.is_hidden('#mail') and p.is_hidden('#copyRating')
     p.click('#yes')
     p.click('#copyRating')
     assert p.evaluate('navigator.clipboard.readText()')=='MERIKATION / start-v2 / '+code+' / repeat / useful / skip'
     assert 'TEST-271' not in p.get_attribute('#mail','href')
     p.select_option('#task','stuck')
     assert p.evaluate('localStorage.length')==0
     p.check('#remember');p.click('#no')
     assert unquote(p.get_attribute('#mail','href')).endswith('stuck / unhelpful / day0')
     assert p.evaluate('localStorage.length')==1
     p.uncheck('#remember')
     assert p.evaluate('localStorage.length')==0 and p.is_hidden('#mail')
     p.click('#clear');assert not p.text_content('#found')
    else:
     assert p.is_hidden('#mail')
     assert p.locator('html').get_attribute('lang')==code
     assert p.locator('html').get_attribute('dir')==('rtl' if code in ('fa','ar') else 'ltr')
     assert p.locator('#tools').get_attribute('href').endswith('/start/#'+code)
     assert p.get_attribute('#localPilot','href')=='/pilot/#'+code
     assert p.locator('#cases select').first.input_value()=='skip'
     assert p.locator('#audit select').count()==1
     assert p.locator('#audit option').count()==3
     assert p.locator('#cases option').count()==8
     assert p.evaluate("Array.from(document.querySelectorAll('[data-i],option')).every(n=>n.textContent.trim().length>0)")
     p.locator('summary').click()
     assert 'TEST-271' in p.inner_text('details')
     assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
     p.locator('summary').click()
     p.locator('#cases button').first.click()
     assert p.evaluate('navigator.clipboard.readText()')==p.locator('blockquote').first.text_content()
     p.locator('#cases select').first.select_option('unavailable')
     assert unquote(p.get_attribute('#mail','href')).endswith(code+' / unavailable / skip / skip')
     assert 'TEST-271' not in p.get_attribute('#mail','href')
     p.locator('#cases select').first.select_option('pass')
     p.locator('#audit select').select_option('fail')
     assert unquote(p.get_attribute('#mail','href')).endswith(code+' / pass / skip / fail')
     assert p.locator('#cases a').count()==2
     for link in p.locator('#cases a').all():
      assert link.get_attribute('href')=='https://nexus-studio-merikation.onrender.com/#lang='+code
      assert link.get_attribute('rel')=='noopener'
     p.click('#copyReport')
     assert p.evaluate('navigator.clipboard.readText()')==p.text_content('#report')
     assert p.evaluate('sessionStorage.length')==0
     assert '2 / 3' in p.inner_text('#progress')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(path,code,width)
    assert not errors and not requests,(errors,requests)
   print(width,path,'PASS')
  p.select_option('#lang','fa')
  assert p.text_content('#report').endswith('fa / pass / skip / fail')
  p.click('#clear');assert p.is_hidden('#mail')
  p.select_option('#lang','en')
  assert p.text_content('#report').endswith('en / pass / skip / fail')
  p.check('#keep')
  assert 'TEST-271' not in p.evaluate('JSON.stringify(sessionStorage)')
  p.reload()
  assert p.text_content('#report').endswith('en / pass / skip / fail')
  p.select_option('#lang','fa');assert p.is_hidden('#mail')
  p.select_option('#lang','de');assert p.is_visible('#mail')
  p.uncheck('#keep');assert p.evaluate('sessionStorage.length')==0
  p.reload();assert p.is_hidden('#mail')
  p.evaluate("sessionStorage.setItem('merikation.review.tab.v1','bad')")
  p.reload();assert p.is_hidden('#mail') and p.evaluate('sessionStorage.length')==0
  p.goto(url+'/start/');p.locator('details summary').last.click();p.check('#remember')
  p.evaluate("localStorage.setItem('merikation.start.optin.day.v1',String(Math.floor(Date.now()/86400000)-7))")
  p.reload();p.locator('details summary').last.click();p.click('#yes');assert p.inner_text('#report').endswith('day7')
  other=p.context.new_page()
  other.goto(url+'/start/')
  other.locator('details summary').last.click()
  other.uncheck('#remember')
  expect(p.locator('#remember')).not_to_be_checked()
  expect(p.locator('#mail')).to_be_hidden()
  assert not p.text_content('#report') and not p.get_attribute('#mail','href')
  other.close()
  p.select_option('#task','repeat');p.click('#yes');p.click('#reset')
  assert p.is_hidden('#mail') and p.input_value('#task')=='skip'
  p.reload();assert p.evaluate('localStorage.length')==0
  p.click('#keepTitle')
  p.select_option('#priority','1')
  p.locator('#grid select').first.select_option('2')
  p.click('#saveScores')
  p.reload();p.click('#keepTitle')
  assert p.input_value('#priority')=='-1'
  p.click('#restoreScores')
  assert p.input_value('#priority')=='1' and p.locator('#grid select').first.input_value()=='2'
  p.click('#criteriaTitle')
  p.locator('#criteriaFields input').nth(1).fill('Private criterion 271')
  p.click('#saveScores')
  assert p.evaluate("localStorage.getItem('merikation.compare.scores.v1')")=='23353422'
  p.click('#reset')
  p.click('#restoreScores')
  assert p.is_visible('#criteriaFields') and 'Private criterion' not in p.input_value('#manual')
  assert '2' in p.locator('#criteriaFields input').nth(1).get_attribute('placeholder')
  p.evaluate("localStorage.setItem('merikation.compare.scores.v1','9999999')")
  p.reload();p.click('#keepTitle')
  assert p.is_hidden('#restoreScores')
  p.click('#deleteScores')
  assert p.evaluate('localStorage.length')==0
  p.goto(url+'/')
  p.goto(url+'/start/#fa')
  assert p.is_hidden('#rateComparison')
  p.select_option('#priority','0')
  p.click('#rateComparison')
  assert p.is_visible('#task')
  p.click('#yes')
  assert p.get_attribute('#mail','href')
  p.select_option('#priority','1')
  assert not p.text_content('#report') and not p.get_attribute('#mail','href')
  p.goto(url+'/review/?utm_campaign=sample#fa')
  p.locator('#cases select').first.select_option('pass')
  p.click('#reviewLink')
  expect(p.locator('#linkState')).not_to_have_text('')
  assert p.evaluate('navigator.clipboard.readText()')=='https://merikation-ai.onrender.com/review/#fa'
  assert p.text_content('#report').endswith('fa / pass / skip / skip')
  context.close()
  blocked=b.new_page()
  blocked.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}})")
  blocked.goto(url+'/start/')
  blocked.click('#keepTitle')
  assert blocked.is_disabled('#saveScores')
  blocked.select_option('#priority','0')
  assert '16' in blocked.inner_text('#result')
  blocked.add_init_script("Object.defineProperty(window,'sessionStorage',{get(){throw new Error('blocked')}})")
  blocked.goto(url+'/review/#fa')
  assert blocked.is_disabled('#keep')
  blocked.locator('#cases select').first.select_option('pass')
  assert blocked.is_visible('#mail')
  blocked.close()
 # Search-facing guide: useful without JS, reachable from the English home, and connected to the existing calculator.
 for width in (320,390,1280):
  c=b.new_context(viewport={'width':width,'height':800},service_workers='block',locale='en-US')
  p=c.new_page();sent=[];errors=[]
  p.on('request',lambda r:sent.append(r.url))
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url+'/')
  expect(p.locator('#matrixGuide')).to_be_visible()
  assert p.get_attribute('#matrixGuide','href')=='/decision-matrix/'
  p.click('#matrixGuide')
  assert p.url==url+'/decision-matrix/'
  expect(p.locator('h1')).to_have_text('Free decision matrix for two options')
  assert p.get_attribute('link[rel=canonical]','href')==origin+'/decision-matrix/'
  assert p.get_attribute('meta[property="og:url"]','content')==origin+'/decision-matrix/'
  assert p.locator('script,form,meta[name=robots][content*="noindex" i]').count()==0
  assert p.locator('#example-scores tbody td').all_inner_texts()==['5','3','3','5','3','4','11','12']
  assert '16' in p.inner_text('#weighted-result') and '15' in p.inner_text('#weighted-result')
  assert p.get_attribute('#guided-comparison','href')=='/pilot/#en&task=compare'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  assert p.evaluate('localStorage.length+sessionStorage.length')==0
  assert not errors and all(r.startswith(url+'/') for r in sent),(errors,sent)
  p.click('#open-calculator')
  expect(p.locator('#comparison')).to_be_visible()
  p.select_option('#priority','0')
  assert '16' in p.inner_text('#result') and '15' in p.inner_text('#result')
  c.close()
 print('PASS: decision-matrix guide, canonical, worked totals, mobile layout and actual calculator handoff')
 # Replay the supplied rules. Missing support must not become negation.
 audit=b.new_page(viewport={'width':320,'height':750})
 audit.goto(url+'/start/#en&task=logic')
 for locale in 'en fa ar fr de es nl hi zh-Hans'.split():
  audit.select_option('#lang',locale)
  audit.select_option('#logicMode','symbols')
  def check_rules(raw):
   audit.fill('#logicInput',raw)
   assert audit.text_content('#logicOutput')==''
   audit.click('#logicCheck')
   return audit.locator('#logicOutput [data-state]').first
  row=check_rules('+A\n-A\n+A -> +B\n+B -> +C\n?C')
  assert row.get_attribute('data-state')=='dependent' and row.locator('.dependent').count()==1
  row.locator('summary').click()
  assert '1, 3, 4' in row.locator('details').inner_text()
  assert audit.evaluate('document.documentElement.scrollWidth<=innerWidth')
  row=check_rules('+A\n-A\n+A -> +B\n+D\n+D -> +B\n+B -> +C\n?C')
  assert row.get_attribute('data-state')=='yes' and '4, 5, 6' in row.inner_text()
  assert row.locator('details bdi').text_content()=='6'
  row=check_rules('+A\n+A\n+A -> -B\n?B')
  assert row.get_attribute('data-state')=='no' and row.locator('details bdi').text_content()=='3'
  row=check_rules('+A -> +B\n+B -> +A\n?B')
  assert row.get_attribute('data-state')=='unknown' and '+A' in row.locator('details').text_content()
  row=check_rules('+A\n+A & -B -> +C\n?C')
  assert row.get_attribute('data-state')=='unknown' and '-B' in row.locator('details').text_content()
  row=check_rules('+A\n-A\n?A')
  assert row.get_attribute('data-state')=='both' and row.locator('details small').count()==2
  audit.click('#logicClear')
  audit.select_option('#logicMode','fa' if locale=='fa' else 'en')
  audit.click('#logicExample')
  assert audit.locator('#logicOutput [data-state=both] details').count()==1
  audit.click('#logicClear')
 assert audit.evaluate('localStorage.length+sessionStorage.length')==0
 audit.close()
 # Flip Point is a projection. Locks never mutate or persist scores.
 fp=b.new_page(viewport={'width':320,'height':750})
 fp.goto(url+'/start/#en&task=compare')
 for language in 'en fa ar fr de es nl hi zh-Hans'.split():
  fp.select_option('#lang',language)
  fp.click('#reset')
  assert fp.is_visible('#flip') and fp.get_attribute('#progressFlip','max')=='2'
  assert fp.is_hidden('#flipCheck')
  fp.click('#addThird')
  assert fp.is_visible('#ranking') and fp.is_hidden('#pairPreview') and fp.is_hidden('#keep')
  positions=fp.locator('#standings strong')
  def totals():
   return [int(title.split(' · ')[-1]) for title in positions.all_inner_texts()]
  assert totals()==[12,11,9]
  fp.locator('#additional input').first.fill('گزینه 271 <b>test</b>')
  for el in fp.locator('#additional select').all():el.select_option('4')
  assert totals()==[12,12,11]
  assert positions.nth(0).inner_text().split('.')[0]==positions.nth(1).inner_text().split('.')[0]
  assert 'گزینه 271' in fp.input_value('#manual') and fp.locator('#standings b').count()==0
  fp.select_option('#priority','0')
  assert totals()==[16,16,15]
  for el in fp.locator('#fixed input').all():el.check()
  assert '→' not in fp.input_value('#manual')
  fp.click('#clearLocks')
  assert '→' in fp.input_value('#manual')
  fp.click('#addMore');fp.click('#addMore')
  assert positions.count()==5 and fp.is_hidden('#addMore')
  assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  fp.locator('#additional button').first.click()
  assert positions.count()==4 and 'گزینه 271' not in fp.input_value('#manual')
  for _ in range(2):fp.locator('#additional button').last.click()
  assert fp.is_visible('#pairPreview') and fp.is_hidden('#ranking') and fp.is_visible('#keepTitle')
  assert fp.input_value('#priority')=='0' and fp.locator('#grid select').first.input_value()=='5'
  fp.click('#addThird');fp.click('#reset')
  assert fp.locator('#additional input').count()==0 and fp.is_visible('#addThird')
  fp.click('#builderTitle')
  line=fp.locator('#decisionLine')
  example=line.get_attribute('placeholder')
  keywords={'en':['Job','University','Apartment','Laptop'],'fa':['دورکاری','دانشگاه','خانه','لپ‌تاپ'],'ar':['وظيفة','جامعة','شقة','هاتف'],'de':['Büro','Uni','Wohnung','Handy'],'fr':['Bureau','École','Maison','Téléphone'],'es':['Empleo','Curso','Piso','Móvil'],'nl':['Baan','Studie','Woning','Telefoon'],'hi':['काम','पढ़ाई','मकान','फोन'],'zh-Hans':['办公','大学','公寓','手机']}[language]
  ideas=fp.locator('#ideaList button')
  topics=set()
  for word in keywords:
   line.fill(word+' vs B')
   assert fp.is_visible('#ideas') and ideas.count()==3
   topics.add(fp.inner_text('#ideasLabel'))
   assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert len(topics)==4
  line.fill(keywords[0]+' vs '+keywords[1])
  assert fp.is_hidden('#ideas')
  line.fill('A vs B')
  assert fp.is_hidden('#ideas')
  question=keywords[0]+' vs B'
  line.fill(question)
  first=ideas.first.inner_text()
  line.fill(question+'? '+first)
  assert ideas.count()==2 and first not in ideas.all_inner_texts()
  line.fill(question+'? X, Y, Z')
  assert fp.is_hidden('#ideas')
  line.fill(question+'? X, Y')
  suggestion=ideas.first.inner_text()
  ideas.first.click()
  assert ideas.last.is_disabled() and suggestion in fp.inner_text('#builderPreview')
  assert fp.locator('#criteriaFields input').last.input_value()==''
  ideas.first.click()
  assert ideas.last.is_enabled() and suggestion not in fp.inner_text('#builderPreview')
  ideas.last.click()
  line.fill('A vs B')
  assert ideas.count()==0 and fp.is_hidden('#ideas')
  line.fill(question+'? X, Y')
  ideas.first.click()
  fp.click('#buildDecision')
  assert [el.input_value() for el in fp.locator('#criteriaFields input').all()]==['X','Y',suggestion]
  assert suggestion in fp.input_value('#manual')
  assert all(el.input_value()=='3' for el in fp.locator('#grid select').all())
  fp.click('#reset')
  fp.click('#builderTitle')
  fp.select_option('#priority','1')
  fp.locator('#fixed input').first.check()
  for invalid in ['A vs A','A vs B vs C','A vs B? a,b,c,d','A vs B? a,a','x'*41+' vs B','B vs C? '+('x'*37)]:
   line.fill(invalid)
   assert fp.is_disabled('#buildDecision')
  natural={'en':'I’m torn between A and B','fa':'بین A و B موندم','ar':'قارن بين A و B','fr':'J’hésite entre A et B','de':'Ich schwanke zwischen A und B','es':'Estoy entre A y B','nl':'Ik twijfel tussen A en B','hi':'A और B की तुलना करें','zh-Hans':'比较A和B'}
  line.fill(natural[language]+'\nX, Y, Z')
  assert fp.is_enabled('#buildDecision')
  assert fp.text_content('#builderPreview').replace('\u2068','').replace('\u2069','')=='A ↔ B\nX · Y · Z'
  line.fill('A vs B vs C')
  option_error=fp.text_content('#builderPreview')
  line.fill('A vs B? X,Y,Z,W')
  assert option_error!=fp.text_content('#builderPreview') and fp.is_disabled('#buildDecision')
  if language=='fa':
   for phrase in ['تهران یا شیراز کدوم بهتره؟ هزینه و آرامش برام مهمه','بین تهران و شیراز موندم. برام هزینه و آرامش مهمه','تهران يا شيراز؟ هزینه و آرامش؟']:
    line.fill(phrase)
    answer=fp.text_content('#builderPreview').replace('\u2068','').replace('\u2069','')
    assert answer.startswith('تهران ↔ شیراز\nهزینه · آرامش · '),answer
   line.fill('بین تهران و شیراز و تبریز موندم')
   assert fp.is_disabled('#buildDecision')
  line.fill('<b>271</b> vs B? Cost,Time')
  assert fp.is_enabled('#buildDecision') and fp.locator('#builderPreview b').count()==0
  assert fp.input_value('#priority')=='1' and fp.locator('#fixed input').first.is_checked()
  line.fill(example)
  assert fp.is_enabled('#buildDecision')
  assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  preview=fp.text_content('#builderPreview')
  assert fp.locator('#grid input').first.input_value()==''
  fp.click('#buildDecision')
  assert line.input_value()=='' and fp.input_value('#priority')=='-1'
  assert not fp.locator('#fixed input:checked').count()
  assert all(el.input_value()=='3' for el in fp.locator('#grid select').all())
  assert all(el.input_value() and el.input_value() in preview for el in fp.locator('#grid input,#criteriaFields input').all())
  if language=='fa':
   assert [el.input_value() for el in fp.locator('#grid input').all()]==['دورکاری','کار حضوری']
   assert [el.input_value() for el in fp.locator('#criteriaFields input').all()]==['درآمد','زمان آزاد','رشد']
  fp.click('#viewFlip')
  assert fp.inner_text('#flipResult')
  fp.click('#jumpFlip')
  assert fp.locator('#criteriaFields input').first.input_value() in fp.inner_text('#flipCheck')
  fp.click('#reset')
  fp.click('#criteriaTitle')
  custom=fp.locator('#criteriaFields input')
  assert custom.count()==3
  custom.nth(1).fill('زمان سفر <b>271</b>')
  assert fp.locator('#grid input').first.get_attribute('placeholder')=='A'
  assert 'زمان سفر' in fp.text_content('#fixed') and fp.locator('#fixed b').count()==0
  assert 'زمان سفر' in fp.text_content('#whyRows')
  assert 'زمان سفر' in fp.get_attribute('#grid select:nth-of-type(3)','aria-label')
  fp.click('#jumpFlip')
  assert 'زمان سفر' in fp.inner_text('#flipCheck') and 'زمان سفر' in fp.input_value('#manual')
  assert 'every live session' not in fp.inner_text('#flipCheck')
  assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  fp.select_option('#priority','1')
  custom.first.fill('زمان سفر <b>271</b>')
  assert fp.input_value('#priority')=='1'
  assert fp.locator('#priority option').nth(1).text_content()!=fp.locator('#priority option').nth(2).text_content()
  fp.select_option('#lang','fa' if language!='fa' else 'en')
  assert custom.first.input_value()=='زمان سفر <b>271</b>'
  assert 'زمان سفر' in fp.text_content('#pathList')
  fp.select_option('#lang',language)
  fp.click('#criteriaDefault')
  assert 'زمان سفر' not in fp.input_value('#manual') and fp.input_value('#priority')=='1'
  fp.click('#reset')
  fp.click('#stabilityTitle')
  def nearby_counts():
   return [int(el.inner_text()) for el in fp.locator('#stabilityRows strong').all()]
  assert nearby_counts()==[66,197,61]
  fp.click('#testNearby')
  assert fp.inner_text('#flipLead0')=='✓' and fp.inner_text('#flipChanges').count('→')==2
  assert fp.text_content('#flipChanges') in fp.input_value('#manual')
  fp.locator('#fixed input').nth(1).check()
  assert sum(nearby_counts())==54
  for el in fp.locator('#fixed input').all():el.check()
  assert nearby_counts()==[0,1,0] and fp.is_hidden('#testNearby')
  fp.click('#clearLocks')
  for el,val in zip(fp.locator('#grid select').all(),'513133'):el.select_option(val)
  assert nearby_counts()==[215,0,1]
  fp.click('#testNearby')
  assert fp.inner_text('#flipResult') and fp.inner_text('#flipChanges').count('→')==6
  assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  fp.click('#reset')
  fp.click('#pathsTitle')
  choices=fp.locator('#pathList button')
  assert choices.count()==5 and fp.inner_text('#pathsNote')
  choices.last.click()
  assert fp.inner_text('#flipLead0')=='✓'
  assert fp.text_content('#flipChanges') in fp.input_value('#manual')
  assert choices.last.get_attribute('aria-pressed')=='true'
  assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  fp.click('#jumpFlip')
  fp.locator('#fixed input').nth(1).check()
  assert choices.count()==3
  fp.click('#clearLocks')
  fp.select_option('#priority','0')
  assert choices.first.inner_text() and choices.count()>=3
  choices.last.click()
  assert fp.get_attribute('#progressFlip','max')=='2'
  fp.click('#jumpFlip')
  assert fp.get_attribute('#progressFlip','max')=='1'
  for el in fp.locator('#grid select').all():el.select_option('3')
  assert choices.count()==12
  choices.last.click()
  assert fp.inner_text('#flipLead0')=='✓'
  fp.click('#reset')
  assert fp.is_hidden('#pathList')
  fp.click('#editScores')
  assert fp.evaluate("document.activeElement===document.querySelector('#grid input')")
  fp.click('#viewFlip')
  assert fp.evaluate("document.activeElement.id==='flip'")
  fp.focus('#progressFlip')
  fp.press('#progressFlip','ArrowUp')
  assert fp.inner_text('#flipResult')
  assert fp.text_content('#flipChanges') in fp.input_value('#manual')
  assert '→' in fp.inner_text('#flipScore0')
  fp.click('#jumpFlip')
  assert fp.inner_text('#flipLead0')=='✓' and fp.inner_text('#flipChanges')
  assert fp.locator('#grid select').nth(2).input_value()=='3'
  prompt=fp.inner_text('#flipCheck')
  assert fp.is_visible('#flipCheck') and prompt.endswith(('?', '؟', '？'))
  if language=='en':assert 'every live session' in prompt
  if language=='fa':assert 'جلسه‌های زنده' in prompt
  fp.locator('#grid input').first.fill('Project A')
  assert fp.is_hidden('#flipCheck')
  fp.click('#jumpFlip')
  assert 'Project A' in fp.inner_text('#flipCheck') and prompt.split(' — ')[-1] not in fp.inner_text('#flipCheck')
  fp.locator('#fixed input').nth(1).check()
  fp.click('#jumpFlip')
  if language=='en':assert 'change course' in fp.inner_text('#flipCheck')
  for el in fp.locator('#fixed input').all():el.check()
  assert fp.is_hidden('#flipCheck')
  assert fp.is_visible('#briefTitle') and '→' not in fp.input_value('#manual')
  assert fp.is_hidden('#jumpFlip') and fp.is_hidden('#progressFlip')
  assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
  fp.click('#clearLocks')
  assert fp.is_visible('#jumpFlip') and fp.is_hidden('#clearLocks')
  fp.locator('#grid input').last.fill('Project A')
  assert fp.inner_text('#flipName0')!=fp.inner_text('#flipName1')
  fp.click('#jumpFlip')
  assert fp.text_content('#flipCheck') in fp.input_value('#manual')
  fp.click('#jumpFlip')
  assert fp.is_hidden('#flipCheck') and '→' not in fp.inner_text('#flipScore0')
  fp.click('#reset')
  for i,el in enumerate(fp.locator('#grid select').all()):el.select_option('1' if i%2 else '5')
  assert fp.get_attribute('#progressFlip','max')=='13'
  fp.click('#pathsTitle')
  assert choices.count()==0 and fp.inner_text('#pathsNote')
  fp.click('#stabilityTitle')
  assert nearby_counts()==[64,0,0] and fp.is_hidden('#testNearby')
  fp.click('#jumpFlip')
  assert fp.inner_text('#flipLead1')=='✓'
  assert fp.evaluate('document.documentElement.scrollWidth<=innerWidth')
 assert fp.evaluate('localStorage.length+sessionStorage.length')==0
 fp.close()
 # Standalone showcase: no inference or automatic external calls, even with JavaScript enabled.
 for width in (320, 390, 1280):
  showcase=b.new_context(viewport={'width':width,'height':800},service_workers='block')
  page=showcase.new_page()
  sent=[];errors=[]
  page.on('request',lambda r:sent.append(r.url))
  page.on('pageerror',lambda e:errors.append(str(e)))
  response=page.goto(url+'/showcase/')
  assert response.ok
  expect(page.locator('h1')).to_have_text('What would it take to change your mind?')
  assert page.get_attribute('#flip-demo','href')=='/start/#en&task=compare'
  page.click('#replay summary')
  assert page.locator('#replay strong').all_inner_texts()==['13','12']
  for code in ('en','fa'):
   invite=page.locator('#pilot-'+code)
   assert invite.is_visible() and invite.get_attribute('href')=='/pilot/#'+code
   assert page.locator('a[href="/review/#'+code+'"]').is_visible()
  assert page.locator('header a').get_attribute('href')=='/'
  assert page.locator('article').count()==4
  assert [a.get_attribute('href') for a in page.locator('article a').all()]==['/start/#en&task=compare','/start/#en&task=write','/start/#en&task=logic','https://nexus-studio-merikation.onrender.com/#lang=en&tool=data-card']
  assert page.locator('#local-studio').get_attribute('href')=='https://nexus-studio-merikation.onrender.com/#lang=en'
  expect(page.locator('#local-example li')).to_have_count(2)
  expected_local=['What is the sum of 2, 4, 8?','What is the median?']
  assert page.locator('#local-example code').all_inner_texts()==expected_local
  assert 'Sum: 14' in page.inner_text('#local-example') and 'Median: 4' in page.inner_text('#local-example')
  for n in ('855','856','857','868'):
   assert page.locator('a[href$="/pull/'+n+'"]').count()==1
  assert page.locator('section[lang=fa]').get_attribute('dir')=='rtl'
  assert page.locator('meta[name=robots]').get_attribute('content')=='noindex'
  assert page.locator('script,form').count()==0
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  assert page.evaluate('localStorage.length+sessionStorage.length')==0
  assert not errors and all(r.startswith(url+'/') for r in sent),sent
  for link in page.locator('a[href^="/"]').all():
   path=link.get_attribute('href').split('#')[0]
   assert page.request.get(url+path).ok,path
  showcase.close()
 print('PASS: standalone reviewer showcase, 320/390/1280px, local links, no external requests or storage')
 # Quota-independent, opt-in self-report: every link contains only the task and locale.
 for width in (320,390,1280):
  c=b.new_context(viewport={'width':width,'height':800},service_workers='block',locale='en')
  c.grant_permissions(['clipboard-read','clipboard-write'])
  p=c.new_page();sent=[];errors=[]
  p.on('request',lambda r:sent.append(r.url));p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url+'/pilot/?campaign=PRIVATE#en')
  assert p.get_attribute('meta[name=robots]','content')=='noindex'
  for code in langs:
   p.select_option('#lang',code)
   expect(p.locator('html')).to_have_attribute('lang',code)
   assert p.locator('html').get_attribute('dir')==('rtl' if code in ('fa','ar') else 'ltr')
   assert p.is_hidden('#mail') and p.is_disabled('#copy')
   assert p.get_attribute('#review','href')=='/review/#'+code
   for task in ('compare','write','figures'):
    p.select_option('#task',task)
    assert p.get_attribute('#open','href')=='/start/#'+code+'&task='+task
    assert p.get_attribute('#open','rel')=='noopener noreferrer'
    assert p.is_hidden('#sample')==(task!='figures')
    p.select_option('#outcome','done')
    p.select_option('#time','lt2');p.select_option('#useful','yes');p.select_option('#repeat','first')
    expected=f'MERIKATION / pilot-v1 / {code} / {task} / done / lt2 / yes / first'
    assert p.text_content('#report')==expected
    assert unquote(p.get_attribute('#mail','href')).endswith(expected)
    assert 'PRIVATE' not in p.get_attribute('#mail','href')
    p.click('#copy');expect(p.locator('#state')).not_to_have_text('')
    assert p.evaluate('navigator.clipboard.readText()')==expected
    p.click('#invite')
    assert p.evaluate('navigator.clipboard.readText()')=='https://merikation-ai.onrender.com/pilot/#'+code+'&task='+task
    p.click('#clear');assert p.is_hidden('#mail') and not p.get_attribute('#mail','href')
    assert p.evaluate('localStorage.length+sessionStorage.length')==0
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(code,width)
   p.select_option('#task','compare')
   p.select_option('#outcome','done')
   p.select_option('#task','write')
   assert p.input_value('#outcome')=='skip' and p.is_hidden('#mail')
   p.select_option('#outcome','done')
   p.select_option('#lang','fa' if code!='fa' else 'en')
   expect(p.locator('#mail')).to_be_hidden()
   expect(p.locator('#task')).to_have_value('write')
  if width==320:
   for code in langs:
    for task in ('compare','write','figures'):
     p.goto(url+'/pilot/#'+code+'&task='+task)
     expect(p.locator('#lang')).to_have_value(code)
     expect(p.locator('#task')).to_have_value(task)
     assert p.get_attribute('#open','href')=='/start/#'+code+'&task='+task
     assert p.is_hidden('#mail') and p.is_disabled('#copy')
     p.click('#invite')
     assert p.evaluate('navigator.clipboard.readText()')=='https://merikation-ai.onrender.com/pilot/#'+code+'&task='+task
   for bad in ('#xx&task=write','#fa&task=unknown','#fa&task=write&task=figures','#fa&task=write&report=PRIVATE'):
    p.goto(url+'/pilot/?campaign=PRIVATE'+bad)
    expect(p.locator('#lang')).to_have_value('en')
    expect(p.locator('#task')).to_have_value('compare')
    p.click('#invite')
    assert p.evaluate('navigator.clipboard.readText()')=='https://merikation-ai.onrender.com/pilot/#en&task=compare'
    assert p.is_hidden('#mail') and p.is_disabled('#copy')
   p.goto(url+'/pilot/?campaign=PRIVATE#fa&task=write')
   p.select_option('#task','figures')
   assert p.url==url+'/pilot/#fa&task=figures'
   p.reload()
   expect(p.locator('#task')).to_have_value('figures')
   assert p.is_hidden('#mail')
   assert p.evaluate('localStorage.length+sessionStorage.length')==0
  assert not errors and all(r.startswith(url+'/pilot/') for r in sent),(errors,sent)
  # A real task opens in a new tab; the report remains a separate opt-in.
  p.goto(url+'/pilot/#en')
  for task,panel in [('compare','#comparison'),('write','#workReply'),('figures','#draft')]:
   p.select_option('#task',task)
   with c.expect_page() as popup:
    p.click('#open')
   q=popup.value
   expect(q.locator(panel)).to_be_visible()
   if task=='compare':
    q.select_option('#priority','0')
    assert '16' in q.inner_text('#result') and '15' in q.inner_text('#result')
   elif task=='write':
    q.select_option('#situation','1');q.select_option('#replyTone','1')
    assert q.input_value('#workReply').strip()
   else:
    q.fill('#draft','A 12\nB 7\nC')
    expect(q.locator('#found')).to_have_text('A 12\nB 7')
   q.close()
  assert p.input_value('#outcome')=='skip' and p.is_hidden('#mail')
  c.close()
 print('PASS: no-quota usability pilot, 9 languages, 3 real task routes, no automatic storage or sharing')
 b.close()
