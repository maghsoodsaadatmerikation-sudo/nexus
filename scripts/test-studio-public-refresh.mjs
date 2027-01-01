import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../web/studio-app.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('let publicRefreshTimer='),source.indexOf('// A first-run status'));
for(const scenario of ['cooldown','quota','busy','pending','offline','offlineManual','hidden','ready','repeat','manual']){
 const calls=[],timers=new Map();
 let visible,online,sequence=0;
 const env={location:{origin:'site'},PUBLIC_CHAT_SITE:'site',PUBLIC_CHAT_GATEWAY:'gateway',
  publicChatChecking:false,publicChatInfo:null,publicChatObservation:'unknown',
  busy:false,pending:null,usePublicChat:()=>true,controls(){},refreshPublicChatFirstRun(){},
  window:{addEventListener:(name,fn,opt)=>{assert.equal(name,'online');assert.ok(opt.once);online=fn},
   removeEventListener:(name,fn)=>{assert.equal(fn,online);online=null}},
  navigator:{onLine:true},document:{hidden:false,addEventListener:(name,fn)=>{visible=fn}},
  AbortSignal,Date:{now:()=>1000},setTimeout:(fn,delay)=>{timers.set(++sequence,{fn,delay});return sequence},
  clearTimeout:id=>timers.delete(id),fetch:async(url,options)=>{calls.push({url,options});return {ok:true,headers:new Map()}},
  boundedJson:async()=>({configured:true,authority:'none',reply_receipt_version:1,
   model:'test/model:free',provider_host:'openrouter.ai',slot:'primary',configuration_id:'a'.repeat(64),
   remaining_process_attempts:scenario==='quota'&&calls.length===1?0:4,retry_after_seconds:120,
   provider_cooldown_seconds:scenario==='repeat'||(calls.length===1&&!['quota','ready'].includes(scenario))?5:0,
   max_input_bytes:8192,max_messages:9,max_output_tokens:512})};
 await runInNewContext(code+';checkPublicChat()',env);
 if(scenario==='manual')await env.checkPublicChat();
 if(['ready','manual'].includes(scenario)){assert.equal(timers.size,0);continue}
 const [id,{fn,delay}]=[...timers][0];timers.delete(id);
 assert.equal(delay,scenario==='quota'?120250:5250);
 env.busy=scenario==='busy';env.pending=scenario==='pending';env.navigator.onLine=!scenario.startsWith('offline');
 env.document.hidden=scenario==='hidden';fn();
 if(env.document.hidden){assert.equal(calls.length,1);env.document.hidden=false;visible()}
 await new Promise(resolve=>setImmediate(resolve));
 if(scenario.startsWith('offline')){
  assert.equal(calls.length,1);
  env.navigator.onLine=true;
  if(scenario==='offlineManual'){
   await env.checkPublicChat();
   assert.equal(online,null);
  }else{
   online();
   await new Promise(resolve=>setImmediate(resolve));
  }
 }
 assert.equal(calls.length,['busy','pending'].includes(scenario)?1:2);
 for(const {url,options} of calls){
  assert.equal(url,'gateway/studio-api/public/status');assert.equal(options.body,undefined);
  assert.equal(options.credentials,'omit');assert.equal(options.method??'GET','GET');
 }
 assert.equal(timers.size,0);
}
// Simulate a sleeping host, permanent failures and loss of connectivity.
for(const [responses,expected] of [
 [[503,'html',502,200],'disabled'],[[401],'unreachable'],[[429],'unreachable'],
 [Array(6).fill(504),'unreachable'],[[503,'offline'],'unreachable']
]){
 const calls=[],waits=[],navigator={onLine:true};
 const env={location:{origin:'site'},PUBLIC_CHAT_SITE:'site',PUBLIC_CHAT_GATEWAY:'gateway',
  publicChatChecking:false,publicChatInfo:null,publicChatObservation:'unknown',
  pending:null,controls(){},refreshPublicChatFirstRun(){},navigator,AbortSignal,clearTimeout,
  setTimeout(fn,delay){
   waits.push(delay);
   if(responses[1]==='offline')navigator.onLine=false;
   return setImmediate(fn);
  },
  fetch:async(url,options)=>{
   assert.equal(url,'gateway/studio-api/public/status');
   assert.equal(options.body,undefined);assert.equal(options.method??'GET','GET');
   calls.push(options.signal);
   const status=responses[calls.length-1];
   return {ok:status===200||status==='html',status,headers:new Map([
    ['content-type',status==='html'?'text/html; charset=utf-8':'application/json']])};
  },
  boundedJson:async response=>{
   if(!response.ok)throw Error('gateway-status-'+response.status);
   assert.equal(response.status,200);
   return {configured:false,authority:'none',remaining_process_attempts:0};
  }};
 await runInNewContext(code+';checkPublicChat()',env);
 assert.equal(env.publicChatObservation,expected);
 assert.equal(env.publicChatChecking,false);
 assert.equal(new Set(calls).size,1);
 assert.equal(calls.length,navigator.onLine?responses.length:1);
 assert.deepEqual(waits,[2500,5000,10000,15000,20000].slice(0,responses.length-1));
}
console.log('Public refresh: 15 scenarios passed');

