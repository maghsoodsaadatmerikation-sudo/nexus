from playwright.sync_api import sync_playwright
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import threading,os
from urllib.parse import unquote
from xml.etree import ElementTree
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
assert {n.text for n in ElementTree.parse("sitemap.xml").findall('.//{*}loc')}=={'https://merikation-ai.onrender.com/start/','https://merikation-ai.onrender.com/'}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME'))
 for width in [360,1280]:
  p=b.new_page(viewport={'width':width,'height':800})
  errors=[];requests=[]
  p.set_default_timeout(4000)
  p.goto(url+'/')
  for code in 'en fa ar de fr es nl'.split():
   p.select_option('select',code)
   assert p.locator('nav a').last.get_attribute('href')=='./start/#'+code
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   assert not errors,errors
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda r:requests.append(r.url))
  for path in ['/start/','/review/']:
   p.goto(url+path);requests.clear()
   if path=='/start/':
    p.locator('details summary').last.click()
    p.locator('#extractTitle').click()
   for code in 'en fa ar de fr es nl'.split():
    p.select_option('#lang',code)
    if path=='/start/':
     p.click('#reset')
     assert '12' in p.inner_text('#result') and '11' in p.inner_text('#result')
     assert '→' in p.inner_text('#swing')
     p.select_option('#priority','0')
     assert '16' in p.inner_text('#result')
     p.locator('#grid input').first.fill('TEST-271')
     p.fill('#draft','TEST-271\nplain\n۱۴\n٣\n<script>4</script>')
     assert p.text_content('#found')=='TEST-271\n۱۴\n٣\n<script>4</script>'
     p.click('#yes')
     assert unquote(p.get_attribute('#mail','href')).endswith('MERIKATION / start-v1 / useful / skip')
     assert p.evaluate('localStorage.length')==0
     p.check('#remember');p.click('#no')
     assert unquote(p.get_attribute('#mail','href')).endswith('unhelpful / day0')
     assert p.evaluate('localStorage.length')==1
     p.uncheck('#remember')
     assert p.evaluate('localStorage.length')==0 and p.is_hidden('#mail')
     p.click('#clear');assert not p.text_content('#found')
    else:
     assert p.is_hidden('#mail')
     p.locator('#cases select').first.select_option('pass')
     p.locator('#audit select').select_option('fail')
     assert unquote(p.get_attribute('#mail','href')).endswith(code+' / pass / skip / fail')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(path,code,width)
    assert not errors and not requests,(errors,requests)
   print(width,path,'PASS')
  p.goto(url+'/start/');p.locator('details summary').last.click();p.check('#remember')
  p.evaluate("localStorage.setItem('merikation.start.optin.day.v1',String(Math.floor(Date.now()/86400000)-7))")
  p.reload();p.locator('details summary').last.click();p.click('#yes');assert p.inner_text('#report').endswith('day7')
  p.uncheck('#remember');p.reload();assert p.evaluate('localStorage.length')==0
 b.close()
