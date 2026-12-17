#!/usr/bin/env python3
"""Real Chromium lab witness. A local sentinel must never receive sandbox traffic."""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import subprocess
import tempfile
import threading

WITNESS=r"""
window.addEventListener('load',async()=>{
 const $=id=>document.getElementById(id),checks=[];const assert=(v,k)=>{if(!v)throw Error(k);checks.push(k)};
 const fill=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new Event('input',{bubbles:true}))};
 const wait=async f=>{for(let i=0;i<400;i++){if(f())return;await new Promise(r=>setTimeout(r,15))}throw Error('wait-timeout')};
 const snapshot=()=>NexusStudioUI.snapshot();window.confirm=()=>true;
 const native=window.fetch;let searches=0,late=false,release;
 const fixture={query:{pages:{42:{pageid:42,title:'<img src=x> Source title',extract:'An unverified external excerpt.'}}}};
 window.fetch=async(url,options)=>{if(String(url).startsWith('https://en.wikipedia.org/')){searches++;assert(options.credentials==='omit'&&options.redirect==='error','public-query-omits-credentials-and-redirects');assert(!String(url).includes('TRANSIENT_SECRET'),'query-does-not-copy-gateway-token');const response=()=>new Response(JSON.stringify(fixture));if(late)return new Promise(r=>release=()=>r(response()));return response()}if(String(url).startsWith('https://api.crossref.org/')){searches++;return new Response(JSON.stringify({message:{items:[{DOI:'10.1234/example',title:['Synthetic article'],author:[{given:'A',family:'B'}],published:{'date-parts':[[2020]]},type:'journal-article'}]}}))}return native(url,options)};
 try{
  fill('project-title','PRIVATE LAB PROJECT');$('new-project').click();fill('gateway-token','TRANSIENT_SECRET_NOT_FOR_RESEARCH');
  fill('research-query','explicit public query');assert(searches===0,'typing-does-not-search');$('research-run').click();await wait(()=>$('research-cards').children.length===1);
  assert($('research-cards').textContent.includes('unverified external excerpt')&&!$('research-cards').querySelector('img'),'source-text-is-inert');assert($('research-cards').querySelector('a').rel.includes('noreferrer'),'source-links-do-not-share-referrer');
  $('research-cards').querySelector('button').click();assert(snapshot().projects[0].sources[0].text.includes('https://en.wikipedia.org/?curid=42')&&snapshot().projects[0].sources[0].text.includes('Query: explicit public query'),'keeping-source-is-explicit-and-provenanced');
  fill('research-query','new query');assert(searches===1&&!$('research-cards').children.length,'editing-clears-results-without-searching-again');
  late=true;$('research-run').click();await wait(()=>release);
  fill('code','return 42');$('code-run').click();
  assert($('research-run').disabled,'code-edit-keeps-research-active');
  fill('research-query','different query');
  await wait(()=>!$('code-run').disabled);
  assert($('code-result').textContent==='42','research-edit-keeps-code-active');
  fill('code','');
  release();await new Promise(r=>setTimeout(r,40));assert(!$('research-cards').children.length,'late-research-result-discarded');late=false;
  $('research-provider').value='crossref';$('research-provider').dispatchEvent(new Event('change'));$('research-run').click();await wait(()=>$('research-cards').children.length===1);assert($('research-cards').textContent.includes('bibliographic-metadata-only'),'article-metadata-not-claimed-full-text');
  $('research-provider').value='both';$('research-provider').dispatchEvent(new Event('change'));
  fill('research-query','first topic\nsecond topic\nfirst topic');const beforePlan=searches;
  assert(searches===beforePlan,'reviewing-query-list-does-not-search');
  $('research-run').click();
  await wait(()=>!$('research-run').disabled&&$('research-cards').children.length===2);
  assert(searches===beforePlan+4&&$('research-cards').textContent.includes('first topic | second topic'),
   'multi-query-runs-only-unique-approved-searches-and-merges-duplicate-results');
  const selected=$('research-cards').querySelectorAll('input[type="checkbox"]');
  selected[0].click();selected[1].click();
  assert(!$('research-brief').hidden&&$('research-brief-text').textContent.includes('Query: first topic')&&
   $('research-brief-text').textContent.includes('Query: second topic'),'research-brief-keeps-each-search-query');
  fill('research-query','a\nb\nc\nd\ne');
  $('research-run').click();
  await wait(()=>$('research-status').textContent===EN.researchInvalidPlan);
  assert(searches===beforePlan+4&&$('research-brief').hidden,'invalid-plan-sends-nothing-and-clears-old-brief');
  $('code-sample').click();assert(!$('code-result').textContent,'loading-sample-does-not-execute-code');$('code-run').click();await wait(()=>$('code-result').textContent.includes('Local calculation'));assert($('code-console').textContent.includes('sum'),'local-code-really-computes');
  $('chart-use').click();$('chart-draw').click();assert(!$('chart').hidden&&$('chart').width===1200,'code-result-renders-chart');const color=$('chart').getContext('2d').getImageData(600,200,1,1).data;assert(color[1]>color[0]&&color[3]===255,'chart-has-rendered-data-pixels');
  $('code-sample').click();assert(!$('code-result').textContent&&!$('code-console').textContent,'loading-new-code-clears-old-result');$('code-copy').click();assert(!$('editor').value,'old-result-cannot-be-copied-after-code-change');
  fill('code','return {values:[1,3]}');fill('code-expected','{"values":[1,2]}');
  $('code-run').click();await wait(()=>!$('code-run').disabled);
  assert($('code-feedback').textContent.includes('$["values"][1]'),'first-mismatch-located');
  fill('code','return {values:[1,2]}');
  assert(!$('code-feedback').textContent&&!$('code-result').textContent,'edit-invalidates-old-check');
  $('code-run').click();await wait(()=>!$('code-run').disabled);
  assert($('code-feedback').textContent.includes('case passed'),'same-case-passes-after-fix');
  fill('code','throw Error("PRIVATE_TEST_DATA")');$('code-run').click();await wait(()=>!$('code-run').disabled);
  assert($('code-status').textContent.includes('console.log')&&!$('code-status').textContent.includes('PRIVATE_TEST_DATA')&&!$('code-feedback').textContent,'failure-clears-pass-and-omits-exception');
  // Review a bug, repair it and undo the edit. The worker must only run on a click.
  fill('code','');fill('code-input','');fill('code-expected','');
  $('code-suite').open=true;$('code-demo-tests').click();
  assert($('code-cases').value.includes('expected')&&!$('code-test-summary').textContent,'demo-ready-no-execution');
  $('code-run-tests').click();await wait(()=>!$('code-run').disabled);
  assert($('code-test-summary').textContent.includes('2/3')&&!$('code-review-fix').hidden,'empty-array-failure-visible');
  const broken=$('code').value;
  $('code-review-fix').click();
  assert($('code-accept')&&$('code').value===broken,'candidate-awaits-review');
  $('code-accept').click();await wait(()=>!$('code-accept'));
  assert($('code').value!==broken&&!$('code-test-summary').textContent,'edit-invalidates-report');
  $('code-run-tests').click();await wait(()=>!$('code-run').disabled);
  assert(/3\/3.*2\/3/.test($('code-test-summary').textContent),'fixed-all-three-with-previous-count');
  $('code-restore').click();$('code-accept').click();await wait(()=>!$('code-accept'));
  assert($('code').value===broken,'restore-returns-to-bug');
  fill('code','return Number.NaN');fill('code-cases','[{"text":"x","expected":null}]');
  $('code-run-tests').click();await wait(()=>!$('code-run').disabled);
  assert($('code-test-summary').textContent.includes('0/1'),'nan-does-not-match-null');
  fill('code','return JSON.parse(input) + 1');fill('code-cases','[{"input":2,"expected":4}]');
  $('code-run-tests').click();await wait(()=>!$('code-run').disabled);
  assert($('code-tests-report').textContent.includes('actual  3'),'actual-case-data-visible');
  fill('message','');$('code-ask').click();
  assert($('message').value.includes('failedCase')&&$('message').value.includes('expected')&&!$('request-review').open,'repair-is-only-a-draft');
  const draft=$('message').value;
  $('code-ask').click();assert($('message').value===draft,'protect-chat-draft');
  fill('message','');
  const candidate=document.createElement('div');document.body.append(candidate);
  NexusReplyFormat.render(candidate,'```javascript\nreturn JSON.parse(input) + 2\n```\n```json\n[{"input":8,"expected":10}]\n```',{codeActions:true});
  candidate.querySelector('.reply-review-code').click();
  assert(!$('code').value.includes('+ 2')&&$('code-accept'),'chat-code-review-without-execution');
  $('code-accept').click();await wait(()=>!$('code-accept'));
  assert($('code').value.includes('+ 2')&&$('code-cases').value.includes('"input":2')&&!$('code-test-summary').textContent,'replacement-preserves-original-tests');
  candidate.remove();
  // A model can return a declaration and double-encoded inputs instead of
  // a body. Verify the proposed call, unchanged tests, and an independent input.
  const source='async function total(input) { const numbers = JSON.parse(input); return numbers.reduce((a,b)=>a+b,0); }';
  const originalTests='[{"input":"[]","expected":0},{"input":"[4,-7,9]","expected":6}]';
  fill('code',source);fill('code-cases',originalTests);
  $('code-run-tests').click();await wait(()=>!$('code-run').disabled);
  assert($('code-test-summary').textContent.includes('0/2')&&!$('code-review-fix').hidden,'uncalled-function-detected-after-run');
  $('code-review-fix').click();
  assert($('code-accept')&&$('code').value===source,'call-suggestion-requires-approval');
  $('code-accept').click();await wait(()=>!$('code-accept'));
  assert($('code-cases').value===originalTests&&$('code-review-fix').hidden,'suggestion-keeps-original-cases');
  $('code-run-tests').click();await wait(()=>!$('code-run').disabled);
  assert(/2\/2.*0\/2/.test($('code-test-summary').textContent),'local-repair-passes-without-model');
  fill('code-cases','[{"input":[11,-8],"expected":3}]');
  $('code-run-tests').click();await wait(()=>!$('code-run').disabled);
  assert($('code-test-summary').textContent.includes('1/1'),'new-unquoted-input-passes');
  fill('code','await new Promise(r=>setTimeout(r,200));return 4;');
  $('code-run-tests').click();$('code-stop').click();
  assert(!$('code-test-summary').textContent&&!document.querySelector('iframe'),'suite-cancel-cleans-frame');
  fill('code-goal','PRIVATE GOAL');
  const runner=new NexusLab.Sandbox();
  const isolated=JSON.parse(await runner.run("let storage;try{indexedDB.open('nexus-studio-v1');storage='OPEN'}catch(e){storage=e.name}return {document:typeof document,parent:typeof parent,process:typeof process,studio:typeof NexusStudio,storage,origin:self.location.origin};"));
  assert(isolated.document==='undefined'&&isolated.parent==='undefined'&&isolated.process==='undefined'&&isolated.studio==='undefined','worker-cannot-access-page-or-host');assert(isolated.storage==='SecurityError'&&isolated.origin==='null','opaque-origin-blocks-archive-storage');
  const control=await native(location.origin+'/probe');assert(control.ok,'local-sentinel-control-is-reachable');
  const network=await runner.run("try{await fetch(input);return 'LEAK'}catch{return 'BLOCKED'}",location.origin+'/probe');assert(network==='"BLOCKED"','sandbox-network-blocked-by-csp');
  const started=performance.now();let timed=false;try{await runner.run('while(true){}')}catch(e){timed=e.message==='execution-timeout'}assert(timed&&performance.now()-started<6000,'infinite-code-is-terminated');
  let capped=false;try{await runner.run("console.log('x'.repeat(100000));return 'bad'")}catch{capped=true}assert(capped,'oversized-output-is-rejected');
  assert(await runner.run('return 2+2')==='4','sandbox-remains-usable-after-failures');assert(!document.querySelector('iframe'),'sandbox-contexts-removed-after-run');
  fill('chart-json','{"type":"bar","labels":["a"],"values":[1e99]}');$('chart-draw').click();assert($('chart').hidden&&$('chart-status').textContent,'invalid-chart-not-rendered');
  fill('chart-json','{}');
  assert(!$('chart-status').textContent&&$('chart').hidden,'chart-edit-invalidates-error');
  $('task-sample').click();assert(!$('task-report').textContent,'loading-sample-does-not-run-plan');
  $('task-run').click();await wait(()=>!$('task-run').disabled&&$('task-report').textContent);
  let taskReport=JSON.parse($('task-report').textContent);assert(taskReport.jobs.every(j=>j.status==='succeeded'),'real-task-workers-complete');assert(Math.abs(Number(taskReport.jobs.find(j=>j.id==='mean').output)-10/3)<1e-10,'dependency-output-feeds-real-calculation');
  assert($('task-status').textContent==='3 succeeded','completed-plan-has-readable-status');
  fill('task-plan',$('task-plan').value);assert(!$('task-report').textContent,'editing-clears-the-prior-task-report');
  const taskPlan=jobs=>JSON.stringify({version:1,jobs});
  fill('task-plan',taskPlan([{id:'slow',code:'await new Promise(r=>setTimeout(r,250)); return 8;'}]));$('task-run').click();fill('message','Chat remains interactive');await wait(()=>!$('task-run').disabled);assert(JSON.parse($('task-report').textContent).jobs[0].status==='succeeded','chat-typing-does-not-cancel-workers');
  fill('task-plan',taskPlan([{id:'loop',code:'while(true){}'},{id:'dependent',needs:['loop'],code:'return 0;'},{id:'independent',code:'return 4;'}]));$('task-run').click();await wait(()=>!$('task-run').disabled);taskReport=JSON.parse($('task-report').textContent);assert(taskReport.jobs[0].status==='failed'&&taskReport.jobs[1].status==='blocked'&&taskReport.jobs[2].status==='succeeded','watchdog-blocks-only-dependent-jobs');
  fill('task-plan',taskPlan([{id:'network',code:'try{await fetch(JSON.parse(input).input);return "LEAK"}catch{return "BLOCKED"}',input:location.origin+'/probe'}]));$('task-run').click();await wait(()=>!$('task-run').disabled);assert(JSON.parse($('task-report').textContent).jobs[0].output==='"BLOCKED"','task-workers-cannot-contact-network-sentinel');
  fill('task-plan',taskPlan([{id:'cancel',code:'while(true){}'}]));$('task-run').click();$('task-stop').click();assert(JSON.parse($('task-report').textContent).jobs[0].status==='cancelled','explicit-task-cancellation');
  assert($('task-status').textContent==='1 cancelled'&&!$('task-export').disabled,'cancellation-is-visible-and-report-remains-exportable');
  assert(!document.querySelector('iframe'),'task-workers-removed-after-cancel');
  fill('task-plan',taskPlan([{id:'old',code:'await new Promise(r=>setTimeout(r,200));return "OLD";'}]));$('task-run').click();fill('project-title','SECOND TASK PROJECT');$('new-project').click();await new Promise(r=>setTimeout(r,300));assert(!$('task-plan').value&&!$('task-report').textContent,'project-change-clears-workers-and-stale-reports');
  $('task-sample').click();$('task-run').click();
  $('lock').click();assert(!$('code-goal').value&&!$('code-cases').value&&$('code-restore').hidden&&!$('code-tests-report').textContent,'clear-revokes-tests-and-undo');assert(!$('code-expected').value&&!$('code-feedback').textContent&&!$('code').value&&!$('code-input').value&&!$('code-result').textContent&&!$('research-query').value&&!$('research-cards').textContent&&$('chart').width===1,'lock-clears-lab-data-and-pixels');
  assert(snapshot().projects.length===0,'lock-clears-project-state');assert(!$('task-plan').value&&!$('task-report').textContent&&!document.querySelector('iframe'),'lock-clears-task-plans-and-workers');assert(document.documentElement.scrollWidth<=innerWidth+2,'lab-responsive-without-horizontal-scroll');
  $('nexus-browser-result').textContent=JSON.stringify({status:'PASS',checks,width:innerWidth,authority:'none',real_model_tested:false});
 }catch(e){$('nexus-browser-result').textContent=JSON.stringify({status:'FAIL',reason:e.message,checks})}
});
"""