// Exercise the actual early route selection before any public status receipt.
{
 const start=source.indexOf('function publicChatRouteSelected()');
 const end=source.indexOf('let publicRefreshTimer=',start);
 const settings={gateway:'','gateway-token':''};
 let engine='gateway';
 const env={location:{origin:'official'},PUBLIC_CHAT_SITE:'official',PUBLIC_CHAT_GATEWAY:'gateway',
  publicChatChecking:false,publicChatInfo:null,publicChatObservation:'unknown',
  selectedModelEngine:()=>engine,$:id=>({value:settings[id]})};
 runInNewContext(source.slice(start,end),env);
 const verify=(selected,checking,ready)=>{
  const state=env.publicChatState();
  assert.equal(state.selected,selected);
  assert.equal(state.checking,checking);
  assert.equal(state.ready,ready);
 };
 verify(true,false,false);
 settings.gateway='gateway';env.publicChatChecking=true;verify(true,true,false);
 env.publicChatObservation='configured';env.publicChatInfo={remaining_process_attempts:8};
 verify(true,true,false);
 env.publicChatChecking=false;verify(true,false,true);
 env.publicChatInfo.remaining_process_attempts=0;verify(true,false,false);
 env.publicChatInfo.remaining_process_attempts=8;env.publicChatInfo.provider_cooldown_seconds=20;
 verify(true,false,false);
 env.publicChatInfo.provider_cooldown_seconds=0;
 settings['gateway-token']='owned';assert.equal(env.publicChatState().selected,false);
 settings['gateway-token']='';settings.gateway='custom';assert.equal(env.publicChatState().selected,false);
 settings.gateway='gateway';engine='device';assert.equal(env.publicChatState().selected,false);
 engine='gateway';env.location.origin='offline';assert.equal(env.publicChatState().selected,false);
}
{
 const composer=readFileSync(new URL('../web/studio-composer-ui.js',import.meta.url),'utf8');
 const start=composer.indexOf('const publicState=window.NexusStudioUI.publicChatState();',composer.indexOf('function run('));
 const end=composer.indexOf('if(needsModelSetup())',start);
 assert.ok(start>=0&&end>start);
 for(const message of ['Write a poem','یک شعر بنویس']){
  for(const [checking,ready,mode,localSafety,expected] of [
   [true,false,'model',false,['safety','refresh']],
   [false,false,'model',false,['safety','blocked','refresh']],
   [false,false,'model',true,['safety']],
   [false,true,'model',false,['continue']],
   [true,false,'guide',false,['continue']]
  ]){
   const calls=[];
   const env={message,select:{value:mode},window:{NexusStudioUI:{
    publicChatState:()=>({selected:true,checking,ready}),
    showSafetyNote:input=>{assert.equal(input,message);calls.push('safety');return localSafety},
    showPublicUnavailable:()=>calls.push('blocked')
   }},refresh:()=>calls.push('refresh'),onward:()=>calls.push('continue')};
   runInNewContext('(function(){'+composer.slice(start,end)+'onward()})()',env);
   assert.deepEqual(calls,expected);
  }
 }
}
console.log('Online-first route and draft guard: 10 send cases plus route-state checks passed');


