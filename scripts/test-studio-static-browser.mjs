#!/usr/bin/env node
// Disposable real Chromium: static Studio opt-in cache, encrypted reopen and fail-closed integrity.
import {spawn} from 'node:child_process';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const PUBLIC_MODE=process.argv.includes('--public');
// CI can inspect the exact extracted public-only phone ZIP, not merely its
// build sources. The origin remains a fresh local loopback server.
const packageRoot=process.env.NEXUS_STUDIO_PACKAGE_DIR;
const root=packageRoot?pathToFileURL(path.resolve(packageRoot)+path.sep):new URL('../public/studio/',import.meta.url);
const browser=process.env.NEXUS_PWA_CHROME;
if(!browser||typeof WebSocket==='undefined')throw Error('real-chromium-and-node-required');
const sha=buf=>createHash('sha256').update(buf).digest('hex');
const sourceHtml=await readFile(new URL('index.html',root)),sourceDigest=sha(sourceHtml);
const assert=(v,label)=>{if(!v)throw Error(label)};
const pdfModules=['pdf/studio-pdf.mjs','pdf/pdf.min.mjs','pdf/pdf.worker.min.mjs'];
const astronomyModule='vendor/astronomy-2.1.19.min.js';
const composerModule='studio-composer-ui.js';
const allowed={['/'+astronomyModule]:astronomyModule,['/'+composerModule]:composerModule,...Object.fromEntries(pdfModules.map(name=>['/'+name,name])),'/':'index.html','/index.html':'index.html','/service-worker.js':'service-worker.js','/manifest.json':'manifest.json','/icons/nexus-192.png':'icons/nexus-192.png','/icons/nexus-512.png':'icons/nexus-512.png',...(packageRoot?{'/device-check.html':'device-check.html'}:{})};
let server;
if(!PUBLIC_MODE){server=createServer(async(req,res)=>{const file=allowed[req.url]||(['device-engine.js','device-worker.js','device-ui.js','model-manifest.json'].some(n=>req.url==='/device/'+n)?req.url.slice(1):null);if(req.method!=='GET'||!file){res.writeHead(404);res.end();return}res.setHeader('content-type',file.endsWith('.html')?'text/html; charset=utf-8':/\.m?js$/.test(file)?'text/javascript':file.endsWith('.json')?'application/manifest+json':'image/png');res.end(await readFile(new URL(file,root)))});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))}
// Small ASCII fixture with exact xref offsets and one selectable text line.
function samplePdf(){
 const stream='BT /F1 12 Tf 20 720 Td (NEXUS SYNTHETIC PDF TEST) Tj ET';
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'
 ];
 let pdf='%PDF-1.4\n';
 const positions=objects.map((object,i)=>{const offset=pdf.length;pdf+=(i+1)+' 0 obj\n'+object+'\nendobj\n';return offset});
 const xref=pdf.length;
 const rows=positions.map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('');
 return pdf+'xref\n0 6\n0000000000 65535 f \n'+rows+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
}
const PUBLIC_STATUS='https://nexus-studio-connections.onrender.com/studio-api/public/status';
const ORIGIN=PUBLIC_MODE?'https://nexus-studio-merikation.onrender.com/':`http://127.0.0.1:${server.address().port}/`;
for(const name of ['index.html','service-worker.js','manifest.json',astronomyModule,...pdfModules,...(PUBLIC_MODE&& !sourceHtml.includes('./'+composerModule)?[]:[composerModule])]){const response=await fetch(ORIGIN+(name==='index.html'?'':name),{redirect:'error',signal:AbortSignal.timeout(15000)});assert(response.status===200&&sha(Buffer.from(await response.arrayBuffer()))===sha(await readFile(new URL(name,root))),'public-source-identity-'+name)}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const profile=await mkdtemp(path.join(tmpdir(),'nexus-pwa-private-'));
const child=spawn(browser,[
 '--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--disable-extensions',
 '--disable-background-networking','--no-first-run','--no-default-browser-check',
 '--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',
 '--user-data-dir='+profile,'--window-size=420,1000','about:blank'
],{stdio:['ignore','ignore','ignore']});
let socket,seq=0,stage='chrome-start',exited=false,lastDocumentStatus=null,documentFromWorker=false;
child.on('exit',()=>{exited=true});
const pending=new Map();
const rpc=(method,params={},deadline=10000,sessionId=undefined)=>new Promise((resolve,reject)=>{
 const id=++seq,timeout=setTimeout(()=>{pending.delete(id);reject(Error('local-debugger-timeout'))},deadline);
 pending.set(id,{resolve:r=>{clearTimeout(timeout);resolve(r)},reject:e=>{clearTimeout(timeout);reject(e)}});
 socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
});
async function poll(fn,ms,reason){
 const limit=Date.now()+ms;
 while(Date.now()<limit){
  if(exited)throw Error('chrome-process-exited');
  const value=await fn();if(value)return value;
  await delay(100);
 }
 throw Error(reason);
}
async function js(expression){
 const result=await rpc('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
 if(result.exceptionDetails)throw Error('javascript-evaluation-rejected');
 return result.result?.value;
}
async function retryJs(expression){
 try{return await js(expression)}catch(e){
  // Reload destroys the current JS execution context. It is safe to
  // retry observation inside the bounded poll, but never failed assertions.
  if(['cdp-failure','javascript-evaluation-rejected'].includes(e.message))return null;
  throw e;
 }
}
const workerSessions=new Map();
async function setOffline(offline){
 const conditions={offline,latency:0,downloadThroughput:offline?0:-1,uploadThroughput:offline?0:-1};
 await rpc('Network.emulateNetworkConditions',conditions);
 const {targetInfos}=await rpc('Target.getTargets');
 const workers=targetInfos.filter(t=>t.type==='service_worker'&&t.url===ORIGIN+'service-worker.js');
 assert(workers.length>0,'active-worker-target-missing');
 for(const worker of workers){
  let session=workerSessions.get(worker.targetId);
  if(!session){session=(await rpc('Target.attachToTarget',{targetId:worker.targetId,flatten:true})).sessionId;workerSessions.set(worker.targetId,session);await rpc('Network.enable',{},10000,session)}
  await rpc('Network.emulateNetworkConditions',conditions,10000,session);
 }
}
const checks=[],startupGatewayRequests=[];
let startupDiscoveryError;
try{
 const port=await poll(async()=>{
  try{const s=await readFile(path.join(profile,'DevToolsActivePort'),'utf8');
    const n=s.split('\n')[0];return /^\d+$/.test(n)?n:null}
  catch{return null}
 },25000,'private-chrome-port-not-ready');
 const target=await poll(async()=>{
  try{
   const r=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1800)});
   if(!r.ok)return null;
   return (await r.json()).find(x=>x.type==='page'&&x.url==='about:blank');
  }catch(e){if(e?.name==='TimeoutError'||e instanceof TypeError)return null;throw e}
 },15000,'private-chrome-target-not-ready');
 const endpoint=new URL(target.webSocketDebuggerUrl);
 assert(endpoint.hostname==='127.0.0.1'&&endpoint.port===port,'external-debugger-blocked');
 socket=new WebSocket(endpoint);
 await new Promise((res,rej)=>{
  const t=setTimeout(()=>rej(Error('socket-connect-timeout')),5000);
  socket.addEventListener('open',()=>{clearTimeout(t);res()},{once:true});
  socket.addEventListener('error',()=>{clearTimeout(t);rej(Error('socket-connect-error'))},{once:true});
 });
 socket.addEventListener('message',e=>{
  const msg=JSON.parse(e.data);
  if(!msg.sessionId&&msg.method==='Network.requestWillBeSent'&&msg.params.request.url.includes('/studio-api/'))
   startupGatewayRequests.push([msg.params.request.method,msg.params.request.url]);
  if(!msg.sessionId&&msg.method==='Fetch.requestPaused'){
   // Exercise the disabled route without calling a deployed gateway.
   const {requestId}=msg.params;
   void rpc('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[
    {name:'content-type',value:'application/json'},
    {name:'access-control-allow-origin',value:new URL(ORIGIN).origin}
   ],body:Buffer.from('{"configured":false,"authority":"none"}').toString('base64')})
    .catch(error=>{startupDiscoveryError=error});
  }
  if(!msg.sessionId&&msg.method==='Network.responseReceived'&&msg.params.type==='Document'){
   lastDocumentStatus=msg.params.response.status;
   documentFromWorker=msg.params.response.fromServiceWorker===true;
  }
  const p=pending.get(msg.id);
  if(!p)return;pending.delete(msg.id);
  msg.error?p.reject(Error('cdp-failure')):p.resolve(msg.result);
 });

 await rpc('Page.enable');await rpc('Network.enable');await rpc('Network.setCacheDisabled',{cacheDisabled:true});
 if(PUBLIC_MODE)await rpc('Fetch.enable',{patterns:[{urlPattern:PUBLIC_STATUS}]});
 // Exercise the real packaged page with its composer network request blocked.
 // No live provider calls, private data, or relaxation of asset verification.
 if(!PUBLIC_MODE&&sourceHtml.includes('id="studio-public-boot"')){
  stage='missing-composer-minimal-entry';
  await rpc('Network.setBlockedURLs',{urls:[ORIGIN+composerModule]});
  try{
   await rpc('Page.navigate',{url:ORIGIN});
   await poll(()=>retryJs("document.readyState==='complete'&&document.getElementById('studio-public-boot-status')?.textContent.includes('did not finish loading')"),15000,'missing-composer-failure-not-shown');
   assert(await js("!document.documentElement.classList.contains('studio-public-ready')&&getComputedStyle(document.querySelector('body>main')).display==='none'&&document.getElementById('studio-public-boot').getBoundingClientRect().height>0&&document.getElementById('studio-public-boot-retry').getBoundingClientRect().height>0"),'failed-composer-exposed-advanced-workspace');
   assert(startupGatewayRequests.length===0,'failed-composer-dispatched-gateway-request');
   checks.push('missing-composer-keeps-public-entry-minimal');
  }finally{await rpc('Network.setBlockedURLs',{urls:[]})}
 }
 if(!PUBLIC_MODE){
  // Separate actual document navigations: a launch link must preserve the
  // chosen UI language without storing a preference or dispatching a prompt.
  stage='unified-entry-links';
  for(const [path,lang,panel] of [['index.html','hi','data-card'],['','zh-Hans','tools'],['index.html','fa','code-card']]){
   const hash='#lang='+lang+'&tool='+panel;
   await rpc('Page.navigate',{url:ORIGIN+path+hash});
   await poll(()=>retryJs(`location.hash===${JSON.stringify(hash)}&&document.readyState==='complete'&&document.documentElement.classList.contains('studio-public-ready')&&document.documentElement.lang===${JSON.stringify(lang)}&&window.NexusStudioFocus?.active()===${JSON.stringify(panel)}`),15000,'entry-language-and-panel');
   assert(await js("NexusStudioUI.snapshot().projects.length===0&&document.getElementById('message').value===''&&localStorage.getItem('nexus-studio-interface-language')===null"),'entry-link-must-not-create-or-save-chat');
  }
  checks.push('unified-tool-links-preserve-visit-language-and-empty-session');
 }
 stage='bootstrap';await rpc('Page.navigate',{url:ORIGIN});
 await poll(()=>retryJs("document.readyState==='complete'&&Boolean(window.NexusStudioUI)&&Boolean(document.getElementById('studio-offline'))"),15000,'studio-not-rendered');

 if(packageRoot){
  stage='phone-fieldcheck-from-extracted-zip';
  await rpc('Page.navigate',{url:ORIGIN+'device-check.html'});
  await poll(()=>retryJs("document.readyState==='complete'&&Boolean(window.NexusPhoneCheck)&&Boolean(document.getElementById('run'))"),10000,'fieldcheck-page-not-ready');
  await js("NexusPhoneCheck.run()");
  const report=await js("NexusPhoneCheck.report()");
  assert(report?.schema==='nexus.studio.owner-phone-field.v1'&&
    report?.source_sha256===sourceDigest&&
    report?.personal_data_collected===false&&report?.telemetry_sent===false&&
    report?.app_content_uploaded===false&&report?.actual_android_hardware_independently_verified===false&&
    report?.real_disconnected_reload_automatically_verified===false&&report?.result==='NOT_PREPARED'&&
    report.checks?.length===8&&
    report.checks.filter(c=>c.state==='PASS').length===6&&
    report.checks.filter(c=>c.state==='NOT_PREPARED').length===2&&
    report.owner_reported?.disconnected_reopen===false,
    'fieldcheck-honesty-or-public-asset-hash-invalid');
  assert(await js("localStorage.length===0&&Boolean(document.querySelector('#checks .item'))"),'fieldcheck-should-not-touch-private-storage');
  await js("document.getElementById('manual-offline').click();true");
  const self=await js("NexusPhoneCheck.report()");
  assert(self.owner_reported.disconnected_reopen===true&&
    self.actual_android_hardware_independently_verified===false,
    'self-report-must-never-be-treated-as-independent-proof');
  checks.push('fieldcheck-real-chromium-no-data-and-self-report-distinction');
  stage='bootstrap-after-fieldcheck';
  await rpc('Page.navigate',{url:ORIGIN});
  await poll(()=>retryJs("document.readyState==='complete'&&Boolean(window.NexusStudioUI)&&Boolean(document.getElementById('studio-offline'))"),15000,'studio-after-fieldcheck-not-rendered');
 }
 if(sourceHtml.includes('id="studio-public-boot"')){
  assert(await js("document.documentElement.classList.contains('studio-public-ready')&&getComputedStyle(document.getElementById('studio-public-boot')).display==='none'&&document.getElementById('nexus-zen-bar').getBoundingClientRect().height>0&&document.getElementById('projects-card').getBoundingClientRect().height===0&&document.getElementById('vault-card').getBoundingClientRect().height===0&&document.getElementById('studio-model-settings').getBoundingClientRect().height===0"),'public-entry-not-chat-first');
  checks.push('public-ready-reveals-chat-not-advanced-workspace');
 }
 assert(await js("document.documentElement.scrollWidth<=innerWidth+2"),'mobile-overflow');checks.push('responsive-studio-renders');
 stage='static-branding';
 await poll(()=>retryJs(`(()=>{
   const brand=document.querySelector('.studio-mark');
   return brand?.complete&&brand.naturalWidth===64&&
    document.querySelector('link[rel=icon]')?.getAttribute('href')==='./icons/nexus-192.png'&&
    document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href')==='./icons/nexus-192.png';
 })()`),5000,'approved-brand-did-not-render');
 checks.push('approved-brand-renders-with-mobile-and-browser-icons');
 stage='static-tool-bootstrap';
 assert(await js("Boolean(window.NexusLabUI)&&document.querySelector('#research-card h2').textContent==='Live research desk'"),'static-research-labels-not-loaded');
 await js(`(()=>{
   const code=document.getElementById('code');
   code.value='return 6 * 7;';
   code.dispatchEvent(new Event('input',{bubbles:true}));
   document.getElementById('code-run').click();
   return true;
 })()`);
 await poll(()=>retryJs("document.getElementById('code-result').textContent==='42'"),8000,'static-isolated-code-result-missing');
 await js("(()=>{const code=document.getElementById('code');code.value='';code.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
 checks.push('static-tools-bootstrap-and-isolated-code');
 stage='web-app-install';
 const expectedBrand=sourceHtml.includes('<meta property="og:title" content="MERIKATION AI">')?'MERIKATION AI':'NEXUS Studio';
 const installCheck=await js(`(async()=>{
   const install=document.getElementById('studio-install');
   const privacy=document.querySelector('a[href="#studio-privacy"]');
   if(!install||!privacy||!document.getElementById('studio-privacy'))return 'missing-controls';
   const panel=document.getElementById('studio-install-card');
   if(!panel||getComputedStyle(panel).display==='none'||panel.open)return 'install-panel-hidden-or-expanded';
   panel.querySelector('summary').click();
   if(!panel.open||getComputedStyle(document.getElementById('studio-offline')).display==='none')return 'offline-action-not-reachable';
   panel.querySelector('summary').click();
   const origin='https://nexus-studio-merikation.onrender.com/';
   if(document.querySelector('link[rel="canonical"]')?.href!==origin||
      document.querySelector('meta[property="og:url"]')?.content!==origin||
      document.querySelector('meta[property="og:title"]')?.content!==${JSON.stringify(expectedBrand)}||
      document.title!==${JSON.stringify(expectedBrand)}||
      !document.querySelector('meta[property="og:description"]')?.content||
      document.querySelector('meta[property="og:image"]')?.content!==origin+'icons/nexus-512.png')return 'share-metadata-missing';
   let prompted=0;
   const event=new Event('beforeinstallprompt',{cancelable:true});
   event.prompt=async()=>{prompted++};
   event.userChoice=Promise.resolve({outcome:'accepted'});
   if(window.dispatchEvent(event)||install.hidden)return 'prompt-not-captured';
   install.click();
   install.click();
   await event.userChoice;
   window.dispatchEvent(new Event('appinstalled'));
   if(prompted!==1)return 'prompt-not-single-use';
   return install.hidden&&document.getElementById('studio-install-state').textContent.includes('installed')?'pass':'install-state-missing';
 })()`);
 assert(installCheck==='pass','install-flow-'+installCheck);
 checks.push('install-prompt-single-use-and-privacy-link');
 assert(await js("NexusStudioFocus.isFocused()&&NexusStudioFocus.active()==='conversation-card'&&!document.getElementById('conversation-card').hidden&&document.getElementById('projects-card').hidden&&!document.getElementById('studio-focus-onboarding').hidden&&document.getElementById('studio-focus-nav').getAttribute('aria-label')==='Primary Studio navigation'"),'mobile-default-chat-not-focused');checks.push('chat-first-first-project-guidance');
 // The new official origin is online-first even for the intercepted disabled route.
 const onlineFirst=PUBLIC_MODE&&await js("Boolean(NexusStudioUI.publicChatState)");
 if(onlineFirst){
  assert(await js("NexusStudioCompose.mode()==='model'&&document.getElementById('studio-compose-mode').options[0].hidden&&document.getElementById('studio-compose-send').disabled"),'public-startup-online-model-and-hidden-guide');
  // Previous release fixtures may predate the inline shortcut.
  if((await readFile(new URL(composerModule,root),'utf8')).includes('studio-quick-guide')){
   assert(await js(`(()=>{
    const input=document.getElementById('message'),quick=document.getElementById('studio-quick-guide');
    const fill=v=>{input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}))};
    fill('What happened in Kyoto yesterday?');
    if(!quick?.getClientRects().length||quick.hidden||quick.disabled)return false;
    quick.click();
    const kept=input.value==='What happened in Kyoto yesterday?'&&NexusStudioCompose.mode()==='guide'&&quick.hidden;
    fill('');return kept;
   })()`),'public-local-shortcut-preserves-unsent-draft');
   checks.push('local-shortcut-available-without-provider');
  }else await js("document.getElementById('studio-compose-actions').open=true;document.getElementById('studio-compose-local-guide').click();true");
 }
 assert(await js("Boolean(window.NexusStudioCompose)&&NexusStudioCompose.mode()==='guide'&&document.getElementById('studio-compose-send').disabled&&document.getElementById('studio-compose-privacy').textContent.includes('not generative AI')&&document.getElementById('studio-compose-storage').textContent.includes('No encrypted archive')"),'initial-honest-composer');
 assert(await js("(()=>{const h=document.getElementById('studio-compose-heading'),d=h.parentElement;const closed=!d.open;h.click();const opened=d.open;h.click();return closed&&opened&&!d.open&&h.textContent==='Response settings'})()"),'response-mode-default-disclosure');
 checks.push('composer-local-mode-honesty-before-project');
 assert(await js(`(()=>{
  const $=id=>document.getElementById(id);
  const mode=$('studio-compose-mode'), send=$('studio-compose-send');
  const bounds=mode.getBoundingClientRect();
  return !$('studio-compose-actions').open&&mode.parentElement===send.parentElement&&
   mode.getAttribute('aria-label')==='Choose how to respond'&&bounds.height>=44&&
   mode.options[0].textContent.includes('not AI')&&mode.options[1].textContent===${JSON.stringify(onlineFirst?'Online · OpenRouter':'AI model')}&&
   bounds.left>=0&&bounds.right<=innerWidth;
 })()`),'first-visit-response-picker-visible-without-opening-tools');
 checks.push('first-visit-mode-choice-is-inline');

 assert(await js("typeof NexusStudioUI.startConversation==='function'&&NexusStudioUI.snapshot().projects.length===0"),'one-step-start-api-missing');
 assert(await js("getComputedStyle(document.getElementById('messages')).display==='none'&&getComputedStyle(document.getElementById('branch')).display==='none'&&document.getElementById('studio-focus-onboarding').textContent.includes('How can I help?')&&getComputedStyle(document.getElementById('chat-file-panel')).display==='none'&&!document.getElementById('studio-compose-actions').open"),'first-visit-layout-not-compact');
 checks.push('one-step-onboarding-available-with-no-project');
 assert(await js("navigator.serviceWorker.getRegistration(location.href).then(r=>!r)"),'unapproved-worker');checks.push('no-automatic-worker');
 await poll(()=>retryJs('Boolean(window.NexusDevice)'),10000,'device-controls-not-ready');await js("document.getElementById('device-check').click();true");await poll(()=>retryJs("document.getElementById('device-readiness').textContent.includes('not been verified')"),10000,'readiness-not-rendered');assert(await js("NexusDevice.worker===null&&NexusDevice.report().generation_observed===false"),'readiness-started-model');checks.push('readiness-does-not-load-model-or-claim-execution');
 assert(await js("(()=>{const m=document.getElementById('message');m.value='SYNTHETIC NO-KEY DRAFT';m.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('studio-compose-actions').open=true;document.getElementById('nexus-zen-tools').click();document.querySelector('#studio-focus-tools button[data-panel=device-model-card]').click();const panel=document.getElementById('device-model-card');return NexusStudioFocus.active()==='device-model-card'&&!panel.hidden&&panel.getBoundingClientRect().height>0&&!panel.closest('details')&&!document.getElementById('conversation-card').hidden&&m.value==='SYNTHETIC NO-KEY DRAFT'&&document.getElementById('device-load').textContent.includes('167 MB')&&NexusDevice.worker===null&&NexusStudioUI.snapshot().projects.length===0})()"),'no-key-chip-must-open-visible-tool-without-download-or-chat-mutation');
 await js("NexusStudioFocus.openPanel('conversation-card');document.getElementById('message').value='';document.getElementById('message').dispatchEvent(new Event('input',{bubbles:true}));true");
 checks.push('no-key-ai-discovery-preserves-draft-and-separate-download-consent');
 assert(await js(`(()=>{
  const $=id=>document.getElementById(id);
  const draft='Keep this draft when opening an on-device model';
  $('message').value=draft;$('message').dispatchEvent(new Event('input',{bubbles:true}));
  $('studio-compose-mode').value='model';
  $('studio-compose-mode').dispatchEvent(new Event('change',{bubbles:true}));
  const send=$('studio-compose-send');
  if(${JSON.stringify(onlineFirst)}){
   send.click();
   const safe=$('message').value===draft&&$('request-review').hidden&&
    NexusStudioUI.snapshot().projects.length===0&&NexusDevice.worker===null;
   NexusStudioFocus.openPanel('device-model-card');
   return safe;
  }
  if(send.textContent!=='Set up AI')return false;
  send.click();
  return NexusStudioFocus.active()==='device-model-card'&&!$('device-model-card').hidden&&
   $('message').value===draft&&$('request-review').hidden&&NexusDevice.worker===null&&
   NexusStudioUI.snapshot().projects.length===0;
 })()`),'no-token-model-send-opens-device-panel-without-generation-or-empty-chat');
 assert(await js(`(async()=>{
  const $=id=>document.getElementById(id);
  const engine=NexusDevice, load=engine.load, button=$('device-load'), choice=$('model-engine');
  const draft=$('message').value;
  let finish;
  engine.load=async({consent})=>{
   if(consent!==true)throw Error('missing-download-consent');
   engine.state='loading';
   await new Promise(resolve=>{finish=resolve});
   engine.state='ready';engine.details={model:'Synthetic ready model'};
   engine.onStatus({type:'ready'});
  };
  const resetEngine=()=>{
   engine.unload();choice.value='gateway';
   choice.dispatchEvent(new Event('change',{bubbles:true}));
  };
  try{
   const first=button.onclick();finish();await first;
   if(NexusStudioFocus.active()!=='conversation-card'||choice.value!=='device'||
      $('message').value!==draft||document.activeElement!==$('message')||
      NexusStudioUI.snapshot().projects.length!==0||engine.report().generation_observed)return false;
   resetEngine();
   NexusStudioFocus.openPanel('device-model-card');
   const second=button.onclick();
   NexusStudioFocus.openPanel('conversation-card');
   finish();await second;
   if(choice.value!=='gateway'||$('message').value!==draft||
      button.disabled||!button.textContent.includes('Use model in chat'))return false;
   NexusStudioFocus.openPanel('device-model-card');
   button.click();
   return NexusStudioFocus.active()==='conversation-card'&&choice.value==='device'&&
    $('message').value===draft&&$('request-review').hidden&&!engine.report().generation_observed&&
    NexusStudioUI.snapshot().projects.length===0;
  }finally{engine.load=load;resetEngine()}
 })()`),'model-readiness-restores-chat-with-draft-only-and-respects-navigation');
 checks.push('model-setup-resumes-chat-without-sending');
 assert(await js(`(()=>{
  const $=id=>document.getElementById(id);
  const draft='Keep my draft when the local model is unloaded';
  const engine=$('model-engine');
  engine.value='device';engine.dispatchEvent(new Event('change',{bubbles:true}));
  $('studio-compose-mode').value='model';
  $('studio-compose-mode').dispatchEvent(new Event('change',{bubbles:true}));
  $('message').value=draft;$('message').dispatchEvent(new Event('input',{bubbles:true}));
  const send=$('studio-compose-send');
  const label=send.textContent==='Set up AI';
  const privacy=$('studio-compose-privacy').textContent.includes('Text stays on this device');
  send.click();
  const safe=label&&privacy&&NexusStudioFocus.active()==='device-model-card'&&
   $('message').value===draft&&$('request-review').hidden&&NexusDevice.worker===null&&
   NexusStudioUI.snapshot().projects.length===0;
  engine.value='gateway';engine.dispatchEvent(new Event('change',{bubbles:true}));
  return safe;
 })()`),'unloaded-selected-local-model-returns-to-setup-with-draft-intact');

 await js(`(()=>{
  const $=id=>document.getElementById(id);
  NexusStudioFocus.openPanel('conversation-card');
  $('message').value='';$('message').dispatchEvent(new Event('input',{bubbles:true}));
  $('studio-compose-mode').value='guide';
  $('studio-compose-mode').dispatchEvent(new Event('change',{bubbles:true}));
  return true;
 })()`);
 checks.push('compose-without-token-keeps-draft-and-opens-local-model-setup');

 assert(await js("document.getElementById('gateway').value") === (PUBLIC_MODE?'https://nexus-studio-connections.onrender.com':''),'official-gateway-default-only-on-official-origin');
 assert(await js("!document.getElementById('gateway-token').value"),'default-must-not-authorize-gateway');
 await js("document.getElementById('gateway').value='';document.getElementById('check-model').click();true");
 assert(await js("document.getElementById('model-status').textContent.includes('No model hosted here')"),'static-model-truthfulness');
 assert(!startupDiscoveryError&&JSON.stringify(startupGatewayRequests)===
  JSON.stringify(PUBLIC_MODE&&sourceHtml.includes('/studio-api/public/status')?[['GET',PUBLIC_STATUS]]:[]),'startup-must-only-check-public-configuration');
 checks.push('no-automatic-model-request');
 await js("(()=>{const m=document.getElementById('message');m.value='SYNTHETIC FIRST DRAFT';m.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
 assert(await js("!document.getElementById('studio-compose-send').disabled&&NexusStudioUI.snapshot().projects.length===0"),'message-first-must-enable-composer');
 await js("document.getElementById('nexus-zen-new').click();true");
 assert(await js("NexusStudioFocus.active()==='conversation-card'&&document.activeElement.id==='message'&&document.getElementById('studio-focus-onboarding').hidden&&NexusStudioUI.snapshot().projects[0].threads.length===1&&NexusStudioUI.snapshot().projects[0].threads[0].nodes.length===0&&document.getElementById('message').value==='SYNTHETIC FIRST DRAFT'"),'one-click-first-chat-must-preserve-draft');
 await js("(()=>{const m=document.getElementById('message');m.value='';m.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
 checks.push('first-chat-creates-local-project-and-thread-without-sending-or-losing-draft');

  assert(await js("Boolean(document.getElementById('nexus-zen-menu'))&&Boolean(document.getElementById('nexus-zen-home'))&&getComputedStyle(document.getElementById('studio-focus-nav')).display==='none'"),'zen-home-has-no-tab-clutter');
  await js("document.getElementById('nexus-zen-menu').click();true");
  assert(await js("!document.getElementById('nexus-zen-drawer').hidden&&document.activeElement.id==='nexus-zen-find'"),'zen-menu-not-accessible');
  await js("document.getElementById('nexus-zen-close').click();true");
  assert(await js("document.getElementById('nexus-zen-drawer').hidden"),'zen-menu-not-dismissible');
  checks.push('zen-default-and-collapsible-history');
  await js("(()=>{const m=document.getElementById('message');m.value='/music cinematic instrumental';m.dispatchEvent(new Event('input'));document.getElementById('studio-compose-send').click();return true})()");
  assert(await js("!document.getElementById('nexus-zen-offer').hidden&&NexusStudioUI.snapshot().projects[0].threads[0].nodes.length===0"),'chat-routing-must-be-consent-first');
  await js("document.querySelector('#nexus-zen-offer button').click();true");
  assert(await js("NexusStudioFocus.active()==='music-card'&&!document.getElementById('music-card').hidden&&NexusStudioUI.snapshot().projects[0].threads[0].nodes.length===0"),'chat-request-must-open-reviewed-tool-only');
  await js("document.getElementById('nexus-zen-home').click();document.getElementById('message').value='';document.getElementById('message').dispatchEvent(new Event('input'));true");
  assert(await js("NexusStudioFocus.active()==='conversation-card'&&!document.getElementById('conversation-card').hidden"),'one-tap-back-to-chat');
  checks.push('text-to-tool-is-non-executing-and-reversible');
  await js("(()=>{const m=document.getElementById('message');m.value='SYNTHETIC KEEP THIS PRIVATE DRAFT';m.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('nexus-zen-tools').click();document.querySelector('#studio-focus-tools button[data-panel=music-card]').click();return true})()");
  assert(await js("NexusStudioFocus.active()==='music-card'&&document.getElementById('message').value==='SYNTHETIC KEEP THIS PRIVATE DRAFT'"),'quick-capability-chip-must-not-overwrite-draft');
  await js("document.getElementById('nexus-zen-home').click();document.getElementById('message').value='';document.getElementById('message').dispatchEvent(new Event('input',{bubbles:true}));true");
  checks.push('quick-capability-navigation-preserves-private-draft');

 await js("(()=>{const m=document.getElementById('message');m.value='SYNTHETIC UNSENT MODEL CONTEXT';m.dispatchEvent(new Event('input'));document.getElementById('studio-compose-mode').value='model';document.getElementById('studio-compose-mode').dispatchEvent(new Event('change'));document.getElementById('studio-compose-send').click();return true})()");
 assert(await js("document.getElementById('request-review').hidden&&document.getElementById('send-model').disabled&&document.getElementById('message').value==='SYNTHETIC UNSENT MODEL CONTEXT'&&NexusStudioUI.snapshot().projects[0].threads[0].nodes.length===0&&performance.getEntriesByType('resource').every(r=>!r.name.includes('/studio-api/respond'))"),'no-model-quick-action-must-not-send');
 await js("(()=>{const m=document.getElementById('message');m.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',ctrlKey:true,bubbles:true}));return true})()");
 const quickKey=await js("({reviewHidden:document.getElementById('request-review').hidden,sendDisabled:document.getElementById('send-model').disabled,mode:document.getElementById('studio-compose-mode').value,threadNodes:NexusStudioUI.snapshot().projects[0].threads[0].nodes.length,pending:NexusStudioUI.uiStatus().pendingReview,status:document.getElementById('status').textContent})");
 assert(quickKey.reviewHidden&&quickKey.sendDisabled&&quickKey.threadNodes===0,'ctrl-enter-must-not-bypass-consent-'+JSON.stringify(quickKey));
 await js("(()=>{const m=document.getElementById('message');m.value='';m.dispatchEvent(new Event('input'));document.getElementById('studio-compose-mode').value='guide';document.getElementById('studio-compose-mode').dispatchEvent(new Event('change'));return true})()");
 checks.push('model-review-not-send-even-on-ctrl-enter');
 await js("document.querySelector('#studio-focus-nav button[data-panel=tools]').click();true");
 assert(await js("NexusStudioFocus.active()==='tools'&&!document.getElementById('studio-focus-tools').hidden&&document.getElementById('conversation-card').hidden"),'tool-chooser-not-focused');
 assert(await js(`(()=>{
   const search=document.getElementById('studio-tool-search');
   const tray=document.getElementById('studio-focus-tools');
   const choices=()=>[...tray.querySelectorAll('button[data-panel]:not([hidden])')].map(button=>button.dataset.panel);
   const query=text=>{search.value=text;search.dispatchEvent(new Event('input'))};
   const headings=()=>tray.querySelectorAll('.studio-tool-group:not([hidden])').length;
   if(headings()!==6||new Set(choices()).size!==14)return false;
   query('بازنويسي');if(choices().join()!=='canvas-card'||headings()!==1)return false;
   query('melody');if(choices().join()!=='music-card'||headings()!==1)return false;
   query('CSV');if(choices().join()!=='data-card')return false;
   query('ميكس');if(choices().join()!=='orchestra-card')return false;
   query('Reminders');if(choices().join()!=='reminders-card')return false;
   query('xyz-no-such-tool');if(headings()||choices().length||tray.querySelector('[role=status]').hidden)return false;
   query('');return choices().length===14&&choices().includes('device-model-card')&&tray.querySelector('[role=status]').hidden;
 })()`),'tool-catalog-search-and-empty-state');
 await js("document.querySelector('#studio-focus-tools button[data-panel=data-card]').click();true");
 assert(await js("NexusStudioFocus.active()==='data-card'&&!document.getElementById('data-card').hidden&&!document.getElementById('conversation-card').hidden"),'data-panel-route-keeps-the-conversation');
 await js("NexusStudioUI.stageChatContext('SYNTHETIC ANALYSIS','SYNTHETIC HANDOFF')"); 
 assert(await js("NexusStudioFocus.active()==='conversation-card'&&document.getElementById('chat-attachment-tray').textContent.includes('SYNTHETIC ANALYSIS')"),'handoff-should-return-to-chat');
 await js("document.getElementById('clear-chat-files').click();document.querySelector('#studio-focus-nav button[data-panel=vault-card]').click();true");
 assert(await js("NexusStudioFocus.active()==='vault-card'&&!document.getElementById('vault-card').hidden"),'save-tab-not-accessible');
 await js("(()=>{document.querySelector('#studio-focus-nav button[data-panel=conversation-card]').click();const m=document.getElementById('message');m.value='SYNTHETIC PRIVATE QUESTION';m.dispatchEvent(new Event('input'));document.getElementById('studio-compose-send').click();return true})()");
 assert(await js("document.getElementById('request-review').hidden&&document.getElementById('send-model').disabled"),'local-guide-must-not-stage-or-send-provider-content');
 checks.push('focused-tools-save-and-reviewed-handoff');
 assert(await js("NexusStudioUI.snapshot().projects[0].threads[0].nodes.length===2"),'guide-failed');checks.push('local-guide-works-without-provider');
 await js("(()=>{const m=document.getElementById('message');m.value='Write a short story in this chat';m.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('studio-compose-send').click();return true})()");
 assert(await js("NexusStudioFocus.active()==='conversation-card'&&document.getElementById('nexus-zen-offer').hidden&&NexusStudioUI.snapshot().projects[0].threads[0].nodes.length===4&&document.querySelectorAll('#messages article.assistant .body').length===2&&[...document.querySelectorAll('#messages .chat-answer-more')].every(x=>!x.open)&&!NexusStudioUI.directChatAllowed()"),'follow-up-in-chat-with-optional-exports-and-no-provider-grant');
 checks.push('inline-text-follow-up-optional-exports');
 assert(await js("document.getElementById('nexus-zen-storage-indicator').textContent.includes('Unsaved changes')"),'temporary-work-must-be-labeled-unsaved');
 await js("(()=>{window.__zenOriginal=NexusStudioUI.snapshot().projects[0].threads[0].id;NexusStudioUI.startConversation(true);const search=document.getElementById('search');search.value='NO_LEGACY_MATCH';search.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('nexus-zen-menu').click();const find=document.getElementById('nexus-zen-find');find.value='SYNTHETIC PRIVATE QUESTION';find.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
 assert(await js("document.getElementById('history').querySelectorAll('button').length===0&&document.querySelectorAll('#nexus-zen-history button').length===1&&document.querySelector('#nexus-zen-history button').textContent.includes('SYNTHETIC PRIVATE QUESTION')"),'drawer-history-must-ignore-legacy-filter');
 await js("document.querySelector('#nexus-zen-history button').click();true");
 assert(await js("NexusStudioUI.selection().threadId===window.__zenOriginal&&document.getElementById('nexus-zen-drawer').hidden&&document.getElementById('messages').textContent.includes('SYNTHETIC PRIVATE QUESTION')"),'direct-session-history-routing-missing');
 await js("document.getElementById('archive-thread').click();document.getElementById('nexus-zen-menu').click();true");
 assert(await js("document.querySelectorAll('#nexus-zen-history button').length===0"),'archived-chats-should-be-hidden-by-default');
 await js("document.getElementById('nexus-zen-archived').click();true");
 assert(await js("document.querySelectorAll('#nexus-zen-history button').length===1&&document.querySelector('#nexus-zen-history button').textContent.includes('Archived')"),'archived-conversation-search-not-discoverable');
 await js("document.querySelector('#nexus-zen-history button').click();document.getElementById('archive-thread').click();document.getElementById('search').value='';document.getElementById('search').dispatchEvent(new Event('input',{bubbles:true}));true");
 assert(await js("!NexusStudioUI.snapshot().projects[0].threads[0].archived&&document.getElementById('nexus-zen-drawer').hidden"),'archive-restore-not-preserved');
 checks.push('full-session-search-and-archived-toggle-independent-of-legacy-pane');
 await js("document.getElementById('studio-focus-toggle').click();true");
 assert(await js("!NexusStudioFocus.isFocused()&&document.querySelectorAll('section.card[hidden]').length===0&&document.getElementById('studio-focus-nav').hidden"),'full-view-not-restored');
 await js("document.getElementById('studio-tools-toggle').click();true");
 assert(await js("NexusStudioFocus.active()==='tools'&&!document.getElementById('studio-focus-tools').hidden&&!document.getElementById('conversation-card').hidden"),'wide-catalog-preserves-workspace');
 await js("document.querySelector('#studio-focus-tools button[data-panel=canvas-card]').click();true");
 assert(await js("NexusStudioFocus.active()==='canvas-card'&&document.getElementById('studio-focus-tools').hidden&&document.activeElement.closest('#canvas-card')"),'wide-catalog-focuses-result');
 checks.push('bilingual-tool-search-and-wide-routing');
 await js("NexusStudioFocus.openPanel('conversation-card');document.getElementById('studio-focus-toggle').click();document.getElementById('message').focus();true");
 await poll(()=>retryJs("NexusStudioFocus.isFocused()&&getComputedStyle(document.getElementById('studio-focus-nav')).display==='none'"),2200,'mobile-keyboard-dock-focus-timing');
 const keyboard=await js("({focused:NexusStudioFocus.isFocused(),typing:document.documentElement.classList.contains('studio-focus-typing'),active:document.activeElement.id,dock:getComputedStyle(document.getElementById('studio-focus-nav')).display})");
 assert(keyboard.focused&&keyboard.dock==='none','mobile-keyboard-should-not-be-obscured-'+JSON.stringify(keyboard));
 await js("document.getElementById('message').blur();true");
 checks.push('reversible-focus-keeps-content-and-keyboard-clear');
 await js("document.getElementById('studio-compose-save').click();true");
 assert(await js("NexusStudioFocus.active()==='vault-card'&&document.getElementById('passphrase')===document.activeElement&&document.getElementById('save').disabled"),'save-shortcut-did-not-route-to-locked-vault');
 await js("document.getElementById('passphrase').value='synthetic secret phrase 123';document.getElementById('repeat-passphrase').value='synthetic secret phrase 123';document.getElementById('create-vault').click();true");
 await poll(()=>retryJs("!document.getElementById('save').disabled"),12000,'archive-create');
 await js("document.querySelector('#studio-focus-nav button[data-panel=conversation-card]').click();document.getElementById('studio-compose-save').click();true");await poll(()=>retryJs("document.getElementById('status').textContent.includes('session saved')"),12000,'archive-save');
 assert(await js("document.getElementById('nexus-zen-storage-indicator').textContent.includes('Archive unlocked')"),'post-save-status-must-not-show-unsaved');checks.push('truthful-header-save-state-before-and-after-explicit-encryption');
 await js("(()=>{const m=document.getElementById('message');m.value='SYNTHETIC UNSAVED DRAFT';m.dispatchEvent(new Event('input'));return true})()");
 assert(await js("document.getElementById('studio-compose-save').disabled&&document.getElementById('studio-compose-storage').textContent.includes('not fully saved')"),'draft-save-blocked-no-false-success');
 await js("(()=>{const m=document.getElementById('message');m.value='';m.dispatchEvent(new Event('input'));return true})()");
 checks.push('archive-quick-save-delegates-encryption-and-blocks-drafts');
 assert(await js("new NexusStudio.IndexedStore().read().then(raw=>!!raw&&!raw.includes('SYNTHETIC PRIVATE QUESTION'))"),'plaintext-history');checks.push('encrypted-browser-save');
 stage='opt-in-offline';await js("document.getElementById('studio-offline').click();true");
 await poll(()=>retryJs("document.getElementById('studio-offline-state').textContent.includes('code is ready')"),25000,'offline-prepare');
 const cached=await js("(async()=>{const names=await caches.keys(),cache=await caches.open(names[0]),keys=await cache.keys();const response=await cache.match(location.origin+'/');const bytes=await response.arrayBuffer();return {names,entries:keys.map(k=>k.url),sha:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join(''),private:new TextDecoder().decode(bytes).includes('SYNTHETIC PRIVATE QUESTION')}})()");
 assert(cached.names.length===1&&cached.names[0].startsWith('nexus-studio-shell-v1-')&&cached.entries.length===6+pdfModules.length+Number(sourceHtml.includes('./'+composerModule))&&cached.entries.includes(ORIGIN+astronomyModule)&&(!sourceHtml.includes('./'+composerModule)||cached.entries.includes(ORIGIN+composerModule))&&pdfModules.every(name=>cached.entries.includes(ORIGIN+name))&&cached.entries.includes(ORIGIN)&&cached.sha===sourceDigest&&!cached.private,'cache-not-public-code-only');checks.push('opt-in-cache-exact-public-code-only');
 await poll(()=>retryJs("Boolean(navigator.serviceWorker.controller)"),10000,'worker-control');
 await js("window.__beforeOfflineReload=true;true");
 // HTTP cache is disabled above. Use ordinary reload so the installed worker handles navigation.
 stage='true-offline';documentFromWorker=false;lastDocumentStatus=null;await setOffline(true);await rpc('Page.reload');
 await poll(()=>retryJs("!window.__beforeOfflineReload&&navigator.onLine===false&&document.readyState==='complete'&&Boolean(window.NexusStudioUI)&&Boolean(document.getElementById('studio-offline'))"),15000,'offline-reload');
 assert(documentFromWorker&&lastDocumentStatus===200,'offline-document-not-served-by-worker');
 assert(await js("NexusStudioUI.snapshot().projects.length===0"),'automatic-private-reopen');checks.push('true-offline-reload-still-locked');
 // Exercise the new local exact route in real Chromium, with the verified PWA
 // shell already loaded offline. No user data or model provider is involved.
 if(!PUBLIC_MODE){
  stage='offline-exact-chat';
  for(const [input,expected] of [['۲۵٪ از ۸۰','محاسبهٔ دقیق روی دستگاه: 20'],['1/3','Exact local calculation: 1/3'],['logic: A; A -> B |= B','Local symbolic logic: Entailed.'],['منطق: A ⊨ B','منطق نمادین روی دستگاه: نتیجه لازم نمی‌آید. مثال نقض: A=1, B=0'],['logic: A; !A |= B','Local symbolic logic: Inconsistent premises.'],['algebra: 3x=1','Exact local algebra: x = 1/3'],['جبر: ۲×x+۳=۷','جبر دقیق روی دستگاه: x = 2'],['algebra: x=x','Exact local algebra: Every real x is a solution.'],['algebra: x=x+1','Exact local algebra: No real solution.'],['در یک کارگاه فرضی از ۱۲ صندلی، ۹ صندلی رزرو شده است. چند درصد ظرفیت باقی مانده و این عدد چه معنایی دارد؟ در دو جمله توضیح بده.','محاسبهٔ دقیق روی دستگاه: ۲۵٪ ظرفیت باقی مانده است. یعنی از مجموع ۱۲ صندلی، ۳ صندلی هنوز آزاد است.'],['A room has 40 seats and 10 are booked. What percentage remains available?','Exact local calculation: 75% of capacity remains available. This means 30 of 40 seats are available.'],['درصد تغییر از ۲٫۵ به ۳٫۱۲۵ چقدر است؟','محاسبهٔ دقیق روی دستگاه: ۲۵٪ افزایش. مبنا مقدار اولیه است.'],['A value changes from 100 to 80. What is the percentage change?','Exact local calculation: 20% decrease. The original value is the baseline.'],['What is the percentage change from 0 to 100?','Exact local calculation: undefined. The original value is zero.'],['chain: 100; +20%; -20%','Exact local chain: 100 → 120 → 96. Final value: 96.'],['زنجیره: ۲٫۵؛ ×۲؛ ÷۳؛ −۰٫۵','زنجیرهٔ دقیق روی دستگاه: ۵/۲ → ۵ → ۵/۳ → ۷/۶. مقدار نهایی: ۷/۶.']]){
   assert(await js("NexusStudioUI.startConversation(true)"),'exact-start-fresh');
   await js(`(()=>{const m=document.getElementById('message');m.value=${JSON.stringify(input)};m.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
   assert(await js("!document.getElementById('studio-compose-send').disabled"),'offline-exact-send-enabled');
   await js("document.getElementById('studio-compose-send').click();true");
   const result=await js("NexusStudioUI.activePath().map(x=>({role:x.role,text:x.text,origin:x.origin,receipt:Boolean(x.model_receipt)}))");
   assert(result.length===2&&result[0].text===input&&result[1].text===expected&&result[1].origin==='guide'&&!result[1].receipt,'offline-exact-result-and-origin');
  }
  checks.push('offline-exact-calculation-fa-en-no-model-receipt','offline-symbolic-logic-fa-en-no-model-receipt','offline-linear-algebra-fa-en-no-model-receipt','offline-capacity-percent-fa-en-no-model-receipt','offline-relative-change-fa-en-no-model-receipt','offline-sequential-arithmetic-fa-en-no-model-receipt');
  // Replay the founder's reported local-guide questions in one offline conversation.
  assert(await js("NexusStudioUI.startConversation(true)"),'clinical-education-start');
  for(const [input,pattern] of [
   ['افسردگی بدتره یا شیدایی؟',/^راهنمای محلی[\s\S]*هیچ‌کدام همیشه بدتر نیست[\s\S]*شیدایی/],
   ['درمان افسردگی چیه؟',/^راهنمای محلی[\s\S]*روان‌درمانی[\s\S]*سابقهٔ شیدایی/],
   ['غم گذرا چگونه درمان میشه؟',/^راهنمای محلی[\s\S]*غم گذرا لزوماً اختلال نیست/],
   ['What is the treatment for depression?',/^Local guide[\s\S]*Psychological therapies/],
   ['How is it treated?',/^Local guide[\s\S]*Psychological therapies/],
   ['Which is worse, depression or mania?',/^Local guide[\s\S]*Neither is always worse/],
   ['How is it treated?',/^Local guide[\s\S]*Do you mean treatment for depression or mania/]
  ]){
   await js("(()=>{const m=document.getElementById('message');m.value="+JSON.stringify(input)+";m.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
   assert(await js("!document.getElementById('studio-compose-send').disabled"),'clinical-education-send-enabled');
   await js("document.getElementById('studio-compose-send').click();true");
   const result=await js("NexusStudioUI.activePath().slice(-2).map(x=>({role:x.role,text:x.text,origin:x.origin,receipt:Boolean(x.model_receipt)}))");
   assert(result.length===2&&result[0].text===input&&pattern.test(result[1].text)&&result[1].origin==='guide'&&!result[1].receipt,'local-clinical-intent-and-language');
  }
  checks.push('offline-bilingual-educational-intent-and-followup-no-model-receipt');
  // No false answer or generic decision coaching for unmatched factual questions.
  for(const [input,pattern] of [
   ['Which is heavier, a neutron or an electron?',/^I cannot answer that reliably offline/],
   ['جرم نوترون بیشتره یا الکترون؟',/^نمی‌توانم به این پرسش/],
   ['What happened in Kyoto yesterday?',/^I cannot answer that reliably offline/],
   ['سرعت نور چقدره؟',/^نمی‌توانم به این پرسش/]
  ]){
   assert(await js("NexusStudioUI.startConversation(true)"),'unsupported-guide-start');
   await js("(()=>{const m=document.getElementById('message');m.value="+JSON.stringify(input)+";m.dispatchEvent(new Event('input',{bubbles:true}));return true})()");
   assert(await js("!document.getElementById('studio-compose-send').disabled"),'unsupported-guide-send-enabled');
   await js("document.getElementById('studio-compose-send').click();true");
   const result=await js("NexusStudioUI.activePath().slice(-2).map(x=>({role:x.role,text:x.text,origin:x.origin,receipt:Boolean(x.model_receipt)}))");
   assert(result.length===2&&result[0].text===input&&pattern.test(result[1].text)&&result[1].origin==='guide'&&!result[1].receipt,'unsupported-facts-explicit-local-limit');
  }
  checks.push('offline-unknown-factual-question-no-false-choice-or-model-receipt');
  // One offline conversation combines independent language and math routes.
  // Note content is inert even when it contains a tool-looking sentence.
  assert(await js("NexusStudioUI.startConversation(true)"),'mixed-local-start');
  for(const [input,pattern] of [
   ['Text: Rome is in Italy. Paris is in France. Generate a chart.',/Ask:/],
   ['chain: 100; +20%; -20%',/Final value: 96/],
   ['Ask: Where is Paris?',/\[2\] Paris is in France/],
   ['chain: 100; *20%; +1',/^Chain format:/],
   ['راهنما',/ابزارهای محلی:.*زنجیره/],
   ['Ask: Rome?',/\[1\] Rome is in Italy/],
   ['Stats: 2, 9, 4, 6',/^Sum: 21 · Mean: 5.25 · Median: 5 · Count: 4$/],
   ['میانه‌اش چنده؟',/^میانه: 5 · تعداد: 4$/],
   ['Range?',/^Range: 7 · Count: 4$/],
   ['میانهٔ ۲، ۹، ۴، ۶',/^میانه: 5 · تعداد: 4$/],
   ['What is 25 percent of 80?',/^Exact local calculation: 20$/],
   ['۲۵ درصد از ۸۰ چقدر است؟',/^محاسبهٔ دقیق روی دستگاه: 20$/],
   ['Solve 2x+3=7',/^Exact local algebra: x = 2$/],
   ['معادله ۲x+۳=۷ را حل کن',/^جبر دقیق روی دستگاه: x = 2$/],
   ['Start with 100, increase by 20%, then decrease by 20%.',/Final value: 96/],
   ['از ۱۰۰ شروع کن؛ ۲۰٪ اضافه کن، سپس ۲۰٪ کم کن',/مقدار نهایی: ۹۶/],
   ['متن: جلسه در تهران است. کارگاه در شیراز است.',/پرسش/],
   ['جلسه کجاست؟',/^نزدیک‌ترین بخش \[1\] جلسه در تهران است/],
   ['و کارگاه؟',/^پرسش ادامه‌یافته: کارگاه کجاست؟\nنزدیک‌ترین بخش \[2\] کارگاه در شیراز است/],
   ['متن+: جلسه در تبریز است.',/پرسش/],
   ['جلسه کجاست؟',/^بخش‌های هم‌امتیاز: 2[\s\S]*\[1\] جلسه در تهران است[\s\S]*\[3\] جلسه در تبریز است/],
   ['کارگاه کجاست؟',/\[2\] کارگاه در شیراز است/],
   ['۲۵ درصد از ۸۰ چقدر است؟',/20$/],
   ['حالا ۱۰٪ کم کن',/۲۰ → ۱۸\. مقدار نهایی: ۱۸/],
   ['Now add 2',/18 → 20\. Final value: 20/],
   ['Then divide by 3',/20 → 20\/3\. Final value: 20\/3/],
   ['جلسه کجاست؟',/^بخش‌های هم‌امتیاز: 2[\s\S]*\[1\] جلسه در تهران است/],
   ['Now add 1',/^Start a new exact calculation/],
   ['chain: 100; +20%; -20%',/Final value: 96/],
   ['Now subtract 25%',/96 → 72\. Final value: 72/],
   ['متن: گزارش آماده است.\nکار: گزارش را بررسی کن.\nمهلت: شنبه.',/خلاصه کن/],
   ['خلاصه کن',/^خلاصهٔ گزیده‌ای از متن[\s\S]*\[\d+\]/],
   ['کارهای ثبت‌شده',/^کارهای صریحاً برچسب‌خورده\n\[2\] کار: گزارش را بررسی کن\.$/],
   ['مهلت‌های ثبت‌شده',/^مهلت‌های صریحاً برچسب‌خورده\n\[3\] مهلت: شنبه\.$/],
   ['تعداد واژه‌ها: من می‌روم ۱۲',/^تعداد واژه‌ها و عددها: ۳$/],
   ['نمایش متن',/^متن فعلی[\s\S]*\[3\] مهلت: شنبه\.$/]
  ]){
   await js(`(()=>{const m=document.getElementById('message');m.value=${JSON.stringify(input)};m.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
   assert(await js("!document.getElementById('studio-compose-send').disabled"),'mixed-local-send-enabled');
   await js("document.getElementById('studio-compose-send').click();true");
   const reply=await js("(()=>{const x=NexusStudioUI.activePath().at(-1);return {text:x.text,origin:x.origin,receipt:Boolean(x.model_receipt),offer:!document.getElementById('nexus-zen-offer').hidden}})()");
   assert(reply.origin==='guide'&&!reply.receipt&&!reply.offer&&pattern.test(reply.text),'mixed-local-route-or-provenance');
  }
  checks.push('offline-mixed-local-notes-math-and-format-recovery','offline-natural-bilingual-math-note-requests','offline-verified-contextual-continuation','offline-persian-passage-follow-up-and-ambiguity','offline-persian-text-tools-verbatim-and-count');
  // Actual saved document via canvas controls. Read-only chat operations must
  // not create a version, alter the editor, leak a previous version or call a model.
  stage='offline-document-workflows';
  const docText='She do not works on Friday.\nWe may not utilize 12 samples prior to Friday.\nکار: گزارش را بررسی کن.\nمهلت: شنبه.';
  assert(await js("NexusStudioFocus.openPanel('canvas-card');document.getElementById('document-title').value='Synthetic document';document.getElementById('new-document').click();Boolean(document.getElementById('documents').value)"),'offline-document-created');
  await js(`(()=>{const e=document.getElementById('editor');e.value='Old synthetic draft';e.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('save-version').click();e.value=${JSON.stringify(docText)};e.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('save-version').click();NexusStudioFocus.openPanel('conversation-card');return true})()`);
  const savedDocs=await js("JSON.stringify(NexusStudioUI.snapshot().projects.flatMap(p=>p.documents))");
  assert(JSON.parse(savedDocs).some(d=>d.title==='Synthetic document'&&d.versions.length===2&&d.versions.at(-1).text===docText),'offline-document-two-versions');
  for(const [input,pattern] of [
   ['Document: Show sections',/^Synthetic document · version 2 · [\w-]+\n\nCurrent text\n\[1\] She do not works on Friday\.[\s\S]*\[4\] مهلت: شنبه\.$/],
   ['سند: خلاصه کن',/^Synthetic document · نسخهٔ 2 · [\w-]+\n\nخلاصهٔ گزیده‌ای از متن/],
   ['Document: Grammar [1]',/document unchanged[\s\S]*She does not work on Friday\./],
   ['Document: Rewrite [2]',/document unchanged[\s\S]*We may not use 12 samples before Friday\.$/],
   ['سند: کارهای ثبت‌شده',/\[3\] کار: گزارش را بررسی کن\.$/],
   ['سند: مهلت‌های ثبت‌شده',/\[4\] مهلت: شنبه\.$/]
  ]){
   await js(`(()=>{const m=document.getElementById('message');m.value=${JSON.stringify(input)};m.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
   assert(await js("!document.getElementById('studio-compose-send').disabled"),'document-chat-send-enabled');
   await js("document.getElementById('studio-compose-send').click();true");
   const result=await js("(()=>{const x=NexusStudioUI.activePath().at(-1);return {text:x.text,origin:x.origin,receipt:Boolean(x.model_receipt),offer:!document.getElementById('nexus-zen-offer').hidden,docs:JSON.stringify(NexusStudioUI.snapshot().projects.flatMap(p=>p.documents))}})()");
   assert(result.origin==='guide'&&!result.receipt&&!result.offer&&pattern.test(result.text)&&!result.text.includes('Old synthetic draft')&&result.docs===savedDocs,'document-local-read-only-and-provenance');
  }
  checks.push('offline-document-version-summary-and-read-only-edit-preview');

  // Real data panel result -> chat in both languages, with no gateway call.
  stage='offline-data-workflows';
  await js("NexusStudioFocus.openPanel('data-card');true");
  await js(`(()=>{const el=document.getElementById('data-file'),dt=new DataTransfer();dt.items.add(new File(['group,x,y\\nA,1,2\\nB,2,4\\nA,3,6\\nB,4,8'],'synthetic.csv',{type:'text/csv'}));el.files=dt.files;el.dispatchEvent(new Event('change'));document.getElementById('data-run').click();return true})()`);
  await poll(()=>retryJs("document.getElementById('data-status').textContent.includes('Analysis ready locally')"),12000,'offline-data-analysis-ready');
  await js("(()=>{const g=document.getElementById('data-group'),m=document.getElementById('data-metric');g.value='0';m.value='1';m.dispatchEvent(new Event('change'));NexusStudioFocus.openPanel('conversation-card');return true})()");
  // Local data commands also take precedence over the online composer.
  await js("(()=>{const mode=document.getElementById('studio-compose-mode');mode.value='model';mode.dispatchEvent(new Event('change',{bubbles:true}));return true})()");
  assert(await js("NexusStudioCompose.mode()==='model'"),'offline-data-online-mode-selected');
  const dataPostsBefore=startupGatewayRequests.filter(([method])=>method==='POST').length;
  const dataPanelBefore=await js("document.getElementById('data-summary').textContent");
  for(const [input,pattern] of [
   ['Data: Summary',/synthetic.csv[\s\S]*SHA-256 [a-f0-9]{64}[\s\S]*Rows: 4 · Columns: 3 · Numeric: 2/],
   ['داده: ستون‌ها',/\[2\] x · عددی · خالی: 0/],
   ['داده: ستون [۲]',/میانگین: 2.5 · میانه: 2.5/],
   ['Data: Correlation [2] [3]',/Pearson r: 1 · Complete pairs: 4/],
   ['Data: Groups',/"A": n=2 · Mean: 2 · numeric n=2[\s\S]*"B": n=2 · Mean: 3 · numeric n=2/]
  ]){
   await js(`(()=>{const m=document.getElementById('message');m.value=${JSON.stringify(input)};m.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
   assert(await js("!document.getElementById('studio-compose-send').disabled"),'data-chat-send-enabled');
   await js("document.getElementById('studio-compose-send').click();true");
   const result=await js("(()=>{const r=NexusStudioUI.activePath().at(-1);return {text:r.text,origin:r.origin,receipt:Boolean(r.model_receipt),panel:document.getElementById('data-summary').textContent}})()");
   assert(result.origin==='guide'&&!result.receipt&&pattern.test(result.text)&&result.panel===dataPanelBefore,'data-local-result-and-provenance');
  }
  // Selecting a different file invalidates the report before it can be read.
  await js("(()=>{const el=document.getElementById('data-file'),dt=new DataTransfer();dt.items.add(new File(['v\\n9'],'replacement.csv'));el.files=dt.files;el.dispatchEvent(new Event('change'));return true})()");
  await js("(()=>{const m=document.getElementById('message');m.value='Data: Summary';m.dispatchEvent(new Event('input',{bubbles:true}));document.getElementById('studio-compose-send').click();return true})()");
  assert(await js("NexusStudioUI.activePath().at(-1).text.includes('No current local analysis')&&!NexusStudioUI.activePath().at(-1).text.includes('synthetic.csv')"),'data-replaced-file-clears-report');
  assert(startupGatewayRequests.filter(([method])=>method==='POST').length===dataPostsBefore,'data-command-dispatched-provider-request');
  checks.push('offline-data-chat-bilingual-current-report-and-replacement-invalidation');

  // Discard the unsaved synthetic session by reloading before archive unlock.
  await js("window.__beforeExactReload=true;true");
  documentFromWorker=false;lastDocumentStatus=null;await rpc('Page.reload');
  // Wait for the new document, not the still-ready previous page during navigation.
  await poll(async()=>documentFromWorker&&lastDocumentStatus===200&&await retryJs("!window.__beforeExactReload&&navigator.onLine===false&&document.readyState==='complete'&&Boolean(window.NexusStudioUI)&&Boolean(window.NexusStudioCompose)"),15000,'offline-exact-reload');
  assert(await js("NexusStudioUI.snapshot().projects.length===0"),'offline-exact-not-auto-persisted');
 }

 await js("document.getElementById('passphrase').value='synthetic secret phrase 123';document.getElementById('unlock').click();true");
 await poll(()=>retryJs("NexusStudioUI.snapshot().projects[0]?.title==='My conversations'"),12000,'offline-unlock');checks.push('offline-encrypted-reopen');
 stage='offline-pdf';
 await js(`(()=>{const file=document.getElementById('studio-pdf-file'),transfer=new DataTransfer();
  transfer.items.add(new File([${JSON.stringify(samplePdf())}],'fixture.pdf',{type:'application/pdf'}));
  file.files=transfer.files;file.dispatchEvent(new Event('change'));return true})()`);
 await poll(()=>retryJs("document.getElementById('studio-pdf-status').textContent.includes('ready for review')"),20000,'offline-pdf-extract');
 assert(await js("document.getElementById('chat-attachment-tray').textContent.includes('fixture.pdf')&&!JSON.stringify(NexusStudioUI.snapshot()).includes('NEXUS SYNTHETIC PDF TEST')"),'pdf-attaches-temporarily');
 checks.push('pdf-text-extracted-in-offline-worker');
 await js("document.getElementById('clear-chat-files').click();true");

 // Newly built-in languages must be usable in the offline chat surface, not just listed as answer preferences.
 for(const [code,send,placeholder,answer,nav] of [
  ['zh-Hans','发送','输入消息…','简体中文',['聊天','对话']],
  ['hi','भेजें','संदेश लिखें…','हिन्दी',['चैट','बातचीत']]
 ]){
  assert(await js(`(()=>{const l=document.getElementById('language');l.value=${JSON.stringify(code)};l.dispatchEvent(new Event('change'));return document.documentElement.lang===${JSON.stringify(code)}&&document.documentElement.dir==='ltr'&&document.getElementById('message').placeholder===${JSON.stringify(placeholder)}&&document.getElementById('studio-compose-send').textContent===${JSON.stringify(send)}&&${JSON.stringify(nav)}.includes(document.querySelector('#studio-focus-nav button[data-panel=conversation-card] .studio-control-label').textContent)&&Array.from(document.getElementById('answer-language').options).filter(o=>o.value===${JSON.stringify(code)}&&o.textContent===${JSON.stringify(answer)}).length===1})()`),'localized-chat-'+code);
  checks.push('offline-interface-'+code);
 }
 await js("document.getElementById('language').value='fa';document.getElementById('language').dispatchEvent(new Event('change'));true");
 assert(await js("document.documentElement.dir==='rtl'&&getComputedStyle(document.querySelector('.studio-en')).display==='none'&&document.querySelector('#studio-focus-nav button[data-panel=conversation-card] .studio-control-label').textContent==='گفتگو'&&document.getElementById('studio-compose-send').textContent==='ارسال'"),'persian-static-panel');checks.push('persian-rtl-navigation-and-installation-panel');
 stage='remove';await setOffline(false);
 await js("document.getElementById('studio-remove-offline').click();true");await poll(()=>retryJs("document.getElementById('studio-offline-state').textContent.includes('حذف شد')"),12000,'remove-offline');
 assert(await js("(async()=>!(await navigator.serviceWorker.getRegistration(location.href))&&(await caches.keys()).length===0&&NexusStudioUI.snapshot().projects.length===1&&Boolean(await new NexusStudio.IndexedStore().read()))()"),'remove-destroyed-private-state');checks.push('remove-code-retains-open-and-encrypted-work');
 // Reinstall, corrupt only the cached public bytes, then verify true-offline fail-closed.
 await js("document.getElementById('studio-offline').click();true");await poll(()=>retryJs("document.getElementById('studio-offline-state').textContent.includes('آماده است')"),25000,'reinstall');
 await js("(async()=>{const cache=await caches.open((await caches.keys())[0]);await cache.put(location.origin+'/',new Response('CORRUPTED PUBLIC SHELL',{headers:{'content-type':'text/html'}}));return true})()");
 lastDocumentStatus=null;documentFromWorker=false;await setOffline(true);await rpc('Page.reload');
 await poll(async()=>documentFromWorker&&lastDocumentStatus===503,15000,'corrupted-cache-accepted');checks.push('corrupted-offline-shell-rejected');
 process.stdout.write(JSON.stringify({status:'PASS',checks,source_sha256:sourceDigest,origin:ORIGIN,actual_offline_navigation:true,real_android_hardware:false,real_model_tested:false,authority:'none'})+'\n');
}catch(error){
 process.stderr.write(JSON.stringify({event:'pwa-browser-fail-closed',stage,checks,last_document_status:lastDocumentStatus,
  reason:String(error?.message||'unknown').replace(/[^A-Za-z0-9-]/g,'').slice(0,90),
  production_verified:false,authority:'none'})+'\n');
 throw error;
}finally{
 if(socket?.readyState===WebSocket.OPEN){
  try{await Promise.race([rpc('Browser.close',{},1200),delay(1400)])}catch{}
  socket.close();
 }
 if(child.pid&&!exited){child.kill('SIGTERM');await delay(250)}
 if(child.pid&&!exited)child.kill('SIGKILL');
 await rm(profile,{recursive:true,force:true});
 if(server)await new Promise(resolve=>server.close(resolve));
}