def main():
 root=Path(__file__).resolve().parents[1]
 browser=next((shutil.which(n) for n in ('google-chrome','chromium') if shutil.which(n)),None)
 if not browser:raise RuntimeError('Chromium required')
 page=(root/'web/studio.html').read_text().replace('</body>','<pre id="nexus-browser-result" hidden></pre><script>'+WITNESS+'</script></body>')
 class Handler(BaseHTTPRequestHandler):
  probes=0
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path=='/probe':Handler.probes+=1;raw=b'control'
   elif self.path=='/index.html':raw=page.encode()
   else:self.send_response(404);self.end_headers();return
   self.send_response(200);self.send_header('Content-Type','text/html' if self.path=='/index.html' else 'text/plain');self.send_header('Access-Control-Allow-Origin','*');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
 server=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  reports=[]
  with tempfile.TemporaryDirectory(prefix='nexus-lab-browser-') as td:
   for label,size in [('narrow','420,1000'),('wide','1280,1000')]:
    before=Handler.probes
    r=subprocess.run(['node',str(root/'scripts/workspace-browser-runner.mjs'),browser,f'http://127.0.0.1:{server.server_port}/index.html',str(Path(td)/label),size,'60000','30000'],capture_output=True,text=True,timeout=130)
    if r.returncode:raise RuntimeError('browser-runner-failed-'+r.stderr[-1000:])
    result=json.loads(r.stdout)
    if result.get('status')!='PASS':raise RuntimeError(json.dumps(result))
    if Handler.probes-before!=1:raise RuntimeError('sandbox-contacted-network-sentinel')
    reports.append({'layout':label,**result,'sandbox_network_requests':0})
  print(json.dumps({'status':'PASS','reports':reports}))
 finally:server.shutdown();server.server_close();thread.join(timeout=2)
if __name__=='__main__':main()