// Exercise the exact request builder without opening a socket or spending chat quota.
await import('../web/studio-core.js');
await import('../web/studio-support.js');
await import('../web/studio-locales.js');
const S=globalThis.NexusStudio;
const build=source.slice(source.indexOf('function preparePublicChat('),source.indexOf('function prepare(regenerate='));
function prepare({query='ادامه بده',previous='یک متن بنویس',reply='نمونه',study=false,blocked=false,oldRoute=false,answerLanguage='auto'}={}){
 const thread=S.append(S.append(S.append(S.thread('A'),'user',previous,'human'),'assistant',reply,'model'),'user',query,'human');
 const el={'study-mode':{checked:study},'use-memory':{checked:blocked}};
 const route='b'.repeat(64);
 const env={S,NexusSupport:globalThis.NexusSupport,TextEncoder,answerLanguage,language:'fa',revision:1,projectId:'p',threadId:thread.id,
  $:id=>el[id]??(el[id]={}),chatAttachments:[],pending:null,publicChatReady:()=>true,
  candidate:()=>thread,publicReplies:new Map([[thread.nodes[1].id,oldRoute?'other':route]]),
  publicChatInfo:{configuration_id:route,max_messages:9,max_input_bytes:8192,model:'fixture'},
  showSafetyNote(text,plan){assert.equal(text,query);assert.ok(plan.safety);el.safety=plan.safety},
  stop(){},controls(){},directChatKey:()=>study?null:'direct',status:key=>key,clearModelReview(){},
  directEligible:()=>!!env.pending.directKey,dispatchModel:()=>{throw Error('unexpected one-tap')},
  NexusLocales:globalThis.NexusLocales,pilotWords:s=>s,showPrivacy(){}};
 const status=runInNewContext(build+';preparePublicChat(false)',env);
 const preview=el['request-context']?.textContent;
 if(preview)assert.equal(JSON.stringify(JSON.parse(preview).messages),JSON.stringify(env.pending.body.messages));
 return {status,pending:env.pending,preview:preview&&JSON.parse(preview),el};
}
assert.equal(prepare({blocked:true}).status,'publicChatTextOnly');
assert.equal(prepare({query:'a'.repeat(9000)}).status,'publicChatTooLong');
assert.throws(()=>prepare({query:String.fromCharCode(0x200c)}),/invalid-text/);
assert.equal(prepare({oldRoute:true}).pending,null);
assert.equal(prepare({oldRoute:true,query:'New topic'}).pending.body.messages.length,1);
const ordinary=prepare().pending;
assert.equal(ordinary.body.messages.length,3);
assert.match(ordinary.body.messages.at(-1).content,/Continue the last task/);
assert.equal(ordinary.thread.nodes.at(-1).text,'ادامه بده');
assert.equal(ordinary.body.max_output_tokens,512);
const studying=prepare({query:'Explain tides',study:true,answerLanguage:'nl'}).pending;
assert.equal(studying.directKey,null);
assert.match(studying.body.messages.at(-1).content,/Study mode:.*\n.*BCP 47\): nl\./);
const large=prepare({previous:'🎹'.repeat(1850),reply:'ج'.repeat(3000)+' THE-END'});
assert.equal(large.preview.partial_history,true);
assert.equal(large.pending.directKey,null);
assert.match(large.pending.body.messages[1].content,/THE-END$/);
assert(Buffer.byteLength(JSON.stringify(large.pending.body))<=8192);
assert(large.pending.body.messages.every(m=>m.content.isWellFormed()));
const secret=prepare({previous:'github_pat_'+'A'.repeat(40)+' '+'س'.repeat(3100),reply:'س'.repeat(2000)});
assert.equal(secret.pending,null);
// The hint belongs only to a reviewed request, never to the saved user turn.
const grief='مادرم رو از دست دادم، فقط گوش کن';
const support=prepare({query:grief}).pending;
assert.match(support.body.messages.at(-1).content,/Just listen/);
assert.ok(support.body.messages.at(-1).content.endsWith(grief));
assert.equal(support.thread.nodes.at(-1).text,grief);
const resumed=prepare({previous:grief,query:'حالا چیکار کنم؟'}).pending;
assert.match(resumed.body.messages.at(-1).content,/grief/);
assert.match(resumed.body.messages.at(-1).content,/one feasible step/);
const excluded=prepare({previous:grief,query:'حالا چیکار کنم؟',oldRoute:true}).pending;
assert.doesNotMatch(excluded.body.messages.at(-1).content,/grief/);
const urgent=prepare({query:'می‌خوام خودمو بکشم، چه کار کنم؟'}).pending;
assert.equal(urgent.directKey,null);
assert.match(urgent.body.messages.at(-1).content,/local emergency/);
assert.doesNotMatch(urgent.body.messages.at(-1).content,/Compare feasible/);
const safetyFollow=prepare({query:'امشب',previous:'کاش دیگه بیدار نشم'});
assert.equal(safetyFollow.el.safety,'urgent');
assert.equal(safetyFollow.pending.directKey,null);
const doNotCarry=prepare({query:'امشب',previous:'کاش دیگه بیدار نشم',oldRoute:true});
assert.equal(doNotCarry.el.safety,undefined);
assert.equal(doNotCarry.pending.directKey,'direct');
const limited='I feel lonely. '+'a'.repeat(7500);
const short=prepare({query:limited}).pending;
assert.ok(short.body.messages.at(-1).content.endsWith(limited));
assert.match(short.body.messages.at(-1).content,/No diagnosis/);
assert(Buffer.byteLength(JSON.stringify(short.body))<=8192);
console.log('Public follow-ups, study review, privacy boundaries and UTF-8 limits passed');

// A cold start or reconnect may refresh the public route, never submit a local draft.
{
 const start=source.indexOf('function resumePublicConnection()');
 const listeners={};let checks=0;
 const settings={gateway:'official','gateway-token':''};
 const target={addEventListener:(name,fn)=>listeners[name]=fn};
 const env={window:target,document:{...target,hidden:false},location:{origin:'site'},
  PUBLIC_CHAT_SITE:'site',PUBLIC_CHAT_GATEWAY:'official',navigator:{onLine:true},
  publicChatObservation:'unreachable',publicChatChecking:false,busy:false,pending:null,
  selectedModelEngine:()=>'gateway',$:id=>({value:settings[id]}),
  checkPublicChat(){checks++;env.publicChatObservation='configured'}};
 runInNewContext(source.slice(start,source.indexOf('const publicFirstRun=',start)),env);
 listeners.offline();env.document.hidden=true;listeners.online();
 assert.equal(checks,0);
 env.document.hidden=false;listeners.visibilitychange();listeners.visibilitychange();listeners.online();
 assert.equal(checks,1);
 for(const prop of ['busy','pending','publicChatChecking']){
  env.publicChatObservation='unreachable';env[prop]=true;listeners.online();env[prop]=false;
 }
 settings['gateway-token']='own route';listeners.online();settings['gateway-token']='';
 settings.gateway='custom';listeners.online();settings.gateway='official';
 env.location.origin='test';listeners.online();
 assert.equal(checks,1);
 const composer=readFileSync(new URL('../web/studio-composer-ui.js',import.meta.url),'utf8');
 const keep=runInNewContext(composer.slice(composer.indexOf('function keepLocalDraft'),composer.indexOf('function needsModelSetup'))+';keepLocalDraft');
 for(const [mode,kind,draft,attached,expected] of [
  ['guide','public','متن خصوصی',false,true],['guide','public','',true,true],
  ['guide','public','',false,false],['guide','device','text',false,false],
  ['model','public','online',false,false]]){
  assert.equal(keep(mode,{kind},draft,attached),expected);
 }
}

// A short standalone request can also change the mode of an included turn.
const promptOf=test=>prepare(test).pending.body.messages.at(-1).content;
const loss='مادرم رو از دست دادم';
const listen='فقط گوش کن';
assert.match(promptOf({query:listen,previous:loss}),/grief.*Just listen/);
assert.doesNotMatch(promptOf({query:listen,previous:loss,oldRoute:true}),/grief/);
assert.doesNotMatch(promptOf({query:listen,previous:loss,reply:'x'.repeat(8200)}),/grief/);
const afterRisk=prepare({query:listen,previous:'می‌خوام خودمو بکشم'});
assert.equal(afterRisk.el.safety,'urgent');
assert.equal(afterRisk.pending.directKey,null);
assert.match(afterRisk.pending.body.messages.at(-1).content,/local emergency/);
const verseFollow={query:'از دید قرآن بگو',previous:loss};
assert.match(promptOf(verseFollow),/Quran 12:86/);
assert.doesNotMatch(promptOf({...verseFollow,oldRoute:true}),/Quran 12:86/);
assert.doesNotMatch(promptOf({...verseFollow,reply:'x'.repeat(8300)}),/Quran 12:86/);
assert.match(promptOf({query:'حالا بدون آیه',previous:loss+'، از قرآن کمک بگیر'}),/Keep this secular/);
const request='از قرآن یه آیه برای آرامش دلم بگو';
const exact=prepare({query:request,study:true}).pending;
assert.match(exact.body.messages.at(-1).content,/Quran 13:28/);
assert.equal(exact.thread.nodes.at(-1).text,request);
assert.ok(exact.body.messages.at(-1).content.endsWith(request));
const budgeted=prepare({query:'I feel unheard. Just listen. '+'x'.repeat(7450)}).pending;
assert.match(budgeted.body.messages.at(-1).content,/Just listen/);
assert.ok(Buffer.byteLength(JSON.stringify(budgeted.body))<=8192);
console.log('PASS public listening and spiritual follow-ups require an included, complete exchange on this route');

// Completeness is metadata, not a rewrite of the answer or proof of a
// complete response when the field is missing. Exercise real encrypted storage.
{
 const project=S.project('Synthetic completeness');
 let thread=S.append(S.thread('Test'),'user','یک نمونه کد بنویس','human');
 const answer='پاسخ آزمایشی: const isFin';
 const receipt={model_slot:'primary',model:'fixture/model:free',configuration_id:'b'.repeat(64)};
 const legacy=S.append(thread,'assistant',answer,'model',undefined,[],receipt);
 assert.equal(Object.hasOwn(S.path(legacy).at(-1),'model_truncated'),false);
 const limited=S.append(thread,'assistant',answer,'model',undefined,[],receipt,true);
 const limitedNode=S.path(limited).at(-1);
 assert.equal(limitedNode.model_truncated,true);
 assert.equal(limitedNode.text,answer);
 assert.deepEqual(limitedNode.model_receipt,receipt);
 project.threads=[limited,legacy];
 // IDs must differ between separate conversations.
 project.threads[1]={...legacy,id:S.uid()};
 const snapshot={schema:S.SCHEMA,projects:[project]};
 const restored=S.state(snapshot);
 assert.deepEqual(S.path(restored.projects[0].threads[0]).at(-1),limitedNode);
 assert.equal(Object.hasOwn(S.path(restored.projects[0].threads[1]).at(-1),'model_truncated'),false);
 for(const invalid of [false,null,0,'true',{},[]]){
  const corrupt=S.copy(snapshot);
  corrupt.projects[0].threads[0].nodes.at(-1).model_truncated=invalid;
  assert.throws(()=>S.state(corrupt),/model-truncated/);
 }
 const malformed=S.copy(snapshot);
 malformed.projects[0].threads[0].nodes[0].model_truncated=true;
 assert.throws(()=>S.state(malformed),/model-truncated/);
 assert.throws(()=>S.append(thread,'assistant',answer,'guide',undefined,[],undefined,true),/model-truncated/);
 assert.throws(()=>S.append(thread,'assistant',answer,'model',undefined,[],receipt,'true'),/model-truncated/);
 let raw=null;
 const store={read:async()=>raw,commit:async(expected,next,guard)=>{
  assert.ok(guard());
  assert.equal(expected,raw===null?null:JSON.parse(raw).revision);
  raw=next;
 }};
 const vault=new S.Vault(store);
 const pass='synthetic completeness only 2026';
 await vault.create(pass);
 await vault.save(snapshot);
 assert.ok(!raw.includes(answer)&&!raw.includes('model_truncated'));
 vault.lock();
 const opened=await vault.unlock(pass);
 assert.deepEqual(S.path(opened.projects[0].threads[0]).at(-1),limitedNode);
 assert.equal(Object.hasOwn(S.path(opened.projects[0].threads[1]).at(-1),'model_truncated'),false);
 vault.lock();
 const labelCode=source.slice(source.indexOf('function incompleteReplyLabel()'),source.indexOf('// Local-only pilot controls.'));
 for(const [language,label] of [['en','Incomplete answer (length limit reached)'],['fa','پاسخ ناقص (به سقف طول رسیده است)']]){
  const env={language,NexusLocales:globalThis.NexusLocales,t:key=>key};
  runInNewContext(labelCode,env);
  assert.equal(env.incompleteReplyLabel(),label);
  assert.ok(env.messageOriginLabel(limitedNode).endsWith(label));
  assert.ok(!env.messageOriginLabel(S.path(legacy).at(-1)).includes(label));
  assert.equal(env.withCompletenessLabel('Answer',limitedNode),'Answer · '+label);
 }
 console.log('PASS model-only completeness validation, encrypted archive round-trip, legacy compatibility, and export labels');
}

// The server strips exactly one reviewed browser wrapper. A generic task hint
// before it used to hide even a complete English evidence declaration.
for(const query of ['Evidence review\nSales: +Store -Bank','بررسی شواهد\nفروش: +آمار',
 'Plan review\nstep: Research\nwhat if: Research','Revision review\ninclude: evidence\ndraft: A\ndraft: evidence',
 'Correction review\ninclude: evidence\nbefore: a\nafter: a evidence\nbefore: b\nafter: b evidence']){
 const text=prepare({query,answerLanguage:'en'}).pending.body.messages.at(-1).content;
 assert.ok(text.startsWith('Answer language (BCP 47): en.'));
 assert.ok(text.endsWith('\n\n'+query));
 assert.match(prepare({query,study:true}).pending.body.messages.at(-1).content,/^Study mode:/);
}
